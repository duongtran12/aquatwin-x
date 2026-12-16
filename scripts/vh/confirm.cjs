const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME || undefined})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(20000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const api=page.request
  assert((await api.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds['ky-su']}})).ok())
  const list=await (await api.get(origin+'/api/investigations')).json()
  let item
  for (const i of list){
   const report=await (await api.get(origin+'/api/investigations/'+i.id)).json()
   if(report.visits?.some(v=>v.candidate)){item=report;break}
  }
  assert(item)
  await page.goto(origin+'/?investigation='+item.id)
  await page.getByRole('button',{name:/Đối chiếu kết quả lượt 2/}).click()
  await page.locator('input[name=reviewed]').check()
  await page.screenshot({path:'proof.png',fullPage:true})
  let saved=page.waitForResponse(r=>r.url().endsWith('/confirm'))
  await page.locator('button[value=isolate]').click()
  let res=await saved
  if(!res.ok())throw Error((await res.text()).slice(0,220))
  const c=await res.json()
  assert.equal(c.proof.kind,'survey')
  assert.equal(c.verified_by,'ky-su')
  assert.equal(c.pipe_id,'p257')
  assert.equal(c.investigation_id,item.id)
  await page.getByText('Kiểm tra cô lập',{exact:true}).first().waitFor()
  const url=origin+'/api/cases/'+c.id
  const isolation=await (await api.get(url)).json()
  assert.equal(isolation.state,'isolated_plan')
  console.log('Survey to case, personal login and isolation OK')
  const response=await api.post(url+'/plans',{data:{revision:isolation.revision},timeout:180000})
  if(!response.ok())throw Error((await response.text()).slice(0,220))
  const planned=await response.json()
  assert.equal(planned.options[0].score[0],600)
  await page.reload()
  await page.getByText('Tra tin gốc').first().waitFor()
  await page.screenshot({path:'planned.png',fullPage:true})
  console.log("WNTR",planned.options[0].score)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
