import React,{useState} from "react";
import {stamp} from "./time";
import {send} from "./common";

export default function Amend({record:c,role,t,open,run,busy}){
  const [reading,set]=useState("");
  const lead=["lead","local"].includes(role);
  const engineer=["engineer","local"].includes(role);
  const stop=c.stop_review, ask=c.proposal, follow=c.followup;
  const closed=c.state==="closed";
  const task=stop?"reconciled":follow?"verify":ask?"approve":closed?"propose":"cancel";
  const can=(task==="approve"||task==="cancel")?lead:engineer;
  const titles={cancel:t("Hoãn hoặc hủy","Defer or cancel"),reconciled:t("Đối chiếu sau tạm dừng","Reconcile suspension"),
    verify:t("Kiểm tra lại kết luận","Recheck conclusion"),approve:t("Duyệt đính chính","Review correction"),propose:t("Đề nghị đính chính","Request correction")};
  const logs=c.changes||[];
  function submit(e){
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    const action=e.nativeEvent.submitter?.value||task;
    if(!window.confirm(t("Lưu thay đổi vào lịch sử phiếu?","Record this change in the order history?")))return;
    run(async()=>open(await send("cases/"+c.id+"/changes",{...data,revision:c.revision,action,event_id:crypto.randomUUID()})));
  }
  if(c.state==="cancelled")return <section className="warn">{t("Phiếu đã hủy","Order cancelled")} · {logs.at(-1)?.reason}</section>;
  if(!(lead||engineer))return stop?<p role="alert">{t("Tạm dừng, chờ đối chiếu","Suspended pending review")}</p>:null;
  return <details className="at-docs" open={!!(stop||ask||follow)}>
    <summary>{titles[task]} · {logs.length}</summary>
    {stop&&<p role="alert">{t("Đã khóa phiếu, vẫn giữ tài sản. Kiểm tra công việc và ảnh chưa gửi trước khi xác nhận.","Order locked, assets reserved. Review work and pending photos first.")}</p>}
    {ask&&<p>{ask.by} · {ask.asset} {ask.previous} → {ask.pressure_m} {ask.asset&&"m"} · {ask.reason} · {ask.evidence}</p>}
    {follow&&<p>{follow.asset} · {follow.owner} · {t("Cần kiểm tra lại kết luận cấp nước","Supply conclusion needs review")}</p>}
    {can&&<form onSubmit={submit} className="block" data-change={task}>
      <fieldset className="ct-fields" disabled={!!busy}>
        {["cancel","reconciled"].includes(task)&&<label>{t("Tình trạng thi công","Work status")}
          <select name="situation" required defaultValue={stop?"":"unknown"}>
            {stop?<><option value="">—</option><option value="restored">{t("Đã đối chiếu và khôi phục","Reconciled and restored")}</option></>:
              <><option value="unknown">{t("Chưa rõ","Unknown")}</option><option value="started">{t("Đã thao tác","Started")}</option></>}
            {!stop?.performed&&stop?.situation!=="started"&&<option value="unstarted">{t("Xác nhận chưa thi công","Confirmed no work started")}</option>}
          </select>
        </label>}
        {task==="propose"&&<>
          <label>{t("Đính chính lần đo hoặc nội dung","Reading or narrative correction")}
            <select name="reading" value={reading} onChange={e=>set(e.target.value)}>
              <option value="">{t("Bổ sung nội dung","Add a note")}</option>
              {(c.field||[]).filter(e=>e.action==="reading"&&e.checksum===c.work.checksum).map(e=>
                <option key={e.event_id} value={e.event_id}>{e.asset} · {stamp(c,e.minute*60)} · {e.pressure_m} m</option>)}
            </select>
          </label>
          {reading&&<><label>{t("Áp lực đính chính (m)","Corrected pressure (m)")}<input type="number" required min="0" max="1000" step="any" name="pressure_m"/></label>
          <label>{t("Tình trạng","Supply")}<select name="supplied" required defaultValue=""><option value="">—</option>
            <option value="true">{t("Có nước","Supplied")}</option><option value="false">{t("Mất nước","Outage")}</option></select></label></>}
        </>}
        <label>{task==="verify"?t("Kết quả kiểm tra","Findings"):t("Nội dung và lý do","Details and reason")}<input name="reason" required minLength="3" maxLength="500"/></label>
        <label>{t("Căn cứ đối chiếu","Evidence")}<input name="evidence" required minLength="3" maxLength="500"/></label>
        {task==="cancel"&&<button value="defer">{t("Hoãn để lập lịch lại","Defer for rescheduling")}</button>}
        {task==="approve"&&<button value="reject">{t("Từ chối","Reject")}</button>}
        <button value={task}>{task==="cancel"?t("Yêu cầu hủy","Request cancellation"):titles[task]}</button>
      </fieldset>
    </form>}
    {logs.map(e=><p key={e.event_id}>v{e.revision+1} · {e.by} · {titles[e.action]||e.action} · {e.reason} · {e.evidence}</p>)}
  </details>
}
