const { test } = require("node:test"),
  a = require("node:assert/strict");
const {
  engine,
  collection: c,
  validate,
  join,
  holds,
  analyse,
  recommend,
} = require("../dist/evidence");
const { opening, decide } = require("../dist/folio");
const { verify, tree } = require("../scripts/oracle.cjs");
const ash = require("../data/ash.json");
const r = (test, answer) => ({ test, answer });
test("unknown cannot join margin", () => a.equal(join("?", "$"), false));
test("before requires same row", () =>
  a.equal(
    holds([[{ id: "Q" }], [{ id: "N" }]], { kind: "before", a: "Q", b: "N" }),
    false,
  ));
test("physical vs text", () =>
  a.deepEqual([analyse([]).total, analyse([]).transcriptions], [32, 4]));
test("T4 alone leaves four of each", () =>
  a.equal(analyse([r("T4", "yes")]).pairs, 16));
test("Flood minimum", () =>
  a.deepEqual(analyse([r("T4", "yes"), r("T5", "no")]).proof.ids, [
    "T4",
    "T5",
  ]));
test("Ash inconsistency and repair", () => {
  const rs = [r("L1", "yes"), r("L2", "yes"), r("L3", "no")],
    f = engine(ash).analyse(rs);
  verify(ash, rs, f);
  a.equal(f.confidence, null);
  a.deepEqual(f.repair.ids, ["L1"]);
});
test("zero evidence needed when fixed", () => {
  const k = {
    ...c,
    allowance: 0,
    cards: [{ kind: "same", a: "Q", b: "N", box: "x", yes: true }],
  };
  a.deepEqual(engine(k).analyse([]).proof.ids, []);
});
test("invalid credits", () => a.throws(() => validate({ ...c, budget: 7 })));
test("duplicate strips", () =>
  a.throws(() =>
    validate({ ...c, fragments: c.fragments.map(() => c.fragments[0]) }),
  ));
test("optimal opening", () =>
  a.equal(recommend(opening()).choices[0].id, "T6"));
test("shared patch blocked after blank", () =>
  a(
    !recommend({ budget: 3, readings: [r("T4", "blank")] }).choices.some(
      (x) => x.id === "T2",
    ),
  ));
test("one blank only in plan", () =>
  a(
    recommend({ budget: 3, readings: [r("T4", "blank")] }).choices.every((t) =>
      t.branches.every((b) => b.answer !== "blank"),
    ),
  ));
test("settled stop", () =>
  a.equal(
    recommend({ budget: 1, readings: [r("T4", "yes"), r("T5", "no")] })
      .choices[0].id,
    "STOP",
  ));
test("wrong role", () =>
  a.throws(() =>
    decide(opening(), { action: "open", version: 0 }, "historian"),
  ));
test("wrong payload", () =>
  a.throws(() =>
    decide(opening(), { action: "open", version: 0, test: "T1" }, "curator"),
  ));
test("stale decision", () =>
  a.throws(() => decide(opening(), { action: "open", version: 1 }, "curator")));
for (const answer of ["blank", "yes"])
  test("invalid revision " + answer, () =>
    a.throws(() =>
      decide(
        { ...opening(), phase: "Study", readings: [r("T4", "yes")] },
        { version: 0, action: "revise", test: "T4", answer, reason: "read" },
        "examiner",
      ),
    ),
  );
test("independent Ash plan", () => {
  const v = engine(ash).recommend(opening(ash));
  for (const [id, w, m, k] of tree(ash).rows) {
    const x = v.choices.find((t) => t.id === id);
    a.equal(x.worst, w);
    a(Math.abs(x.mean - m) < 1e-9 && Math.abs(x.cost - k) < 1e-9);
  }
});
for (let seed = 17; seed <= 24; seed++)
  test("four columns seed " + seed, () => {
    let z = seed;
    const rand = () => (z = (z * 16807) % 2147483647) % 2 === 1;
    const k = {
      ...c,
      length: 4,
      fragments: c.fragments
        .filter((t) => "ABQWNIH".includes(t.id))
        .map((t) => ({
          ...t,
          slots: [["AB", "QW", "NI", "HG"].findIndex((v) => v.includes(t.id))],
          marks:
            t.id === "H" ? "?$" : t.id === "A" || t.id === "B" ? "^?" : "??",
          turn: rand(),
        })),
      cards: [{ kind: "before", a: "W", b: "N", yes: rand(), box: "a" }],
      tests: [],
      allowance: +rand(),
    };
    k.fragments.push({
      ...c.fragments.find((x) => x.id === "G"),
      slots: [3],
      marks: "?$",
    });
    verify(k, [], engine(k).analyse([]));
  });
