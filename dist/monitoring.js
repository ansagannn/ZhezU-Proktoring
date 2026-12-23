let phoneWorker,
  phoneTimer,
  anchor,
  recognition,
  nextCheck = 0,
  mismatch = 0;
function clearChecks() {
  clearTimeout(phoneTimer);
  phoneWorker?.terminate();
  phoneWorker = null;
  anchor?.fill(0);
  anchor = null;
  nextCheck = mismatch = 0;
}
function recognitionReady() {
  return (recognition ??= loadModel()
    .then(() =>
      Promise.all(
        [faceapi.nets.faceLandmark68TinyNet, faceapi.nets.faceRecognitionNet]
          .filter((n) => !n.isLoaded)
          .map((n) => n.loadFromUri("./model")),
      ),
    )
    .catch((e) => {
      recognition = null;
      throw e;
    }));
}
function checkDistance(distance) {
  mismatch = distance > 0.62 ? mismatch + 1 : 0;
  return mismatch === 2;
}
async function recheck(video, token, faces) {
  if (!active || !stream) return;
  if (faces.length !== 1) {
    mismatch = 0;
    nextCheck = 0;
    return;
  }
  if (Date.now() < nextCheck) return;
  nextCheck = Date.now() + 12000;
  const status = $("#recheck");
  try {
    await recognitionReady();
    if (token !== epoch) return;
    let result = await detect(video)
      .withFaceLandmarks(true)
      .withFaceDescriptors();
    if (token !== epoch) return;
    if (result.length !== 1) {
      mismatch = 0;
      status.textContent = "Повторная сверка отложена";
      return;
    }
    const descriptor = result[0].descriptor;
    if (!anchor) {
      anchor = descriptor.slice();
      log("Эталон получен в начале попытки");
    } else {
      active.checks++;
      if (checkDistance(faceapi.euclideanDistance(anchor, descriptor)))
        log("Повторное несовпадение лица. Проверьте личность вручную.");
    }
    status.textContent = mismatch
      ? "Требуется повторная сверка"
      : "Сверка лица активна";
  } catch {
    if (token !== epoch) return;
    status.textContent = "Повторная сверка недоступна";
    if (!active.faceError) log("Повторная сверка недоступна");
    active.faceError = true;
  }
}
function startPhone(token) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  let streak = 0;
  function failure() {
    if (token !== epoch) return;
    phoneWorker?.terminate();
    phoneWorker = null;
    $("#phone").textContent = "Поиск телефона недоступен";
    if (active && !active.phoneError) log("Поиск телефона недоступен");
    if (active) active.phoneError = true;
  }
  function capture() {
    if (token !== epoch || !phoneWorker) return;
    const v = $("video");
    if (
      v.readyState < 2 ||
      !stream.getVideoTracks()[0]?.enabled ||
      stream.getVideoTracks()[0].readyState !== "live"
    ) {
      streak = 0;
      phoneTimer = setTimeout(capture, 1500);
      return;
    }
    try {
      context.drawImage(v, 0, 0, 512, 512);
      const data = context.getImageData(0, 0, 512, 512).data;
      phoneWorker.postMessage(data, [data.buffer]);
    } catch {
      failure();
    }
  }
  try {
    phoneWorker = new Worker("./phone-worker.js");
    phoneWorker.onerror = failure;
    phoneWorker.onmessage = ({ data }) => {
      if (token !== epoch) return;
      if (data.error) return failure();
      if (data.ready) return capture();
      active.phoneChecks++;
      streak = data.score >= 0.45 ? streak + 1 : 0;
      $("#phone").textContent = streak
        ? "Возможен телефон в кадре"
        : "Поиск телефона активен";
      if (streak === 2) log("Возможен телефон в двух кадрах подряд");
      phoneTimer = setTimeout(capture, 2000);
    };
  } catch {
    failure();
  }
}
