import React,{useState,useEffect} from "react"
import {request} from "../api/client"
import {stamp} from "./time"

export default function Conflicts({c,t}){
 const [rows,set]=useState(c.conflicts||[])
 const [error,fail]=useState(false)
 const [retry,reload]=useState(0)
 useEffect(()=>{
   if(["closed","cancelled"].includes(c.state))return
   const ctrl=new AbortController()
   function refresh(){
     request("/api/cases/"+c.id+"/conflicts",{signal:ctrl.signal})
       .then(data=>{if(!ctrl.signal.aborted){set(data);fail(false)}})
       .catch(()=>{if(!ctrl.signal.aborted)fail(true)})
   }
   refresh()
   window.addEventListener("at-refresh",refresh)
   return ()=>{ctrl.abort();window.removeEventListener("at-refresh",refresh)}
 },[c.id,c.revision,retry])
 if(error)return <button onClick={()=>reload(n=>n+1)}>{t("Thiếu dữ liệu lịch · kiểm tra lại","Schedule unavailable · retry")}</button>
 if(!rows.length)return null
 return <section className="warn block">
   <strong>{t("Trùng lịch sử dụng tài sản","Overlapping asset reservations")} · {c.origin?"UTC+7":t("Giờ diễn tập","Exercise time")}</strong>
   {rows.map((row,i)=>{
    const base=row.absolute?{origin:"1970-01-01T00:00:00Z"}:null
    return <p key={i}>{row.reserved?t("Đã giữ · cần điều phối","Reserved · coordinate first"):t("Dự kiến · chưa giữ","Tentative")}
     {" · "}{stamp(base,row.starts)} → {stamp(base,row.ends)}
     {row.case_id?<a href={"?case="+row.case_id}> · {row.asset} · {t("Xem ca","Open case")} {row.case_id.slice(0,6)}</a>:t(" · Liên hệ trưởng ca"," · Contact shift lead")}</p>
   })}
   <small>{t("Đổi giờ ở phiếu dự thảo hoặc liên hệ trưởng ca để rà lịch đã giữ. Máy chủ kiểm tra lại khi duyệt.","Reschedule drafts or ask the shift lead to review reservations. Approval rechecks availability.")}</small>
 </section>
}
