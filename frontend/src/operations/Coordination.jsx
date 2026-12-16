import { Identity, Role } from "./Access";
import {request} from "../api/client";
import React, { useState } from "react";
import { ClipboardCheck, ArrowRight } from "lucide-react";
import { dateText, localISO, stamp } from "./time";
import { send } from "./common";

export function Coordination({ record: c, kind, t, run, open, busy }) {
  const user=React.useContext(Identity), role=React.useContext(Role);
  const [people,setPeople]=useState([]), [chosen,pick]=useState("");
  React.useEffect(()=>{if(user)request("/api/me/team").then(setPeople).catch(()=>setPeople([]))},[user]);
  const shift = c.handoff,
    issued = c.dispatch;
  const resolving = ["recall","release"].includes(kind);
  const completed = (c.field||[]).filter(e=>e.checksum===c.work?.checksum)
    .map(e=>stamp(c,e.minute*60)+" · "+(e.asset||e.action)+" "+(e.pressure_m??e.actual_status??e.action)).join(", ").slice(-500);
  const receive = kind === "receive",
    accepting = kind === "accept";
  const to = kind==="release" ? c.hold : kind==="hold" ? issued :
    kind==="decline" ? shift||issued : receive||kind==="recall" ? shift : accepting ? issued : null;
  const assign = kind === "assign",
    transfer = kind === "transfer";
  const names = {
    recall:t("Thu hồi bàn giao","Recall handoff"),
    release:t("Xác nhận đối chiếu và tiếp tục","Resume after reconciliation"),
    hold:t("Tạm giữ để đối chiếu","Hold for reconciliation"),
    decline:t("Từ chối nhận","Decline"),
    assign: t("Giao đội hiện trường", "Dispatch team"),
    accept: t("Xác nhận nhận phiếu", "Accept work order"),
    transfer: t("Bàn giao ca trực", "Hand over shift"),
    receive: t("Nhận bàn giao ca", "Receive shift"),
    notice: t("Ghi rà soát thông báo", "Record notice review"),
    reconcile: t("Xác nhận đã đối chiếu trạng thái gốc", "Confirm initial positions verified"),
  };
  const [event] = useState(() => crypto.randomUUID());
  const submit = (e) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if ((accepting || receive) && user) fields.note = names[kind];
    if(resolving && !fields.recipient) delete fields.due;
    if (fields.due) fields.due = localISO(fields.due);
    if (
      kind === "reconcile" &&
      !confirm(
        t(
          "Đã kiểm tra và xác nhận toàn bộ trạng thái ban đầu trùng với mô hình?",
          "Have all initial positions been verified against the model?",
        ),
      )
    )
      return;
    run(async () =>
      open(
        await send("cases/" + c.id + "/coordination", {
          ...fields,
          revision: c.revision,
          action: kind,
          checksum: c.work?.checksum || "",
          event_id: event,
          reference: to?.event_id || "",
        }),
      ),
    );
  };
  const input = (name, title, limit = 80, type = "text") => user && name==="operator" ? <input type="hidden" name="operator" value={user}/> : user && name==="recipient" ? <label>{title}<select name="recipient" value={chosen} required={!resolving} onChange={e=>pick(e.target.value)}>
  <option value="">{t("Chọn thành viên","Choose member")}</option>
  {people.filter(p=>p.role===(assign||kind==="release"?"field":kind==="recall"?shift.role:role)&&p.username!==user&&!(kind==="recall"&&p.username===shift.recipient)).map(p=><option key={p.username} value={p.username}>{p.username} · {p.team}</option>)}</select></label> : (
    <label>
      {title}
      <input name={name} type={type} maxLength={limit} required={!(resolving&&name==="recipient")} defaultValue={name==="completed"?completed:undefined}/>
    </label>
  );
  return (
    <section className="panel coord">
      <h2>
        <ClipboardCheck />
        {names[kind]}
      </h2>
      <form
        className="block"
        onSubmit={submit}
        onInput={(e) => (e.currentTarget.dataset.dirty = "true")}
      >
        {to && (
          <div className="note">
            <div>
              <b>
                {to.team} {to.operator} → {to.recipient}
              </b>{" "}
              {to.due && " · "+dateText(to.due, true)+" UTC+7"}
              {to.completed && (
                <p>
                  {t("Đã làm", "Completed")} · {to.completed}
                </p>
              )}
              <p>{to.note}</p>
              {to.exception && (
                <p>
                  {to.exception} · {to.evidence}
                </p>
              )}
            </div>
          </div>
        )}
        {kind === "reconcile" && (
          <>
            <p className="warn">
              {t(
                "Dừng lập phương án nếu hiện trạng còn khác mô hình. Kiểm tra từng van và ghi căn cứ trước khi tiếp tục.",
                "Pause planning while positions differ. Verify each valve and record the evidence.",
              )}
            </p>
            {c.superseded?.at(-1)?.actions.map((a) => {
              const last = c.field
                .filter((e) => e.checksum === c.superseded.at(-1).checksum && e.asset === a.valve_id)
                .at(-1);
              return (
                <div className="line" key={a.valve_id}>
                  {a.valve_id} · {a.before} →{" "}
                  {last
                    ? stamp(c, last.minute * 60) + " · " + (last.actual_status || last.action)
                    : t("Chưa ghi", "Not logged")}
                </div>
              );
            })}
            {input("evidence", t("Bằng chứng đối chiếu", "Evidence of verification"), 500)}
          </>
        )}
        <fieldset disabled={!!busy} className="ct-fields">
          {input(
            "operator",
            to
              ? t("Tên người nhận theo phiếu", "Recipient name as assigned")
              : t("Người ghi nhận", "Recorded by"),
          )}
          {assign && user && <input type="hidden" name="team" value={people.find(p=>p.username===chosen)?.team||""}/>}
          {assign && !user && (
            <label>
              {t("Đội diễn tập", "Exercise team")}
              <select name="team">
                <option>A</option>
                <option>B</option>
                <option>C</option>
              </select>
            </label>
          )}
          {resolving && <>
            <p>{t("Người đang giữ việc","Current holder")} · {issued?.recipient||shift?.operator}</p>
            <p>{t("Nhật ký gần nhất","Latest records")} · {completed||"—"}</p>
            <p>{t("Đối chiếu công việc, ảnh và ghi nhận chưa gửi với tổ. Để trống người thay thế khi người giữ việc tiếp tục.",
              "Check work, photos and pending entries with the team. Leave the replacement blank to keep the current holder.")}</p>
            {input("evidence", t("Căn cứ đối chiếu","Reconciliation evidence"),500)}
            {input("recipient",t("Người thay thế nếu cần","Replacement if needed"))}
            {(chosen || !user)&&<label>{t("Hạn nhận thay · UTC+7","Accept by · UTC+7")}
              <input type="datetime-local" name="due" required={!!chosen}/></label>}
          </>}
          {(assign || transfer) && (
            <>
              {input("recipient", t("Giao cho", "Assign to"))}
              {input("due", t("Hạn nhận (UTC+7)", "Accept by (UTC+7)"), 80, "datetime-local")}
            </>
          )}
          {transfer && (
            <>
              {input("completed", t("Việc đã làm", "Work completed"), 500)}
              {input("exception", t("Ngoại lệ hoặc ghi không có", "Exceptions or none"), 500)}
              {input("evidence", t("Bằng chứng bàn giao", "Shift evidence"), 500)}
            </>
          )}
          {kind === "notice" && input("channel", t("Kênh dự kiến", "Proposed channel"), 100)}
          {(!(user&&(accepting||receive)))&&input(
            "note",
            resolving || kind==="hold" || kind==="decline" ? t("Lý do","Reason") : transfer ? t("Việc còn lại", "Remaining work") : t("Nội dung ghi nhận", "Record details"),
            500,
          )}
          <button disabled={!!busy} className="primary">
            {names[kind]}
            <ArrowRight />
          </button>
        </fieldset>
      </form>
    </section>
  );
}

