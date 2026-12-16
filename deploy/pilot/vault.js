// Each account gets its own encrypted bundle. The unlock phrase stays in memory only.
const bytes=new TextEncoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
export const CAP=20*1024*1024
export const lifetime=8*3600000
export function issue(scope,expires){
  const token={scope,until:Math.min(Date.now()+lifetime,expires*1000)}
  localStorage.setItem("at-user",scope)
  localStorage.setItem("at-active",JSON.stringify(token))
  return token
}
export function active(){
  const t=JSON.parse(localStorage.getItem("at-active")||"null")
  return t&&t.until>Date.now()&&localStorage.getItem("at-user")===t.scope?t:null
}
function safe(scope){
  if(active()?.scope!==scope)throw Error("Gói đã khóa. Đăng nhập lại đúng tài khoản.")
}
function database(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open("at-device-v2",1)
    r.onupgradeneeded=()=>r.result.createObjectStore("packages")
    r.onerror=()=>reject(r.error)
    r.onsuccess=()=>resolve(r.result)
  })
}
export async function openVault(scope,pass){
  safe(scope)
  const db=await database()
  const row=await new Promise((ok,fail)=>{
    const q=db.transaction("packages").objectStore("packages").get(scope)
    q.onsuccess=()=>ok(q.result)
    q.onerror=()=>fail(q.error)
  })
  if(!row&&pass.length<10)throw Error("Đặt cụm mở khóa riêng, tối thiểu 10 ký tự.")
  const salt=row?.salt||random(16)
  const raw=await crypto.subtle.importKey("raw",bytes.encode(pass),"PBKDF2",false,["deriveKey"])
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,hash:"SHA-256",iterations:600000},
      raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])
  const params=iv=>({name:"AES-GCM",iv,additionalData:bytes.encode(scope)})
  let data={version:2,packages:[]},version=row?.version||0
  if(row){
    try{
      data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(row.iv),key,row.content)))
    }catch{throw Error("Không mở được gói. Kiểm tra cụm mở khóa.")}
  }
  safe(scope)
  async function save(next){
    safe(scope)
    const plain=bytes.encode(JSON.stringify(next))
    if(plain.length>CAP)throw Error("Gói vượt 20 MB. Giữ nguyên dữ liệu cũ, gửi bớt trước khi thêm.")
    const iv=random(12)
    const content=await crypto.subtle.encrypt(params(iv),key,plain)
    safe(scope)
    await new Promise((ok,fail)=>{
      const tx=db.transaction("packages","readwrite"),store=tx.objectStore("packages")
      const q=store.get(scope)
      q.onsuccess=()=>{
        if((q.result?.version||0)!==version||active()?.scope!==scope){tx.abort();return}
        store.put({content,iv,salt,version:version+1},scope)
      }
      tx.oncomplete=ok
      tx.onabort=()=>fail(Error(tx.error?.name==="QuotaExceededError"?"Thiết bị hết chỗ. Dữ liệu cũ được giữ.":"Gói bị khóa hoặc đã đổi ở cửa sổ khác. Mở lại để đối chiếu."))
    })
    version++
    const refs=new Set([...data.packages,...next.packages].map(p=>p.ref))
    data=structuredClone(next)
    for(const ref of refs){
      const marker="at-pending:"+scope+":"+ref
      if(next.packages.some(p=>p.ref===ref&&p.items.some(i=>!["synced","discarded"].includes(i.status))))localStorage.setItem(marker,"1")
      else localStorage.removeItem(marker)
    }
  }
  return {get data(){safe(scope);return structuredClone(data)},save,scope}
}

export async function prepare(vault,session,record,survey){
  const pack=vault.data, u=session.username
  const issueTime=Date.now()
  if(!survey&&(!record.dispatch?.accepted||record.dispatch?.assignee_id!==u||record.handoff||record.hold||
    record.stop_review||record.state!=="active"||!record.progress?.repaired||record.progress.restore.length))
    throw Error("Chưa nhận việc đo hoặc đang chờ đối chiếu.")
  if(survey&&(record.state!=="accepted"||record.recipient!==u))throw Error("Chỉ chuẩn bị lượt khảo sát đã nhận.")
  const grant=survey?record.id:(record.coordination||[]).filter(e=>["accept","receive"].includes(e.action)).at(-1)?.event_id
  if(!grant)throw Error("Chưa xác định được lượt nhận")
  const id=[session.scope,"l-town-24h",record.id,record.work?.checksum||"survey",grant].join("/")
  const old=pack.packages.find(p=>p.id===id)
  const item={id,user:u,ref:record.id,kind:survey?"survey":"reading",synced:issueTime,
    expires:Math.min(active().until,issueTime+lifetime),revision:record.revision,grant,
    items:old?.items||[]}
  if(survey)Object.assign(item,{pipes:record.pipes,question:record.question,location:record.location,round:record.round})
  else Object.assign(item,{pipe:record.pipe_id,checksum:record.work.checksum,points:record.work.points,
    last:record.progress.last,rules:record.work.point_rules||{},required:record.work.required_m,
    effective:record.progress.effective||{},origin:record.origin})
  const legacy="field:"+u+":"+record.id
  const saved=survey?null:localStorage.getItem(legacy)
  if(saved){
    const draft=JSON.parse(saved)
    if(draft.operator===u&&draft.checksum===item.checksum&&draft.event_id){
      if(!item.items.some(e=>e.event_id===draft.event_id))
        item.items.push({...draft,legacy:true,grant,basis:item.effective[draft.asset]||null,status:"review"})
    }else throw Error("Nháp cũ lệch người hoặc phiên bản. Giữ nguyên để đối chiếu.")
  }
  pack.packages=[item,...pack.packages.filter(p=>p.id!==id)]
  await vault.save(pack)
  if(saved&&localStorage.getItem(legacy)===saved)localStorage.removeItem(legacy)
  return id
}
