// Run against compose.ltown.yml with four locally generated role keys.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const keys = JSON.parse(fs.readFileSync(process.env.LT_KEYS || "data/ltown-keys.json", "utf8"));
const site = process.env.LT_SITE || "http://127.0.0.1:5191/";
const api = process.env.LT_API || "http://127.0.0.1:8021/api/";
const dir = process.env.LT_OUT || "data/processed/ltown/delivery-" + Date.now();
fs.mkdirSync(dir, { recursive: true });
const file = (name) => path.join(dir, name);
const errors = [],
  cases = [],
  access = [];
async function http(route, role, body, status = 200) {
  const headers = { "Content-Type": "application/json" };
  if (role) headers.Authorization = "Bearer " + keys[role];
  const r = await fetch(api + route, {
    headers,
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, status, route + " " + role + " HTTP " + r.status);
  if (status !== 200) access.push({ route, role, status });
  return r.json();
}
async function run(browser, pipe) {
  const leak = pipe === "p257";
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "vi-VN" });
  p.setDefaultTimeout(15000);
  p.on("dialog", (dialog) =>
    /Duyệt và khóa|Chốt ca và khóa/.test(dialog.message()) ? dialog.accept() : dialog.dismiss(),
  );
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const label = (name) => p.getByLabel(name, { exact: true });
  const tid = (name) => p.getByTestId(name);
  const shot = async (name) => {
    await p.waitForTimeout(200);
    await p.screenshot({ fullPage: true, path: file(pipe + "-" + name + ".png") });
  };
  const login = async (role) => {
    if (role !== "engineer") await p.getByRole("button", { name: /Đăng xuất/ }).click();
    await p.locator("input[name=token]").fill(keys[role]);
    await click("Đăng nhập");
    await p.locator("main").waitFor();
    if (role !== "engineer") await p.locator(".case-tabs").waitFor();
  };
  const download = async (name, target) => {
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), click(name)]);
    await d.saveAs(file(pipe + "-" + target));
  };
  const post = async (name, route) => {
    const [r] = await Promise.all([
      p.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith(route)),
      click(name),
    ]);
    if (!r.ok()) throw Error(await r.text());
    const c = await r.json();
    await p.waitForFunction(
      (v) => document.querySelector(".head span")?.innerText.endsWith("v" + v),
      c.revision,
    );
    return c;
  };
  try {
    await p.goto(site);
    await login("engineer");
    await p.locator(".starters").waitFor();
    if (leak) {
      await shot("home");
      await click("Cảnh báo");
      await label("Tốc độ").selectOption("8");
      await click("Phát tín hiệu");
      await tid("detection").waitFor({ timeout: 30000 });
      assert.equal(await tid("detection").innerText(), "01:00");
      assert.equal(await label("Mã ống").inputValue(), "");
      await shot("alert");
      await label("Mã ống").fill(pipe);
      await label("Người xác minh").fill("Hoàng");
      await label("Ghi nhận xác minh").fill("Xác minh p257 trong ca diễn tập L-Town");
      await click("Xác minh và lập phiếu");
      await label("Vị trí (%)").waitFor();
    } else {
      await p.getByRole("button", { name: /Lên lịch bảo trì/ }).click();
      await label("Mã ống").fill(pipe);
      await label("Lý do bảo trì").fill("Diễn tập bảo trì theo lịch");
    }
    await click("Xác định van cô lập");
    await p.locator(".valve").first().waitFor();
    const id = new URL(p.url()).searchParams.get("case");
    console.log(pipe, id);
    await shot("valves");
    const start = performance.now();
    await click("Chạy mô phỏng WNTR");
    await tid("time").waitFor({ timeout: 120000 });
    const seconds = (performance.now() - start) / 1000;
    const route = "cases/" + id;
    let c = await http(route, "viewer");
    const plan = c.plan_id;
    assert.equal(c.pipe_id, pipe);
    assert.equal(c.network_id, "l-town-24h");
    assert.equal(c.options.length, 1);
    assert.equal(c.actor, "engineer");
    const summary = await http("plans/" + plan + "/impact", "viewer");
    assert.equal(summary.runtime.effective_mode, "real");
    assert.equal(summary.runtime.synthetic_data, false);
    assert.deepEqual(summary.warnings, []);
    if (leak) assert.equal(summary.replay.matched, true);
    else assert.equal(c.alert, null);
    const frames = {};
    for (const [action, time, idx] of [
      ["Trước", "01:55", 23],
      ["Đóng van", "02:00", 24],
      ["Mở lại", "04:00", 48],
    ]) {
      await click(action + " · " + time);
      await p.waitForFunction(
        (t) => document.querySelector('[data-testid="time"]')?.innerText === t,
        time,
      );
      const trend = summary.trends.plan[idx];
      frames[time] = trend;
      for (const name of ["ok", "out", "weak", "short", "unknown", "monitor"])
        assert.equal(Number(await tid(name).innerText()), trend[name] || 0);
      assert.equal(trend.out || 0, leak && idx === 24 ? 5 : 0);
      if (idx === 24) await shot("impact");
    }
    await click("Xem và trình phương án");
    await label("Người thực hiện").fill("Hoàng");
    await label("Lý do").fill("Đã đối chiếu các nút ảnh hưởng");
    c = await post("Trình duyệt", "/decision");
    assert.equal(c.state, "pending");
    await http(
      route + "/decision",
      "engineer",
      { action: "approve", revision: c.revision, plan_id: plan, operator: "test", reason: "test" },
      403,
    );
    await login("lead");
    await label("Người thực hiện").fill("Hưng");
    await label("Lý do").fill("Đã kiểm tra lịch và phạm vi diễn tập");
    c = await post("Duyệt diễn tập", "/decision");
    assert.equal(c.state, "approved");
    assert.equal(c.actor, "lead");
    await http(route + "/isolation", "engineer", { revision: c.revision }, 409);
    await shot("approved");
    await download("Tải phiếu công việc", "work.txt");
    await download("Nháp thông báo", "notice.txt");
    const eventForm = p.locator(".coord form");
    await eventForm.locator("[name=operator]").fill("Hưng");
    await eventForm.locator("[name=recipient]").fill("Lan");
    await eventForm.locator("[name=due]").fill("2099-01-01T12:00");
    await eventForm.locator("[name=note]").fill("Kiểm tra trước khi nhận");
    c = await post("Giao đội hiện trường", "/coordination");
    assert.equal(c.dispatch.recipient, "Lan");
    await login("field");
    await p.setViewportSize({ width: 390, height: 844 });
    await eventForm.locator("[name=operator]").fill("Lan");
    await eventForm.locator("[name=note]").fill("Đã nhận đúng phiếu");
    c = await post("Xác nhận nhận phiếu", "/coordination");
    assert(c.dispatch.accepted);
    async function event(action, time, node, low = false) {
      await p.getByRole("combobox", { name: "Ghi nhận", exact: true }).selectOption(action);
      await label("Giờ thực hiện").fill(new Date(time * 60000).toISOString().slice(11, 16));
      await label("Người ghi").fill(action === "close" ? "Hưng" : "Lan");
      await label("Ghi chú").fill("Dữ liệu diễn tập");
      if (node) {
        await p.getByRole("combobox", { name: "Điểm đo", exact: true }).selectOption(node);
        await label("Áp lực (m)").fill(low ? "9" : "24");
        await p.getByRole("combobox", { name: "Tình trạng cấp", exact: true }).selectOption("true");
        if (low) await label("Người xử lý nếu thiếu").fill("Lan");
      }
      c = await post("Lưu nhật ký", "/field");
      assert.equal(c.actor, action === "close" ? "lead" : "field");
    }
    await shot("field-mobile");
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    for (const _ of c.work.actions) await event("isolate", 120);
    await event("repair", 235);
    for (const _ of c.work.actions) await event("restore", 240);
    if (leak) {
      await event("reading", 242, c.work.points[0], true);
      assert.equal(c.progress.pending[c.work.points[0]], "Lan");
      await http(
        route + "/field",
        "lead",
        {
          action: "close",
          minute: 243,
          revision: c.revision,
          operator: "Hưng",
          checksum: c.work.checksum,
          note: "test",
          event_id: "early",
        },
        409,
      );
      await shot("recheck");
    }
    for (const node of c.work.points) await event("reading", 245, node);
    assert.deepEqual(c.progress.pending, {});
    await p.setViewportSize({ width: 1440, height: 900 });
    await login("lead");
    await event("close", 250);
    assert.equal(c.state, "closed");
    await login("viewer");
    await p.reload();
    await tid("time").waitFor();
    assert.equal(await p.getByRole("combobox", { name: "Ghi nhận", exact: true }).count(), 0);
    assert.deepEqual(await http(route, "viewer"), c);
    await click("Hồ sơ");
    await label("Mã ca, ống hoặc giờ").fill(id);
    await p.locator(".record").click();
    await tid("time").waitFor();
    assert.equal(new URL(p.url()).searchParams.get("case"), id);
    await click("Hồ sơ ca");
    await click("Lịch sử phiên bản");
    await p.getByText("v1 · Bản nháp", { exact: false }).first().waitFor();
    await shot("closed");
    for (const type of ["JSON", "CSV", "PDF"]) await download(type, "report." + type.toLowerCase());
    const report = JSON.parse(fs.readFileSync(file(pipe + "-report.json"), "utf8"));
    assert.equal(report.history.length, c.revision);
    assert.deepEqual(report.case, c);
    assert.equal(report.summary.run_id, plan);
    await click("Tác động");
    await label("Language / Ngôn ngữ").selectOption("en");
    await p.getByText("Node details", { exact: false }).first().waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("mobile-en");
    const width = await p.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, "Overflow " + width);
    cases.push({
      id,
      pipe,
      plan,
      frames,
      seconds,
      revision: c.revision,
      points: c.work.points,
      checksum: c.work.checksum,
      versions: c.versions,
    });
    console.log("Closed", pipe, c.revision, seconds);
  } catch (e) {
    await shot("failure");
    console.error(await p.locator('[role="alert"]').allTextContents());
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.LT_CHROME || undefined });
  try {
    await http("cases", null, null, 401);
    for (const role of ["field", "viewer", "lead"])
      await http("cases", role, { pipe_id: "p123", request_id: "refused", type: "maintenance" }, 403);
    for (const pipe of ["p257", "p123"]) await run(browser, pipe);
    assert.deepEqual(cases[0].versions, cases[1].versions);
    assert.deepEqual(errors, []);
    fs.writeFileSync(file("checks.json"), JSON.stringify({ site, api, access, cases, errors }, null, 2));
    console.log("Passed", dir);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
