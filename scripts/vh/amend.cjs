const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME})
 const errors=[]
 try {
  async function user(name,width){
   const page=await browser.newPage({viewport:{width,height:width===390?844:900}})
   page.setDefaultTimeout(9000)
   page.on("dialog",d=>d.accept())
   page.on("pageerror",e=>errors.push(e.message))
   assert((await page.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[name]}})).ok())
   return page
  }
  const ks=await user("ky-su",390),lead=await user("truong-ca",1440)
  const root=origin+'/api/cases'
  const items=await (await ks.request.get(root)).json()
  const c=items.find(x=>x.state==='closed'&&x.type==='maintenance'&&!x.amendments)
  const url=root+'/'+c.id
  const docs=async()=>await (await lead.request.get(url+'/documents')).json()
  const old=(await docs()).find(d=>d.kind==='KC')
  const file=origin+'/api/documents/'
  const hash=async id=>{
   const r=await lead.request.get(file+id)
   if(!r.ok())throw Error(r.status()+" file "+(await r.text()).slice(0,100))
   return crypto.createHash("sha256").update(await r.body()).digest("hex")
  }
  const original=await hash(old.id)
  for(const action of ["propose","approve","verify"]){
    if(action==='propose'&&c.proposal)continue
    const p=action==="approve"?lead:ks
    await p.goto(origin+'/?case='+c.id)
    const f=p.locator('[data-change='+action+']')
    if(action==="propose"){
     await p.getByText("Đề nghị đính chính",{exact:false}).first().click()
     await f.locator('[name=reading]').selectOption({index:1})
     await f.locator('[name=pressure_m]').fill('12')
     await f.locator('[name=supplied]').selectOption('true')
    }
    await f.locator('[name=reason]').fill(action==='verify'?'Đã đối chiếu, cần theo dõi lại':'Đối chiếu biên bản gốc')
    await f.locator('[name=evidence]').fill('BB-09')
    await p.screenshot({path:action+'.png',fullPage:true})
    const pending=p.waitForResponse(r=>r.url().endsWith('/changes'))
    await f.locator('button[value='+action+']').click()
    const r=await pending
    if(!r.ok())throw Error((await r.text()).slice(0,180))
    const item=await r.json()
    console.log(action,item.revision,!!item.followup)
    if(action==='approve')assert(item.followup)
  }
  const catalog=await docs()
  const prior=catalog.find(d=>d.id===old.id)
  const newer=catalog.find(d=>d.kind==='KC'&&d.revision===prior.replaced_by)
  assert.equal(newer.replaces,old.revision)
  assert.equal(original,await hash(old.id))
  assert.notEqual(original,await hash(newer.id))
  await lead.goto(origin+'/?document='+old.id)
  await lead.getByText(/Bản thay thế · v/).click()
  await lead.getByText(/Bản gốc · v/).waitFor()
  console.log("immutable",original,"links",old.revision,newer.revision)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
