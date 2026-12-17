import React, { useEffect, useState } from "react";
import { request } from "../api/client";
import { dateText, localISO } from "./time";
import Ticket from "./Ticket";
import { send, clock, draft } from "./common";
import "./investigation.css";

const path = "investigations";
import {Deadline, wallTime} from "./Deadline";
import {Assign,Visit} from "./Survey";
const names = t => ({
  confirmed:t("Đã xác minh","Verified"),correct:t("Đính chính tuyến","Correction"),verified:t("Đã lập phiếu","Case created"),
  surveying:t("Đang khảo sát","Survey in progress"),assign_survey:t("Giao khảo sát","Survey assigned"),
  accept_survey:t("Nhận khảo sát","Survey accepted"),return_survey:t("Trả kết quả","Findings received"),
  decline_survey:t("Từ chối khảo sát","Survey declined"),
  resident:t("Người dân","Resident"), patrol:t("Tuần tra","Patrol"), signal:t("Cảm biến mô phỏng","Simulated sensors"),
  intake:t("Tiếp nhận","Received"), link:t("Bổ sung nguồn","Source linked"), reopen:t("Mở lại","Reopened"),
  follow_up:t("Hẹn kiểm tra","Follow up"), dismiss:t("Đóng báo nhầm","Dismissed"),
  dismissed:t("Đã đóng báo nhầm","False alarm closed"), investigating:t("Có manh mối","Location clue available"),
  unlocated:t("Cần bổ sung vị trí","Location needed")
});

export function Intake({t,signal,go}) {
  const [choices, list]=useState([]);
  const [linked,link]=useState("");
  const [error,fail]=useState("");
  const [busy,wait]=useState(false);
  const [requestId]=useState(crypto.randomUUID.bind(crypto));
  const labels=names(t);
  useEffect(()=>{
    const controller=new AbortController();
    request("/api/"+path,{signal:controller.signal}).then(list).catch(e=>{
      if(!controller.signal.aborted) fail(e.message);
    });
    return ()=>controller.abort();
  },[]);
  async function save(event){
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    wait(true);
    fail("");
    try {
      const item=await send(path,{
        ...values,request_id:requestId,source:signal?"signal":values.source,
        occurred:localISO(values.occurred),due:localISO(values.due),
        related_id:linked||null,alert_id:signal?.id||null
      });
      go(item.id);
    } catch(e) {fail(e.message);}
    finally {wait(false);}
  }
  return <form className="panel block inquiry" onSubmit={save}>
    <h2>{t("Tiếp nhận nghi rò","Report a possible leak")}</h2>
    <p className="note">{t("Chưa kết luận. Chưa cần mã ống. Nếu chưa rõ khu vực, ghi việc cần hỏi thêm và hẹn kiểm tra.",
      "Unconfirmed. No pipe ID required. Record the next check if the area is unknown.")}</p>
    <div className="inquiry-pair">
      {signal?<p>{labels.signal} · {clock(signal.detected_at)}</p>:
      <label>{t("Nguồn tin","Source")}<select name="source">
        <option value="resident">{labels.resident}</option><option value="patrol">{labels.patrol}</option>
      </select></label>}
      <label>{t("Tiếp nhận · UTC+7","Received · UTC+7")}<input type="datetime-local" defaultValue={wallTime()} name="occurred" required/></label>
    </div>
    <label>{t("Địa điểm nếu biết","Location if known")}<input name="location" maxLength={200}/></label>
    <label>{t("Thông tin và việc cần kiểm tra","Details and next check")}<textarea name="note" minLength={3} maxLength={500} required/></label>
    {choices.length>0 && <label>{t("Đối chiếu tin đang mở","Check open reports")}
      <select value={linked} onChange={e=>link(e.target.value)}>
        <option value="">{t("Tạo tin riêng","New report")}</option>
        {choices.map(i=><option key={i.id} value={i.id}>XM-{i.id.slice(0,6).toUpperCase()} · {i.location||labels.unlocated} · {dateText(i.created_at,true)}</option>)}
      </select>
    </label>}
    {!linked && <Deadline t={t}/>}
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{linked?t("Gắn vào tin gốc","Link source"):t("Lưu tin và theo dõi","Save and follow up")}</button>
  </form>
}

