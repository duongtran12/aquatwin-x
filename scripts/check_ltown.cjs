// Run from the repository root with Playwright available in NODE_PATH.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const site = process.env.LT_SITE || "http://127.0.0.1:5181/";
const api = process.env.LT_API || "http://127.0.0.1:8011/api/";
const out = path.resolve(
  "data/processed/ltown",
  "run-" + new Date().toISOString().replace(/[:.]/g, "-"),
);
fs.mkdirSync(out, { recursive: true });
console.log(out);
const url = (s) => path.join(out, s);
const save = (name, obj) => fs.writeFileSync(url(name + ".json"), JSON.stringify(obj, null, 2));
async function read(route) {
  const response = await fetch(api + route);
  assert.equal(response.status, 200, route);
  return response.json();
}

async function run(browser) {
  const size = { width: 1366, height: 768 };
  const ctx = await browser.newContext({
    viewport: size,
    locale: "vi-VN",
    recordVideo: { dir: out, size },
  });
  const p = await ctx.newPage(),
    video = p.video();
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const label = (name) => p.getByLabel(name, { exact: true });
  const tid = (k) => p.getByTestId(k);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const shot = async (name) => {
    await p.waitForTimeout(450);
    return p.screenshot({ path: url(name + ".png"), fullPage: true });
  };
  const report = { site, api, started: new Date().toISOString(), cases: [], controls: {} };
  const slides = [];
  async function slide(name, text) {
    const img = await shot("lt09-" + name);
    slides.push(
      "<section><h2>" +
        text +
        '</h2><img alt="' +
        name +
        '" src="data:image/png;base64,' +
        img.toString("base64") +
        '"></section>',
    );
    await p.waitForTimeout(850);
  }
  async function waitTime(time) {
    await p.waitForFunction(
      (t) => document.querySelector('[data-testid="time"]')?.innerText === t,
      time,
    );
  }
  const current = () => new URL(p.url()).searchParams.get("case");
  async function simulate(type) {
    const leak = type === "leak";
    const key = current();
    await slide(type + "-valves", leak ? "Ca rò · van cô lập" : "Bảo trì · van cô lập");
    const start = performance.now();
    await click("Chạy mô phỏng WNTR");
    await tid("time").waitFor({ timeout: 120000 });
    const elapsed = (performance.now() - start) / 1000;
    const c = await read("cases/" + key);
    assert.equal(c.type, type);
    assert.equal(c.network_id, "l-town-24h");
    assert.equal(c.pipe_id, leak ? "p257" : "p123");
    if (!leak) {
      assert.deepEqual(c.leaks, []);
      assert.equal(c.alert, null);
    }
    const route = "plans/" + c.plan_id + "/impact";
    const summary = await read(route);
    assert.equal(summary.runtime.effective_mode, "real");
    assert.equal(summary.runtime.synthetic_data, false);
    assert.equal(summary.runtime.wntr_available, true);
    assert.equal(summary.warnings.length, 0);
    assert.deepEqual(summary.phases, leak ? ["baseline", "failure", "plan"] : ["baseline", "plan"]);
    if (leak) {
      assert.equal(summary.replay.matched, true);
      assert.equal(summary.replay.steps, 24);
      assert.equal(summary.replay.channels, 36);
      assert.equal(ready.model_version, c.alert.model_version);
    }
    const frames = {};
    for (const [name, text, seconds, action] of [
      ["before", "01:55", 6900, "Trước"],
      ["during", "02:00", 7200, "Đóng van"],
      ["after", "04:00", 14400, "Mở lại"],
    ]) {
      await click(action + " · " + text);
      await waitTime(text);
      const f = await read(route + "?seconds=" + seconds);
      frames[name] = f;
      for (const s of ["ok", "weak", "short", "out", "unknown", "monitor"])
        assert.equal(Number(await tid(s).innerText()), f.counts[s] || 0, s);
      assert.equal(f.counts.out || 0, leak && name === "during" ? 5 : 0);
      assert.equal(f.counts.ok, leak && name === "during" ? 742 : 747);
      assert.ok(Object.values(f.valve_closed).every((val) => val === (name === "during")));
      if (leak) {
        if (name === "before") {
          const geometry = await read(route + "?phase=geometry&seconds=0");
          const { diameter } = geometry.links.find((link) => link.id === c.pipe_id);
          const readings = await p.locator(".inspection .reading").allInnerTexts();
          assert.equal(readings.length, 2);
          for (const [i, id] of ["p257", "p257_LEAK_SEGMENT"].entries()) {
            const q = f.flow_m3_s[id];
            const ends = i ? ["Điểm rò", "n351"] : ["n350", "Điểm rò"];
            if (q < 0) ends.reverse();
            assert.ok(readings[i].includes(ends.join(" → ")));
            assert.ok(readings[i].includes((1000 * Math.abs(q)).toFixed(3) + " L/s"));
            const velocity = (4 * Math.abs(q)) / (Math.PI * diameter ** 2);
            assert.ok(readings[i].includes(velocity.toFixed(3) + " m/s"));
          }
        } else if (name === "during") {
          assert.equal(await p.locator('[data-pipe="p257"] .current').count(), 0);
        }
        for (const id of ["n350", "n1"]) {
          await label("Chọn nút").fill(id);
          await label("Chọn nút").press("Enter");
          const expected = name === "during" ? "out" : "ok";
          assert.equal(f.nodes[id].status, expected);
          assert.equal(
            await tid("node-status").innerText(),
            expected === "out" ? "Mất nước" : "Đủ nước",
          );
          assert.ok(f.nodes[id].requested_m3_s > 0);
        }
        assert.equal(f.leak_m3_s > 1e-9, name === "before");
      }
      await slide(
        type + "-" + name,
        c.pipe_id + " · " + text + " · " + (f.counts.out || 0) + " nút mất nước",
      );
    }
    await p.reload();
    await waitTime("02:00");
    assert.equal(current(), key);
    await label("Language / Ngôn ngữ").selectOption("en");
    assert.equal(current(), key);
    await p.getByText("Node details", { exact: false }).first().waitFor();
    await label("Language / Ngôn ngữ").selectOption("vi");
    save("lt09-" + type, { case: c, summary, frames });
    report.cases.push({
      id: key,
      plan: c.plan_id,
      pipe: c.pipe_id,
      network: c.versions,
      wall_s: elapsed,
      engine_s: summary.seconds,
      comparison: summary.comparison,
      matched: summary.replay,
      alert: c.alert,
    });
    console.log(type, key, elapsed);
  }

  await p.goto(site);
  await p.locator(".starters").waitFor();
  await shot("lt09-home");
  await click("Cảnh báo");
  await label("Tốc độ").selectOption("4");
  await click("Phát tín hiệu");
  await p.waitForFunction(
    () => document.querySelector('[data-testid="replay-time"]')?.innerText >= "00:15",
  );
  await click("Tạm dừng");
  await p.waitForTimeout(350);
  const paused = await tid("replay-time").innerText();
  await p.waitForTimeout(550);
  assert.equal(await tid("replay-time").innerText(), paused);
  await click("Tiếp tục");
  await tid("detection").waitFor({ timeout: 30000 });
  const alertId = new URL(p.url()).searchParams.get("alert");
  const ready = await read("replays/" + alertId);
  assert.equal(ready.detected_at, 3600);
  assert.ok(ready.score >= ready.threshold);
  assert.equal(ready.samples.length, 13);
  assert.equal(await label("Mã ống").inputValue(), "");
  assert.ok(!JSON.stringify(ready).includes("p257"));
  report.detection = {
    time: ready.detected_at,
    delay_s: ready.detected_at - 3600,
    model: ready.model_version,
    score: ready.score,
  };
  save("lt09-signal", ready);
  await slide("alert", "Cảnh báo từ model · chưa xác định ống");
  await p.reload();
  await tid("detection").waitFor();
  await label("Mã ống").fill("p257");
  await label("Người xác minh").fill("Hoàng");
  await label("Ghi nhận xác minh").fill("Diễn tập · kiểm tra nhánh n350 – n351");
  await click("Xác minh và lập phiếu");
  await label("Vị trí (%)").waitFor();
  await slide("verified", "Kỹ sư xác nhận p257 · giả định diễn tập");
  await click("Xác định van cô lập");
  await p.locator(".valve").first().waitFor();
  await simulate("leak");

  await p.locator("nav").getByRole("button", { name: "Việc trong ca" }).click();
  await p.getByRole("button", { name: /Lên lịch bảo trì/ }).click();
  await label("Mã ống").fill("p123");
  await label("Lý do bảo trì").fill("Kiểm tra tuyến định kỳ");
  await label("Đóng van").fill("02:05");
  await label("Mở lại").fill("04:05");
  await click("Lưu nháp");
  await p.waitForURL(/case=/);
  const draft = await read("cases/" + current());
  assert.equal(draft.planned_start, 7500);
  assert.equal(draft.planned_end, 14700);
  await p.reload();
  await label("Đóng van").fill("02:00");
  await label("Mở lại").fill("04:00");
  await slide("maintenance", "Lập lịch bảo trì · p123");
  await click("Xác định van cô lập");
  await p.locator(".valve").first().waitFor();
  await simulate("maintenance");
  assert.deepEqual(report.cases[0].network, report.cases[1].network);
  await ctx.close();
  await video.saveAs(url("lt09-demo.webm"));
  await video.delete();

  const page = await browser.newPage({ viewport: size });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(site);
  await page.getByRole("button", { name: "Cảnh báo", exact: true }).click();
  for (const mode of ["normal", "surge"]) {
    await page.getByLabel("Nguồn phát").selectOption(mode);
    await page.getByLabel("Tốc độ").selectOption("8");
    await page.getByRole("button", { name: "Phát tín hiệu" }).click();
    await page.getByText("Kết thúc · Không cảnh báo").waitFor({ timeout: 30000 });
    const stream = await read("replays/" + new URL(page.url()).searchParams.get("alert"));
    assert.equal(stream.mode, mode);
    assert.equal(stream.samples.length, 24);
    assert.equal(stream.detected_at, null);
    report.controls[mode] = {
      id: stream.id,
      samples: stream.samples.length,
      detected_at: stream.detected_at,
    };
    await page.screenshot({ path: url("lt09-" + mode + ".png") });
  }
  await page.getByRole("button", { name: "Phiếu công việc" }).click();
  await page.getByLabel("Mã ống", { exact: true }).fill("p257");
  await page.getByText("Giả lập van kẹt mở").click();
  await page.getByLabel("V_p257_END").check();
  await page.getByRole("button", { name: "Xác định van cô lập" }).click();
  await page.locator(".valve").first().waitFor();
  const alt = await read("cases/" + new URL(page.url()).searchParams.get("case"));
  assert.deepEqual(
    alt.isolation.actions.map((v) => v.valve_id),
    ["V_p258_START"],
  );
  report.controls.stuck = alt.isolation;
  await page.screenshot({ path: url("lt09-stuck.png") });
  await page.route(api + "**", (route) => route.abort());
  await page.reload();
  await page.getByRole("alert").waitFor();
  await page.unroute(api + "**");
  await page.getByRole("button", { name: "Thử lại" }).click();
  await page.locator(".valve").first().waitFor();
  report.controls.apiRetry = true;
  await page.setViewportSize({ width: 390, height: 844 });
  for (const c of report.cases) {
    await page.goto(site + "?case=" + c.id);
    await page.getByTestId("time").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.screenshot({ path: url("lt09-" + c.pipe + "-mobile.png"), fullPage: true });
  }
  await page.goto(site + "?tools");
  await page.locator(".app-layout").waitFor();
  await page.screenshot({ path: url("lt09-tools.png") });
  const doc =
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AquaTwin-X · L-Town</title><style>body{font:16px system-ui;margin:2em auto;max-width:1200px;padding:0 1em;color:#112d52;background:#eff5fa}img{width:100%;border-radius:12px}section{margin:3em auto;break-inside:avoid}</style><h1>AquaTwin-X · L-Town</h1><p>Bản ghi tĩnh từ trình duyệt · WNTR · dữ liệu mô phỏng, van giả định. Mốc giờ tính từ đầu ngày diễn tập.</p>' +
    slides.join("") +
    "</html>";
  fs.writeFileSync(url("lt09-offline.html"), doc);
  await page.context().setOffline(true);
  const start = performance.now();
  await page.goto(pathToFileURL(url("lt09-offline.html")).href);
  assert.equal(
    await page.evaluate(() => [...document.images].filter((i) => i.naturalWidth > 0).length),
    slides.length,
  );
  report.offline = { slides: slides.length, ms: performance.now() - start };
  assert.deepEqual(errors, []);
  report.completed = new Date().toISOString();
  save("lt09-evidence", report);
  console.log("PASS", report.offline);
}

chromium
  .launch({ executablePath: process.env.LT_CHROME || undefined })
  .then(async (browser) => {
    try {
      await run(browser);
    } finally {
      await browser.close();
    }
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
