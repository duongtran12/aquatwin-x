import { stamp, inputTime, localISO, elapsed } from "./time";
import {Identity} from "./Access";
import React, { useState } from "react";
import { ClipboardList, Save, Waypoints, Play, FilePenLine, ShieldCheck } from "lucide-react";
import { formData, clock, seconds, send } from "./common";
import NetworkDiagram from "./NetworkDiagram";

import { Lookup } from "./Lookup";

export function PipeField({ geo, value, change, t, locked }) {
  const pipes = geo.links.filter((l) => l.type === "pipe");
  const invalid = value && !pipes.some((l) => l.id === value);
  return (
    <div className="pipe-input">
      <b>{t("Tuyến cần dừng", "Pipe to isolate")}</b>
      <Lookup
        items={pipes}
        value={value}
        onPick={change}
        onType={change}
        t={t}
        locked={locked}
        required
        label={t("Mã ống", "Pipe ID")}
        hint={t("Nhập mã, ví dụ p123…", "Pipe ID, e.g. p123…")}
      />
      <small className={invalid ? "warn" : ""}>
        {invalid
          ? t("Chọn mã có trên mạng L-Town.", "Select a valid L-Town pipe.")
          : locked
            ? t("Ống đã được xác minh trong cảnh báo.", "Verified in the alert.")
            : t("Hoặc chọn trực tiếp trên bản đồ.", "Or select a pipe on the map.")}
      </small>
    </div>
  );
}

