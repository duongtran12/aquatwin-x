// Run only on the isolated authenticated exercise deployment.
const { chromium } = require("playwright");
const fs = require("fs");
const assert = require("node:assert/strict");
const { LT_SITE, LT_API, LT_KEYS, LT_CHROME, LT_OUT } = process.env;
const auth = JSON.parse(fs.readFileSync(LT_KEYS));
const dir = LT_OUT + "/walkthrough";
fs.mkdirSync(dir, { recursive: true });
const evidence = {};
async function suite(browser) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((k) => sessionStorage.setItem("lt-access", k), auth.engineer);
  await p.goto(LT_SITE + "?page=guide");
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = async (name) => button(name).click();
  const shot = (name) => p.screenshot({ path: dir + "/" + name + ".png", fullPage: true });
  await click("So sánh A/B");
  await p.getByText("120 → 0 phút").waitFor();
  await p.locator(".mh-ask summary").click();
  await click("Vì sao thêm hai thao tác?");
  await p.locator(".mh-answer").waitFor();
  assert((await p.locator(".mh-answer").innerText()).includes("120 phút"));
  await shot("why");
  await p.locator(".mh-answer button").last().click();
  await p
    .locator(".mh-evidence")
    .getByText(/V_p84_START/)
    .waitFor();
  await click("Trước khi sửa");
  await p.locator(".mh-water").waitFor();
  const samples = await p.evaluate(async () => {
    const ms = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      const ready = new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (
            document.querySelector(".mh-water") &&
            document.querySelector(".mh-caption").innerText.includes(i % 2 ? "01:55" : "02:00")
          ) {
            observer.disconnect();
            requestAnimationFrame(() => resolve(performance.now() - start));
          }
        });
        observer.observe(document.querySelector(".mh-guide"), { childList: true, subtree: true });
      });
      document.querySelectorAll(".mh-steps button")[i % 2 ? 0 : 1].click();
      ms.push(await ready);
    }
    return ms;
  });
  evidence.samples_ms = samples;
  evidence.p95 = samples.slice().sort((a, b) => a - b)[28];
  await click("Cách B");
  evidence.openClose = [];
  for (let i = 0; i < 20; i++) {
    await click("3D");
    await p.locator(".mh-model canvas").waitFor();
    await click("2D");
    await p.locator(".mh-water").waitFor();
    evidence.openClose.push(await p.evaluate(() => performance.memory?.usedJSHeapSize));
  }
  await click("3D");
  await p.locator(".mh-model canvas").waitFor();
  evidence.fps = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const t = performance.now();
        let count = 0;
        function loop() {
          count++;
          const elapsed = performance.now() - t;
          if (elapsed > 2000) resolve(Math.round((count * 1000) / elapsed));
          else requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }),
  );
  await shot("3d");
  await p
    .locator(".mh-model canvas")
    .evaluate((canvas) =>
      canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
    );
  await p.locator(".mh-water").waitFor();
  assert((await p.locator(".mh-caption").innerText()).includes("02:00"));
  await shot("fallback");
  await click("Tạo bản thực hành");
  await p.getByLabel("Mã ống", { exact: true }).waitFor();
  await p.locator("nav").getByText("Hồ sơ", { exact: true }).click();
  await click("Tổng kết");
  await p.locator(".mh-counters").getByText("600", { exact: true }).waitFor();
  await shot("summary");
  for (const kind of ["PDF", "CSV"]) {
    const [download] = await Promise.all([p.waitForEvent("download"), click(kind)]);
    await download.saveAs(dir + "/summary." + kind.toLowerCase());
  }
  const csv = fs.readFileSync(dir + "/summary.csv", "utf8");
  assert(!csv.includes("[object Object]") && csv.includes('"600","5/6","n350"'));
  assert.equal(
    fs
      .readFileSync(dir + "/summary.pdf")
      .subarray(0, 5)
      .toString(),
    "%PDF-",
  );
  await p.getByRole("button", { name: /04:02 · n350/ }).click();
  await p.locator(".mh-meter").waitFor();
  assert(!(await p.locator(".mh-meter").innerText()).includes("17 m"));
  await click("← Về tổng kết");
  await p.getByText("600", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS", evidence.p95, evidence.fps);
}
(async () => {
  const b = await chromium.launch({
    executablePath: LT_CHROME,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await suite(b);
  } finally {
    fs.writeFileSync(dir + "/performance.json", JSON.stringify(evidence, null, 2));
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
