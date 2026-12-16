const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||undefined})
 try{
  const errors=[]
  async function login(user){
   const p=await browser.newPage({viewport:{width:390,height:844}})
   p.setDefaultTimeout(8000)
   p.on("pageerror",e=>errors.push(e.message))
   assert((await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[user]}})).ok())
   return p
  }
  const field=await login('to-02'), other=await login('to-03')
  const api=field.request
  let c=(await (await api.get(origin+'/api/cases')).json()).find(o=>o.pipe_id==='p257'&&o.dispatch?.accepted)
  const url=origin+'/api/cases/'+c.id
  async function submit(p,btn,suffix){
    const wait=p.waitForResponse(r=>r.url().endsWith(suffix)&&r.request().method()==='POST')
    await p.getByRole('button',{name:btn,exact:true}).click()
    const res=await wait
    if(!res.ok())throw Error(res.status()+" "+(await res.text()).slice(0,200))
    return res.json()
  }
  await field.goto(origin+'/?case='+c.id)
  if(!c.point_jobs?.n347){
   const f=field.locator('#field form').filter({has:field.locator('input[name=pressure_m]')})
   await f.locator('[name=asset]').selectOption('n347')
   await f.locator('[name=pressure_m]').fill('12')
   await f.locator('[name=supplied]').selectOption('true')
   await f.locator('[name=owner]').selectOption('to-03')
   await f.locator('[name=note]').fill('Cần đo lại n347')
   await field.screenshot({path:'delegate.png',fullPage:true})
   c=await submit(field,'Lưu nhật ký','/field')
  }
  const job=c.point_jobs.n347
  console.log("n347",job.state,job.holder,job.recipient)
  assert.equal((await other.request.get(url)).status(),403)
  if(job.state!=='done'){
   const inbox=await (await other.request.get(origin+'/api/inbox')).json()
   assert(inbox.some(m=>m.point_id===job.id))
   await other.goto(origin)
   await other.getByRole('button').filter({hasText:'n347'}).first().click()
   const suffix='/point-jobs/'+job.id
   if(job.state==='assigned')await submit(other,'Nhận điểm đo',suffix)
   await other.locator('[name=pressure_m]').fill('17')
   await other.locator('[name=supplied]').selectOption('true')
   await other.screenshot({path:'point.png',fullPage:true})
   const completed=await submit(other,'Xác nhận gửi đủ và trả kết quả',suffix)
   assert.equal(completed.state,'done')
   await other.getByText('Đã đạt và trả kết quả').waitFor()
  }
  await field.reload()
  await field.getByText('n347 · 17 m',{exact:true}).first().waitFor()
  const updated=await (await api.get(url)).json()
  assert.equal(updated.field.at(-1).operator,'to-03')
  assert.deepEqual(errors,[])
  console.log('Returned to team 02, pending:',Object.keys(updated.progress.pending))
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
