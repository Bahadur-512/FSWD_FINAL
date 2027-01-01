// Verifies two independent local stacks against the frozen v2 lab image.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const auth = JSON.parse(
  fs
    .readFileSync("evidence/exam/authorization.json", "utf8")
    .replace(/^\uFEFF/, ""),
);
const inspect = (id, format) =>
  execFileSync("docker", ["inspect", id, "--format", format], {
    encoding: "utf8",
  }).trim();
async function stack(name, port) {
  const images = ["east", "west"].map((role) =>
    inspect(name + "-" + role + "-1", "{{.Image}}"),
  );
  assert(images.every((x) => x === auth.image.split("@")[1]));
  const volume = inspect(
    name + "-db-1",
    '{{range .Mounts}}{{if eq .Type "volume"}}{{.Name}}{{end}}{{end}}',
  );
  assert(volume);
  const reads = [];
  for (let i = 0; i < 12; i++) {
    const response = await fetch("http://127.0.0.1:" + port + "/health");
    assert(response.ok);
    const data = await response.json();
    assert(data.ok && data.release === auth.source);
    reads.push(data.node);
  }
  assert.deepEqual([...new Set(reads)].sort(), ["east", "west"]);
  return { name, port, images, volume, reads };
}
async function main() {
  const staging = await stack(auth.staging, 18242),
    exam = await stack(auth.examination, 18243);
  assert.notEqual(staging.volume, exam.volume);
  const journal = (name) =>
    JSON.parse(fs.readFileSync("evidence/exam/" + name + ".json"));
  const decisions = (rows) =>
    rows.map(({ command: { key, ...cmd }, actor }) => ({ actor, ...cmd }));
  assert.deepEqual(
    decisions(journal("preflight241895")),
    decisions(journal("hearing")),
  );
  const replay = (name) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["scripts/replay.cjs", "evidence/exam/" + name + ".json"],
        { encoding: "utf8" },
      ),
    );
  const result = replay("hearing");
  assert.deepEqual(result, journal("replay"));
  const prior = replay("preflight241895");
  assert.deepEqual(result.finding, prior.finding);
  assert.equal(result.collectionRevision, prior.collectionRevision);
  assert.equal(result.modelRevision, prior.modelRevision);
  assert.equal(result.phase, "Published");
  assert.equal(result.version, 7);
  assert.equal(result.finding.total, 4);
  assert.equal(result.finding.verdict, "Affirmed");
  fs.writeFileSync(
    "evidence/exam/promotion.json",
    JSON.stringify(
      {
        checked: new Date(),
        staging,
        exam,
        decisionCount: result.version,
        verdict: result.finding.verdict,
      },
      null,
      2,
    ),
  );
  console.log(
    "Same lab digest, different volumes, two healthy replicas per stack and matching decisions",
  );
}
main();
