export type Position = {
  pending?: string;
  budget: number;
  readings: Reading[];
};
export type Reading = { test: string; answer: string; revision: number };
import { readFileSync } from "node:fs";
type Strip = {
  id: string;
  words: string;
  slots: number[];
  marks: string;
  ink: number;
  fibres: number;
  level: number;
  turn: boolean;
};
type Fact = { kind: string; a: string; b: string };
type Probe = Fact & { id: string; cost: number; patches: string[] };
export type Collection = {
  name: string;
  length: number;
  budget: number;
  allowance: number;
  fragments: Strip[];
  cards: (Fact & { box: string; yes: boolean })[];
  tests: Probe[];
};
const load = (name: string) =>
  JSON.parse(readFileSync("data/" + name + ".json", "utf8"));
export const collection: Collection = load(process.env.COLLECTION || "flood");
export const model = load("model");
export function validate(c: Collection) {
  const ids = c.fragments.map((t) => t.id);
  const valid = (x: string) => typeof x === "string" && !!x.trim();
  const range = (x: number, max: number) =>
    Number.isFinite(x) && x >= 0 && x <= max;
  const int = (x: number, max: number) => Number.isInteger(x) && range(x, max);
  const unique = (a: string[]) =>
    a.every(valid) && new Set(a).size === a.length;
  if (
    !valid(c.name) ||
    !int(c.length, 7) ||
    c.length < 4 ||
    !int(c.budget, 6) ||
    !int(c.allowance, Number.MAX_SAFE_INTEGER) ||
    ids.length !== 2 * c.length ||
    !unique(ids) ||
    !["A", "B", "Q", "N", "W"].every((x) => ids.includes(x)) ||
    c.fragments.some(
      (t) =>
        !/^\w+$/.test(t.id) ||
        !valid(t.words) ||
        typeof t.turn !== "boolean" ||
        !valid(t.marks) ||
        t.marks.length !== 2 ||
        !t.slots.length ||
        !t.slots.every((x) => int(x, c.length - 1)) ||
        !range(t.ink, 100) ||
        !range(t.fibres, 100) ||
        !range(t.level, 25),
    ) ||
    c.tests.length > 10 ||
    c.cards.length > 12 ||
    !unique(c.tests.map((t) => t.id)) ||
    c.cards.some((t) => !valid(t.box) || typeof t.yes !== "boolean") ||
    c.tests.some(
      (t) =>
        t.id === "STOP" ||
        !int(t.cost, Number.MAX_SAFE_INTEGER) ||
        !t.cost ||
        !t.patches.length ||
        !unique(t.patches),
    ) ||
    [...c.cards, ...c.tests].some(
      (t) =>
        !ids.includes(t.a) ||
        !(
          ["upper", "turned"].includes(t.kind) ||
          (["same", "before"].includes(t.kind) && ids.includes(t.b))
        ),
    )
  )
    throw Error("Invalid catalogue");
}
export const revision = (x: unknown) =>
  require("node:crypto")
    .createHash("sha256")
    .update(JSON.stringify(x))
    .digest("hex")
    .slice(0, 16);
