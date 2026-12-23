importScripts("./tf.min.js");
let model, weights;
async function init() {
  const [json, bin] = await Promise.all([
    fetch("./model/centernet.json").then((r) => r.json()),
    fetch("./model/centernet.bin").then((r) => r.arrayBuffer()),
  ]);
  weights = {
    ...json,
    weightSpecs: json.weightsManifest[0].weights,
    weightData: bin,
  };
  try {
    importScripts("./tf-backend-wasm.min.js");
    tf.wasm.setWasmPaths(new URL("./", self.location.href).href);
    tf.wasm.setThreadsCount(1);
    if (!(await tf.setBackend("wasm"))) throw Error();
  } catch {
    await tf.setBackend("cpu");
  }
  await tf.ready();
  model = await tf.loadGraphModel(tf.io.fromMemory(weights));
  postMessage({ ready: true });
}
function infer(data) {
  return tf.tidy(() => {
    const rgb = tf
      .tensor3d(data, [512, 512, 4], "int32")
      .slice([0, 0, 0], [512, 512, 3])
      .toFloat()
      .expandDims();
    const boxes = model.execute(rgb, ["tower_0/detections"]).dataSync();
    let score = 0;
    for (let i = 0; i < boxes.length; i += 6)
      if (boxes[i + 5] === 68) score = Math.max(score, boxes[i + 4]);
    return score;
  });
}
onmessage = async ({ data }) => {
  try {
    postMessage({ score: infer(data), backend: tf.getBackend() });
  } catch {
    try {
      model.dispose();
      await tf.setBackend("cpu");
      model = await tf.loadGraphModel(tf.io.fromMemory(weights));
      postMessage({ score: infer(data), backend: tf.getBackend() });
    } catch {
      postMessage({ error: true });
    }
  }
};
init().catch(() => postMessage({ error: true }));
