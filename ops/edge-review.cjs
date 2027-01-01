// Run from the repository root with an Ash service on 3219 and published folio appeal.
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
async function main() {
  const { createServer } = await import("vite");
  const ash = "http://127.0.0.1:3219",
    dir = fs.mkdtempSync(path.join(process.cwd(), "ledger-baseline-"));
  const files = ["index.html", "main.jsx", "style.css"],
    result = [];
  fs.mkdirSync("evidence/exam", { recursive: true });
  for (const f of files)
    fs.writeFileSync(
      path.join(dir, f),
      execFileSync("git", ["show", "444f6bd:web/" + f]),
    );
  const server = await createServer({
    root: dir,
    server: {
      host: "127.0.0.1",
      port: 18343,
      strictPort: true,
      proxy: { "/login": ash, "/api": ash },
    },
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: "msedge" });
    for (const version of ["baseline", "release"]) {
      const p = await browser.newPage({
        viewport: { width: 1366, height: 980 },
      });
      p.setDefaultTimeout(12000);
      const old = version === "baseline";
      await p.goto(
        (old ? "http://127.0.0.1:18343" : ash) + "/#/ledger?folio=appeal",
      );
      await p.locator("select").first().selectOption("examiner");
      await p.locator("input[type=password]").fill("examiner-local");
      const btn = (name) => p.getByRole("button", { name, exact: true });
      await btn("Sign in").click();
      if (old) {
        await p.locator("input[name=folio]").fill("appeal");
        await btn("Load").click();
      }
      await btn("v10").waitFor();
      const row = (n) => btn("v" + n).locator("..");
      const first = await row(7).innerText();
      assert.match(first, /record L3 no/);
      const cue = /superseded at v(\d+)/.exec(first);
      assert.equal(Boolean(cue), !old);
      let next = cue ? Number(cue[1]) : null;
      if (!next) {
        for (let n = 8; n <= 10; n++) {
          if (/revise L3 /.test(await row(n).innerText())) {
            next = n;
            break;
          }
        }
      }
      assert(next, "No matching L3 correction found");
      const revised = await row(next).innerText();
      assert.match(revised, /revise L3 yes/);
      assert.match(revised, /Second reading of the archived image/);
      await btn("v7").click();
      await p.getByText("Conflict", { exact: true }).waitFor();
      await row(next).scrollIntoViewIfNeeded();
      await p.screenshot({
        path: "evidence/exam/" + version + "-v7.png",
        fullPage: true,
      });
      await btn("v" + next).click();
      await p.getByText("Affirmed", { exact: true }).waitFor();
      await p.screenshot({
        path: "evidence/exam/" + version + "-v8.png",
        fullPage: true,
      });
      result.push({
        version,
        browser: "Edge " + browser.version(),
        first,
        explicitPointer: cue?.[0] || null,
        lookup: old
          ? "Inspect next command by sequence"
          : "Use indicated version",
        revised,
        verdictAt7: "Conflict",
        verdictAt8: "Affirmed",
      });
      await p.close();
    }
    fs.writeFileSync(
      "evidence/exam/edge.json",
      JSON.stringify(
        {
          method: "Automated UI comparison, no human participants",
          observed: new Date(),
          result,
        },
        null,
        2,
      ),
    );
    console.log(result);
  } finally {
    if (browser) await browser.close();
    await server.close();
    for (const f of files) fs.unlinkSync(path.join(dir, f));
    fs.rmdirSync(dir);
  }
}
main();