export default function Ticket({ initial, record: c, geo, t, open, run, busy, editing, edit, investigation }) {
  const user=React.useContext(Identity);
  const [form, set] = useState(user && initial.type==="leak"?{...initial,verified_by:user}:initial);
  const [dirty, mark] = useState(false);
  const update = (changes) => {
    mark(true);
    if (["area","position_percent","start_time","planned_start","planned_end"].some(k=>k in changes))
      certify(old=>({...old,reviewed:false}));
    set({ ...form, ...changes });
  };
  const leak = form.type === "leak";
  const link = geo?.links.find((l) => l.id === form.pipe_id && l.type === "pipe");
  const correcting = leak && c && c.pipe_id !== form.pipe_id;
  const [proof, certify] = useState({...initial.proof, reviewed:false});
  const [reason, explain] = useState("");
  const exercise = form.area===0.00035 && form.start_time===3600 && form.position_percent===50;
  const iso = !editing && c?.isolation;
  const [dated, setDated] = useState(!!initial.origin);
  const invalidTime =
    (dated && !form.origin) ||
    (leak && form.start_time < 0) ||
    form.planned_start <= 0 ||
    form.planned_end <= form.planned_start ||
    form.planned_end >= form.duration ||
    (leak && form.start_time > form.planned_start);
  const path = "cases/" + c?.id;
  async function save(alsoIsolate) {
    const data=formData(form);
    if(leak)data.proof={...proof,endpoints:[link.source,link.target],parameters:exercise?"exercise":"engineer"};
    const saved = c
      ? await send(path, { ...data, revision: c.revision, correction_reason:reason }, "PATCH")
      : investigation
        ? await send("investigations/"+investigation.id+"/confirm",{...data,investigation_revision:investigation.revision})
        : await send("cases",data);
    open(saved);
    if (alsoIsolate) open(await send("cases/" + saved.id + "/isolation", { revision: saved.revision }));
  }
  const choose = (pipe_id) => {
    if (
      c?.plan_id &&
      form.pipe_id === c.pipe_id &&
      pipe_id !== c.pipe_id &&
      !confirm(
        t(
          "Đổi ống và lưu sẽ cần tính lại phương án. Tiếp tục?",
          "Saving a new pipe will invalidate the plan. Continue?",
        ),
      )
    )
      return;
    if(leak && pipe_id!==form.pipe_id){
      certify({kind:"receipt",reviewed:false});
      update({pipe_id,unavailable:[],notes:"",area:0.00035,start_time:3600,position_percent:50});
    } else update({ pipe_id, unavailable: [] });
  };
  const time = (key, label) => (
    <label>
      {label}
      <input
        type={form.origin ? "datetime-local" : "time"}
        required
        step="300"
        value={inputTime(form, form[key])}
        onChange={(e) => e.target.value && update({ [key]: elapsed(form, e.target.value) })}
      />
    </label>
  );
  return (
    <div className="cols ticket">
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
              {stamp(c, c.planned_start)} → {stamp(c, c.planned_end)} · {iso.disconnected.length}{" "}
              {t("nút tách nguồn", "disconnected nodes")}
            </p>
            {c.unavailable.length > 0 && (
              <p>
                {t("Kẹt mở", "Stuck open")} · {c.unavailable.join(", ")}
              </p>
            )}
            {iso.actions.map((a) => (
              <div className="valve" key={a.valve_id}>
                <b>{a.valve_id}</b> · {a.status==="OPEN"?t("Đóng → Mở → Đóng","Closed → Open → Closed"):t("Mở → Đóng → Mở", "Open → Closed → Open")}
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
                "Đây là kiểm tra kết nối. Áp lực từng nút được tính ở bước mô phỏng.",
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
          data-dirty={dirty}
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!link || invalidTime) return;
            run(() => save(e.nativeEvent.submitter?.value !== "draft"));
          }}
        >
          <h2>
            <ClipboardList />
            {t("Thông tin phiếu", "Case details")}
          </h2>
          <fieldset disabled={busy} className="block">
            <p className="note">L-Town · {t("Mô hình diễn tập, trạng thái đầu theo tệp mạng và các van dự phòng bên dưới. Giờ UTC+7 khi chọn ngày cụ thể.","Exercise using model defaults and closed bypasses below. Calendar times use UTC+7.")}</p>
            <PipeField geo={geo} value={form.pipe_id} change={choose} t={t} locked={false} />
            {leak && link && <>
              <p className="note">{form.pipe_id} · {link.source} ↔ {link.target} · {investigation?.location || t("Đối chiếu đúng hai đầu trên sơ đồ","Check both endpoints on the map")}</p>
              {correcting&&<label>{t("Lý do đính chính · cần mô phỏng và trình lại","Correction reason · simulation and review required")}
                <input required minLength={3} maxLength={500} name="correction" value={reason} onChange={e=>explain(e.target.value)}/>
              </label>}
              {proof.kind==="survey"?<p>{t("Biên nhận khảo sát","Survey evidence")} · {proof.reporter} · {proof.reference.slice(0,8)}</p>:
                <>
                  <label>{t("Mã biên nhận hiện trường","Field receipt ID")}
                    <input required minLength={3} maxLength={100} name="reference" value={proof.reference||""}
                      onChange={e=>certify({...proof,kind:"receipt",reference:e.target.value,reviewed:false})}/></label>
                  <label>{t("Đầu mối cung cấp","Source contact")}
                    <input required minLength={2} maxLength={100} name="reporter" value={proof.reporter||""}
                      onChange={e=>certify({...proof,kind:"receipt",reporter:e.target.value,reviewed:false})}/></label>
                  <label>{t("Thời điểm xác minh · UTC+7","Verified at · UTC+7")}
                    <input type="datetime-local" name="observed" required value={proof.observed_at?.slice(0,16)||""}
                      onChange={e=>certify({...proof,kind:"receipt",observed_at:localISO(e.target.value),reviewed:false})}/></label>
                </>}
            </>}
            {!c?.alert && !investigation?.sources.some(s=>s.alert_id) && (
              <>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={dated}
                    onChange={(e) => {
                      setDated(e.target.checked);
                      update({ origin: null });
                    }}
                  />
                  {t("Dùng ngày giờ cụ thể", "Use calendar dates")}
                </label>
                {dated && (
                  <label>
                    {t("Gốc diễn tập (UTC+7)", "Exercise origin (UTC+7)")}
                    <input
                      type="datetime-local"
                      required
                      step="300"
                      value={form.origin?.slice(0, 16) || ""}
                      onChange={(e) => update({ origin: localISO(e.target.value) })}
                    />
                    <small>
                      {t(
                        "Nhập mốc trước khi dừng ống. Mô hình tính từ đầu ngày.",
                        "Choose a time before closure. Model starts from midnight.",
                      )}
                    </small>
                  </label>
                )}
              </>
            )}
            <div className="row">
              {time("planned_start", t("Đóng van", "Close"))}
              {time("planned_end", t("Mở lại", "Reopen"))}
            </div>
            {invalidTime && (
              <p role="alert">
                {t(
                  "Chọn gốc thời gian trước giờ đóng, giờ rò trong kỳ và không sau giờ đóng. Mở lại sau giờ đóng và trước cuối kỳ.",
                  "Close after midnight and at or after leak onset. Reopen before the simulation ends.",
                )}
              </p>
            )}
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
                    readOnly={!!user} value={form.verified_by}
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
                name="verification-note" value={form.notes}
                maxLength={500}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
            {leak && <label className="row">
              <input required type="checkbox" name="reviewed" checked={proof.reviewed} onChange={e=>certify({...proof,reviewed:e.target.checked})}/>
              {exercise?t("Đã đối chiếu tuyến và chấp nhận giả định mẫu cho lần tính này","I verified the pipe and accept the exercise assumptions"):
                t("Đã đối chiếu tuyến và rà lại giả định do tôi đặt","I verified this pipe and my assumptions")}
            </label>}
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
            <button disabled={!link || invalidTime} value="draft">
              <Save />
              {t("Lưu nháp", "Save draft")}
            </button>
            <button disabled={!link || invalidTime} className="primary" value="isolate">
              <Waypoints />
              {t("Xác định van cô lập", "Find isolation valves")}
            </button>
          </fieldset>
        </form>
      )}
      <div className="stack">
        <NetworkDiagram
          searchable={!!iso || !!c?.alert}
          geo={geo}
          pipe={form.pipe_id}
          actions={iso?.actions}
          remaining={iso?.remaining_path}
          area={iso?.disconnected}
          onPipe={!iso && !busy ? choose : null}
          t={t}
        />
        <section className="panel block">
          <span className="muted">
            {leak && (
              <b>
                {t("Dữ liệu rò giả định", "Assumed leak")} · {form.area} m² · {form.position_percent}% ·{" "}
                {stamp(form, form.start_time)}.{" "}
              </b>
            )}
            {iso
              ? t(
                  "Mô phỏng để xem khu nào thiếu nước khi cô lập.",
                  "Simulate to check supply during isolation.",
                )
              : t(
                  "Chọn đoạn ống và giờ dừng để kiểm tra các van cần đóng.",
                  "Choose a pipe and schedule to check which valves to close.",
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
