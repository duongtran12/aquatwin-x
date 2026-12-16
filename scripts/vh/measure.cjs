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
  const asset='n350'
  assert(c.work.points.includes(asset))
  await p.goto(origin+'/?case='+c.id)
  const form=p.locator('#field form').filter({has:p.locator('input[name=pressure_m]')})
  async function read(val){
   await form.locator('select[name=asset]').selectOption(asset)
   if(val===17)await form.getByRole('checkbox',{name:/Sửa lỗi/}).check()
   else await form.locator('input[name=minute]').fill('04:02')
   await form.locator('input[name=pressure_m]').fill(String(val))
   await form.locator('select[name=supplied]').selectOption('true')
   await form.locator('input[name=note]').fill(val===17?"Gõ thừa một số 0, đối chiếu sổ":"Số đo từ sổ diễn tập")
   await p.screenshot({path:'pressure-'+val+'.png',fullPage:true})
   const pending=p.waitForResponse(r=>r.url().endsWith('/field'))
   await form.getByRole('button',{name:'Lưu nhật ký'}).click()
   await update(await pending)
   console.log(c.field.at(-1).quality,c.field.at(-1).pressure_m,c.field.at(-1).minute,c.progress.pending[asset]===undefined?"pass":"pending")
  }
  if(c.field.at(-1)?.quality!=='verify')await read(170)
  assert(asset in c.progress.pending)
  await p.getByText('Ngoài dải đo',{exact:true}).first().waitFor()
  await read(17)
  assert(!(asset in c.progress.pending))
  assert.equal(c.field.at(-1).corrects,c.field.at(-2).event_id)
  assert.deepEqual(errors,[])
  console.log(c.work.points)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
