// Isolated API only. Create a fresh maintenance record, then try a field upload.
const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { LT_API, LT_SITE, LT_OUT, LT_CHROME, LT_KEYS } = process.env;
if (
  !LT_API ||
  !LT_SITE ||
  !LT_KEYS ||
  new URL(LT_API).port === "8021" ||
  new URL(LT_SITE).port === "5191"
)
  throw Error("Use isolated test deployment");
const keys = JSON.parse(fs.readFileSync(LT_KEYS));
const output = LT_OUT + "/media";
fs.mkdirSync(output, { recursive: true });
async function api(route, role, body) {
  const result = await fetch(LT_API + route, {
    headers: { Authorization: "Bearer " + keys[role], "Content-Type": "application/json" },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  assert(result.ok, route + " " + result.status);
  return result.json();
}
async function check(b) {
  let c = await api("cases", "engineer", {
    request_id: crypto.randomUUID(),
    type: "maintenance",
    pipe_id: "p123",
  });
  const path = "cases/" + c.id;
  const write = async (action, role, values = {}) => {
    c = await api(path + "/" + action, role, { revision: c.revision, ...values });
  };
  await write("isolation", "engineer");
  await write("plans", "engineer");
  for (const [action, role] of [
    ["submit", "engineer"],
    ["approve", "lead"],
  ])
    await write("decision", role, {
      plan_id: c.plan_id,
      operator: role,
      action,
      reason: "Diễn tập kiểm tra ảnh",
    });
  const checksum = c.work.checksum;
  await write("coordination", "lead", {
    event_id: "dispatch",
    checksum,
    action: "assign",
    operator: "T",
    note: "Bàn giao",
    recipient: "Lan",
    team: "A",
    due: new Date(Date.now() + 600000).toISOString(),
  });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(9000);
  await p.addInitScript((key) => sessionStorage.setItem("lt-access", key), keys.field);
  await p.goto(LT_SITE);
  await p.locator(".mh-inbox>button").click();
  const item = p.locator(".mh-messages>button").filter({ hasText: c.id.slice(0, 6).toUpperCase() });
  await item.first().waitFor();
  await p.screenshot({ path: output + "/inbox.png" });
  await item.first().click();
  await p.locator(".case-tabs").waitFor();
  const fresh = await api(path, "field");
  assert(!fresh.dispatch.accepted);
  await write("coordination", "field", {
    event_id: "accept",
    reference: "dispatch",
    checksum,
    action: "accept",
    operator: "Lan",
    note: "Nhận",
  });
  await write("field", "field", {
    event_id: "isolate",
    checksum,
    action: "isolate",
    operator: "Lan",
    note: "Xác nhận",
    minute: 120,
    asset: c.work.actions[0].valve_id,
  });
  await p.reload();
  const photos = p.locator(".mh-photos");
  await photos.locator("summary").first().click();
  const file = fs.readFileSync(LT_OUT + "/walkthrough/3d.png");
  await photos
    .locator("input")
    .setInputFiles({ name: "rehearsal.png", mimeType: "image/png", buffer: file });
  await p.getByRole("button", { name: "Lưu ảnh" }).click();
  await p.waitForFunction(() => document.querySelector(".mh-photo img")?.naturalWidth > 0);
  await photos.scrollIntoViewIfNeeded();
  await p.screenshot({ path: output + "/field.png", fullPage: true });
  const images = await api(path + "/photos", "field");
  assert.equal(images.length, 1);
  assert.equal(images[0].asset, c.work.actions[0].valve_id);
  assert.equal((await api(path, "lead")).revision, c.revision);
  const forbidden = await fetch(LT_API + path + "/photos/" + images[0].id, {
    headers: { Authorization: "Bearer " + keys.viewer },
  });
  assert.equal(forbidden.status, 403);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  fs.writeFileSync(
    output + "/proof.json",
    JSON.stringify({ id: c.id, revision: c.revision, images, viewer: forbidden.status }, null, 2),
  );
  console.log("PASS", c.id, images[0].sync, forbidden.status);
}
(async () => {
  const b = await chromium.launch({ executablePath: LT_CHROME });
  try {
    await check(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
