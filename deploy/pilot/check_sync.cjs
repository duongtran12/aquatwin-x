const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { randomUUID } = require("node:crypto");
const vh=process.env.VH_LOCAL==="1";
const keys=JSON.parse(readFileSync((vh?"web":"qa")+"/test-users/private.json","utf8"));
const creds=vh?{lead:keys["truong-ca"],ks:keys["ky-su"],lan:keys["to-02"],bao:keys["to-03"],view:keys.xem}:keys;
const root=vh?"http://127.0.0.1:8137":"http://localhost:8027";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.LT_CHROME,
  });
  try {
    const pages = await Promise.all(
      ["lead", "ks", "lan", "bao", "view"].map(async (name) => {
        const page = await browser.newPage();
        const r = await page.request.get(root + "/api/session", {
          headers: { Authorization: "Bearer " + creds[name] },
        });
        if (!r.ok()) throw Error("login");
        await page.goto(root);
        await page.waitForSelector(".ops:not(.signin)");
        await page.evaluate(() => {
          window.changes = 0;
          window.addEventListener("at-refresh", () => window.changes++);
        });
        return page;
      }),
    );
    await new Promise((r) => setTimeout(r, 2200));
    let latency = [];
    for (let i = 0; i < 30; i++) {
      const counters = await Promise.all(
        pages.map((page) => page.evaluate(() => window.changes)),
      );
      const t = Date.now();
      const res = await pages[1].request.post(root + "/api/cases", {
        data: {
          type: "maintenance",
          request_id: randomUUID(),
          pipe_id: "p123",
        },
      });
      if (!res.ok()) throw Error("create " + res.status());
      await Promise.all(
        pages.map((page, j) =>
          page.waitForFunction((count) => window.changes > count, counters[j], {
            timeout: 7500,
          }),
        ),
      );
      latency.push(Date.now() - t);
    }
    latency.sort((a, b) => a - b);
    console.log(
      "5 isolated Edge sessions, 30 writes, SSE refresh p95 ms",
      latency[28],
      "max",
      latency[29],
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
