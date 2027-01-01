const { opening, view, decide } = require("../dist/folio");
const events = JSON.parse(require("node:fs").readFileSync(process.argv[2]));
const at = Number(process.argv[3] ?? events.length);
if (!Number.isInteger(at) || at < 0 || at > events.length)
  throw Error("Unknown decision");
const first = events[0]?.snapshot;
let state = opening(first?.catalogue, first?.model);
for (const e of events.slice(0, at)) {
  if (e.version !== state.version + 1) throw Error("Unexpected order");
  state = decide(state, e.command, e.actor);
  if (
    e.folio !== events[0].folio ||
    e.key !== e.command.key ||
    !require("node:util").isDeepStrictEqual(state, e.snapshot)
  )
    throw Error("First divergence v" + e.version);
}
console.log(JSON.stringify(view(state, events[0]?.folio), null, 2));
