import React, { useState } from "react";
import { ClipboardList, Save, Waypoints, Play, FilePenLine, ShieldCheck } from "lucide-react";
import { formData, clock, seconds, send } from "./common";
import NetworkDiagram from "./NetworkDiagram";

export function PipeField({ geo, value, change, t, locked }) {
  return (
    <label>
      {t("Tuyến cần dừng", "Pipe to isolate")}
      <input
        aria-label={t("Mã ống", "Pipe ID")}
        required
        disabled={locked}
        placeholder={t("Tìm mã ống L-Town", "Find an L-Town pipe")}
        list="pipes"
        value={value}
        onChange={(e) => change(e.target.value.trim())}
      />
      <datalist id="pipes">
        {geo?.links
          .filter((l) => l.type === "pipe")
          .map((l) => (
            <option key={l.id} value={l.id} />
          ))}
      </datalist>
    </label>
  );
}

export default function Ticket({ initial, record: c, geo, t, open, run, busy, editing, edit }) {
  const [form, set] = useState(initial);
  const update = (changes) => set({ ...form, ...changes });
  const leak = form.type === "leak";
  const link = geo?.links.find((l) => l.id === form.pipe_id && l.type === "pipe");
  const iso = !editing && c?.isolation;
  const path = "cases/" + c?.id;
  async function save(alsoIsolate) {
    const saved = c
      ? await send(path, { ...formData(form), revision: c.revision }, "PATCH")
      : await send("cases", form);
    open(saved);
    if (alsoIsolate) open(await send("cases/" + saved.id + "/isolation", { revision: saved.revision }));
  }
  const choose = (pipe_id) => update({ pipe_id, unavailable: [] });
  const time = (key, label) => (
    <label>
      {label}
      <input
        type="time"
        required
        step="300"
        value={clock(form[key])}
        onChange={(e) => e.target.value && update({ [key]: seconds(e.target.value) })}
      />
    </label>
  );
  return (
    <div className="cols">
      {iso ? (
        <section className="panel">
          <h2>
            <ShieldCheck />
            {t("Kiểm tra cô lập", "Isolation check")}
          </h2>
          <div className="block">
            <b className={iso.feasible ? "success" : "warn"}>
              {iso.feasible
                ? t("Đã chặn mọi đường cấp", "All supply paths cut")
                : t("Vẫn còn đường cấp", "Remaining supply path")}
            </b>
            <p>
              {clock(c.planned_start)} → {clock(c.planned_end)} · {iso.disconnected.length}{" "}
              {t("nút tách nguồn", "disconnected nodes")}
            </p>
            {c.unavailable.length > 0 && (
              <p>
                {t("Kẹt mở", "Stuck open")} · {c.unavailable.join(", ")}
              </p>
            )}
            {iso.actions.map((a) => (
              <div className="valve" key={a.valve_id}>
                <b>{a.valve_id}</b> · {t("Mở → Đóng → Mở", "Open → Closed → Open")}
                <p>
                  {a.endpoint === "start" ? t("Đầu", "Start") : t("Cuối", "End")} {a.link_id} ·{" "}
                  {a.reason === "endpoint"
                    ? t("Chặn đường cấp trực tiếp", "Direct supply")
                    : t("Mở rộng vùng cô lập", "Extended boundary")}
                </p>
              </div>
            ))}
            {!iso.feasible && (
              <p role="alert">
                {iso.remaining_path.join(" → ")}{" "}
                {t(
                  "Kiểm tra trạng thái van hoặc đổi tuyến.",
                  "Review valve availability or change pipe.",
                )}
              </p>
            )}
            <p className="muted">
              {t(
                "BFS kiểm tra đường cấp. Chạy WNTR để biết mức cấp tại từng nút.",
                "BFS checks connectivity. Run WNTR to assess supply.",
              )}
            </p>
            <button disabled={busy} onClick={edit}>
              <FilePenLine />
              {t("Sửa phiếu", "Edit case")}
            </button>
          </div>
        </section>
      ) : (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => save(e.nativeEvent.submitter?.value !== "draft"));
          }}
        >
          <h2>
            <ClipboardList />
            {t("Thông tin phiếu", "Case details")}
          </h2>
          <fieldset disabled={busy} className="block">
            <PipeField geo={geo} value={form.pipe_id} change={choose} t={t} locked={!!c?.alert} />
            <div className="row">
              {time("planned_start", t("Đóng van", "Close"))}
              {time("planned_end", t("Mở lại", "Reopen"))}
            </div>
            <label>
              {t("Thời lượng mô phỏng", "Simulation duration")}
              <select value={form.duration} onChange={(e) => update({ duration: +e.target.value })}>
                {[6, 12, 24].map((h) => (
                  <option key={h} value={3600 * h}>
                    {h} {t("giờ", "hours")}
                  </option>
                ))}
              </select>
            </label>
            {leak && (
              <>
                <label>
                  {t("Người xác minh", "Verified by")}
                  <input
                    required
                    value={form.verified_by}
                    onChange={(e) => update({ verified_by: e.target.value })}
                  />
                </label>
                <b>{t("Giả định diễn tập", "Exercise assumptions")}</b>
                <div className="row">
                  {time("start_time", t("Bắt đầu rò", "Leak onset"))}
                  <label>
                    {t("Vị trí (%)", "Position (%)")}
                    <input
                      required
                      type="number"
                      min="5"
                      max="95"
                      value={form.position_percent}
                      onChange={(e) => update({ position_percent: +e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  {t("Diện tích rò (m²)", "Leak area (m²)")}
                  <input
                    required
                    type="number"
                    min="0.00000001"
                    step="any"
                    value={form.area}
                    onChange={(e) => update({ area: +e.target.value })}
                  />
                </label>
              </>
            )}
            <label>
              {leak ? t("Ghi nhận xác minh", "Verification note") : t("Lý do bảo trì", "Reason")}
              <input
                required={leak}
                value={form.notes}
                maxLength={500}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
            {link && (
              <details>
                <summary>{t("Giả lập van kẹt mở", "Simulate stuck valves")}</summary>
                {["START", "END"].map((end) => {
                  const id = "V_" + link.id + "_" + end;
                  return (
                    <label className="row" key={id}>
                      <input
                        type="checkbox"
                        checked={form.unavailable.includes(id)}
                        onChange={(e) =>
                          update({
                            unavailable: e.target.checked
                              ? [...form.unavailable, id]
                              : form.unavailable.filter((v) => v !== id),
                          })
                        }
                      />
                      {id}
                    </label>
                  );
                })}
              </details>
            )}
            <details>
              <summary>{t("Điểm ưu tiên và liên thông", "Priority nodes and bypasses")}</summary>
              <label>
                {t("Nút bắt buộc đủ nước", "Must supply nodes")}
                <input
                  defaultValue={form.priority.join(", ")}
                  placeholder="n1, n350"
                  onChange={(e) =>
                    update({
                      priority: e.target.value
                        .split(",")
                        .map((v) => v.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </label>
              {!leak && (
                <label>
                  {t("Van dự phòng đang đóng (giả định)", "Standby valves initially closed (assumed)")}
                  <input
                    defaultValue={form.standby.join(", ")}
                    placeholder="V_p84_START, V_p570_START"
                    onChange={(e) =>
                      update({
                        standby: e.target.value
                          .split(",")
                          .map((v) => v.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>
              )}
            </details>
            <button disabled={!link} value="draft">
              <Save />
              {t("Lưu nháp", "Save draft")}
            </button>
            <button disabled={!link} className="primary" value="isolate">
              <Waypoints />
              {t("Xác định van cô lập", "Find isolation valves")}
            </button>
          </fieldset>
        </form>
      )}
      <div className="stack">
        <NetworkDiagram
          geo={geo}
          pipe={form.pipe_id}
          actions={iso?.actions}
          area={iso?.disconnected}
          onPipe={!iso && !busy && !c?.alert ? choose : null}
          t={t}
        />
        <section className="panel block">
          <strong>
            {link
              ? link.id +
                " · " +
                link.source +
                " ↔ " +
                link.target +
                " · " +
                link.length?.toFixed(1) +
                " m"
              : t("Chọn một tuyến trên sơ đồ", "Select a pipe on the map")}
          </strong>
          <span className="muted">
            {t(
              "Van hai đầu ống là giả định. Chỉ dùng để diễn tập.",
              "Pipe-end valves are hypothetical. Exercise only.",
            )}
          </span>
          {iso && (
            <button
              className="primary"
              disabled={busy || !iso.feasible}
              onClick={() =>
                run(async () => open(await send(path + "/plans", { revision: c.revision })), true)
              }
            >
              <Play />
              {t("Chạy mô phỏng WNTR", "Run WNTR")}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
