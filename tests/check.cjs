const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ctx = vm.createContext({ assert });
for (const file of ["session", "monitoring", "written"])
  vm.runInContext(fs.readFileSync("dist/" + file + ".js", "utf8"), ctx);
vm.runInContext(
  `
for(const text of [
 'I = U/R = 12/6 = 2 А. При удвоении сопротивления ток уменьшится в два раза. I₂=12/12=1 А.',
 'I = U/R = 12/6 = 2 А. Кедергі 12 Ом болса, ток күші екі есе азаяды. I₂=12/12=1 А.'
])assert.equal(gradeWritten(text).suggested,20)
assert.equal(gradeWritten('12 А, 21 А').suggested,0)
assert.equal(gradeWritten('Ток не уменьшится в два раза').suggested,0)
assert.equal(gradeWritten('I=U/R').suggested,4)
assert.equal(checkDistance(.70),false)
assert.equal(checkDistance(.71),true)
assert.equal(checkDistance(.72),false)
assert.equal(checkDistance(.2),false)
assert.equal(checkDistance(.70),false)
for(let [seconds,points] of [[4,0],[5,1],[29,1],[30,3]]){
 const state={},events=[]
 for(const [hidden,t] of [[true,0],[false,seconds*1000]])trackVisibility(hidden,t,state,m=>events.push([t,m]))
 assert.equal(reviewPoints(events).total,points)
}
assert.equal(reviewPoints([[0,'Возможен телефон в двух кадрах подряд']]).total,0)
`,
  ctx,
);
for (const path of fs
  .readdirSync("dist/model")
  .filter((p) => p.endsWith(".json"))) {
  const data = JSON.parse(fs.readFileSync("dist/model/" + path));
  for (const g of data.weightsManifest || data) {
    const expected = g.weights.reduce(
      (n, w) =>
        n +
        w.shape.reduce((a, b) => a * b, 1) *
          { uint8: 1, uint16: 2, float16: 2, float32: 4, int32: 4 }[
            (w.quantization || w).dtype
          ],
      0,
    );
    assert.equal(
      g.paths.reduce((n, p) => n + fs.statSync("dist/model/" + p).size, 0),
      expected,
    );
  }
}
console.log("OK: RU/KK, monitoring, scores and model sizes");
