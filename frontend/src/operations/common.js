import { request } from "../api/client.js";

export const clock = (s) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60].map((v) => String(v).padStart(2, "0")).join(":");
export const seconds = (v) => Number(v.slice(0, 2)) * 3600 + Number(v.slice(3, 5)) * 60;
export const send = (path, body, method = "POST") =>
  request("/api/" + path, { method, body: JSON.stringify(body) });
export const labels = (t) => ({
  out: t("Mất nước", "Outage"),
  weak: t("Nước yếu", "Low pressure"),
  short: t("Thiếu lượng", "Shortfall"),
  unknown: t("Chưa rõ", "Unknown"),
  monitor: t("Chỉ đo", "Monitor"),
  ok: t("Đủ nước", "Supplied"),
  leak: t("Rò rỉ", "Leak"),
  maintenance: t("Bảo trì", "Maintenance"),
  draft: t("Bản nháp", "Draft"),
  isolated_plan: t("Đã chọn van", "Valves selected"),
  simulated: t("Đã mô phỏng", "Simulated"),
  pending: t("Chờ duyệt", "Pending"),
  active: t("Hiện trường", "Field work"),
  closed: t("Đã chốt", "Closed"),
  approved: t("Đã duyệt diễn tập", "Exercise approved"),
  returned: t("Đã trả lại", "Returned"),
  blocked: t("Chưa cô lập", "Blocked"),
  baseline: t("Bình thường", "Baseline"),
  plan: t("Theo lịch van", "Valve schedule"),
  failure: t("Không cô lập", "No isolation"),
});
export const colors = {
  ok: "#075fc8",
  out: "#be1930",
  weak: "#975000",
  short: "#7633b5",
  unknown: "#4e6177",
  monitor: "#0b7072",
};
export function caseCode(c) {
  return (c.type === "leak" ? "SC" : "BT") + "-" + c.id.slice(0, 6).toUpperCase();
}
export function formData(c) {
  const {
    type,
    pipe_id,
    request_id,
    origin,
    planned_start,
    planned_end,
    duration,
    verified_by,
    notes,
    unavailable,
    start_time,
    area,
    position_percent,
  } = c;
  return {
    type,
    pipe_id,
    request_id,
    origin,
    planned_start,
    planned_end,
    duration,
    verified_by,
    notes,
    unavailable,
    standby: c.standby || [],
    priority: c.priority || [],
    ...(type === "leak" ? { start_time, area, position_percent, ...(c.proof?{proof:c.proof}:{}) } : {}),
  };
}
export function draft(type) {
  return formData({
    type,
    pipe_id: "",
    request_id: crypto.randomUUID(),
    planned_start: 7200,
    planned_end: 14400,
    duration: 21600,
    unavailable: [],
    verified_by: "",
    notes: "",
    start_time: 3600,
    area: 0.00035,
    position_percent: 50,
  });
}
