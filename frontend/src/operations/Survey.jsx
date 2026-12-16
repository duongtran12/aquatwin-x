import React,{useContext,useEffect,useState} from "react";
import { Identity } from "./Access";
import { request } from "../api/client";
import { send } from "./common";
import { localISO,dateText } from "./time";
import NetworkDiagram from "./NetworkDiagram";
import { Deadline } from "./Deadline";

const stages=t=>({
  assigned:t("Chờ nhận","Awaiting acceptance"),accepted:t("Đang kiểm tra","Checking"),
  declined:t("Từ chối","Declined"),returned:t("Đã trả kết quả","Reported"),
  negative:t("Chưa tìm thấy","Not found"),more:t("Cần thêm thông tin","More details needed"),
  suspect:t("Có dấu hiệu tại đoạn ống","Suspected segment"),
});

function Photo({id,t}){
  const [url,set]=useState("");
  const [error,fail]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    let blob;
    request("/api/surveys/"+id+"/image",{blob:true,signal:ctrl.signal})
      .then(data=>{if(!ctrl.signal.aborted){blob=URL.createObjectURL(data);set(blob)}})
      .catch(e=>{if(!ctrl.signal.aborted)fail(e.message)});
    return ()=>{ctrl.abort();if(blob) URL.revokeObjectURL(blob)};
  },[id]);
  return error?<span role="alert">{error}</span>:url?<img src={url} style={{maxWidth:"100%"}} alt={t("Ảnh khảo sát","Visit evidence")}/>:null;
}

export function Visit({v,t}){
  const l=stages(t);
  return <article>
    <b>{t("Lượt","Visit")} {v.round} · {v.recipient} · {l[v.result||v.state]}</b>
    <p>{v.location} · {v.question}</p>
    <p>{t("Hạn","Due")} {dateText(v.due,true)} UTC+7</p>
    <p>{t("Đã kiểm tra","Checked")} · {v.checked.join(", ")||"—"}</p>
    <p>{t("Chưa kiểm tra","Unchecked")} · {v.remaining.join(", ")||"—"}</p>
    {v.candidate&&<strong>{t("Cần kỹ sư xác minh","Engineer to verify")} · {v.candidate}</strong>}
    {v.note&&<p>{v.note}</p>}
    {v.photo_hash&&<Photo id={v.id} t={t}/>}
  </article>
}

export function Assign({item,t,geo,set}){
  const user=useContext(Identity);
  const [team,people]=useState([]);
  const [pipes,choose]=useState(()=>item.visits?.at(-1)?.remaining||[]);
  const [error,fail]=useState("");
  const [busy,wait]=useState(false);
  const [nonce]=useState(()=>crypto.randomUUID());
  useEffect(()=>{
    if(user) request("/api/me/team").then(rows=>people(rows.filter(p=>p.role==="field"))).catch(e=>fail(e.message));
  },[user]);
  function toggle(id){
    if(id)choose(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  }
  async function assign(e){
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.currentTarget));
    wait(true);fail("");
    try{
      const next=await send("investigations/"+item.id+"/surveys",{
        ...values,pipes,request_id:nonce,revision:item.revision,due:localISO(values.due)
      });
      set(next);
    }catch(e){fail(e.message)}
    finally{wait(false)}
  }
  return <section className="stack" style={{gridColumn:"1 / -1",minWidth:0}}>
    <h2>{t("Chọn phạm vi khảo sát","Select a survey area")} · {item.location}</h2>
    <p>{t("Tìm từng mã hoặc chạm đoạn ống để thêm hay bỏ. Vùng này do kỹ sư chọn, chưa phải kết quả mô phỏng mất nước.",
      "Search or tap segments to toggle them. This is an engineer-selected search area, not an outage forecast.")}</p>
    {geo && <NetworkDiagram geo={geo} t={t} survey={pipes} onPipe={toggle}/>}
    <form className="panel block inquiry" onSubmit={assign}>
      <div className="row wrap">{pipes.map(id=><button type="button" key={id} onClick={()=>toggle(id)}>{id} ×</button>)}</div>
      <label>{t("Căn cứ và việc cần trả lời","Evidence and survey question")}<textarea name="note" required minLength={3} maxLength={500}/></label>
      <label>{t("Giao khảo sát cho","Assign survey to")}
        {user?<select required name="recipient" defaultValue="">
          <option value="">{t("Chọn người nhận","Select a recipient")}</option>
          {team.map(p=><option key={p.username} value={p.username}>{p.username} · {p.team}</option>)}
        </select>:<input required name="recipient" maxLength={80}/>}
      </label>
      <Deadline t={t}/>
      {error&&<p role="alert">{error}</p>}
      <button className="primary" disabled={busy||!geo||!pipes.length}>{t("Giao khảo sát","Assign survey")} · {pipes.length}</button>
    </form>
  </section>
}