const engines = new Map<string, ReturnType<typeof build>>();
export function engine(c = collection, m = model) {
  const id = revision([c, m]);
  if (!engines.has(id)) engines.set(id, build(c, m));
  return engines.get(id)!;
}
function build(collection: Collection, model: any) {
  validate(collection);
  function probability(s: { ink: number; fibres: number; gap: number }) {
    const z = [1, s.ink / 100, s.fibres / 100, s.gap / 25].reduce(
      (n, x, i) => n + x * model.w[i],
      0,
    );
    return Math.min(1 - 1e-9, Math.max(1e-9, 1 / (1 + Math.exp(-z))));
  }
  type Tile = Strip & { reverse: boolean; left: string; right: string };
  type Rows = Tile[][];
  function holds(rows: Rows, rule: Fact) {
    const a = rows.findIndex((row) => row.some((t) => t.id === rule.a));
    const b = rows.findIndex((row) => row.some((t) => t.id === rule.b));
    switch (rule.kind) {
      case "upper":
        return a === 0;
      case "same":
        return a === b;
      case "turned":
        return rows[a].some((t) => t.id === rule.a && t.reverse);
      case "before":
        return (
          a === b &&
          rows.flat().findIndex((t) => t.id === rule.a) <
            rows.flat().findIndex((t) => t.id === rule.b)
        );
      default:
        return false;
    }
  }
  const join = (left: string, right: string) =>
    !/[\^$]/.test(left + right) &&
    (left === "?" || right === "?" || left === right);
  function edge(a: Tile, b: Tile) {
    const x = {
      ink: 100 - Math.abs(a.ink - b.ink),
      fibres: 100 - Math.abs(a.fibres - b.fibres),
      gap: Math.abs(a.level - b.level),
    };
    return { from: a.id, to: b.id, ...x, p: probability(x) };
  }
  function describe(rows: Rows) {
    const disagreements = collection.cards.filter(
      (c) => holds(rows, c) !== c.yes,
    );
    const rejected = [...new Set(disagreements.map((c) => c.box))];
    const boxes = Object.fromEntries(
      rejected.map((b) => [b, disagreements.filter((c) => c.box === b)]),
    );
    const seams = rows.flatMap((row) =>
      row.slice(1).map((b, i) => edge(row[i], b)),
    );
    const names = rows.map((row) =>
      row.map((t) => t.id + (t.reverse ? "-" : "+")),
    );
    const key = names.map((row) => row.join(".")).join("/");
    const score = seams.reduce((n, e) => n + Math.log(Math.max(e.p, 1e-9)), 0);
    const denied = holds(rows, { kind: "same", a: "Q", b: "N" });
    return {
      key,
      names,
      denied,
      rejected,
      boxes,
      score,
      seams,
      lines: rows.map((r) => r.map((t) => t.words).join(" ")),
      answers: Object.fromEntries(
        collection.tests.map((t) => [t.id, holds(rows, t) ? "yes" : "no"]),
      ),
    };
  }
  type World = ReturnType<typeof describe>;
  function enumerate() {
    const out: World[] = [];
    const size = collection.length;
    const used = new Set<string>(),
      rows: Rows = [[], []];
    function visit(n: number) {
      if (n === 2 * size) {
        const w = describe(rows);
        if (w.rejected.length <= collection.allowance) out.push(w);
        return;
      }
      const col = n % size,
        r = Math.floor(n / size),
        line = rows[r];
      for (const s of collection.fragments) {
        if (
          used.has(s.id) ||
          !s.slots.includes(col) ||
          (col === 0 && s.id !== (r === 0 ? "A" : "B"))
        )
          continue;
        for (const reverse of s.turn ? [false, true] : [false]) {
          const left = s.marks[reverse ? 1 : 0],
            right = s.marks[reverse ? 0 : 1];
          if (col && !join(line[col - 1].right, left)) continue;
          if ((!col && left !== "^") || (col === size - 1 && right !== "$"))
            continue;
          line.push({ ...s, reverse, left, right });
          used.add(s.id);
          visit(n + 1);
          used.delete(s.id);
          line.pop();
        }
      }
    }
    visit(0);
    return out.sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1));
  }
  const worlds = enumerate();
  function survivors(readings: Reading[]) {
    return worlds.filter((w) =>
      readings.every(
        (r) => r.answer === "blank" || w.answers[r.test] === r.answer,
      ),
    );
  }
  function inspect(key: string, readings: Reading[]) {
    return survivors(readings).find((w) => w.key === key) ?? null;
  }
  function counts(pool: World[]) {
    const negative = pool.filter((w) => w.denied).length;
    return {
      negative,
      positive: pool.length - negative,
      pairs: negative * (pool.length - negative),
    };
  }
  function analyse(readings: Reading[]) {
    const pool = survivors(readings);
    const { negative, positive, pairs } = counts(pool);
    const verdict = !pool.length
      ? "Conflict"
      : !negative
        ? "Affirmed"
        : !positive
          ? "Denied"
          : "Disputed";
    const sample = pool.slice(0, 12);
    const witnesses = [
      pool.find((w) => w.denied),
      pool.find((w) => !w.denied),
    ].filter((x): x is World => !!x);
    const changes =
      witnesses.length === 2
        ? witnesses[0].names.flatMap((row, i) =>
            row.flatMap((x, j) =>
              x === witnesses[1].names[i][j]
                ? []
                : [
                    (i ? "Dusk" : "Dawn") +
                      " " +
                      j +
                      " " +
                      x +
                      " vs " +
                      witnesses[1].names[i][j],
                  ],
            ),
          )
        : [];
    const deltas = new Map<string, number>();
    if (changes.length)
      witnesses.forEach((w, i) =>
        w.seams.forEach((e) => {
          const k = e.from + " to " + e.to;
          deltas.set(k, (deltas.get(k) || 0) + (i ? -1 : 1) * Math.log(e.p));
        }),
      );
    const active = readings
      .filter((r) => r.answer !== "blank")
      .sort((a, b) => (a.test < b.test ? -1 : 1));
    function minimum(repair: boolean) {
      let checked = 0;
      for (let size = 0; size <= active.length; size++) {
        function search(start: number, chosen: Reading[]): any {
          if (chosen.length === size) {
            checked++;
            const left = survivors(
              repair ? active.filter((r) => !chosen.includes(r)) : chosen,
            );
            if (
              repair
                ? left.length
                : verdict === "Conflict"
                  ? !left.length
                  : left.length &&
                    left.every((w) => w.denied === (verdict === "Denied"))
            )
              return { ids: chosen.map((r) => r.test), checked };
            return null;
          }
          for (let i = start; i < active.length; i++) {
            const hit = search(i + 1, [...chosen, active[i]]);
            if (hit) return hit;
          }
        }
        const hit = search(0, []);
        if (hit) return hit;
      }
      return { ids: null, checked };
    }
    const proof = pairs ? null : minimum(false),
      repair = pool.length ? null : minimum(true);
    const label =
      verdict +
      ". " +
      (pairs
        ? "Both readings survive: " + witnesses.map((w) => w.key).join(" and ")
        : "Evidence: " +
          (active
            .filter((r) => proof.ids?.includes(r.test))
            .map((r) => r.test + " " + r.answer)
            .join(", ") || "the opening catalogue alone")) +
      ". " +
      (!pool.length
        ? "No placement fits all readings. "
        : pairs
          ? "The word 'not' can qualify either subject. "
          : negative
            ? "The queen's sentence denies the order. "
            : "The queen's sentence affirms the order. ") +
      "The depositions cannot establish what the queen actually did.";

    const weights = pool.map((w) => Math.exp(w.score - (pool[0]?.score || 0)));
    const mass = weights.reduce((a, b) => a + b, 0);
    return {
      verdict,
      label,
      proof,
      repair,
      witnesses,
      changes,
      deltas: [...deltas]
        .filter((x) => x[1])
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])),
      transcriptions: new Set(pool.map((w) => JSON.stringify(w.lines))).size,
      constant: {
        confidence: pool.length ? negative / pool.length : null,
        top: pool
          .map((w) => w.key)
          .sort()
          .slice(0, 5),
        score: pool.length
          ? 2 * (collection.length - 1) * Math.log(model.constant)
          : null,
      },
      negative,
      positive,
      pairs,
      total: pool.length,
      confidence: mass
        ? weights.filter((_, i) => pool[i].denied).reduce((a, b) => a + b, 0) /
          mass
        : null,
      candidates: sample.map(({ key, score, denied, lines }) => ({
        key,
        score,
        denied,
        lines,
      })),
      contrast: pool.find((w) => w.denied !== pool[0].denied)?.key,
    };
  }
  function remaining(s: Position) {
    const used = collection.tests.filter(
      (t) => s.readings.some((r) => r.test === t.id) || s.pending === t.id,
    );
    const patches = used.flatMap((t) => t.patches);
    return collection.tests.filter(
      (t) =>
        t.cost <= s.budget &&
        !s.readings.some((r) => r.test === t.id) &&
        !t.patches.some((p) => patches.includes(p)),
    );
  }
  function recommend(s: Position, cheap = false) {
    const start = performance.now();
    const cache = new Map<string, any>();
    function solve(
      pool: World[],
      tests: Probe[],
      budget: number,
      blank: boolean,
      yes: number,
      no: number,
    ): any {
      const key = [
        yes,
        no,
        budget,
        +blank,
        tests.reduce((m, t) => m | (1 << collection.tests.indexOf(t)), 0),
      ].join("/");
      if (cache.has(key)) return cache.get(key);
      const { pairs } = counts(pool);
      const choices: any[] = [
        { id: "STOP", worst: pairs, mean: pairs, cost: 0, branches: [] },
      ];
      if (pairs)
        for (const t of tests) {
          if (t.cost > budget) continue;
          const rest = tests.filter(
            (u) => !u.patches.some((p) => t.patches.includes(p)),
          );
          const branches: any[] = [];
          let cost = t.cost,
            mean = 0,
            worst = 0;
          for (const answer of blank ? ["yes", "no", "blank"] : ["yes", "no"]) {
            const next =
              answer === "blank"
                ? pool
                : pool.filter((w) => w.answers[t.id] === answer);
            if (!next.length) continue;
            const bit = 1 << collection.tests.indexOf(t);
            const p =
              answer === "blank"
                ? 0.2
                : ((blank ? 0.8 : 1) * next.length) / pool.length;
            const best = solve(
              next,
              rest,
              budget - t.cost,
              blank && answer !== "blank",
              yes | (answer === "yes" ? bit : 0),
              no | (answer === "no" ? bit : 0),
            )[0];
            cost += p * best.cost;
            mean += p * best.mean;
            worst = Math.max(worst, best.worst);
            branches.push({
              answer,
              p,
              size: next.length,
              budget: budget - t.cost,
              pairs: best.worst,
              next: best,
            });
          }
          choices.push({
            id: t.id,
            worst,
            mean,
            cost,
            branches,
            price: t.cost,
          });
        }
      const cmp = (n: number) => (Math.abs(n) <= 1e-9 ? 0 : n);
      choices.sort(
        (a, b) =>
          (cheap
            ? (a.price ?? Infinity) - (b.price ?? Infinity)
            : a.worst - b.worst ||
              cmp(a.mean - b.mean) ||
              cmp(a.cost - b.cost)) ||
          (a.id === "STOP" ? -1 : b.id === "STOP" ? 1 : a.id < b.id ? -1 : 1),
      );
      cache.set(key, choices);
      return choices;
    }
    const pool = survivors(s.readings);
    const choices =
      pool.length && !s.pending
        ? solve(
            pool,
            remaining(s),
            s.budget,
            !s.readings.some((r) => r.answer === "blank"),
            0,
            0,
          )
        : [];
    return { choices, states: cache.size, ms: performance.now() - start };
  }
  return { analyse, inspect, recommend, remaining, holds, join, probability };
}
export const {
  analyse,
  inspect,
  recommend,
  remaining,
  holds,
  join,
  probability,
} = engine();
