const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const creds = require(process.cwd()+'/web/test-users/private.json')
const origin = 'http://127.0.0.1:8137'
;(async function verify(){
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME || undefined})
 try{
  for (const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:width===390?844:900}})
   p.setDefaultTimeout(15000)
   const errors=[]
   p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)})
   const login=await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds['ky-su']}})
   assert(login.ok())
   assert.equal((await p.request.get(origin+'/api/examples')).status(),403)
   const signal=width===1440
   await p.goto(origin+(signal?'/?page=alerts':''))
   if(signal){
    await p.getByRole('button',{name:'Phát tín hiệu'}).click()
    await p.getByTestId('detection').waitFor({timeout:45000})
   }else{
    await p.getByText('Tiếp nhận nghi rò',{exact:true}).first().click()
   }
   const form=p.locator('form.inquiry')
   await form.waitFor()
   assert.equal(await form.locator('[name=pipe_id]').count(),0)
   assert(!(await p.locator('body').innerText()).includes('p257'))
   await form.locator('textarea').fill("Kiểm tra nguồn tin "+Date.now())
   await p.screenshot({path:'intake-'+width+'.png',fullPage:true})
   await form.locator('button.primary').click()
   await p.getByText('Chưa có địa điểm để giao khảo sát').waitFor()
   const url = p.url()
   assert.match(url,/investigation=[a-f0-9]{32}/)
   await p.reload()
   await p.getByText('Chưa có địa điểm để giao khảo sát').waitFor()
   await p.locator('[name=location]').fill('Gần n350')
   await p.locator('form.inquiry textarea').fill('Tin độc lập cần xác minh')
   await p.locator('form.inquiry button.primary').click()
   await p.getByText('Gần n350',{exact:true}).waitFor()
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
   await p.screenshot({path:'follow-up-'+width+'.png',fullPage:true})
   await p.goto(origin)
   const key=url.split('=').at(-1)
   await p.locator('#w-'+key).click()
   await p.getByText('Gần n350',{exact:true}).waitFor()
   assert.deepEqual(errors,[])
   console.log(width,signal?'Signal':'Manual','intake, reload, follow-up and queue OK')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
