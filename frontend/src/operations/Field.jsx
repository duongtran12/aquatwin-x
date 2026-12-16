import {PointOwner} from "./PointJob";
import { Identity } from "./Access";
import { stamp, inputTime, elapsed, dateText, localISO } from "./time";
import React, { useState } from "react";
import { clock, send } from "./common";
import { Role } from "./Access";
import FieldPhotos from "./FieldPhotos";
import {request} from "../api/client";

export function Field({ record: c, t, run, open, busy, readOnly }) {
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
    recheck:t("Trả đo lại","Recheck requested"),
    finish:t("Xác nhận đã gửi đủ","Confirm all submitted"),
    close: t("Chốt ca", "Close case"),
    replan: t("Lập lại phương án", "Replan"),
  };
  const available = state.repaired ? state.restore : state.isolate;
  const pending = Object.keys(state.pending);
  let steps = state.repaired ? ["reading"] : ["repair", "extend"];
  const missing=c.closing_blocks||[];
  const needsFinish=missing.some(b=>b.code==="finish");
  const blocked=missing.some(b=>!["notice","finish"].includes(b.code));
  if (state.repaired && !pending.length && !blocked) steps.unshift(needsFinish?"finish":"close");
  if (available.length) steps = state.repaired ? ["restore", "stuck"] : ["isolate", "stuck", "extend"];
  if (state.stuck) steps = [];
  steps.push("replan");
  const role = React.useContext(Role);
  const [photos,setPhotos]=useState([]);
  const [refresh,update]=useState(0);
  const [photoError,photoFail]=useState("");
  React.useEffect(()=>{
    if(role==="viewer" || !c.field?.length)return;
    const ctrl=new AbortController();
    photoFail("");
    request("/api/cases/"+c.id+"/photos",{signal:ctrl.signal})
      .then(data=>{if(!ctrl.signal.aborted)setPhotos(data)})
      .catch(e=>{if(!ctrl.signal.aborted)photoFail(e.message)});
    return ()=>ctrl.abort()
  },[c.id,c.revision,refresh,role]);
  if (role !== "local") steps = steps.filter((s) => role === (s === "close" ? "lead" : "field"));
  if (readOnly) steps = [];
  const user=React.useContext(Identity);
  const pendingKey="at-pending:"+localStorage.getItem("at-user")+":"+c.id;
  const storage = "field:" + (user?user+":":"") + c.id;
  const [saved, save] = useState(() => JSON.parse(localStorage.getItem(storage) || "null"));
  React.useEffect(() => {
    if (saved && log.some((e) => e.event_id === saved.event_id)) {
      localStorage.removeItem(storage);
      save(null);
    }
  }, [saved, log, storage]);
  const [op, select] = useState(steps[0]);
  const [point,choosePoint]=useState(pending[0]||work.points[0]);
  const rule=work.point_rules?.[point]||{required_m:work.required_m,max_m:100};
  const latest=log.find(e=>e.event_id===state.effective?.[point]);
  const [operator, setOperator] = useState(user || (role === "lead" ? "" : log.at(-1)?.operator || ""));
  const [correcting,correct]=useState(false);
  const [supply,setSupply]=useState("");
  const [pressure,measure]=useState("");
  const [tip,warn]=useState("");
  const exception=op==="reading"&&(supply==="false"||Number(pressure)<rule.required_m||Number(pressure)>rule.max_m||correcting);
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
    if(op==="finish"&&user&&localStorage.getItem(pendingKey)){
      warn(t("Hãy gửi hoặc đối chiếu các bản ngoại tuyến trước.","Review offline entries before confirming."));
      return;
    }
    if (
      ["replan", "close"].includes(op) &&
      !window.confirm(
        op === "close"
          ? t("Chốt ca và khóa nhật ký hiện trường?", "Close this case and lock the log?")
          : t("Lưu phiếu cũ và quay lại lập phương án?", "Archive this order and replan?"),
      )
    )
      return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of ["minute", "expected_end"]) {
      if (fields[k]) fields[k] = elapsed(c, fields[k]) / 60 + Number(fields[k + "_day"] || 0) * 1440;
      delete fields[k + "_day"];
    }
    if(fields.point_due)fields.point_due=localISO(fields.point_due);
    if(op==="reading"){
      if(correcting && latest){
        fields.corrects=latest.event_id;
        fields.minute=latest.minute;
        fields.device=latest.instrument;
        if(fields.note.trim().length<4)return warn(t("Ghi lý do sửa số đo.","Enter the correction reason."));
      }else if((fields.minute<state.last || log.some(r=>r.checksum===work.checksum&&r.action==="reading"&&r.minute===fields.minute&&r.instrument===fields.device))&&fields.time_reason.trim().length<4)
        return warn(t("Máy đo trùng giờ hoặc gửi muộn. Ghi căn cứ giờ đo.","Give a reason for late or simultaneous measurements."));
    }
    if (localStorage.getItem(storage)) {
      save(JSON.parse(localStorage.getItem(storage)));
      return;
    }
    if (
      op === "reading" &&
      (fields.supplied === "false" || Number(fields.pressure_m) < work.required_m) &&
      !user && !fields.owner.trim()
    ) {
      const owner = e.currentTarget.elements.owner;
      owner.setCustomValidity(
        t("Nhập người xử lý cho điểm chưa đủ nước.", "Enter the person following up on this point."),
      );
      owner.reportValidity();
      return;
    }
    if (
      (op!=="reading" && fields.minute < state.last) ||
      fields.minute > 2880 ||
      (fields.expected_end != null &&
        (fields.expected_end > 2880 ||
          fields.expected_end <= Math.max(fields.minute, c.extended_until || work.end / 60)))
    ) {
      const field = e.currentTarget.elements[fields.expected_end != null ? "expected_end" : "minute"];
      field.setCustomValidity(
        t("Kiểm tra lại giờ, thứ tự và giới hạn 48 giờ.", "Check time, order and the 48-hour limit."),
      );
      field.reportValidity();
      field.setCustomValidity("");
      return;
    }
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
  const timeField = (name, title, mins) => (
    <div className="field-time">
      <label>
        {title}
        <input
          type={c.origin ? "datetime-local" : "time"}
          name={name}
          required
          step={60}
          defaultValue={inputTime(c, mins * 60)}
        />
      </label>
      {!c.origin && (
        <select
          aria-label={title + t(" · ngày", " · day")}
          name={name + "_day"}
          defaultValue={Math.floor(mins / 1440)}
        >
          <option value={0}>{t("Ngày diễn tập", "Exercise day")}</option>
          <option value={1}>{t("Ngày kế tiếp", "Next day")}</option>
          <option value={2}>+2</option>
        </select>
      )}
    </div>
  );
  return (
    <section className="panel" id="field" tabIndex="-1">
      <h2>
        {t("Nhật ký hiện trường", "Field log")}
        <small>{t("Diễn tập · chỉ ghi nhật ký", "Exercise · log only")}</small>
      </h2>
      <div className="block">
        <b>
          {t("Dự kiến", "Planned")} · {stamp(c, work.start)} → {stamp(c, work.end)} · {work.required_m} m
        </b>

        {user&&role==="field"&&!readOnly&&state.repaired&&!state.restore.length&&<p>
          {localStorage.getItem(pendingKey)&&<a role="alert" href="/offline.html">{t("Còn bản ngoại tuyến cần xử lý. ","Review pending offline entries. ")}</a>}
          <a href={"/offline.html?case="+c.id}>{t("Chuẩn bị ghi ngoại tuyến","Prepare offline readings")}</a>
        </p>}
        {state.repaired && (
          <div className="note">
            {work.points.length - pending.length}/{work.points.length}{" "}
            {t("điểm đã đạt", "checks passed")} · {t("Ngưỡng", "Target")} {work.required_m} m
          </div>
        )}
        {Object.values(c.point_jobs||{}).map(j=><p key={j.id}>
          <b>{j.asset} · {j.pressure_m} m</b> · {j.holder} {j.state==="assigned"&&" → "+j.recipient} · {j.state==="done"?t("Đã đạt","Passed"):dateText(j.due,true)}
          {j.state!=="done"&&(role==="lead"||[j.holder,j.recipient].includes(user))&&<a href={"?point="+j.id}> · {t("Xem việc đo lại","View recheck")}</a>}
        </p>)}
        {state.repaired && pending.length > 0 && (
          <div className="warn">
            {t("Còn kiểm tra", "Pending")} · {pending.map((n) => n + " " + state.pending[n]).join(", ")}
          </div>
        )}
        {saved && ["local", saved.action === "close" ? "lead" : "field"].includes(role) && (
          <div className="note wrap">
            {t("Chờ gửi · chỉ lưu trên máy", "Awaiting sync · saved locally")} · {actions[saved.action]}{" "}
            {saved.asset} · {saved.note}
            <button
              disabled={readOnly || busy || saved.revision !== c.revision}
              onClick={() => sync(saved)}
            >
              {t("Gửi lại", "Retry sync")}
            </button>
            {saved.revision !== c.revision &&
              t("Phiên bản đã đổi. Đối chiếu nhật ký.", "Revision changed. Review log.")}
            <button
              onClick={() => {
                if (
                  !window.confirm(t("Xóa bản ghi chưa gửi trên máy này?", "Discard this unsent entry?"))
                )
                  return;
                localStorage.removeItem(storage);
                save(null);
              }}
            >
              {t("Bỏ bản cục bộ", "Discard local copy")}
            </button>
          </div>
        )}
        {steps.length > 0 && c.state !== "closed" && (
          <p className="muted">
            {state.stuck
              ? t(
                  "Van bị kẹt. Lập lại phương án để kỹ sư kiểm tra.",
                  "Valve stuck. Replan for engineering review.",
                )
              : t(
                  "Ghi giờ thực hiện. Chỉ xác nhận sau khi đã kiểm tra.",
                  "Log the time performed. Confirm after verification.",
                )}
          </p>
        )}
        {!saved && steps.length > 0 && c.state !== "closed" && (
          <form
            onSubmit={submit}
            onInput={(e) => {
              e.currentTarget.dataset.dirty = "true";
              e.currentTarget.elements.owner?.setCustomValidity("");
            }}
          >
            <fieldset disabled={!!busy} className="ct-fields">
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
              {op==="finish"?<><input type="hidden" name="minute" value={inputTime(c,state.last*60)}/>
                {!c.origin&&<input type="hidden" name="minute_day" value={Math.floor(state.last/1440)}/>}
                <p>{t("Chỉ xác nhận khi tổ đã gửi đủ số đo, ảnh và không còn bản nháp trên thiết bị khác.","Confirm all readings and photos are sent and no drafts remain on other devices.")}</p></>:
                op==="reading"&&correcting&&latest?<b>{stamp(c,latest.minute*60)} · {latest.instrument}</b> :
                timeField("minute", t("Giờ thực hiện · diễn tập", "Performed at · exercise"), op==="reading"?Math.min(2880,state.last+1):state.last || work.start / 60)}
              {["isolate", "restore", "stuck"].includes(op) && (
                <label>
                  {t("Van", "Valve")}
                  <select name="asset">
                    {available.map(v=>{
                      const row=work.actions.find(a=>a.valve_id===v);
                      const target=state.repaired?row.before:row.status;
                      return <option key={v} value={v}>{v} · {target==="OPEN"?t("Mở","Open"):t("Đóng","Close")}</option>
                    })}
                  </select>
                </label>
              )}
              {op === "extend" &&
                timeField(
                  "expected_end",
                  t("Giờ kết thúc mới", "New end"),
                  Math.max(c.extended_until || work.end / 60, state.last) + 30,
                )}
              {op === "reading" && (
                <>
                  <label>
                    {t("Điểm đo", "Measurement node")}
                    <select name="asset" value={point} onChange={e=>{choosePoint(e.target.value);correct(false)}}>
                      {[...pending, ...work.points.filter((n) => !pending.includes(n))].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Áp lực (m)", "Pressure (m)")}
                    <input type="number" step="any" min="0" max="1000" name="pressure_m" required value={pressure} onChange={e=>measure(e.target.value)}/>
                    <small>{t("Diễn tập · đạt từ","Exercise · target")} {rule.required_m} m · {t("Dải đo","Range")} 0–{rule.max_m} m</small>
                    {Number(pressure)>rule.max_m&&<b className="warn">{t("Bất thường. Lưu để xác minh, chưa tính đạt.","Out of range. Save for review only.")}</b>}
                  </label>
                  <label>
                    {t("Tình trạng cấp", "Supply")}
                    <select required name="supplied" defaultValue="" onChange={e=>setSupply(e.target.value)}>
                      <option value="">—</option>
                      <option value="true">{t("Có nước", "Supplied")}</option>
                      <option value="false">{t("Mất nước", "Outage")}</option>
                    </select>
                  </label>
                  {latest&&latest.operator===operator&&<label>
                    <input type="checkbox" checked={correcting} onChange={e=>correct(e.target.checked)}/>
                    {t("Sửa lỗi nhập lần trước","Correct previous entry")} · {latest.pressure_m} m · {stamp(c,latest.minute*60)}
                  </label>}
                  {!correcting&&<>
                    <label>{t("Máy đo diễn tập","Exercise meter")}<input name="device" defaultValue={"LT-"+(operator||"01")} required maxLength="80"/></label>
                    <label>{t("Căn cứ giờ đo khi trùng hoặc gửi muộn","Reason for same time or late reading")}<input name="time_reason" maxLength="500"/></label>
                  </>}
                  {tip&&<p role="alert" className="warn">{tip}</p>}
                  <PointOwner t={t} user={user} needed={supply==="false"||!!pressure&&(Number(pressure)<rule.required_m||Number(pressure)>rule.max_m)}/>
                </>
              )}
              <label>
                {t("Người ghi", "Recorder")}
                <input
                  name="operator"
                  readOnly={!!user} value={operator}
                  onChange={(e) => setOperator(e.target.value)}
                  required
                />
              </label>
              {op!=="finish"&&<label>
                {op==="reading"&&!exception?t("Ghi chú nếu cần","Optional note"):t("Nội dung hoặc lý do","Details or reason")}
                <input required={op!=="reading"||exception} name="note" maxLength="500"/>
              </label>}
              <button className="primary">{op==="finish"?actions.finish:t("Lưu nhật ký", "Save event")}</button>
            </fieldset>
          </form>
        )}
        {photoError && <button onClick={()=>update(v=>v+1)}>{t("Tải lại ảnh","Reload photos")} · {photoError}</button>}
        <details open={readOnly || !steps.length || !!log.length}>
          <summary>
            {t("Thao tác đã ghi", "Saved entries")} · {log.length}
          </summary>
          {log
            .slice()
            .reverse()
            .map((e) => (
              <div id={"proof-"+e.event_id} className="line" key={e.event_id}>
                <strong>
                  {stamp(c, e.minute * 60)} · {actions[e.action]} {e.asset} {e.actual_status}
                </strong>
                {e.pressure_m != null && (
                  <span>
                    {e.pressure_m} m · {e.supplied ? t("Có nước", "Supply") : t("Mất nước", "Outage")}{" "}
                    {e.owner} · {e.instrument}
                    {e.quality==="verify" && <b className="warn">{t("Ngoài dải đo","Out of range")}</b>}
                    {e.corrects && t(" · Đã đính chính"," · Correction")}
                    {e.time_reason && " · "+e.time_reason}
                    {state.effective?.[e.asset]===e.event_id&&<b>{t(" · Mới nhất"," · Current")}</b>}
                  </span>
                )}
                {e.expected_end && <span>→ {stamp(c, e.expected_end * 60)}</span>}
                <span>
                  {e.operator} · {e.note}
                </span>
                <small>
                  {t("Đồng bộ", "Synced")} {dateText(e.at, true)} UTC+7
                </small>
                {e.action==="repair"&&work.photo_policy==="repair_after"&&<small>{t("Cần ảnh sau sửa trước khi báo hoàn tất","Repair photo required before confirmation")}</small>}
                <FieldPhotos record={c} event={e} photos={photos} t={t} reload={changed=>changed?open(changed):update(v=>v+1)}
                 editable={["field","local"].includes(role) && c.state==="active" && !c.handoff && !c.hold && e.action!=="finish" && work.checksum===e.checksum}/>
              </div>
            ))}
        </details>
      </div>
    </section>
  );
}
