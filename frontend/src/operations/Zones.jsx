import React,{useState,useEffect} from "react";
import {request} from "../api/client";
import {send} from "./common";
import {dateText} from "./time";

export function Coverage({option,t}){
  const v=option?.coverage;
  return <p>
    {v?.zone&&v.zone+" · v"+v.revision+" · "}
    {t("Đấu nối đối chiếu được","Mapped connections")} · {v?.connections??t("Chưa có số liệu","No data")}
    {" · "}{t("Nút ảnh hưởng chưa đối chiếu","Unmapped affected nodes")} · {v?.unmapped?.join(", ")||(!v?"—":"0")}
    <small>{t("Dữ liệu diễn tập, không quy đổi ra người.","Exercise data. No population estimates.")}</small>
  </p>
}

export default function Zones({role,t,setZone}){
  const [data,set]=useState(null),[raw,edit]=useState(""),[preview,show]=useState(null),[error,fail]=useState(""),[busy,wait]=useState(false)
  useEffect(()=>{
    request("/api/zones").then(v=>{set(v);setZone(v.active)}).catch(e=>fail(e.message))
  },[setZone])
  const reset=value=>{edit(value);show(null);fail("")}
  async function review(activate){
    wait(true)
    fail("")
    try{
      const catalog=JSON.parse(raw)
      if(!activate)show(await send("zones/preview",catalog))
      else if(confirm(t("Áp dụng cho cả đội? Các phương án cũ phải tính lại. Phiếu đã duyệt đang mở sẽ tạm dừng để đối chiếu.","Apply to the whole team? Plans must be recomputed. Open approved orders will be suspended."))){
        const next=await send("zones/activate",{catalog,expected:data.active?.revision||0})
        set({...data,active:next});setZone(next);reset("")
      }
    }catch(e){fail(e instanceof SyntaxError?t("Kiểm tra cấu trúc JSON","Check JSON syntax"):e.message)}
    finally{wait(false)}
  }
  return <section className="panel block">
    <b>{t("Danh mục địa bàn","Service area catalog")} · {data?.active?"v"+data.active.revision:t("Chưa áp dụng","Not applied")}</b>
    {data?.active&&<p>{data.active.name} · {data.active.source} · {dateText(data.active.checked_at,true)} · {data.active.confirmed_by}
      <br/>★ {data.active.priority.join(", ")||"—"}</p>}
    <small>{t("L-Town · chỉ diễn tập. Dòng chảy nền theo tệp mạng. Không nhập dữ liệu cá nhân.","L-Town · exercises only. Baseline based on the network file. No personal data.")}</small>
    {error&&<p role="alert">{error}</p>}
    {data&&<details>
      <summary>{t("Nhập và kiểm tra danh mục","Import and review catalog")}</summary>
      <fieldset className="block" disabled={busy}>
        <button onClick={()=>reset(JSON.stringify(data.example,null,2))}>{t("Dùng mẫu giả lập","Load sample")}</button>
        <input type="file" accept=".json" aria-label="JSON" onChange={async e=>{
          const f=e.target.files[0]
          if(!f)return
          reset("")
          if(f.size>1024*1024)return fail(t("Tệp lớn hơn 1 MB","File exceeds 1 MB"))
          reset(await f.text())
        }}/>
        <textarea rows={8} aria-label={t("Nội dung JSON","JSON content")} value={raw} onChange={e=>reset(e.target.value)}/>
        <button disabled={!raw} onClick={()=>review(false)}>{t("Xem trước danh mục","Preview catalog")}</button>
        {preview&&<>
          <p>{preview.name} · {preview.nodes.length} {t("nút","nodes")} · {preview.pipes.length} {t("ống","pipes")}</p>
          {[...preview.issues,...preview.warnings].map((v,i)=><p key={i} className="warn">{v}</p>)}
          <p>{t("Thiếu liên kết","Unmapped")} · {preview.unmapped.join(", ")||"—"}</p>
          {["lead","local"].includes(role)&&<button disabled={preview.issues.length>0} onClick={()=>review(true)}>{t("Áp dụng danh mục","Apply catalog")}</button>}
        </>}
      </fieldset>
    </details>}
  </section>
}
