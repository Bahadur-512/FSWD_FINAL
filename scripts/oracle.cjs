// Independent row generator. Generate legal rows separately and pair disjoint sets.
const assert = require("node:assert/strict");
function enumerate(c) {
  function lines(id, row = []) {
    const i = row.length;
    if (i === c.length) return [row];
    const out = [];
    for (const f of c.fragments) {
      if (
        !f.slots.includes(i) ||
        (!i && f.id !== id) ||
        row.some((x) => x.id === f.id)
      )
        continue;
      for (const flip of f.turn ? [true, false] : [false]) {
        const [l, r] = flip ? [...f.marks].reverse() : f.marks;
        if (
          (!i ? l !== "^" : "^$".includes(l)) ||
          (i === c.length - 1 ? r !== "$" : "^$".includes(r))
        )
          continue;
        if (i && l !== "?" && row.at(-1).r !== "?" && row.at(-1).r !== l)
          continue;
        out.push(...lines(id, row.concat({ id: f.id, flip, r })));
      }
    }
    return out;
  }
  const down = lines("B"),
    out = [];
  for (const dawn of lines("A"))
    for (const dusk of down) {
      const loc = new Map();
      [dawn, dusk].forEach((row, y) =>
        row.forEach(({ id, flip }, x) => loc.set(id, { x, y, flip })),
      );
      if (loc.size !== c.fragments.length) continue;
      function claim({ a, b, kind }) {
        const u = loc.get(a),
          v = loc.get(b);
        if (kind === "upper") return !u.y;
        if (kind === "turned") return u.flip;
        return u.y === v.y && (kind === "same" || u.x < v.x);
      }
      if (
        new Set(c.cards.filter((t) => claim(t) !== t.yes).map((t) => t.box))
          .size > c.allowance
      )
        continue;
      out.push({
        negative: loc.get("Q").y === loc.get("N").y,
        answers: Object.fromEntries(
          c.tests.map((t) => [t.id, claim(t) ? "yes" : "no"]),
        ),
        key: [dawn, dusk]
          .map((row) => row.map((x) => x.id + (x.flip ? "-" : "+")).join("."))
          .join("/"),
      });
    }
  return out;
}
function verify(c, readings, f) {
  const all = enumerate(c),
    r = readings
      .filter((x) => x.answer !== "blank")
      .sort((a, b) => (a.test < b.test ? -1 : 1));
  const filter = (a) =>
    all.filter((w) => a.every((x) => w.answers[x.test] === x.answer));
  const pool = filter(r),
    denied = pool.filter((x) => x.negative).length;
  assert.equal(f.total, pool.length);
  assert.equal(f.negative, denied);
  for (const w of f.witnesses)
    assert(pool.some((x) => x.key === w.key && x.negative === w.denied));
  const subsets = r.reduce(
    (sets, t) => sets.concat(sets.map((a) => a.concat(t))),
    [[]],
  );
  const ids = (a) => a?.map((t) => t.test) ?? null;
  subsets.sort(
    (a, b) =>
      a.length - b.length ||
      (ids(a).find((x, i) => x !== ids(b)[i]) <
      ids(b).find((x, i) => x !== ids(a)[i])
        ? -1
        : 1),
  );
  const goal = (p) =>
    !p.length
      ? "Conflict"
      : p.every((x) => x.negative)
        ? "Denied"
        : p.some((x) => x.negative)
          ? "Disputed"
          : "Affirmed";
  assert.equal(f.verdict, goal(pool));
  if (f.verdict !== "Disputed")
    assert.deepEqual(
      f.proof.ids,
      ids(subsets.find((a) => goal(filter(a)) === goal(pool))),
    );
  if (!pool.length)
    assert.deepEqual(
      f.repair.ids,
      ids(subsets.find((a) => filter(r.filter((t) => !a.includes(t))).length)),
    );
  return pool;
}
function tree(c) {
  let calls = 0;
  function walk(a, used, money, blank) {
    calls++;
    const d = a.reduce((n, t) => n + Number(t.negative), 0),
      n = d * (a.length - d);
    const result = [["STOP", n, n, 0]];
    if (n)
      for (const t of c.tests) {
        if (t.cost > money || t.patches.some((x) => used.includes(x))) continue;
        const children = [];
        for (const k of ["blank", "yes", "no"]) {
          if (!blank && k === "blank") continue;
          const set =
            k === "blank" ? a : a.filter((x) => x.answers[t.id] === k);
          if (!set.length) continue;
          children.push([
            k === "blank" ? 0.2 : (set.length / a.length) * (blank ? 0.8 : 1),
            ...walk(
              set,
              used.concat(t.patches),
              money - t.cost,
              blank && k !== "blank",
            )[0],
          ]);
        }
        const expected = (i) =>
          children.reduce((sum, row) => sum + row[0] * row[i], 0);
        result.push([
          t.id,
          Math.max(...children.map((x) => x[2])),
          expected(3),
          t.cost + expected(4),
        ]);
      }
    return result.sort(
      (a, b) =>
        a[1] - b[1] ||
        Math.round((a[2] - b[2]) * 1e9) ||
        Math.round((a[3] - b[3]) * 1e9) ||
        (a[0] < b[0] ? -1 : 1),
    );
  }
  const start = performance.now(),
    rows = walk(enumerate(c), [], c.budget, true);
  return { rows, calls, ms: performance.now() - start };
}
module.exports = { enumerate, tree, verify };
if (require.main === module) {
  const s = JSON.parse(require("node:fs").readFileSync(process.argv[2]));
  console.log(
    "Verified",
    verify(s.catalogue, s.readings, s.finding).length,
    "admissible worlds",
  );
}
