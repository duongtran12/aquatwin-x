const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const creds = require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async function test(){
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME || undefined})
 try {
  const errors=[]
  async function login(name,width){
   const page=await browser.newPage({viewport:{width,height:width===390?844:900}})
   page.setDefaultTimeout(7500)
   page.on("pageerror",err=>{errors.push(err.message);console.error(err.message)})
   assert((await page.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[name]}})).ok())
   return page
  }
  const ks=await login('ky-su',1440)
  const response=await ks.request.post(origin+'/api/investigations',{data:{
    note:"Tin từ người dân",location:"Gần n350",source:"resident",request_id:crypto.randomUUID(),
    occurred:new Date().toISOString(),due:new Date(Date.now()+3600000).toISOString()
  }})
  assert(response.ok())
  const {id}=await response.json()
  await ks.goto(origin+'/?investigation='+id)
  await ks.waitForSelector('.diagram input[role=combobox]',{timeout:30000})
  for(const pipe of ['p256','p257','p258']){
   const box=ks.locator('.diagram input[role=combobox]').first()
   await box.fill(pipe)
   await box.press("Enter")
   await ks.getByRole('button',{name:pipe+' ×',exact:true}).waitFor()
  }
  for (const round of [1,2]){
   const name=round===1?'to-02':'to-03'
   const assign=ks.locator('form').filter({has:ks.locator('select[name=recipient]')})
   await assign.locator('textarea').fill('Xác minh theo phản ánh tại n350')
   await assign.locator('select[name=recipient]').selectOption(name)
   if(round===2)assert.equal(await assign.getByText('p256 ×').count(),0)
   await ks.screenshot({path:'scope-'+round+'.png',fullPage:true})
   await assign.locator('button.primary').click()
   await ks.getByText(/Chờ đội trả kết quả/).waitFor()
   const tech=await login(name,390)
   await tech.goto(origin)
   if (round===1) {
     await tech.getByRole('button',{name:/Hộp tin/}).click()
     await tech.locator('.mh-messages button').filter({hasText:'Nhận khảo sát'}).first().click()
   }else await tech.locator('.queue-row').filter({hasText:'Nhận khảo sát'}).first().click()
   await tech.locator('button[value=accept]').click()
   const form=tech.locator('form.inquiry')
   await form.getByRole('button',{name:round===1?'p256':'p257',exact:true}).click()
   if(round===2){
     await form.locator('select').first().selectOption('suspect')
     await form.locator('select[name=candidate]').selectOption('p257')
     await form.locator('input[type=file]').setInputFiles('scope-1.png')
   }
   await form.locator('textarea').fill(round===1?'Đã kiểm tra đoạn đầu':'BB-02 tại n350–n351')
   await tech.locator('.diagram text').filter({hasText:round===1?'p256':'p257'}).first().waitFor()
   await tech.screenshot({path:'visit-'+round+'.png',fullPage:true})
   assert.equal(await tech.evaluate(()=>document.documentElement.scrollWidth),390)
   await form.locator('button[value=return]').click()
   await tech.getByText(round===1?/Lượt 1 .*Chưa tìm thấy/:/Lượt 2 .*Có dấu hiệu/).waitFor()
   await ks.reload()
   await ks.getByText(round===1?/Lượt 1 .*Chưa tìm thấy/:/Lượt 2 .*Có dấu hiệu/).waitFor()
   if(round===2) {
    await ks.locator('img[alt="Ảnh khảo sát"]').waitFor()
    assert(await ks.locator('img[alt="Ảnh khảo sát"]').evaluate(i=>i.complete&&i.naturalWidth>0))
   }
   console.log('Visit',round,name,'accepted and returned')
  }
  assert.deepEqual(errors,[])
  await ks.screenshot({path:'feedback.png',fullPage:true})
  console.log("Linked history, evidence photo, scope and mobile widths OK")
 } finally {await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
