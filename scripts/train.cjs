const rows = require("../data/archive.json");
const x = (s) => [1, s.ink / 100, s.fibres / 100, s.gap / 25];
const w = [0, 0, 0, 0];
const predict = (s) =>
  1 / (1 + Math.exp(-x(s).reduce((a, b, i) => a + b * w[i], 0)));
const train = rows.filter((r) => r.batch <= 75);
for (let epoch = 0; epoch < 160; epoch++)
  for (const s of train) {
    let delta = s.joined - predict(s);
    x(s).forEach((v, i) => (w[i] += 0.025 * v * delta));
  }
const validation = rows.filter((s) => s.batch > 75 && s.batch <= 90);
const brier =
  validation.reduce((a, s) => a + (s.joined - predict(s)) ** 2, 0) /
  validation.length;
const model = {
  version: "logit-2",
  command: "npm run train",
  input: "data/archive.json",
  seed: 9377,
  order: ["bias", "ink/100", "fibres/100", "gap/25"],
  epochs: 160,
  step: 0.025,
  batches: [1, 75],
  constant: train.reduce((a, r) => a + r.joined, 0) / train.length,
  w,
  developmentBrier: brier,
  trainingRows: train.length,
};
require("node:fs").writeFileSync(
  "data/model.json",
  JSON.stringify(model, null, 2),
);
console.log(model);
