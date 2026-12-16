import React,{useState,useContext,useEffect} from "react";
import {request} from "../api/client";
import {send} from "./common";
import {Identity} from "./Access";
import {dateText,localISO,stamp,inputTime,elapsed} from "./time";

export function PointOwner({t,user,needed}){
  const [people,set]=useState([]);
  const [other,choose]=useState("");
  useEffect(()=>{if(user)request("/api/me/team").then(set).catch(()=>set([]))},[user]);
  if(!user)return <label>{t("Người xử lý nếu thiếu","Owner if insufficient")}<input name="owner"/></label>;
  if(!needed)return null;
  return <>
    <label>{t("Phụ trách đo lại","Follow-up owner")}
      <select name="owner" value={other} onChange={e=>choose(e.target.value)}>
        <option value="">{t("Tôi tiếp tục","Keep with me")} · {user}</option>
        {people.filter(p=>p.role==="field"&&p.username!==user).map(p=><option key={p.username}>{p.username}</option>)}
      </select>
    </label>
    <label>{t("Hạn kiểm tra · UTC+7","Follow-up by · UTC+7")}
      <input type="datetime-local" name="point_due" required defaultValue={new Date(Date.now()+7.5*3600000).toISOString().slice(0,16)}/>
    </label>
  </>
}

export default function PointJob({id,t,role,run,busy}){
  const [j,set]=useState(null), [error,fail]=useState("");
  const user=useContext(Identity);
  useEffect(()=>{request("/api/point-jobs/"+id).then(set).catch(e=>fail(e.message))},[id]);
  if(error)return <p role="alert">{error}</p>;
  if(!j)return <p>{t("Đang mở việc…","Loading…")}</p>;
  const lead=role==="lead", assigned=j.state==="assigned", hold=j.state==="hold";
  const action=lead?(hold?"release":assigned?"recall":"hold"):assigned?"accept":"reading";
  const names={accept:t("Nhận điểm đo","Accept point"),reading:t("Xác nhận gửi đủ và trả kết quả","Confirm and return reading"),hold:t("Tạm giữ","Put on hold"),
    recall:t("Thu hồi và giao lại","Recall and reassign"),release:t("Đối chiếu và tiếp tục","Reconcile and resume"),decline:t("Từ chối nhận","Decline")};
  function submit(e){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    if(fields.due)fields.due=localISO(fields.due);
    if(fields.minute)fields.minute=elapsed(j,fields.minute)/60+1440*Number(fields.day||0);
    delete fields.day;
    const kind=e.nativeEvent.submitter?.value||action;
    run(async()=>{
      const next=await send("point-jobs/"+id,{...fields,revision:j.revision,event_id:crypto.randomUUID(),action:kind});
      set(next);
      window.dispatchEvent(new Event("at-refresh"));
    });
  }
  return <section className="panel block inquiry">
    <a href="?page=home">{t("Việc trong ca","Shift work")}</a>
    <h2>{t("Đo lại tại","Recheck")} {j.asset}</h2>
    <p>{j.pressure_m} m · {stamp(j,j.minute*60)} · {t("Ngưỡng diễn tập","Exercise target")} {j.rule.required_m} m</p>
    <p>{t("Người giữ việc","Holder")} · {j.holder} {assigned&&" → "+j.recipient} · {dateText(j.due,true)} UTC+7</p>
    {j.state==="done"?<b>{t("Đã đạt và trả kết quả","Passed and reported")}</b>:
      j.locked||(!lead&&(!j.mine||hold))?<p>{t("Đang chờ đối chiếu hoặc tiếp nhận","Awaiting reconciliation or acceptance")}</p>:
      <form onSubmit={submit} key={j.revision}>
        <fieldset className="ct-fields" disabled={!!busy}>
          {action==="reading"&&<>
            <label>{t("Giờ đo diễn tập","Exercise time")}<input name="minute" type={j.origin?"datetime-local":"time"} defaultValue={inputTime(j,(j.last+1)*60)} required/></label>
            {!j.origin&&<label>{t("Ngày diễn tập","Exercise day")}<select name="day" defaultValue={Math.floor((j.last+1)/1440)}><option value="0">+0</option><option value="1">+1</option><option value="2">+2</option></select></label>}
            <label>{t("Máy đo","Meter")}<input name="device" defaultValue={"LT-"+user} required/></label>
            <label>{t("Áp lực (m)","Pressure (m)")}<input name="pressure_m" type="number" min="0" max="1000" step="any" required/></label>
            <label>{t("Tình trạng cấp","Supply")}<select required name="supplied" defaultValue=""><option value="">—</option><option value="true">{t("Có nước","Supplied")}</option><option value="false">{t("Mất nước","Outage")}</option></select></label>
            <label>{t("Căn cứ khi trùng giờ hoặc gửi muộn","Reason for late or simultaneous reading")}<input name="time_reason"/></label>
          </>}
          {lead&&<label>{t("Lý do","Reason")}<input name="note" required minLength="3"/></label>}
          {lead&&action!=="hold"&&<>
            <label>{t("Căn cứ đối chiếu","Reconciliation evidence")}<input name="evidence" required minLength="3"/></label>
            <Reassign t={t} job={j}/>
            <label>{t("Hạn xử lý · UTC+7","Due · UTC+7")}<input type="datetime-local" name="due" required/></label>
          </>}
          <button className="primary" value={action}>{names[action]}</button>
        </fieldset>
      </form>}
    {!lead&&j.mine&&assigned&&!j.locked&&<details><summary>{names.decline}</summary><form onSubmit={submit}><label>{t("Lý do","Reason")}<input name="note" required minLength="3"/></label><button disabled={!!busy} value="decline">{names.decline}</button></form></details>}
    {j.events.filter(e=>e.request||!e.request&&e.reading).map((e,i)=><p key={i}>{dateText(e.at,true)} · {e.operator} · {names[e.action]} {e.request?.note} {e.request?.evidence}</p>)}
  </section>
}
function Reassign({t,job}){
  const [people,set]=useState([]);
  useEffect(()=>{request("/api/me/team").then(set).catch(()=>set([]))},[]);
  return <label>{t("Người phụ trách","Assignee")}<select name="recipient" defaultValue={job.holder} required>
    {people.filter(p=>p.role==="field").map(p=><option key={p.username}>{p.username}</option>)}
  </select></label>
}
