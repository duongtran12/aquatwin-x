import React, { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { request } from "../api/client";
import { send, caseCode } from "./common";
import { taskNames } from "./WorkQueue";
import { dateText } from "./time";

export default function Inbox({ t, role, open, revision, survey, point }) {
  const [rows, show] = useState([]);
  const [active, toggle] = useState(false);
  const [refresh, reload] = useState(0);
  const [error, fail] = useState("");
  const names = {
    ...taskNames(t),
    low: t("Điểm đo chưa đạt", "Recheck required"),
    late: t("Quá hạn nhận phiếu", "Acceptance overdue"),
  };
  useEffect(() => {
    if (role === "viewer") return;
    const ctrl = new AbortController();
    let timer,
      reading = false;
    async function read() {
      if (reading) return;
      reading = true;
      try {
        if (!document.hidden) {
          const data = await request("/api/inbox", { signal: ctrl.signal });
          if (!ctrl.signal.aborted) {
            show(data);
            fail("");
          }
        }
      } catch (e) {
        if (!ctrl.signal.aborted) fail(e.message);
      } finally {
        reading = false;
        if (!ctrl.signal.aborted) timer = setTimeout(read, 4000);
      }
    }
    read();
    const live = () => {
      clearTimeout(timer);
      read();
    };
    window.addEventListener("at-refresh", live);
    return () => {
      window.removeEventListener("at-refresh", live);
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [role, revision, refresh]);
  if (role === "viewer") return null;
  const count = rows.filter((r) => !r.seen).length;
  async function readItem(item) {
    if (
      document.querySelector("[data-dirty=true]") &&
      !confirm(t("Rời nội dung đang sửa?", "Discard unsaved changes?"))
    )
      return;
    try {
      const c = item.revoked || item.point_id || item.survey_id ? null : await request("/api/cases/" + item.case_id);
      await send("inbox/" + item.id + "/read", {});
      reload((n) => n + 1);
      toggle(false);
      if(item.point_id)return point(item.point_id);
      if(item.revoked) return;
      if(item.survey_id) survey(item.survey_id);
      else open(c);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <div
      className="mh-inbox"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <button
        onClick={() => {
          toggle(!active);
          reload((n) => n + 1);
        }}
        aria-expanded={active}
      >
        <BellRing />
        {t("Hộp tin", "Inbox")} · {count}
      </button>
      {active && (
        <section className="panel mh-messages">
          <div className="row between">
            <b>{t("Thông báo của tôi", "My notifications")}</b>
            <button onClick={() => toggle(false)}>×</button>
          </div>
          {error && <p role="alert">{error}</p>}
          {!error && !rows.length && (
            <p>{t("Chưa có thông báo.", "No notifications.")}</p>
          )}
          {rows.map((r) => (
            <button key={r.id} onClick={() => readItem(r)}>
              <b>
                {!r.seen && "● "}
                {names[r.task]} · {r.pipe}
              </b>
              <small>
                {r.point_id ? "ĐO-"+r.point_id.slice(0,6).toUpperCase() : r.survey_id ? "KS-"+r.survey_id.slice(0,6).toUpperCase() : caseCode({ ...r, id: r.case_id })} ·{" "}
                {dateText(r.created, true)} · {names[r.role]}
              </small>
              {r.latest !== r.revision && (
                <small>
                  {t("Hồ sơ đã đổi, mở bản mới", "Case changed, open latest")} v
                  {r.latest}
                </small>
              )}
              {r.delivery && <small> {r.delivery}</small>}
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
