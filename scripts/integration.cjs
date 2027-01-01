const { login } = require("./rehearsal.cjs"),
  { test } = require("node:test"),
  a = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:3000",
  id = "test-" + Date.now();
async function api(token, body, path = id) {
  const r = await fetch(base + "/api/folio/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  const data = await r.json();
  return {
    data,
    status: r.status,
    node: r.headers.get("x-node"),
    request: r.headers.get("x-request-id"),
  };
}
async function main() {
  const c = await login("curator"),
    e = await login("examiner");
  const open = { key: "one", version: 0, action: "open" };
  for (const [name, token, cmd, status] of [
    ["invalid token", "invalid", open, 401],
    ["role", e, open, 403],
    ["payload", c, { ...open, test: "T4" }, 400],
    ["extra", c, { ...open, x: 1 }, 400],
    ["stale", c, { ...open, version: 8 }, 409],
  ])
    await test(name, async () =>
      a.equal((await api(token, cmd)).status, status),
    );
  await test("failed mutations leave empty journal", async () =>
    a.equal((await api(c, null, id + "/events")).data.length, 0));
  await test("race on absent row", async () =>
    a.deepEqual(
      (await Promise.all([api(c, open), api(c, { ...open, key: "two" })]))
        .map((x) => x.status)
        .sort(),
      [201, 409],
    ));
  const winner = (await api(c, null, id + "/events")).data[0].command;
  const cmd = { key: "three", action: "authorise", test: "T4", version: 1 };
  await test("warm then commit", async () => {
    for (let i = 0; i < 2; i++) {
      let t = performance.now(),
        x = await api(c);
      console.log("read", x.node, x.data.version, performance.now() - t);
      a.equal(x.data.version, 1);
    }
    a.equal((await api(c, cmd)).data.version, 2);
    let x = await api(c);
    console.log("after commit", x.node, x.data.version);
    a.equal(x.data.version, 2);
  });
  await test("same key original response", async () =>
    a.equal((await api(c, winner)).data.version, 1));
  await test("test payload collision", async () =>
    a.equal((await api(c, { ...cmd, test: "T5" })).status, 409));
  await test("future cut", async () =>
    a.equal((await api(c, null, id + "?at=3")).status, 400));
  await test("version zero", async () =>
    a.equal((await api(c, null, id + "?at=0")).data.phase, "Sealed"));
  await test("wrong pending", async () =>
    a.equal(
      (
        await api(e, {
          version: 2,
          key: "bad",
          action: "record",
          test: "T5",
          answer: "yes",
        })
      ).status,
      400,
    ));
  await test("two servers same publication", async () => {
    let nodes = new Set();
    for (let i = 0; i < 12; i++) {
      const x = await api(c, null, "hearing?at=7");
      nodes.add(x.node);
      a.equal(x.data.phase, "Published");
      a.equal(x.data.finding.verdict, "Affirmed");
      const w = x.data.finding.witnesses[0];
      a.equal(
        require("../dist/evidence").probability(w.seams[0]),
        w.seams[0].p,
      );
    }
    console.log("verified", Array.from(nodes));
    a.equal(nodes.size, 2);
  });
  await test("published stays immutable", async () =>
    a.equal((await api(c, { ...open, version: 7 }, "hearing")).status, 409));
}
main();
