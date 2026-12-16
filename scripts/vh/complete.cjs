const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}})
  p.setDefaultTimeout(8500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const api=p.request
  assert((await api.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds['to-02']}})).ok())
  let c=(await (await api.get(origin+'/api/cases')).json()).find(o=>o.pipe_id==="p257"&&o.dispatch?.accepted)
  assert(c)
  async function update(r){
   if(!r.ok())throw Error(r.status()+' '+(await r.text()).slice(0,200))
   c=await r.json()
  }
  async function log(action,minute,asset=''){
   await update(await api.post(origin+'/api/cases/'+c.id+'/field',{data:{revision:c.revision,event_id:crypto.randomUUID(),checksum:c.work.checksum,action,minute,asset,operator:"to-02",note:"Kiểm tra diễn tập"}}))
  }
  const valves=c.work.actions.map(a=>a.valve_id)
  if(!c.progress?.repaired){
   for(const v of c.progress?.isolate||valves)await log('isolate',120,v)
   await log('repair',238)
  }
  for(const v of c.progress.restore)await log('restore',240,v)
  await p.goto(origin+'/?case='+c.id)
  const form=p.locator('#field form').filter({has:p.locator('input[name=pressure_m]')})
  const nodes=[]
  let actions=0
  for(const key of Object.keys(c.progress.pending)){
   await form.locator('select[name=asset]').waitFor()
   await p.waitForFunction(k=>document.querySelector('#field select[name=asset]')?.value===k,key)
   const pending=p.waitForResponse(r=>r.url().endsWith('/field'))
   await form.locator('[name=pressure_m]').fill('17');actions++
   await form.locator('[name=supplied]').selectOption('true');actions++
   await form.getByRole('button',{name:'Lưu nhật ký'}).click();actions++
   await update(await pending)
   nodes.push(c.field.at(-1).asset)
  }
  console.log('Readings',nodes,'actions',actions)
  assert.equal(new Set(c.field.filter(e=>e.action==="reading").map(e=>e.asset)).size,6)
  const finish=p.getByRole("button",{name:"Xác nhận đã gửi đủ",exact:true})
  const lead=await browser.newPage({viewport:{width:1440,height:900}})
  lead.setDefaultTimeout(8000)
  assert((await lead.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds['truong-ca']}})).ok())
  if(c.field.at(-1).action!=="finish"){
   await finish.waitFor()
   await lead.goto(origin+'/?case='+c.id)
   await lead.getByText('Điều kiện chốt ca').first().waitFor()
   assert.equal(await lead.getByRole('option',{name:'Chốt ca'}).count(),0)
   await lead.screenshot({path:'blocked.png',fullPage:true})
   const pending=p.waitForResponse(r=>r.url().endsWith('/field'))
   await finish.click()
   await update(await pending)
   console.log('Team confirmed',c.revision,c.closing_blocks)
  }
  await lead.goto(origin+'/?case='+c.id)
  const select=lead.locator('#field form').filter({has:lead.locator('[name=minute]')})
  await select.locator('input[name=note]').fill('Đối chiếu đủ báo cáo và số đo')
  lead.on('dialog',d=>d.accept())
  const pending=lead.waitForResponse(r=>r.url().endsWith('/field'))
  await select.getByRole('button',{name:'Lưu nhật ký'}).click()
  await update(await pending)
  assert.equal(c.state,"closed")
  await lead.getByText("Đã chốt · Chỉ đọc").first().waitFor()
  await lead.screenshot({path:'closed.png',fullPage:true})
  assert.deepEqual(errors,[])
  console.log(c.state,c.revision)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
