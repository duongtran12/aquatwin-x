const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const root="http://127.0.0.1:8137"
const keys=require(process.cwd()+"/web/test-users/private.json")
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.LT_CHROME})
 try{
  async function page(user){
    const p=await b.newPage({viewport:{width:390,height:844}})
    assert((await p.request.get(root+"/api/session",{headers:{Authorization:"Bearer "+keys[user]}})).ok())
    p.setDefaultTimeout(10000)
    return p
  }
  async function post(p,path,data){
    const r=await p.request.post(root+"/api/"+path,{data:{request_id:crypto.randomUUID(),...data}})
    assert(r.ok(),(await r.text()).slice(0,130))
    return r.json()
  }
  const ks=await page("ky-su"),field=await page("to-03")
  const due=new Date(Date.now()+3600000).toISOString()
  const i=await post(ks,"investigations",{source:"resident",location:"Gần n350",note:"Mất áp buổi sáng",occurred:new Date().toISOString(),due})
  const call=await post(ks,"investigations/"+i.id+"/surveys",{revision:i.revision,pipes:["p256","p257"],recipient:"to-03",note:"Kiểm tra theo phản ánh",due})
  const v=call.visits.at(-1)
  await post(field,"surveys/"+v.id,{action:"accept",revision:v.revision})
  await field.goto(root+"/?survey="+v.id)
  await field.evaluate(async()=>{await navigator.serviceWorker.ready})
  await field.locator('a[href*="offline.html?survey="]').click()
  const pass=crypto.randomUUID()
  async function unlock(){
    await field.fill("[name=pass]",pass)
    await field.locator("#enter").press("Enter")
    await field.waitForFunction(()=>document.querySelector("#work article")||document.querySelector("#error").textContent)
    assert.equal(await field.textContent("#error"),"")
  }
  await unlock()
  await field.context().setOffline(true)
  await field.goto(root+"/")
  await unlock()
  await field.check('[value=p256][type=checkbox]')
  await field.selectOption('[name=result]',"negative")
  await field.fill("textarea","Chưa phát hiện, còn một đoạn")
  await field.screenshot({path:"offline-survey.png"})
  await field.setInputFiles('[name=photo]',"offline-survey.png")
  await field.getByText("Lưu trên máy").click()
  await field.locator(".entry").waitFor()
  await field.reload()
  await unlock()
  await field.context().setOffline(false)
  await field.getByText("Gửi mục đang chờ").click()
  await field.locator("summary").filter({hasText:"Đã gửi"}).waitFor()
  const visit=await (await ks.request.get(root+"/api/surveys/"+v.id)).json()
  assert.deepEqual(visit.remaining,["p257"])
  assert.deepEqual(visit.checked,["p256"])
  assert(visit.photo_hash)
  console.log("Offline survey and image survived reload, remaining list and photo verified by engineer")
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
