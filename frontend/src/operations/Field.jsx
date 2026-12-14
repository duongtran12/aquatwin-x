import React, { useState } from "react";
import { clock, send } from "./common";
import { Role } from "./Access";

export function Field({ record: c, t, run, open, busy }) {
  const work = c.work;
  const log = c.field || [];
  const state = c.progress || {
    last: 0,
    isolate: work.actions.map((a) => a.valve_id),
    restore: [],
    pending: Object.fromEntries(work.points.map((n) => [n, ""])),
  };
  const actions = {
    isolate: t("Thao tác cô lập", "Isolate"),
    extend: t("Gia hạn sửa", "Extend repair"),
    repair: t("Sửa xong", "Repair complete"),
    restore: t("Khôi phục van", "Restore valve"),
    stuck: t("Van kẹt", "Stuck valve"),
    reading: t("Đo kiểm", "Check supply"),
    close: t("Chốt ca", "Close case"),
    replan: t("Lập lại phương án", "Replan"),
  };
  const available = state.repaired ? state.restore : state.isolate;
  const pending = Object.keys(state.pending);
  let steps = state.repaired ? ["reading"] : ["repair", "extend"];
  if (state.repaired && !pending.length) steps.unshift("close");
  if (available.length) steps = state.repaired ? ["restore", "stuck"] : ["isolate", "stuck", "extend"];
  if (state.stuck) steps = [];
  steps.push("replan");
  const role = React.useContext(Role);
  if (role !== "local") steps = steps.filter((s) => role === (s === "close" ? "lead" : "field"));
  const storage = "field:" + c.id;
  const [saved, save] = useState(() => JSON.parse(localStorage.getItem(storage) || "null"));
  const [op, select] = useState(steps[0]);
  const [operator, setOperator] = useState(role === "lead" ? "" : log.at(-1)?.operator || "");
  function sync(payload) {
    run(async () => {
      const result = await send("cases/" + c.id + "/field", payload);
      if (JSON.parse(localStorage.getItem(storage) || "null")?.event_id === payload.event_id)
        localStorage.removeItem(storage);
      save(null);
      open(result);
    });
  }
  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const payload = {
      ...fields,
      action: op,
      revision: c.revision,
      checksum: work.checksum,
      event_id: crypto.randomUUID(),
    };
    localStorage.setItem(storage, JSON.stringify(payload));
    save(payload);
    sync(payload);
  }
  return (
    <section className="panel">
      <h2>
        {t("Nhật ký hiện trường", "Field log")}
        <small>{t("Diễn tập · phút từ 00:00", "Exercise · minutes since 00:00")}</small>
      </h2>
      <div className="block">
        <b>
          {t("Dự kiến", "Planned")} · {clock(work.start)} → {clock(work.end)} · {work.required_m} m
        </b>
        {log.map((e) => (
          <div key={e.event_id} className="line">
            <strong>
              {clock(e.minute * 60)} · {actions[e.action]} {e.asset} {e.actual_status}
            </strong>
            {e.pressure_m != null && (
              <span>
                {e.pressure_m} m · {e.supplied ? t("Có nước", "Supply") : t("Mất nước", "Outage")}
              </span>
            )}
            {e.expected_end && <span>→ {clock(e.expected_end * 60)}</span>}
            <span>
              {e.operator} · {e.note}
            </span>
          </div>
        ))}
        {state.repaired && pending.length > 0 && (
          <div className="warn">
            {t("Còn kiểm tra", "Pending")} · {pending.map((n) => n + " " + state.pending[n]).join(", ")}
          </div>
        )}
        {saved && ["local", saved.action === "close" ? "lead" : "field"].includes(role) && (
          <div className="note wrap">
            {t("Đã lưu trên máy", "Saved locally")} · {actions[saved.action]} {saved.asset} ·{" "}
            {saved.note}
            <button disabled={busy || saved.revision !== c.revision} onClick={() => sync(saved)}>
              {t("Gửi lại", "Retry sync")}
            </button>
            {saved.revision !== c.revision &&
              t("Phiên bản đã đổi. Đối chiếu nhật ký.", "Revision changed. Review log.")}
            <button
              onClick={() => {
                localStorage.removeItem(storage);
                save(null);
              }}
            >
              {t("Bỏ bản cục bộ", "Discard local copy")}
            </button>
          </div>
        )}
        {!saved && steps.length > 0 && c.state !== "closed" && (
          <form onSubmit={submit}>
            <fieldset disabled={!!busy} className="row wrap">
              <label>
                {t("Ghi nhận", "Event")}
                <select value={op} onChange={(e) => select(e.target.value)}>
                  {steps.map((s) => (
                    <option key={s} value={s}>
                      {actions[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Phút thực hiện", "Actual minute")}
                <input
                  type="number"
                  name="minute"
                  required
                  min={state.last}
                  max="2880"
                  defaultValue={state.last || work.start / 60}
                />
              </label>
              {["isolate", "restore", "stuck"].includes(op) && (
                <label>
                  {t("Van", "Valve")}
                  <select name="asset">
                    {available.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              )}
              {op === "extend" && (
                <label>
                  {t("Phút kết thúc mới", "New end minute")}
                  <input name="expected_end" type="number" required />
                </label>
              )}
              {op === "reading" && (
                <>
                  <label>
                    {t("Điểm đo", "Measurement node")}
                    <select name="asset" defaultValue={pending[0]}>
                      {work.points.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Áp lực (m)", "Pressure (m)")}
                    <input type="number" step="any" min="0" name="pressure_m" required />
                  </label>
                  <label>
                    {t("Tình trạng cấp", "Supply")}
                    <select required name="supplied" defaultValue="">
                      <option value="">—</option>
                      <option value="true">{t("Có nước", "Supplied")}</option>
                      <option value="false">{t("Mất nước", "Outage")}</option>
                    </select>
                  </label>
                  <label>
                    {t("Người xử lý nếu thiếu", "Owner if insufficient")}
                    <input name="owner" />
                  </label>
                </>
              )}
              <label>
                {t("Người ghi", "Recorder")}
                <input
                  name="operator"
                  value={operator}
                  onChange={(e) => setOperator(e.target.value)}
                  required
                />
              </label>
              <label>
                {t("Ghi chú", "Note")}
                <input required name="note" maxLength="500" />
              </label>
              <button className="primary">{t("Lưu nhật ký", "Save event")}</button>
            </fieldset>
          </form>
        )}
      </div>
    </section>
  );
}
