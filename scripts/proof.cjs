const { engine } = require("../dist/evidence"),
  { view, opening } = require("../dist/folio"),
  { tree, verify } = require("./oracle.cjs"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
for (const id of ["hearing", "appeal"]) {
  const events = JSON.parse(fs.readFileSync("exports/" + id + ".json"));
  const c = events[0].snapshot.catalogue,
    a = engine(c),
    all = {};
  for (const e of events) {
    const s = view(e.snapshot, id);
    verify(c, s.readings, s.finding);
    all[e.version] = { ...s, plan: a.recommend(s) };
  }
  const cheap = a.recommend(opening(c), true).choices[0];
  const independent = tree(c);
  for (const [id, w, m, cost] of independent.rows) {
    const v = all[1].plan.choices.find((t) => t.id === id);
    assert.equal(v.worst, w);
    assert(Math.abs(v.mean - m) < 1e-9 && Math.abs(v.cost - cost) < 1e-9);
  }
  const blanks =
    id === "hearing"
      ? ["T4", "T5"].map((test) => {
          const r = structuredClone(events[4].snapshot);
          r.readings.find((t) => t.test === test).answer = "blank";
          return view(r, id);
        })
      : [];
  fs.writeFileSync(
    "evidence/" + id + "-analysis.json",
    JSON.stringify({ all, cheap, independent, blanks }, null, 2),
  );
  console.log(
    id,
    independent,
    all[1].plan.ms,
    all[1].plan.states,
    blanks.map((s) => [s.finding.total, s.finding.verdict]),
  );
}
