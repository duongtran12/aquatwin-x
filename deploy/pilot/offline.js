import {active,issue,openVault,prepare} from "./vault.js"
const $=s=>document.querySelector(s)
const login=$("#login"), work=$("#work"), status=$("#status")
const query=new URLSearchParams(location.search)
const survey=query.has("survey"),ref=query.get(survey?"survey":"case")
let token,session,vault,record
const clock=m=>[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,"0")).join(":")
function el(root,tag,value){
  const node=document.createElement(tag)
  if(value!==undefined)node.textContent=value
  root.append(node)
  return node
}
function show(e){
  $("#error").textContent=e?.message||""
  if(e)$("#error").scrollIntoView({block:"center"})
}
function lock(){
  work.replaceChildren()
  login.reset()
  login.hidden=true
  vault=record=session=token=null
  status.textContent="Gói đã khóa. Mở lại bằng tài khoản đã chuẩn bị."
}
function check(){
  if(token&&active()?.scope!==token.scope)lock()
}
window.addEventListener("storage",check)
window.addEventListener("pagehide",lock)
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()})
setInterval(check,1000)
async function api(path,options={}){
  const res=await fetch("/api/"+path,{cache:"no-store",...options})
  if(res.status===401){
    localStorage.removeItem("at-active")
    lock()
    throw Error("Hết phiên. Đăng nhập lại, các bản nháp được giữ.")
  }
  if(res.status===429||res.status>=500)throw new TypeError("Tạm thời chưa gửi được")
  if(!res.ok){
    const message=(await res.json().catch(()=>({}))).detail
    if(message?.server){
      const s=message.server
      throw Error(message.message+" Máy chủ · "+s.operator+" · "+s.at+" · "+s.action+" · "+(s.instrument||"—")+" · "+clock(s.minute)+" · "+(s.pressure_m??"—")+" m")
    }
    throw Error(res.status===403?"Quyền truy cập đã đổi. Giữ bản để đối chiếu.":typeof message==="string"?message:"Kiểm tra dữ liệu và phiên bản trên máy chủ.")
  }
  return res.json()
}
async function init(){
  try{session=await api("session")}catch(e){if(!(e instanceof TypeError))throw e}
  if(session){
    if(!session.scope||session.role!=="field"){
      localStorage.removeItem("at-active")
      throw Error("Chỉ nhân viên hiện trường được chuẩn bị gói.")
    }
    token=issue(session.scope,session.expires)
    if(ref)record=await api((survey?"surveys/":"cases/")+encodeURIComponent(ref))
  }else token=active()
  if(!token)throw Error("Chưa tải việc hoặc phiên đã hết hạn. Kết nối mạng, đăng nhập rồi chuẩn bị gói.")
  status.textContent=(session?session.username:"Ngoại tuyến")+" · Khóa lúc "+new Date(token.until).toLocaleString()
  login.hidden=false
}
init().catch(e=>{status.textContent="Chưa mở được gói";show(e)})
login.onsubmit=async e=>{
  e.preventDefault()
  $("#enter").disabled=true
  try{
    show()
    vault=await openVault(token.scope,login.elements.pass.value)
    if(record)await prepare(vault,session,record,survey)
    login.hidden=true
    render()
  }catch(e){show(e)}
  finally{login.reset();$("#enter").disabled=false}
}
async function image(file){
  if(!file.size)return ""
  if(!["image/jpeg","image/png"].includes(file.type)||file.size>5000000)throw Error("Chọn ảnh JPEG hoặc PNG tối đa 5 MB.")
  return new Promise((ok,fail)=>{
    const reader=new FileReader()
    reader.onload=()=>ok(reader.result)
    reader.onerror=()=>fail(Error("Không đọc được ảnh"))
    reader.readAsDataURL(file)
  })
}
function select(root,title,name,values){
  const label=el(root,"label",title)
  const input=el(label,"select")
  input.name=name
  input.required=true
  for(const v of values) input.add(Array.isArray(v)?new Option(v[1],v[0]):new Option(v,v))
  return input
}
function form(root,p){
  const f=el(root,"form")
  const reading=p.kind==="reading"
  if(reading){
    const points=select(f,"Điểm đo","asset",p.points)
    const next=p.points.find(n=>!p.items.some(i=>i.asset===n))
    if(next)points.value=next
    const limits=el(f,"p")
    points.onchange=()=>{limits.textContent="Ngưỡng diễn tập "+(p.rules[points.value]?.required_m??p.required)+" m"}
    points.onchange()
    const controls=el(f,"div")
    controls.innerHTML='<label>Ngày từ mốc bắt đầu (0–2)<input name="day" type="number" required min="0" max="2"></label><label>Giờ đo<input type="time" required name="when"></label><label>Áp lực (m)<input name="pressure" required type="number" step="any" min="0" max="1000"></label><label>Máy đo<input name="device" required maxlength="80"></label><label>Căn cứ khi trùng giờ hoặc gửi muộn<input name="reason" maxlength="500"></label>'
    const m=Math.min(2880,Math.max(p.last,...p.items.map(i=>i.minute))+1)
    f.elements.day.value=Math.floor(m/1440)
    f.elements.when.value=clock(m)
    f.elements.device.value="LT-"+p.user
    select(f,"Cấp nước","supplied",[["","Chọn trạng thái"],["1","Có nước"],["0","Mất nước"]])
  }else{
    for(const pipe of p.pipes){
      const box=el(el(f,"label",pipe),"input")
      Object.assign(box,{type:"checkbox",name:"checked",value:pipe})
    }
    select(f,"Kết quả","result",[["","Chọn"],["negative","Chưa thấy"],["suspect","Nghi rò"],["more","Cần kiểm tra thêm"]])
    select(f,"Ống nghi rò","candidate",[["-","Chưa xác định"],...p.pipes])
  }
  el(f,"div").innerHTML='<label>Ghi chú<textarea name="note" maxlength="500"></textarea></label><label>Ảnh chờ (JPEG/PNG ≤ 5 MB)<input name="photo" type="file" accept="image/jpeg,image/png"></label>'
  const submit=el(f,"button","Lưu trên máy")
  f.onsubmit=async e=>{
    e.preventDefault()
    submit.disabled=true
    try{
      show()
      const fd=new FormData(f),d=Object.fromEntries(fd)
      const item={event_id:crypto.randomUUID(),note:d.note.trim(),status:"pending",revision:p.revision,
        grant:p.grant,photo:await image(d.photo),at:new Date().toISOString()}
      if(reading){
        const [h,m]=d.when.split(":").map(Number)
        const minute=Number(d.day)*1440+h*60+m
        const rule=p.rules[d.asset]
        if(minute>2880)throw Error("Vượt 48 giờ diễn tập")
        if((d.supplied==="0"||Number(d.pressure)<(rule?.required_m??p.required)||Number(d.pressure)>(rule?.max_m??100))&&!item.note)
          throw Error("Cần ghi chú khi chưa đạt hoặc vượt dải đo")
        const prior=p.items.filter(i=>i.asset===d.asset&&!i.legacy&&i.status!=="discarded").at(-1)
        Object.assign(item,{minute,device:d.device.trim(),pressure_m:Number(d.pressure),supplied:d.supplied==="1",
          time_reason:d.reason.trim(),asset:d.asset,basis:prior?.event_id||p.effective[d.asset]||null})
      }else{
        Object.assign(item,{checked:fd.getAll("checked"),candidate:d.candidate==="-"?"":d.candidate,result:d.result})
        if(item.note.length<3||(!item.checked.length&&item.result!=="more")||
            (item.result==="suspect"?!item.checked.includes(item.candidate):item.candidate))
          throw Error("Kiểm tra ghi chú, phạm vi đã đi và ống nghi rò.")
      }
      if(p.expires<=Date.now())throw Error("Gói hết hạn, kết nối lại.")
      const pack=vault.data
      pack.packages.find(x=>x.id===p.id).items.push(item)
      await vault.save(pack)
      render()
    }catch(e){show(e)}
    finally{submit.disabled=false}
  }
}
function render(){
  work.replaceChildren()
  el(work,"button","Khóa gói").onclick=lock
  const data=vault.data
  if(!data.packages.length)el(work,"p","Chưa tải việc. Mở phiếu đã nhận khi có mạng.")
  for(const p of data.packages){
    const card=el(work,"article")
    const expired=p.expires<=Date.now()
    if(expired&&!session){el(card,"p","Việc đã hết hạn. Đăng nhập lại để đối chiếu.");continue}
    el(card,"h2",p.user+" · "+(p.pipe||p.location||"Khảo sát")+" · "+p.items.length+" mục")
    el(card,"p",p.ref+" · v"+p.revision+" · Tải lúc "+new Date(p.synced).toLocaleString())
    el(card,"p",p.points?"Điểm đo "+p.points.join(", ")+" · Mốc "+(p.origin||"00:00 diễn tập"):p.question+" · "+p.pipes.join(", "))
    if(p.items.some(i=>["pending","photo"].includes(i.status))){
      el(card,"button","Gửi mục đang chờ").onclick=()=>sync(p.id)
    }
    if(expired)el(card,"p","Gói hết hạn. Mở lại phiếu khi có mạng để cập nhật.")
    else if(p.points||!p.items.length)form(card,p)
    for(const i of p.items){
      const row=el(card,"details")
      row.className="entry"
      const label=i.status==="synced"?"Đã gửi":i.status==="photo"?"Chờ ảnh":i.status==="discarded"?"Đã đối chiếu":i.status==="review"?"Cần đối chiếu":"Chờ gửi"
      el(row,"summary",label+" · "+(i.asset?i.asset+" · "+i.pressure_m+" m · ngày "+Math.floor(i.minute/1440)+" "+clock(i.minute):i.result||i.action))
      el(row,"p",i.checked?"Đã xem "+i.checked.join(", ")+" · Còn "+p.pipes.filter(n=>!i.checked.includes(n)).join(", ")+" · Nghi "+(i.candidate||"—"):(i.supplied?"Có nước":"Mất nước")+" · "+(i.device||""))
      el(row,"p",i.note)
      if(i.info)el(row,"p",i.info)
      if(i.status==="review"){
        row.open=true
        el(row,"p","Đối chiếu với người giữ việc. Nếu cần đo lại, ghi lần mới trên phiếu hiện hành.")
        el(row,"button","Đã đối chiếu, giữ bản máy chủ").onclick=async()=>{
          if(!confirm("Ngừng gửi mục này và giữ lại bản nháp để tra cứu?"))return
          try{
            if((await api("session")).scope!==vault.scope){lock();return}
            i.status="discarded"
            await vault.save(data)
            render()
          }catch(e){show(e)}
        }
      }
      if(i.photo){
        const photo=el(row,"img")
        photo.alt="Ảnh "+label
        photo.src=i.photo
      }
    }
    const remove=el(card,"button","Xóa gói trên máy")
    remove.className="secondary"
    remove.onclick=async()=>{
      if(!confirm("Xóa cả ảnh và bản chưa gửi trên máy này? Không thể hoàn tác."))return
      try{await vault.save({...data,packages:data.packages.filter(x=>x.id!==p.id)});render()}catch(e){show(e)}
    }
  }
}