export function Investigation({id,t,role,go,geo,open,run,busy:working}){
  const [confirmation,prepare]=useState(null);
  const [item,set]=useState(null);
  const [error,fail]=useState("");
  const [busy,wait]=useState(false);
  const [action,act]=useState("follow_up");
  const [nonce,reset]=useState(()=>crypto.randomUUID());
  const labels=names(t);
  useEffect(()=>{
    if(id==="new") return;
    const ctrl=new AbortController();
    request("/api/"+path+"/"+encodeURIComponent(id),{signal:ctrl.signal}).then(set).catch(e=>{
      if(!ctrl.signal.aborted) fail(e.message);
    });
    return ()=>ctrl.abort();
  },[id]);
  if(id==="new")return <Intake t={t} go={go}/>;
  if(!item)return error?<p role="alert">{error}</p>:<p role="status">{t("Đang mở tin…","Loading…")}</p>;
  function verify(v){
    const form=draft("leak");
    const signals=item.sources.filter(s=>s.alert_id);
    if(signals.length===1 && signals[0].assumptions) Object.assign(form,signals[0].assumptions);
    if(v){
      form.pipe_id=v.candidate;
      form.notes=v.note;
      form.proof={kind:"survey",reference:v.id,observed_at:v.returned_at,reporter:v.recipient};
    }
    prepare(form);
    window.scrollTo(0,0);
  }
  if(confirmation && geo)return <>
    <button onClick={()=>prepare(null)}>{t("Quay lại tin","Back to report")}</button>
    <Ticket initial={confirmation} investigation={item} geo={geo} {...{open,t,run}} busy={!!working}/>
  </>;
  const closed=item.state==="dismissed";
  const op=closed?"reopen":action;
  async function save(event){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    if(op==="dismiss"&&!confirm(t("Đóng tin này là báo nhầm?","Close this report as a false alarm?")))return;
    wait(true);
    fail("");
    try {
      const next=await send(path+"/"+id,{...data,due:localISO(data.due),request_id:nonce,action:op,revision:item.revision});
      reset(crypto.randomUUID());
      set(next);
      act("follow_up");
    }catch(e){fail(e.message);}
    finally{wait(false);}
  }
  return <div className="inquiry-layout">
    <section className="panel block inquiry">
      <h2>XM-{id.slice(0,6).toUpperCase()} · {labels[item.state]}</h2>
      <p>{t("Phụ trách","Assigned to")} · <b>{item.owner}</b> {item.due&&" · "+dateText(item.due,true)+" UTC+7"}</p>
      <strong>{item.location||t("Chưa có địa điểm để giao khảo sát","No survey area yet")}</strong>
      {item.due && Date.parse(item.due)<Date.now()&&<p role="status" className="note">{t("Quá hạn · Trưởng ca cần xem xét","Overdue · Lead review required")}</p>}
      {item.sources.map((source,i)=><article key={i}>
        <b>{labels[source.source]} · {dateText(source.occurred,true)}</b>
        {source.alert_id&&<p>{t("Điểm nghi rò toàn mạng","Network leak score")} {source.score.toFixed(3)} · {clock(source.detected_at)}</p>}
        <p>{source.location} {source.note}</p>
      </article>)}
      {item.visits?.map(v=><Visit key={v.id} v={v} t={t}/>)}
      <h3>{t("Lịch sử theo dõi","History")}</h3>
      {item.history.slice().reverse().map(h=><article key={h.revision}>
        <b>{labels[h.action]} · {h.by}</b> · {dateText(h.at,true)}
        <p>{h.note}</p>
      </article>)}
    </section>
    {item.case_id?<section className="panel block inquiry">
      <button className="primary" onClick={()=>run(async()=>open(await request("/api/cases/"+item.case_id)))}>
        {t("Mở phiếu sửa","Open repair")} · {item.pipe_id}
      </button></section>:item.state==="surveying"?<section className="panel block inquiry">
      <p>{t("Chờ đội trả kết quả. Tin vẫn do kỹ sư theo dõi.","Waiting for survey results. The engineer retains responsibility.")}</p>
      <button onClick={()=>location.reload()}>{t("Cập nhật","Refresh")}</button>
    </section>:<form key={item.revision} onSubmit={save} className="panel block inquiry">
      <h2>{t("Bước tiếp theo","Next action")}</h2>
      {!closed&&["engineer","local"].includes(role)&&<>
        {item.visits?.filter(v=>v.result==="suspect").map(v=>
          <button type="button" key={v.id} disabled={!geo} onClick={()=>verify(v)}>
            {t("Đối chiếu kết quả lượt","Review visit")} {v.round} · {v.candidate}
          </button>)}
        <button type="button" disabled={!geo} onClick={()=>verify(null)}>{t("Có biên nhận ngoài hệ thống","Verify with external receipt")}</button>
      </>}
      {closed?<b>{labels.reopen}</b>:<label>{t("Hướng xử lý","Decision")}
        <select value={action} onChange={e=>act(e.target.value)}>
          <option value="follow_up">{t("Bổ sung thông tin và hẹn lại","Add details and follow up")}</option>
          <option value="dismiss">{labels.dismiss}</option>
        </select>
      </label>}
      {op!=="dismiss"&&<><label>{t("Manh mối vị trí","Location clue")}<input name="location" defaultValue={item.location} maxLength={200}/></label>
      <Deadline t={t}/></>}
      <label>{t("Căn cứ và bước cần làm","Reason and next step")}<textarea required minLength={3} maxLength={500} name="note"/></label>
      {error&&<div role="alert">{error} <button type="button" onClick={()=>location.reload()}>{t("Tải lại tin","Reload")}</button></div>}
      <button disabled={busy} className="primary">{labels[op]}</button>
    </form>}
    {item.state==="investigating" && ["engineer","local"].includes(role) &&
      <Assign key={item.revision} {...{item,t,geo,set}}/>}
  </div>
}
