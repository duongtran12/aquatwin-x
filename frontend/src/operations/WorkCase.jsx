import {Coverage} from "./Zones";
import Conflicts from "./Conflicts";
import Amend from "./Amend";
import {request} from "../api/client";
import Documents from "./Documents";
import {Identity} from "./Access";
import React, { useState, useEffect } from "react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import Comparison from "./Comparison";
import Ticket from "./Ticket";
import Handover from "./Handover";
import Impact from "./Impact";
import { Field } from "./Field";
import { Exports } from "./Archive";
import { Coordination, ShiftLog } from "./Coordination";
import { taskNames } from "./WorkQueue";
import { stamp } from "./time";
import Guide from "./Guide";

function step(c) {
  if(c.stop_review)return ["engineer","stop_review","exports"];
  if (c.state === "closed") return ["viewer", "closed", "impact"];
  if (c.hold) return ["lead","hold","dispatch"];
  if (c.needs_reconciliation) return ["engineer", "reconcile", "dispatch"];
  if (c.state === "pending") return ["lead", "review", "review"];
  if (c.work) {
    if (!c.dispatch) return ["lead", "assign", "dispatch"];
    if (!c.dispatch.accepted) return ["field", "accept", "dispatch"];
    const p = c.progress;
    if (p?.stuck) return ["field", "replan", "log"];
    if (!p?.repaired) return ["field", p && !p.isolate.length ? "repair" : "isolate", "log"];
    if (p.restore.length) return ["field", "restore", "log"];
    if (Object.keys(p.pending).length) return ["field", "reading", "log"];
    if(c.closing_blocks?.some(b=>["photo","finish","point"].includes(b.code)))return ["field","finish","log"];
    return ["lead", "close", "log"];
  }
  return ["engineer", c.state, c.plan_id ? "impact" : "prepare"];
}

