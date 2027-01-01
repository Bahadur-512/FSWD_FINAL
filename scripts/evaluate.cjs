const rows = require("../data/archive.json");
const { probability } = require("../dist/evidence");
const train = rows.filter((r) => r.batch <= 75),
  test = rows.filter((r) => r.batch > 90);
const mean = (a) => a.reduce((n, v) => n + v, 0) / a.length;
const constant = mean(train.map((s) => s.joined));
const bin = (s) =>
  [
    Math.min(2, Math.floor((s.ink * 3) / 100)),
    Math.min(2, Math.floor((s.fibres * 3) / 100)),
    Math.min(2, Math.floor((s.gap * 3) / 25)),
  ].join();
function grid(s) {
  const cell = train.filter((r) => bin(r) === bin(s));
  return (
    (cell.reduce((n, r) => n + r.joined, 0) + 2 * constant) / (cell.length + 2)
  );
}
function summary(predict, rows) {
  const bins = Array.from({ length: 5 }, () => []);
  const obs = rows.map((row) => {
    const p = predict(row);
    bins[Math.min(4, Math.floor(p * 5))].push({ p, y: row.joined });
    return (p - row.joined) ** 2;
  });
  return {
    n: obs.length,
    brier: mean(obs),
    bands: bins.map((b, i) => ({
      lower: i / 5,
      n: b.length,
      predicted: mean(b.map((s) => s.p)),
      observed: mean(b.map((s) => s.y)),
    })),
  };
}
const report = (a) => ({
  constant: summary(() => constant, a),
  logit: summary(probability, a),
  grid: summary(grid, a),
});
console.log(
  JSON.stringify(
    {
      development: report(rows.filter((s) => s.batch > 75 && s.batch <= 90)),
      final: report(test),
    },
    null,
    2,
  ),
);
