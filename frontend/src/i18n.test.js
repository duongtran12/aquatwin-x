import assert from "node:assert/strict";
import test from "node:test";

import { translate } from "./i18n.js";

test("dashboard labels switch between Vietnamese and English", () => {
  assert.equal(translate("vi", "Distribution network"), "Mạng phân phối");
  assert.equal(translate("en", "Distribution network"), "Distribution network");
  assert.equal(translate("vi", "Leak flow"), "Lưu lượng rò");
  assert.equal(translate("vi", "Failure simulation completed and saved to history."), "Đã mô phỏng sự cố và lưu vào lịch sử.");
});
