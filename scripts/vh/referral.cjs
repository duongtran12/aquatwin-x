const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const creds=require(process.cwd()+"/web/test-users/private.json")
const origin="http://127.0.0.1:8137"
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME})
 try {
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:width===390?844:900}})
   p.setDefaultTimeout(9000)
   assert((await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds["ky-su"]}})).ok())
   await p.route(/\/api\/(normal|alerts|plans|replays)/,r=>r.abort())
   await p.goto(origin)
   await p.locator("button.urgent-open").click()
   const f=p.locator("dialog.urgent")
   for(const [key,value] of Object.entries({source:"Trực ban",recipient:"Đội B",reference:"Sổ 007",note:"Vị trí cần kiểm tra"}))await f.locator('[name='+key+']').fill(value)
   const sent=p.waitForResponse(r=>r.url().endsWith("/emergencies"))
   await f.locator('button.primary').click()
   const referral=await (await sent).json()
   assert.equal(referral.state,"forwarded")
   await f.getByRole("button",{name:"Đóng",exact:true}).click()
   await p.locator("#w-"+referral.id).click()
   const d=p.locator("#queue-detail")
   for(const n of [1,2]){
    await d.locator('[name=note]').fill(n===1?"Tổ B đã nhận":"Đã kiểm tra xong")
    await d.locator('[name=evidence]').fill("Sổ phản hồi "+n)
    const wait=p.waitForResponse(r=>r.request().method()==="POST"&&r.url().endsWith(referral.id))
    await d.locator('button.primary').click()
    const res=await wait
    assert.equal((await res.json()).state,n===1?"acknowledged":"resolved")
    await d.getByText(n===1?"Đã tiếp nhận, chờ kết quả":"Đã ghi kết quả",{exact:true}).waitFor()
   }
   await p.screenshot({path:"referral-"+width+".png",fullPage:true})
   console.log(width,"referred / acknowledged / resolved with simulation requests unavailable")
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
