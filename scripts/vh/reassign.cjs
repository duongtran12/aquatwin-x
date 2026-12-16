const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||undefined})
 try{
  const errors=[]
  async function login(user,width){
   const p=await browser.newPage({viewport:{width,height:900}})
   p.setDefaultTimeout(7000)
   p.on("pageerror",e=>errors.push(e.message))
   assert((await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[user]}})).ok())
   return p
  }
  const [eng,lead,field,other]=await Promise.all([login("ky-su",1440),login("truong-ca",1440),login("to-02",390),login("to-03",390)])
  const root=origin+'/api/cases'
  let c=(await (await eng.request.get(root)).json()).find(o=>o.pipe_id==='p257'&&o.plan_id&&o.state!=='closed')
  assert(c)
  const here=origin+'/?case='+c.id, url=root+'/'+c.id
  async function result(resp){
   if(!resp.ok())throw Error(resp.status()+" "+(await resp.text()).slice(0,200))
   c=await resp.json()
   console.log(c.state,c.revision,c.coordination?.at(-1)?.action||"")
  }
  const post=(p,path,body)=>p.request.post(url+'/'+path,{data:{operator:'x',revision:c.revision,...body}}).then(result)
  const decide=(p,action)=>post(p,'decision',{action,reason:"Đã đối chiếu",plan_id:c.plan_id})
  const coord=(p,action,recipient)=>post(p,'coordination',{action,event_id:crypto.randomUUID(),note:"Kiểm tra tiếp",team:"L-Town",due:new Date(Date.now()+3600000).toISOString(),recipient,checksum:c.work.checksum,completed:"Đã nhận",exception:"Không",evidence:"Sổ ca"})
  const click=async(p,name,img)=>{
   const btn=p.getByRole('button',{name,exact:true}).last()
   if(img){
    await btn.waitFor()
    const form=btn.locator('xpath=ancestor::form')
    await form.locator('input[name=note]').fill("Không liên lạc được tổ trực")
    if(await form.locator('input[name=evidence]').count())await form.locator('input[name=evidence]').fill("Đã kiểm tra sổ ca và không còn ảnh chờ gửi")
    await p.screenshot({path:img+'.png',fullPage:true})
   }
   const wait=p.waitForResponse(r=>r.url().endsWith('/coordination'))
   await btn.click()
   await result(await wait)
  }
  if(c.state==='simulated')await decide(eng,'submit')
  if(c.state==='pending')await decide(lead,'approve')
  if(!c.dispatch)await coord(lead,"assign","to-02")
  if(!c.dispatch.accepted){
   await field.goto(here)
   await click(field,"Xác nhận nhận phiếu")
  }
  if(!c.handoff&&!c.hold)await coord(field,"transfer","to-03")
  await lead.goto(here)
  if(c.handoff)await click(lead,"Thu hồi bàn giao","recall")
  assert(!c.handoff)
  assert.equal((await other.request.get(url)).status(),403)
  const messages=await (await other.request.get(origin+'/api/inbox')).json()
  assert(messages.some(i=>i.case_id===c.id&&i.revoked&&!i.pipe),"No revocation notice")
  if(!c.hold){
   await lead.getByText("Giao nhận",{exact:true}).first().click()
   await lead.getByText("Tổ đang làm mất liên lạc").click()
   await click(lead,"Tạm giữ để đối chiếu","hold")
  }
  assert(c.hold)
  await lead.goto(here)
  await click(lead,"Xác nhận đối chiếu và tiếp tục","release")
  assert(!c.hold)
  assert.equal(c.dispatch.assignee_id,'to-02')
  assert.deepEqual(errors,[])
  console.log("Pending recall, revoked access, hold and reconciliation passed")
 } finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
