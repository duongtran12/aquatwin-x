// Run after check_shift.cjs against the same isolated copy with a closed false alarm.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const site = process.env.LT_SITE,
  api = process.env.LT_API,
  keys = JSON.parse(fs.readFileSync(process.env.LT_KEYS)),
  out = process.env.LT_OUT + "/";
async function test(b) {
  const errors = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 768 }, locale: "vi-VN" });
  p.on("pageerror", (e) => errors.push(e.message));
  const label = (name) => p.getByLabel(name, { exact: true }),
    click = (name) => p.getByRole("button", { name, exact: true }).click(),
    snap = (name) => p.screenshot({ path: out + name + ".png" }),
    login = async (role = "engineer") => {
      await p.goto(site);
      await p.evaluate((k) => sessionStorage.setItem("lt-access", k), keys[role]);
      await p.reload();
      await p.locator(".queue").waitFor();
    };
  await login();
  await label("Loại việc").selectOption("returned");
  await p.locator("button.queue-row").filter({ hasText: "Sửa phiếu bị trả" }).first().waitFor();
  await click("Xóa lọc");
  await click("Phiếu công việc");
  await label("Mã ống").fill("p123");
  await label("Lý do bảo trì").fill("Kiểm tra phiên song song");
  let [res] = await Promise.all([
    p.waitForResponse((r) => r.url().endsWith("/cases") && r.request().method() === "POST"),
    click("Lưu nháp"),
  ]);
  assert(res.ok());
  const c = await res.json();
  const goQueue = () =>
    p.locator("nav").getByRole("button", { name: "Việc trong ca", exact: true }).click();
  await p.locator(".case-tabs").waitFor();
  await goQueue();
  await label("Tìm việc").fill(c.id);
  await p.locator("#w-" + c.id).click();
  await click("Giao ca");
  await p.goBack();
  await p.locator("#w-" + c.id).waitFor();
  assert.equal(await label("Tìm việc").inputValue(), c.id);
  await p.goForward();
  await click("Giao ca");
  const data = {
    operator: "A",
    recipient: "B",
    due: "2099-01-01T01:00",
    completed: "Đã lập",
    exception: "Không",
    evidence: "Theo hồ sơ",
    note: "Xem phương án",
  };
  for (const [k, v] of Object.entries(data)) await p.locator("form [name=" + k + "]").fill(v);
  const other = await p.request.post(api + "cases/" + c.id + "/coordination", {
    headers: { Authorization: "Bearer " + keys.engineer },
    data: {
      ...data,
      revision: c.revision,
      event_id: require("crypto").randomUUID(),
      action: "transfer",
      due: data.due + ":00+07:00",
    },
  });
  assert.equal(other.status(), 200);
  await click("Bàn giao ca trực");
  await p.getByText("Mở bản mới", { exact: true }).waitFor();
  await snap("conflict");
  p.once("dialog", (d) => d.accept());
  await click("Mở bản mới");
  await p.locator("form [name=operator]").fill("B");
  await p.locator("form [name=note]").fill("Nhận xong");
  await click("Nhận bàn giao ca");
  await p.locator(".case-tabs").getByText("Giao ca", { exact: true }).waitFor();
  console.log("back forward / conflict / receive PASS");
  await login("viewer");
  await p.locator("button").filter({ hasText: "Đã xong" }).first().click();
  await label("Loại việc").selectOption("alert");
  await p.locator("button.queue-row").first().click();
  await p.locator("#queue-detail").waitFor();
  assert.equal(await p.locator("form").count(), 0);
  console.log("Read-only alert PASS");
  await p.goto(
    require("node:url").pathToFileURL(require("node:path").resolve("docs/ca-truc/phieu-quan-sat.html"))
      .href,
  );
  await p.fill("[name=code]", "TEST");
  await p.click("#start");
  await p.waitForTimeout(310);
  await p.click("#wait");
  await p.waitForTimeout(400);
  await p.click("#stop");
  for (const n of ["recognition", "help", "backs"]) await p.fill("[name=" + n + "]", "1");
  for (const n of ["critical", "ok", "nextRole"]) await p.selectOption("[name=" + n + "]", { index: 1 });
  await p.fill("textarea", "=test");
  await p.click("#save");
  await p.reload();
  await p.locator("#list li").waitFor();
  let dl = p.waitForEvent("download");
  await p.click("#download");
  const csv = fs.readFileSync(await (await dl).path(), "utf8");
  assert(csv.includes("'=test") && csv.includes("TEST"));
  p.once("dialog", (d) => d.accept());
  await p.click("#remove");
  assert.equal(await p.locator("#list li").count(), 0);
  console.log("CT14 OK");
  await login();
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Bản đồ");
  let inp = label("Tìm ống trên bản đồ");
  await inp.fill("p257");
  await inp.press("Enter");
  await p.locator("dialog[open]").waitFor();
  assert((await p.locator("dialog[open]").innerText()).includes("p257"));
  await snap("sheet");
  assert.equal(await p.locator(".inspection").count(), 1);
  await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  assert.equal(await p.locator(".inspection").count(), 1);
  await click("Việc trong ca");
  await p.locator(".q-reload:enabled").waitFor();
  await p.evaluate(() => sessionStorage.setItem("lt-access", "invalid"));
  await click("Cập nhật");
  await p.locator("[name=token]").waitFor();
  console.log("Sign-in recovery OK");
  assert.deepEqual(errors, []);
}
chromium
  .launch({ executablePath: process.env.LT_CHROME, args: ["--enable-unsafe-swiftshader"] })
  .then(async (b) => {
    try {
      await test(b);
    } finally {
      await b.close();
    }
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