export default function WorkCase(props) {
  const { record: c, t, role, engineer, edit, geo, busy, back } = props;
  const names = taskNames(t);
  const [owner, task, stage] = step(c);
  const isLead = ["local", "lead"].includes(role);
  const mine = role === "local" || owner === role;
  const defaultTab = c.stop_review?"exports":c.handoff ? "receive" : !c.hold && c.notice_due && isLead ? "notice" : stage;
  const [tab, set] = useState(defaultTab);
  const [preview, view] = useState(null);
  const [changed] = useState(() => Number(sessionStorage.getItem("seen:" + c.id) || 0));
  useEffect(() => {
    sessionStorage.setItem("seen:" + c.id, String(c.revision));
  }, [c.id, c.revision]);
  const work = c.work,
    locked = !!(c.handoff || c.hold || c.stop_review),
    closed = c.state === "closed";
  const user=React.useContext(Identity);
  const marker="at-pending:"+localStorage.getItem("at-user")+":"+c.id;
  const pending=React.useSyncExternalStore(
    notify=>{
      window.addEventListener("storage",notify);
      return ()=>window.removeEventListener("storage",notify);
    },
    ()=>Boolean(user&&localStorage.getItem(marker))
  );
  const unsent = pending || !!localStorage.getItem("field:" + (user?user+":":"") + c.id);
  const canTransfer = mine && !closed && !locked && task !== "accept" && !unsent;
  const change = (k) => {
    if (
      k !== tab &&
      document.querySelector("[data-dirty=true]") &&
      !confirm(t("Bỏ thay đổi chưa lưu?", "Discard unsaved changes?"))
    )
      return;
    set(k);
    view(null);
  };
  // A plan stores intervals by priority node. The map needs the case's node IDs.
  const previewCase = preview ? { ...c, ...preview, priority: c.priority ?? [] } : c;
  const picked = c.options?.find((o) => o.plan_id === c.plan_id);
  const tabs = [
    ["prepare", t("Chuẩn bị", "Prepare"), !c.plan_id && !c.needs_reconciliation],
    ["impact", t("Tác động", "Impact"), c.plan_id],
    ["guide", t("Giải thích từng bước","Walkthrough"), c.plan_id],
    ["review", t("Phương án", "Plan"), c.plan_id],
    ["dispatch", t("Giao nhận", "Dispatch"), work || c.needs_reconciliation],
    ["log", t("Hiện trường", "Field"), work],
    ["notice", t("Thông báo", "Notice"), work],
    ["exports", t("Hồ sơ ca", "Case files"), true],
    ["transfer", t("Giao ca", "Transfer shift"), canTransfer],
    ["receive", t("Nhận ca", "Receive shift"), c.handoff],
  ].filter((row) => row[2]);
  const next = c.handoff ? "receive" : defaultTab === "notice" ? "notice" : task;
  const focusReview =
    tab === "impact" && !preview && mine && !locked && c.state === "simulated" && !picked?.reason;
  const kind =
    task === "reconcile"
      ? "reconcile"
      : c.dispatch && !c.dispatch.accepted && mine
        ? "accept"
        : "assign";
  const coord = (kind) => <Coordination {...props} kind={kind} key={kind} />;
  const canAct = !closed && !locked && mine;
  const changes = c.coordination?.at(-1),
    latest = c.field?.at(-1);
  if(c.state==="cancelled")return <><button onClick={back}>{t("Việc trong ca","Shift work")}</button><Amend {...props}/><Documents {...{c,t,task}}/></>
  return (
    <>
      <Conflicts c={c} t={t}/>
      <Amend {...props}/>
      <Documents {...{c,t,task}}/>
      {c.type==="leak"&&<section className="note wrap">
        <b>{c.proof ? c.proof.endpoints.join(" ↔ ") : t("Thiếu căn cứ xác minh","Verification required")}</b>
        {c.proof && <> · {c.proof.reporter} · {c.proof.reference.slice(0,12)}</>}
        <p>{c.proof?.parameters==="engineer"?t("Giả định của kỹ sư","Engineer assumptions"):t("Giả định diễn tập","Exercise assumptions")}
          {" · "}{c.area} m² · {c.position_percent}% · {stamp(c,c.start_time)}</p>
        {c.investigation_id&&engineer&&<a href={"?investigation="+c.investigation_id}>{t("Tra tin gốc","Source report")}</a>}
        {engineer && c.state==="pending" && !locked && <button disabled={!geo} onClick={()=>edit(true)}>
          {t("Đính chính ống và thu hồi trình duyệt","Correct pipe and withdraw submission")}
        </button>}
      </section>}
      {c.closing_blocks?.length>0&&c.progress?.repaired&& <section className="panel block">
        <b>{t("Điều kiện chốt ca","Closure checks")}</b>
        {c.closing_blocks.map(b=><p key={b.code+b.asset}>
          {({photo:t("Thiếu ảnh sau sửa","Repair photo missing"),finish:t("Chưa xác nhận gửi đủ","Team confirmation pending"),
            notice:t("Chưa rà soát gia hạn","Review extension"),reading:t("Cần kiểm tra cấp lại","Verify supply"),
            point:t("Việc đo lại đang mở","Open recheck"),restore:t("Chưa khôi phục đủ","Restore pending"),
            handoff:t("Chờ đối chiếu","Reconciliation pending"),accept:names.accept})[b.code]}
          {b.code!=="photo"&&" "+b.asset} · {b.owner==="lead"?names.lead:b.owner}
          {b.code==="point"&&(isLead||c.point_jobs[b.asset]?.holder===user||c.point_jobs[b.asset]?.recipient===user)?
            <a href={"?point="+c.point_jobs[b.asset].id}> · {t("Mở việc","View task")}</a>:
            <button onClick={()=>{change(b.code==="notice"?"notice":"log");
              requestAnimationFrame(()=>document.getElementById(b.code==="photo"?"proof-"+b.asset:"field")?.scrollIntoView())}}>
              {b.code==="notice"?names.notice:t("Xem nhật ký","View log")}</button>}
        </p>)}
      </section>}
      {task==="close"&&isLead&&!locked&&<details className="at-docs"><summary>{t("Trả phiếu để đo lại","Return for another reading")}</summary>
      <form className="at-line" onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));props.run(async()=>props.open(await request("/api/cases/"+c.id+"/field",{method:"POST",body:JSON.stringify({...data,operator:user||data.operator,revision:c.revision,minute:c.progress.last,event_id:crypto.randomUUID(),checksum:work.checksum,action:"recheck"})})))}}>
      <select name="asset">{work.points.map(n=><option key={n}>{n}</option>)}</select>
      {!user&&<input name="operator" required placeholder={t("Trưởng ca","Lead")}/>}
      <input name="note" required maxLength={500} placeholder={t("Lý do trả lại","Reason")}/>
      <button disabled={!!busy}>{t("Yêu cầu đo lại","Request recheck")}</button></form></details>}
      <div className="case-next">
        <button onClick={back} disabled={!!busy}>
          <ChevronLeft />
          {t("Việc trong ca", "Shift work")}
        </button>
        <span role="status">
          <b>
            {closed
              ? t("Đã chốt · Chỉ đọc", "Closed · Read only")
              : names[defaultTab === "notice" ? "lead" : owner] + " · " + names[next]}
          </b>
          {c.handoff && " · " + c.handoff.operator + " → " + c.handoff.recipient}
          {c.state === "returned" && " · " + c.decisions.at(-1).request.reason}
          {c.dispatch && " · " + c.dispatch.team + " / " + c.dispatch.recipient}
          {task === "reading" &&
            " · " +
              Object.keys(c.progress.pending).length +
              "/" +
              work.points.length +
              t(" điểm còn thiếu", " points pending")}
          {!mine && !closed && !locked && (
            <small>
              {t(
                "Đang chờ vai phụ trách. Có thể quay về danh sách việc.",
                "Waiting for the responsible role. You may return to your work list.",
              )}
            </small>
          )}
        </span>
        {focusReview && (
          <button disabled={!!busy} className="primary" onClick={() => change("review")}>
            {t("Xem và trình phương án", "Review and submit")}
            <ArrowRight />
          </button>
        )}
      </div>
      {changed > 0 && changed < c.revision && (
        <small>
          {t("Từ lần xem trước", "Since last view")} · v{changed} → v{c.revision} · {names[c.state]} ·{" "}
          {latest?.note || changes?.note || c.decisions?.at(-1)?.request.reason || c.pipe_id}
        </small>
      )}
      {c.extended_until && (
        <div className="note wrap">
          {t("Dự kiến mới", "Revised end")} · {stamp(c, c.extended_until * 60)} ·{" "}
          {t("Chưa có dự báo cho khoảng gia hạn.", "No forecast for the extension.")}{" "}
          {c.notice_due && t("Cần rà soát thông báo.", "Review notice required.")}
        </div>
      )}
      {pending&&tab!=="log"&&<a href="/offline.html">{t("Mở gói ngoại tuyến trước khi bàn giao","Review offline entries before transfer")}</a>}
      {unsent && !pending && tab !== "log" && (
        <p role="alert">
          {t(
            "Có ghi nhận chưa đồng bộ trên máy. Mở Hiện trường để đối chiếu.",
            "Local entry awaiting sync. Open Field to check.",
          )}
        </p>
      )}
      <div className="case-tabs">
        {tabs.map(([k, name]) => (
          <button key={k} disabled={!!busy} aria-pressed={tab === k} onClick={() => change(k)}>
            {name}
          </button>
        ))}
      </div>
      {tab === "prepare" &&
        (engineer && !locked && geo ? (
          <Ticket {...props} edit={() => edit(true)} />
        ) : (
          <div className="panel block">
            {t("Chờ kỹ sư hoàn thiện phiếu", "Awaiting engineer")} · {c.pipe_id} · {c.notes}
          </div>
        ))}
      {tab === "guide" && <Guide record={c} t={t} {...{engineer, busy, locked}} run={props.run} open={props.open}/>}
      {tab === "impact" && (
        <>
          {c.state === "simulated" && (
            <Comparison {...props} engineer={engineer && !locked} preview={preview} view={view} />
          )}
          {preview && (
            <div className="note between">
              {t("Xem thử · chưa đổi phương án", "Preview · plan unchanged")}
              <button onClick={() => view(null)}>{t("Về bản đang dùng", "Current plan")}</button>
            </div>
          )}
          <Impact
            key={previewCase.plan_id}
            record={previewCase}
            t={t}
            edit={
              engineer && geo && !work && !locked && c.state !== "pending" && !preview
                ? () => edit(true)
                : null
            }
          />
        </>
      )}
      {tab === "review" && <Handover {...props} busy={!!busy || locked} />}
      {tab === "dispatch" && (
        <>
          {work && <Handover {...props} busy={busy||locked}/>}
          {isLead && !c.stop_review && c.hold && coord("release")}
          {isLead && !locked && owner==="field" && c.dispatch?.accepted && <details>
            <summary>{t("Tổ đang làm mất liên lạc","Lost contact with team")}</summary>{coord("hold")}</details>}
          {!locked &&
            ((isLead && work && !c.dispatch?.accepted && c.state === "approved") ||
              (canAct && (task === "accept" || task === "reconcile"))) && (
              <>
                {canAct && task === "accept" && <>{coord("accept")}<details><summary>{names.decline}</summary>{coord("decline")}</details></>}
                {isLead &&
                  work &&
                  c.state === "approved" &&
                  (!c.dispatch ? (
                    coord("assign")
                  ) : (
                    <details>
                      <summary>{t("Giao lại trước khi nhận", "Reassign before acceptance")}</summary>
                      {coord("assign")}
                    </details>
                  ))}
                {kind === "reconcile" && coord("reconcile")}
              </>
            )}
          <ShiftLog c={c} t={t} />
        </>
      )}
      {tab === "notice" && (
        <>
          <section className="panel block">
            <b>{t("Dự thảo nội bộ · chưa có địa chỉ hộ", "Internal draft · no customer mapping")}</b>
            <p>
              {c.notes || names[c.type]} · {stamp(c, work.start)} – {stamp(c, work.end)}
            </p>
            <Coverage option={picked} t={t}/>
            {work.groups.map((g, i) => (
              <div key={i}>
                {names[g.status]} · {stamp(c, g.start)} – {stamp(c, g.end)} · {g.nodes.join(", ")}
              </div>
            ))}
            {!work.groups.length && t("Không dự báo nút thiếu nước.", "No predicted deficits.")}
            {c.notice_review && (
              <small>
                {c.notice_review.operator} · {c.notice_review.channel} · {c.notice_review.note}
              </small>
            )}
          </section>
          {!locked && !closed && isLead && coord("notice")}
          <Handover {...props} />
        </>
      )}
      {tab === "log" && (
        <Field
          {...props}
          readOnly={!canAct || !c.dispatch?.accepted || (task === "close" && c.notice_due)}
        />
      )}
      {tab === "transfer" && canTransfer && coord("transfer")}
      {tab === "receive" && !c.stop_review && c.handoff && <>
        {mine && (!user||user===c.handoff.recipient) ? <>{coord("receive")}
          <details><summary>{names.decline}</summary>{coord("decline")}</details></> :
          <div className="note">{t("Đang chờ","Waiting for")} {c.handoff.recipient} · {c.handoff.note}</div>}
        {isLead && coord("recall")}
        <ShiftLog c={c} t={t}/>
      </>}
      {tab === "exports" && (
        <>
          <ShiftLog c={c} t={t} />
          <Exports {...props} />
        </>
      )}
    </>
  );
}
