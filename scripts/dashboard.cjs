const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 1460, height: 1430 },
    });
    await p.goto("http://127.0.0.1:3100/login");
    await p.locator("input[name=user]").fill("admin");
    await p.locator("input[name=password]").fill(process.env.GRAFANA_PASSWORD);
    await p.locator("button[type=submit]").click();
    await p.waitForURL((url) => !url.pathname.includes("login"));
    await p.goto(
      "http://127.0.0.1:3100/d/palimpsest/network?from=now-5m&to=now&kiosk",
    );
    await p.getByText("Seconds at p95").first().waitFor();
    await p.waitForTimeout(4000);
    await p.screenshot({ path: "evidence/dashboard.png", fullPage: true });
  } finally {
    await browser.close();
  }
})();
