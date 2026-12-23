let stream,
  ctx,
  pulse,
  epoch = 0,
  model,
  identity = "Сверка не проводилась",
  busy = false;
function preview() {
  return '<div id="mediaBox"><video autoplay muted playsinline></video><p id="face" role="status">Ожидание камеры</p><small>Громкость микрофона</small><meter id="sound" min="0" max="0.35" value="0"></meter><small>Освещённость кадра</small><meter id="light" min="0" max="255" value="0"></meter></div>';
}
function prep() {
  nav(-1);
  identity = "Сверка не проводилась";
  app.innerHTML =
    '<button class="ghost" onclick="stopMedia();home()">← К обзору</button><h1>Подготовка к экзамену</h1><div class="grid"><section><h2>Участник</h2><label>Псевдоним<input id="name" type="text" maxlength="60" placeholder="Демо-студент"></label><h3>Проверка личности</h3><p>По желанию выберите своё портретное фото. Модель сравнит его с лицом в камере. Фото и признаки лица обрабатываются локально, без записи. В отчёт попадёт только результат сверки.</p><p>Каждые 12 секунд лицо сравнивается с лицом при успешной сверке или с первым одиночным лицом в начале теста. Подлинность фото не проверяется.</p><input id="photo" type="file" accept="image/png,image/jpeg,image/webp" onchange="resetIdentity()"><p><button id="compare" disabled onclick="compareFace()">Сверить с камерой</button></p><p id="identity" role="status">' +
    identity +
    "</p><h3>Условия наблюдения</h3><p>Фиксируются скрытие вкладки, повышенная громкость, тёмный кадр, отсутствие или появление нескольких лиц. В кадре также проверяется наличие телефона. Видео и звук не сохраняются. События не меняют оценку.</p>" +
    rulesTable() +
    '<button class="primary" id="begin" onclick="start()">Начать без устройств</button></section><section><h2>Камера и микрофон</h2>' +
    preview() +
    '<label><input type="checkbox" id="consent" onchange="consentChange()">Согласен на локальный анализ лица, предметов в кадре и громкости в этой попытке</label><button id="connect" disabled onclick="connect()">Включить устройства</button><p id="status" role="status"></p></section></div>';
}
function resetIdentity() {
  clearChecks();
  identity = "Сверка не проводилась";
  $("#identity").textContent = identity;
  $("#compare").disabled = !stream || !$("#photo").files.length || busy;
}
function consentChange() {
  if (!$("#consent").checked) {
    stopMedia();
    prep();
    return;
  }
  $("#connect").disabled = false;
}
function stopMedia() {
  clearChecks();
  epoch++;
  clearInterval(pulse);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  ctx?.close();
  ctx = null;
  busy = false;
}
function loadModel() {
  if (!model)
    model = new Promise((resolve, reject) => {
      if (window.faceapi) return resolve();
      let s = document.createElement("script");
      s.src = "face-api.js";
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    })
      .then(async () => {
        await faceapi.tf.setBackend("cpu");
        await faceapi.tf.ready();
        await faceapi.nets.tinyFaceDetector.loadFromUri("./model");
      })
      .catch((e) => {
        model = null;
        throw e;
      });
  return model;
}
function detect(input) {
  return faceapi.detectAllFaces(
    input,
    new faceapi.TinyFaceDetectorOptions({
      inputSize: 320,
      scoreThreshold: 0.5,
    }),
  );
}
async function compareFace() {
  let token = epoch,
    img = new Image(),
    url = URL.createObjectURL($("#photo").files[0]);
  clearChecks();
  busy = true;
  $("#compare").disabled = $("#begin").disabled = $("#photo").disabled = true;
  $("#identity").textContent = "Загрузка модели и сверка…";
  try {
    img.src = url;
    await img.decode();
    await loadModel();
    await recognitionReady();
    if (token !== epoch) return;
    let ref = await detect(img).withFaceLandmarks(true).withFaceDescriptors();
    if (token !== epoch) return;
    let now = await detect($("video"))
      .withFaceLandmarks(true)
      .withFaceDescriptors();
    if (token !== epoch) return;
    if (ref.length !== 1 || now.length !== 1)
      identity =
        "Сверка невозможна. На фото и в кадре должно быть по одному лицу.";
    else {
      const match =
        faceapi.euclideanDistance(ref[0].descriptor, now[0].descriptor) < 0.55;
      if (match) anchor = now[0].descriptor.slice();
      identity = match
        ? "Обнаружено сходство с выбранным фото"
        : "Сходство не подтверждено. Нужна ручная сверка.";
    }
  } catch {
    if (token === epoch)
      identity =
        "Не удалось сверить лицо. Проверьте фото и доступность модели.";
  } finally {
    URL.revokeObjectURL(url);
    if (token === epoch) {
      busy = false;
      $("#identity").textContent = identity;
      $("#compare").disabled =
        $("#begin").disabled =
        $("#photo").disabled =
          false;
    }
  }
}
async function connect() {
  let token = ++epoch;
  $("#connect").disabled = true;
  $("#status").textContent = "Ожидаем разрешения браузера…";
  try {
    let s = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: { width: { ideal: 640 }, height: { ideal: 480 } },
    });
    if (token !== epoch) {
      s.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = s;
    $("video").srcObject = s;
    $("#connect").hidden = true;
    $("#begin").textContent = "Перейти к вопросам";
    $("#status").textContent = "Устройства подключены";
    resetIdentity();
    for (let t of s.getTracks())
      t.onended = () => {
        if (epoch !== token) return;
        let msg =
          "Прерван поток устройства — " +
          (t.kind === "video" ? "камера" : "микрофон");
        if (active) log(msg);
        else {
          stopMedia();
          prep();
          $("#status").textContent = msg;
        }
      };
    watch(token);
  } catch {
    if (token === epoch) {
      $("#status").textContent =
        "Нет доступа. Проверьте разрешения камеры и микрофона или пройдите тест без них.";
      $("#connect").disabled = false;
    }
  }
}
function watch(token) {
  let ready = false,
    failed = false,
    checking = false,
    a,
    buf,
    counts = {},
    previous;
  let canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 24;
  let c = canvas.getContext("2d", { willReadFrequently: true });
  try {
    ctx = new AudioContext();
    ctx.resume();
    a = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(a);
    buf = new Uint8Array(a.fftSize);
  } catch {
    a = null;
    $("#status").textContent = "Анализ звука недоступен";
  }
  loadModel()
    .then(() => (ready = true))
    .catch(() => (failed = true));
  function signal(k, on, msg) {
    counts[k] = on ? (counts[k] || 0) + 1 : 0;
    if (counts[k] === 3) log(msg);
  }
  pulse = setInterval(async () => {
    if (epoch !== token) return;
    if (previous !== active) {
      previous = active;
      counts = {};
      if (active && !a) log("Анализ звука недоступен");
    }
    if (a && stream.getAudioTracks()[0].readyState === "live") {
      a.getByteTimeDomainData(buf);
      let rms = Math.sqrt(
        buf.reduce((s, x) => s + ((x - 128) / 128) ** 2, 0) / buf.length,
      );
      $("#sound").value = rms;
      signal("audio", rms > 0.12, "Повышенный уровень звука около 3 секунд");
    }
    let v = $("video");
    if (v.readyState < 2 || stream.getVideoTracks()[0].readyState !== "live") {
      $("#face").textContent = "Нет видеосигнала";
      return;
    }
    c.drawImage(v, 0, 0, 32, 24);
    let d = c.getImageData(0, 0, 32, 24).data,
      sum = 0;
    for (let i = 0; i < d.length; i += 4)
      sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
    let light = sum / 768;
    $("#light").value = light;
    signal("dark", light < 15, "Тёмный кадр около 3 секунд");
    if (failed) {
      $("#face").textContent = "Модель лица недоступна";
      if (active && !counts.fail) {
        log("Модель лица недоступна");
        counts.fail = 1;
      }
      return;
    }
    if (!ready) {
      $("#face").textContent = "Загрузка модели лица…";
      return;
    }
    if (checking || busy) return;
    if (light < 15) {
      $("#face").textContent = "Недостаточно света";
      counts.none = counts.many = 0;
      return;
    }
    checking = true;
    try {
      let faces = await detect(v);
      if (token !== epoch || v !== $("video")) return;
      $("#face").textContent =
        faces.length === 1
          ? "Одно лицо в кадре"
          : faces.length
            ? "Несколько лиц в кадре"
            : "Лицо не обнаружено";
      signal(
        "none",
        !faces.length,
        "Лицо не обнаружено в трёх проверках подряд",
      );
      signal("many", faces.length > 1, "Несколько лиц в трёх проверках подряд");
      await recheck(v, token, faces);
    } catch {
      failed = true;
    } finally {
      checking = false;
    }
  }, 1000);
}
