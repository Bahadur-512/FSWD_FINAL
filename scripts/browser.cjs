const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:3000",
  id = "desk-" + Date.now();
async function main() {
  const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  try {
    async function desk(role, w, path, host = base) {
      const p = await b.newPage({
        viewport: { width: w, height: w === 390 ? 844 : 980 },
      });
      p.setDefaultTimeout(8000);
      p.on("pageerror", (e) => console.log(e.message));
      await p.goto(host + "/#/" + path);
      await p.locator("select").first().selectOption(role);
      await p
        .locator("input[type=password]")
        .fill(
          host === base
            ? process.env[role.toUpperCase() + "_PASSWORD"] || role + "-local"
            : role + "-local",
        );
      await p.getByText("Sign in").click();
      await p.locator(".metrics").waitFor();
      return p;
    }
    const click = (p, x) =>
      p.getByRole("button", { name: x, exact: true }).click();
    const shot = async (p, x) => {
      await p.waitForTimeout(400);
      await p.screenshot({ path: "evidence/" + x + ".png", fullPage: true });
    };
    const lab = "lab?folio=" + id;
    const c = await desk("curator", 1366, lab);
    await click(c, "Open collection");
    await c.getByText(/Preferred/).waitFor();
    await c.locator("summary").first().click();
    await shot(c, "plan");
    await click(c, "Use T4");
    await c.getByText(/Pending .*T4/).waitFor();
    console.log("PASS curator open and authorise");
    const e = await desk("examiner", 390, lab);
    await shot(e, "phone");
    assert(await e.evaluate(() => document.documentElement.scrollWidth <= 390));
    await click(e, "Record yes");
    await e.getByText(/Study .*v3/).waitFor();
    console.log("PASS mobile examiner recorded T4");
    await c.reload();
    await click(c, "Submit for review");
    await c.getByText(/Review .*v4/).waitFor();
    const h = await desk("historian", 1366, lab);
    await click(h, "Publish finding");
    await h.getByText(/Published .*v5/).waitFor();
    console.log("PASS historian publication");
    await h.goto(base + "/#/?folio=hearing&at=3");
    await h.getByText(/Historical/).waitFor();
    await click(h, "Verify strips");
    await h.getByText("Admitted", { exact: true }).waitFor();
    await shot(h, "desk");
    await click(h, "Sign out");
    await h.getByText("Sign in").waitFor();
    console.log("PASS historical strips, check and logout");
    if (process.env.ASH_URL) {
      const a = await desk(
        "examiner",
        1366,
        "ledger?folio=appeal&at=7",
        process.env.ASH_URL,
      );
      await a.getByText("Conflict", { exact: true }).waitFor();
      await shot(a, "conflict");
      await click(a, "v8");
      await a.getByText("Affirmed", { exact: true }).waitFor();
      await shot(a, "corrected");
      console.log("PASS locate superseded transcript");
    }
  } finally {
    await b.close();
  }
}
main();
