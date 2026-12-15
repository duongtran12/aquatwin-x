const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { LT_SITE, LT_KEYS, LT_OUT, LT_CHROME } = process.env;
const token = JSON.parse(fs.readFileSync(LT_KEYS)).engineer;
fs.mkdirSync(LT_OUT, { recursive: true });
async function test(browser) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (error) => {
    console.error(error.message);
    errors.push(error.message);
  });
  page.setDefaultTimeout(8000);
  await page.addInitScript((key) => sessionStorage.setItem("lt-access", key), token);
  await page.goto(LT_SITE + "/?page=guide");
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await page.screenshot({ path: LT_OUT + "/" + name + ".png", fullPage: true });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  };
  const visible = (selector) => page.locator(selector).first().waitFor();
  await visible(".mh-water");
  await shot("start");
  await click("Cách A");
  await page.getByText("n159 · Mất nước").first().waitFor();
  await click("Cấp ngược");
  await visible(".mh-water");
  await shot("reject");
  await click("So sánh A/B");
  await page.getByText("120 → 0 phút").waitFor();
  await shot("compare");
  const b = page.locator(".mh-pins select").last();
  const initial = await b.inputValue();
  const alt = await b
    .locator("option")
    .filter({ hasText: /^p570 ·/ })
    .getAttribute("value");
  await b.selectOption(alt);
  await page.getByText("120 → 0 phút").waitFor();
  await page.locator(".mh-ask summary").click();
  await click("So sánh A và B");
  await page
    .locator(".mh-answer")
    .getByText(/B · 3 thao tác/)
    .waitFor();
  await b.selectOption(initial);
  assert.equal(await page.locator(".mh-answer").count(), 0);
  await page.getByText("120 → 0 phút").waitFor();
  await click("Cách B");
  await click("3D");
  await visible(".mh-model canvas");
  await page.waitForFunction(() => document.querySelector(".mh-model canvas")?.width > 350);
  await shot("model");
  await click("Toàn mạng");
  await visible(".network-link");
  await page.locator(".mh-bar").getByRole("button", { name: "2D", exact: true }).click();
  await click("Mạng mở sẵn");
  await visible(".mh-water");
  await click("Cô lập");
  await visible(".mh-water");
  await shot("standard");
  await click("Từ cảnh báo đến chốt ca");
  await visible(".mh-alarm");
  await visible(".mh-signal");
  await shot("alarm");
  assert(!(await page.locator(".mh-guide").innerText()).includes("p257"));
  await click("Trước khi sửa");
  await visible(".mh-spray");
  await shot("leak");
  await click("3D");
  await visible(".mh-model canvas");
  await shot("leak-3d");
  await click("Cô lập");
  await page.getByText(/742 .*5 /).waitFor();
  await click("Giao việc");
  await shot("dispatch");
  await click("Đo 04:02");
  assert(!(await page.locator(".mh-meter").innerText()).includes("17 m"));
  await shot("low");
  await click("Đo 04:05");
  await page.getByText(/17 m/).waitFor();
  await click("Chốt ca");
  await page.getByText(/6 \/ 6/).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("Giữ nước khi sửa ống");
  await click("So sánh A/B");
  await page.getByText("120 → 0 phút").waitFor();
  await shot("mobile");
  await page.locator(".head select").selectOption("en");
  await shot("mobile-en");
  assert.deepEqual(errors, []);
  console.log("PASS", LT_SITE);
}
(async () => {
  const browser = await chromium.launch({
    executablePath: LT_CHROME,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await test(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