function post(path,data){
  return api(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
}
async function sync(id){
  const buttons=Array.from(work.querySelectorAll("button"))
  buttons.forEach(b=>b.disabled=true)
  try{
    show()
    const current=vault,data=current.data,p=data.packages.find(x=>x.id===id)
    if(!navigator.onLine)throw Error("Chưa có mạng. Bản nháp vẫn trên máy.")
    for(const i of p.items){
      if(!["pending","photo"].includes(i.status))continue
      const user=await api("session")
      if(!vault||user.scope!==current.scope||user.username!==p.user){lock();return}
      const path="cases/"+encodeURIComponent(p.ref)
      try{
        if(p.kind==="survey"){
          await post("surveys/"+encodeURIComponent(p.ref),{action:"return",request_id:i.event_id,revision:i.revision,
            note:i.note,result:i.result,candidate:i.candidate,checked:i.checked,photo:i.photo.split(",")[1]||""})
        }else{
          const {event_id,revision,grant,basis,asset,minute,pressure_m,supplied,device,note,time_reason}=i
          const ack=await post(path+"/offline",{event_id,revision,grant,basis,asset,minute,pressure_m,supplied,
            device,note,time_reason,checksum:p.checksum})
          if(ack.event!==event_id)throw Error("Mã phản hồi khác, đối chiếu lại phiếu")
          if(i.photo){
            i.status="photo"
            await current.save(data)
            const form=new FormData()
            form.append("event",event_id)
            form.append("kind","meter")
            form.append("checksum",p.checksum)
            form.append("photo",await (await fetch(i.photo)).blob(),"meter")
            await api(path+"/photos",{method:"POST",body:form})
          }
        }
        i.status="synced"
        i.info="Máy chủ xác nhận · "+new Date().toLocaleString()+" · "+i.event_id
      }catch(e){
        if(e instanceof TypeError||!vault)throw e
        i.status="review"
        i.info=e.message
      }
      await current.save(data)
    }
  }catch(e){show(e instanceof TypeError?Error("Mất kết nối. Gửi lại các mục còn chờ khi có mạng."):e)}
  finally{if(vault)render()}
}