export function ShiftLog({ c, t }) {
  return (
    <section className="panel block">
      <b>{t("Lịch sử giao nhận", "Assignment history")}</b>
      {c.coordination?.length ? (
        c.coordination.map((e) => (
          <div key={e.event_id} className="line wrap">
            <b>
              {
                {
                  recall:t("Thu hồi bàn giao","Recalled"),
                  release:t("Đã đối chiếu","Reconciled"),
                  hold:t("Tạm giữ","Held"),
                  decline:t("Từ chối","Declined"),
                  assign: t("Giao phiếu", "Assigned"),
                  accept: t("Nhận phiếu", "Accepted"),
                  transfer: t("Giao ca", "Transfer"),
                  receive: t("Nhận ca", "Received"),
                  notice: t("Rà soát", "Review"),
                  reconcile: t("Đối chiếu", "Verified"),
                }[e.action]
              }
            </b>
            <span>
              {e.operator} {e.recipient && "→ " + e.recipient} · {e.team || e.channel} {e.note} {e.previous&&" · "+e.previous} {e.evidence&&" · "+e.evidence}
            </span>
            <small>
              {dateText(e.at, true)} UTC+7 · v{e.revision}
            </small>
          </div>
        ))
      ) : (
        <p>{t("Chưa có lượt giao nhận.", "No assignments yet.")}</p>
      )}
    </section>
  );
}