function encodePhoto(file) {
  if(!file?.size)return "";
  if(file.size>5*1024*1024)throw new Error("Ảnh vượt 5 MB / Max 5 MB");
  return new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result.split(",")[1]);
    r.onerror=()=>reject(r.error);
    r.readAsDataURL(file);
  });
}

export default function Survey({id,t,geo}){
  const [v,set]=useState(null);
  const [error,fail]=useState("");
  const [busy,wait]=useState(false);
  const [checked,check]=useState([]);
  const [result,change]=useState("negative");
  const [nonce,reset]=useState(()=>crypto.randomUUID());
  const path="surveys/"+encodeURIComponent(id);
  useEffect(()=>{
    const ctrl=new AbortController();
    request("/api/"+path,{signal:ctrl.signal}).then(set).catch(e=>{if(!ctrl.signal.aborted)fail(e.message)});
    return ()=>ctrl.abort();
  },[path]);
  if(!v)return error?<p role="alert">{error}</p>:<p>{t("Đang tải…","Loading…")}</p>;
  const l=stages(t);
  async function submit(e){
    e.preventDefault();
    const action=e.nativeEvent.submitter?.value;
    const values=Object.fromEntries(new FormData(e.currentTarget));
    wait(true);fail("");
    try{
      const data=action==="return"?{...values,result,checked,photo:await encodePhoto(values.photo)}:
        action==="decline"?{note:values.note}:{};
      const next=await send(path,{...data,action,revision:v.revision,request_id:nonce});
      set(next);reset(crypto.randomUUID());
      window.dispatchEvent(new Event("at-refresh"));
    }catch(e){fail(e.message)}
    finally{wait(false)}
  }
  return <div className="stack">
    <section className="panel block inquiry"><Visit v={v} t={t}/>
      {v.state==="accepted"&&<a href={"/offline.html?survey="+v.id}>{t("Chuẩn bị khảo sát ngoại tuyến","Prepare offline survey")}</a>}
    </section>
    {geo&&<NetworkDiagram geo={geo} t={t} survey={v.pipes} surveyed={v.state==="accepted"?checked:v.checked} searchable={false}/>}
    <form key={v.revision} className="panel block inquiry" onSubmit={submit}>
      {v.state==="assigned"&&<>
        <button className="primary" value="accept" disabled={busy}>{t("Nhận khảo sát","Accept survey")}</button>
        <details><summary>{t("Không thể nhận","Cannot accept")}</summary>
          <label>{t("Lý do từ chối","Reason")}<textarea name="note" maxLength={500}/></label>
          <button value="decline" disabled={busy}>{t("Trả lại người giao","Decline")}</button></details>
      </>}
      {v.state==="accepted"&&<>
        <b>{t("Đánh dấu phần đã kiểm tra","Mark checked segments")}</b>
        <div className="row wrap">{v.pipes.map(p=><button type="button" key={p} aria-pressed={checked.includes(p)}
          onClick={()=>check(ids=>ids.includes(p)?ids.filter(x=>x!==p):[...ids,p])}>
          {checked.includes(p)?"✓ ":""}{p}</button>)}</div>
        <label>{t("Kết quả khảo sát","Result")}<select value={result} onChange={e=>change(e.target.value)}>
          {["negative","more","suspect"].map(r=><option value={r} key={r}>{l[r]}</option>)}
        </select></label>
        {result==="suspect"&&<label>{t("Đoạn cần xác minh","Segment to verify")}
          <select name="candidate" defaultValue="" required><option value="">—</option>{checked.map(p=><option key={p}>{p}</option>)}</select></label>}
        <label>{t("Mốc kiểm tra và nhận xét","Landmark and observations")}<textarea name="note" required minLength={3} maxLength={500}/></label>
        <label>{t("Ảnh khảo sát · tối đa 5 MB","Survey photo · max 5 MB")}
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" capture="environment"/></label>
        <button className="primary" value="return" disabled={busy}>{t("Gửi kết quả","Submit findings")}</button>
      </>}
      {error&&<p role="alert">{error}</p>}
    </form>
  </div>
}
