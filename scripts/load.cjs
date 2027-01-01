const fs = require("node:fs"),
  { execFileSync } = require("node:child_process"),
  { login, request } = require("./rehearsal.cjs");
const base = process.env.BASE_URL || "http://127.0.0.1:3000",
  mode = process.argv[2] || "healthy",
  run = mode + "-" + Date.now();
const docker = (...args) =>
  execFileSync("docker", ["compose", "-p", process.env.LAB_PROJECT, ...args], {
    stdio: "inherit",
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const token = await login("curator"),
    headers = {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    };
  const rows = [],
    timeline = {};
  async function op(i) {
    const write = i >= 0 && i % 10 === 0,
      id = write ? run + "-" + i : "hearing",
      key = "case-" + i;
    const start = performance.now(),
      time = new Date().toISOString();
    try {
      const r = await fetch(base + "/api/folio/" + id, {
        headers,
        method: write ? "POST" : "GET",
        body: write
          ? JSON.stringify({ key, action: "open", version: 0 })
          : undefined,
        signal: AbortSignal.timeout(5000),
      });
      await r.arrayBuffer();
      return {
        i,
        time,
        id,
        key,
        write,
        status: r.status,
        node: r.headers.get("x-node"),
        request: r.headers.get("x-request-id"),
        ms: performance.now() - start,
      };
    } catch (e) {
      return {
        i,
        time,
        id,
        key,
        write,
        status: 0,
        error: e.name,
        ms: performance.now() - start,
      };
    }
  }
  for (let i = 1; i <= 100; i++) await op(-i);
  let index = 0;
  async function batch(n) {
    await Promise.all(
      Array.from({ length: 20 }, async () => {
        while (index < n) rows.push(await op(index++));
      }),
    );
  }
  const t = performance.now();
  await batch(200);
  if (mode === "interrupted") {
    timeline.stop = new Date();
    docker("stop", "-t", "1", "west");
    try {
      await batch(1000);
      timeline.end = new Date();
      await sleep(21500);
      timeline.alert = (
        await (await fetch("http://127.0.0.1:9090/api/v1/alerts")).json()
      ).data.alerts;
    } finally {
      docker("start", "west");
      await sleep(5000);
      docker("exec", "-T", "edge", "nginx", "-s", "reload");
      timeline.restart = new Date();
      timeline.recovered = await Promise.all(
        Array.from({ length: 10 }, () => op(-1)),
      );
    }
  } else await batch(1000);
  const elapsed =
    mode === "interrupted"
      ? timeline.end.getTime() -
        new Date(rows.find((x) => x.i === 0).time).getTime()
      : performance.now() - t;
  const reads = rows
      .filter((x) => !x.write && x.status === 200)
      .map((x) => x.ms)
      .sort((a, b) => a - b),
    q = (p) => reads[Math.ceil(reads.length * p) - 1];
  const missing = [];
  for (const x of rows.filter((x) => x.write)) {
    const a = await request("api/folio/" + x.id + "/events", token);
    if (a.length !== 1 || a[0].key !== x.key) missing.push(x.i);
  }
  const summary = {
    run,
    elapsed,
    perSecond: 1e6 / elapsed,
    p50: q(0.5),
    p95: q(0.95),
    errors: rows.filter((x) => x.status !== (x.write ? 201 : 200)).length,
    timeouts: rows.filter((x) => x.error === "TimeoutError").length,
    nodes: rows.reduce((a, x) => ((a[x.node] = (a[x.node] || 0) + 1), a), {}),
    missing,
  };
  console.log(summary);
  fs.mkdirSync("evidence", { recursive: true });
  fs.writeFileSync(
    "evidence/" + mode + ".json",
    JSON.stringify({ summary, timeline, rows }, null, 2),
  );
}
main();
