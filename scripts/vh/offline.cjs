const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||undefined})
 try{
  const p=await (await browser.newContext({viewport:{width:390,height:844}})).newPage()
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
  await p.evaluate(async()=>{await navigator.serviceWorker.ready})
  const url=origin+'/offline.html?case='+c.id
  const pass=crypto.randomUUID()
  async function unlock(value=pass){
    await p.fill('[name=pass]',value)
    await p.click('#enter')
    await p.waitForFunction(()=>document.querySelector('#work button')||document.querySelector('#error').textContent)
    if(value===pass)assert.equal(await p.textContent('#error'),'')
  }
  const ctx=p.context()
  await p.locator('a[href*="offline.html?case="]').first().click()
  await unlock()
  await p.screenshot({path:'prepared.png'})
  await ctx.setOffline(true)
  await p.goto(origin+'/')
  await unlock()
  const points=c.work.points
  assert.equal(points.length,6)
  for(const [index,asset] of points.entries()){
    await p.selectOption('[name=asset]',asset)
    await p.fill('[name=pressure]',String(16+index))
    await p.selectOption('[name=supplied]','1')
    await p.fill('[name=note]','Sổ kiểm tra '+index)
    if(!index)await p.setInputFiles('[name=photo]','prepared.png')
    await p.getByText('Lưu trên máy').click()
    await p.locator('.entry').nth(index).waitFor()
  }
  await p.reload()
  await unlock('wrong-phrase')
  assert.equal(await p.locator('.entry').count(),0)
  await unlock()
  assert.equal(await p.locator('.entry').count(),6)
  assert.equal(await p.locator('img').count(),1)
  await p.locator('summary').first().click()
  await p.screenshot({path:'offline-six.png',fullPage:true})
  console.log('offline restart, incorrect phrase, six pending, one image OK')
  if(process.argv.includes('--sync'))return await require('./sync-offline.cjs')({p,ctx,c,api,origin,creds,unlock,errors})
  const capacity=await p.evaluate(async pass=>{
    const mod=await import('/vault.js')
    const v=await mod.openVault(mod.active().scope,pass)
    try{await v.save({payload:'a'.repeat(mod.CAP)})}catch(e){return e.message}
  },pass)
  assert.match(capacity,/20 MB/)
  await ctx.setOffline(false)
  await p.evaluate(c=>localStorage.setItem('field:to-02:'+c.id,JSON.stringify({asset:'n350',pressure_m:18,minute:249,operator:'to-02',checksum:c.work.checksum,action:'reading',event_id:'legacy'})),c)
  for(let i=0;i<2;i++){await p.goto(url);await unlock();assert.equal(await p.locator('.entry').count(),7)}
  assert.equal(await p.evaluate(id=>localStorage.getItem('field:to-02:'+id),c.id),null)
  async function switchTo(user){
    assert((await api.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[user]}})).ok())
    await p.goto(origin+'/offline.html')
    await unlock()
  }
  await switchTo('to-03')
  assert.equal(await p.locator('.entry').count(),0)
  await switchTo('to-02')
  assert.equal(await p.locator('.entry').count(),7)
  await ctx.setOffline(true)
  await p.evaluate(()=>localStorage.removeItem('at-active'))
  await p.goto(origin+'/')
  await p.getByText(/Chưa tải việc hoặc/).waitFor()
  assert.equal(await p.locator('.entry').count(),0)
  await ctx.setOffline(false)
  await switchTo('to-02')
  p.once('dialog',d=>d.accept())
  await p.getByText('Xóa gói trên máy').click()
  await p.getByText(/Chưa tải việc\. Mở/).waitFor()
  assert.deepEqual(errors,[])
  console.log('capacity guard, two migrations, account switch, expiry, explicit deletion OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
