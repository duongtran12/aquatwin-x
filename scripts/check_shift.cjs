// Exercise the extra shift paths on an isolated, authenticated copy.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const keys = JSON.parse(fs.readFileSync(process.env.LT_KEYS)),
  site = process.env.LT_SITE,
  api = process.env.LT_API,
  dir = process.env.LT_OUT;
if (!site || !api || !dir)
  throw Error("Set LT_SITE, LT_API, LT_KEYS and LT_OUT for the isolated test deployment");
fs.mkdirSync(dir, { recursive: true });
const errors = [],
  audit = [];
const read = async (url) => {
  let r = await fetch(api + url, { headers: { Authorization: "Bearer " + keys.engineer } });
  assert.equal(r.status, 200);
  return r.json();
};
async function suite(b) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 }, locale: "vi-VN" });
  p.setDefaultTimeout(25000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const click = (name) => p.getByRole("button", { name, exact: true }).click(),
    label = (name) => p.getByLabel(name, { exact: true });
  const shot = async (name) => {
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "Overflow " + name,
    );
    await p.screenshot({ path: path.join(dir, name + ".png"), fullPage: true });
  };
  const form = async (values) => {
    for (const [k, v] of Object.entries(values)) await p.locator('form [name="' + k + '"]').fill(v);
  };
  const post = async (text, suffix) => {
    let [r] = await Promise.all([
      p.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith(suffix), {
        timeout: 240000,
      }),
      click(text),
    ]);
    if (!r.ok()) throw Error(await r.text());
    let c = await r.json();
    if (c.revision)
      await p.waitForFunction(
        (n) => document.querySelector(".head span").innerText.endsWith("v" + n),
        c.revision,
      );
    return c;
  };
  const go = async (role = "engineer", key = "") => {
    await p.goto(site);
    await p.evaluate((k) => sessionStorage.setItem("lt-access", k), keys[role]);
    await p.goto(site + (key ? "?case=" + key : ""));
    await p.locator(key ? ".case-tabs" : ".queue").waitFor();
  };
  const nav = async (n) => p.locator("nav").getByRole("button", { name: n, exact: true }).click();
  const task = async (id) => {
    await nav("Việc trong ca");
    await label("Tìm việc").fill(id);
    await p.locator("#w-" + id).click();
    await p.locator(".case-tabs").waitFor();
  };
  const ct = async (n, values) => {
    await form(values);
    return post(n, "/coordination");
  };
  try {
    if (process.argv.includes("--night")) {
      await go();
      await nav("Phiếu công việc");
      await label("Mã ống").fill("p123");
      await label("Dùng ngày giờ cụ thể").check();
      await p.getByLabel(/Gốc diễn tập/).fill("2026-11-30T20:00");
      await p.getByLabel(/Thời lượng mô phỏng/).selectOption("43200");
      await label("Đóng van").fill("2026-11-30T21:00");
      await label("Mở lại").fill("2026-12-01T03:00");
      await label("Lý do bảo trì").fill("Thử bàn giao qua đêm");
      await shot("night-form");
      await click("Xác định van cô lập");
      await p.locator(".valve").first().waitFor();
      let c = await post("Chạy mô phỏng WNTR", "/plans");
      const id = c.id;
      assert.equal(c.planned_start, 3600);
      assert.equal(c.planned_end, 25200);
      assert.equal(await p.getByTestId("time").innerText(), "21:00 · 30/11/2026");
      await click("Mở lại · 03:00 · 01/12/2026");
      await p.getByTestId("time").filter({ hasText: "03:00" }).waitFor();
      await shot("night-restore");
      await click("Xem và trình phương án");
      await label("Người thực hiện").fill("Lan");
      await label("Lý do").fill("Đúng lịch qua ngày");
      await post("Trình duyệt", "/decision");
      await go("lead");
      await task(id);
      await label("Người thực hiện").fill("Nam");
      await label("Lý do").fill("Duyệt lịch");
      await post("Duyệt diễn tập", "/decision");
      await ct("Giao đội hiện trường", {
        operator: "Nam",
        recipient: "Lan",
        due: "2099-01-01T01:00",
        note: "Kiểm tra ca đêm",
      });
      await go("field");
      await task(id);
      c = await ct("Xác nhận nhận phiếu", { operator: "Lan", note: "Đã nhận" });
      await p.setViewportSize({ width: 390, height: 844 });
      async function record(action, time) {
        await p.getByRole("combobox", { name: "Ghi nhận", exact: true }).selectOption(action);
        await label("Giờ thực hiện").fill(time);
        await label("Người ghi").fill("Lan");
        await label("Ghi chú").fill("Diễn tập");
      }
      await record("isolate", "2026-11-30T21:01");
      await p.route("**/api/cases/*/field", (route) => route.abort());
      await click("Lưu nhật ký");
      await p.getByText(/Chờ gửi · chỉ lưu/).waitFor();
      await shot("unsent");
      await p.unroute("**/api/cases/*/field");
      c = await post("Gửi lại", "/field");
      assert.equal(c.field.length, 1);
      assert.equal(c.field[0].minute, 61);
      await record("extend", "2026-12-01T00:01");
      await label("Giờ kết thúc mới").fill("2026-12-01T04:30");
      c = await post("Lưu nhật ký", "/field");
      assert.equal(c.extended_until, 510);
      assert(c.notice_due);
      await go("lead", id);
      await shot("extended");
      await ct("Ghi rà soát thông báo", { operator: "Nam", channel: "Tổng đài", note: "Đã đối chiếu" });
      await click("Hồ sơ ca");
      for (const type of ["JSON", "CSV", "PDF"]) {
        const [file] = await Promise.all([p.waitForEvent("download", { timeout: 90000 }), click(type)]);
        await file.saveAs(path.join(dir, "night-report." + type.toLowerCase()));
      }
      await go("field", id);
      await record("stuck", "2026-12-01T00:05");
      c = await post("Lưu nhật ký", "/field");
      assert.equal(c.progress.stuck, true);
      await record("replan", "2026-12-01T00:06");
      c = await post("Lưu nhật ký", "/field");
      assert(c.needs_reconciliation);
      assert.equal(c.work, null);
      await go("engineer", id);
      await shot("reconcile");
      await ct("Xác nhận đã đối chiếu trạng thái gốc", {
        operator: "Kỹ sư",
        evidence: "Giả định đã đối chiếu mô hình",
        note: "Đã kiểm tra lại các trạng thái",
      });
      audit.push("night / approval / dispatch / offline retry / extension / notice / stuck / replan");
      console.log("PASS", audit, id);
      assert.deepEqual(errors, []);
      fs.writeFileSync(
        path.join(dir, "night-checks.json"),
        JSON.stringify({ audit, id, errors }, null, 2),
      );
      return;
    }
    await go();
    await click("Tin khẩn");
    await form({
      source: "Đội kiểm tra",
      operator: "Lan",
      recipient: "Trung tâm",
      occurred: "2026-01-01T01:00",
      note: "Diễn tập",
    });
    await post("Lưu chuyển tin", "/emergencies");
    await shot("emergency");
    await click("Đóng");
    await nav("Cảnh báo");
    await label("Tốc độ").selectOption("8");
    await click("Phát tín hiệu");
    await p.getByTestId("detection").waitFor({ timeout: 50000 });
    await label("Kết luận").selectOption("monitoring");
    await label("Hẹn kiểm tra lại (UTC+7)").fill("2099-02-01T00:00");
    await label("Người xác minh").fill("Lan");
    await label("Ghi nhận xác minh").fill("Cần kiểm tra");
    const a = await post("Lưu kết luận", "/verification");
    assert.equal(a.status, "monitoring");
    await nav("Việc trong ca");
    await label("Tìm việc").fill(a.id);
    await p.locator("#w-" + a.id).click();
    await p.getByTestId("detection").waitFor();
    await label("Kết luận").selectOption("false_alarm");
    await label("Người xác minh").fill("Lan");
    await label("Ghi nhận xác minh").fill("Đã kiểm tra");
    assert.equal((await post("Lưu kết luận", "/verification")).status, "false_alarm");
    audit.push("urgent / follow-up / false alarm");
    await nav("Phiếu công việc");
    await label("Mã ống").fill("p123");
    await label("Lý do bảo trì").fill("Kiểm tra liên thông");
    await p.getByText("Điểm ưu tiên và liên thông", { exact: true }).click();
    await label("Van dự phòng đang đóng (giả định)").fill("V_p84_START, V_p570_START");
    let c = await post("Lưu nháp", "/cases");
    const id = c.id;
    await task(id);
    await click("Giao ca");
    await ct("Bàn giao ca trực", {
      operator: "A",
      recipient: "B",
      due: "2099-01-01T01:00",
      completed: "Đã nhận yêu cầu",
      exception: "Chưa có",
      evidence: "Hồ sơ",
      note: "Xem phương án",
    });
    await task(id);
    await ct("Nhận bàn giao ca", { operator: "B", note: "Đã nhận" });
    await click("Xác định van cô lập");
    await p.locator(".valve").first().waitFor();
    await post("Chạy mô phỏng WNTR", "/plans");
    await p.getByText("Thử phương án khác", { exact: true }).click();
    c = await post("Kiểm tra phương án", "/compare");
    assert(c.options.some((o) => o.score[0] === 120 && o.affected.includes("n159")));
    assert(c.options.some((o) => !o.score[0] && o.score[3] === 3));
    await p.locator("button.option").first().click();
    await p.getByText("Xem thử · chưa đổi phương án", { exact: false }).first().waitFor();
    assert.equal((await read("cases/" + id)).revision, c.revision);
    await shot("comparison");
    c = await post("Dùng phương án này", "/choice");
    assert.equal(c.options.find((o) => o.plan_id === c.plan_id).score[0], 0);
    audit.push("shift handover / LT10 preview / confirmed plan");
    async function submit() {
      await click("Xem và trình phương án");
      await label("Người thực hiện").fill("Lan");
      await label("Lý do").fill("Đã kiểm tra");
      return post("Trình duyệt", "/decision");
    }
    await p.getByText("Thử phương án khác", { exact: true }).click();
    await label("Chọn van thủ công").check();
    await label("Van cần đóng, cách nhau bằng dấu phẩy").fill("V_p123_END");
    await label("Mở V_p84_START").check();
    await label("Mở V_p570_START").check();
    const rejected = await post("Kiểm tra phương án", "/compare");
    assert.equal(rejected.plan_id, c.plan_id);
    assert(rejected.rejected.some((v) => v.reason === "path"));
    await click("Xem đường còn cấp");
    await p.locator("#alternatives .diagram").scrollIntoViewIfNeeded();
    await shot("lt10-remaining");
    await click("Ẩn đường cấp");
    audit.push("LT10 / manual backfeed rejected / chosen plan retained");
    await submit();
    await go("lead");
    await task(id);
    await label("Người thực hiện").fill("Nam");
    await label("Lý do").fill("Cần xem lại lịch");
    await post("Trả lại", "/decision");
    await go("engineer");
    await task(id);
    await p
      .getByText(/Cần xem lại lịch/)
      .first()
      .waitFor();
    await shot("returned");
    audit.push("lead returns case / engineer receives reason");
    console.log("PASS", audit, id);
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      path.join(dir, "shift-checks.json"),
      JSON.stringify({ audit, id, errors }, null, 2),
    );
  } catch (e) {
    await p.screenshot({ path: path.join(dir, "shift-error.png") });
    console.log(errors);
    throw e;
  }
}
chromium
  .launch({ executablePath: process.env.LT_CHROME, args: ["--enable-unsafe-swiftshader"] })
  .then(async (b) => {
    try {
      await suite(b);
    } finally {
      await b.close();
    }
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
