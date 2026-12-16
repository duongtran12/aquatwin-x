// Only session authentication via API. Workflow state changes use the rendered UI.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
const mode=process.argv[2]||'bypass'
const errors=[],counts={}
const button=(p,name)=>p.getByRole("button",{name,exact:true}).first()
const shot=(p,tag)=>p.screenshot({path:mode+'-'+tag+'.png',fullPage:true})
let c
async function result(p,action,selector){
 const request=p.waitForResponse(r=>r.request().method()==="POST"&&r.url().endsWith('/'+action),{timeout:210000})
 const start=Date.now()
 await selector.click()
 const r=await request
 if(!r.ok())throw Error(r.status()+" "+(await r.text()).slice(0,240))
 c=await r.json()
 console.log(action,c.state,c.revision,c.field?.at(-1)?.action||'',Date.now()-start,"ms")
 return c
}
async function maintenance(p){
 await p.getByText('Lên lịch bảo trì',{exact:true}).first().click()
 const box=p.locator('.pipe-input [role=combobox]')
 if(mode==='retry'){
  await box.fill("p999999")
  assert(await p.locator('button[value=isolate]').isDisabled())
 }
 await box.fill('p123')
 await box.press('Enter')
 await p.locator('textarea[name=verification-note],input[name=verification-note]').fill('Thay đoạn ống theo kế hoạch')
 if(mode==='bypass'){
  await p.getByText("Điểm ưu tiên và liên thông",{exact:true}).click()
  await p.getByPlaceholder("V_p84_START, V_p570_START").fill('V_p84_START, V_p570_START')
 }
 await result(p,'isolation',p.locator('button[value=isolate]'))
}
async function simulate(p){
 await result(p,'plans',button(p,'Chạy mô phỏng WNTR'))
 assert.equal(c.options[0].score[0],mode==='bypass'?120:mode==='leak'?600:0)
 console.log("forecast",c.options[0].score,c.options[0].outage_by_node)
 await p.locator('#alternatives').waitFor()
 await shot(p,'initial')
 if(mode==='bypass'){
  const expand=()=>p.getByText('Thử phương án khác',{exact:true}).click()
  await expand()
  await p.getByLabel('Chọn van thủ công').check()
  await p.getByLabel('Mở V_p84_START').check()
  await result(p,'compare',button(p,'Kiểm tra phương án'))
  assert.deepEqual(c.rejected[0].path.slice(-4),['n162','p84','n159','p123'])
  await button(p,'Xem đường còn cấp').click()
  await shot(p,'rejected')
  await expand()
  await result(p,'compare',button(p,'Kiểm tra phương án'))
  assert(c.rejected.length)
  const alternate=c.options.find(o=>o.open_links.join()==='p84'&&!o.reason)
  assert.equal(alternate.score[0],0)
  assert.equal(alternate.score[3],3)
  const line=p.locator('button.option').filter({hasText:'+V_p84_START'}).filter({hasNotText:'V_p570'})
  await line.first().click()
  await shot(p,'compare')
  await result(p,'choice',button(p,'Dùng phương án này'))
  assert.equal(c.plan_id,alternate.plan_id)
  console.log("selected",alternate.score)
 }
}
async function decide(p,action){
 const btn=p.locator('button[value='+action+']')
 await btn.locator('xpath=ancestor::form').locator('input[maxlength="500"]').fill(mode==='bypass'?'Giữ cấp n159 trong hai giờ, thêm hai thao tác':'Đã rà mô hình và điểm phải đo')
 await result(p,'decision',btn)
}
async function dispatch(ks,lead,field){
 await button(ks,'Xem và trình phương án').click()
 await decide(ks,'submit')
 await lead.goto(origin)
 await lead.locator('#w-'+c.id).click()
 await decide(lead,'approve')
 const assign=lead.locator('form').filter({has:lead.locator('select[name=recipient]')})
 await assign.locator('select[name=recipient]').selectOption('to-02')
 await assign.locator('input[name=due]').fill(new Date(Date.now()+8*3600000).toISOString().slice(0,16))
 await assign.locator('input[name=note]').fill('Đo lại sau khi khôi phục')
 await result(lead,'coordination',assign.locator('button.primary'))
 await field.goto(origin)
 await field.locator('#w-'+c.id).click()
 await result(field,'coordination',button(field,"Xác nhận nhận phiếu"))
}
async function finish(field,lead){
 const form=field.locator('#field form').filter({has:field.locator('[name=minute]')})
 async function log(note,minute){
  if(minute)await form.locator('[name=minute]').fill(minute)
  if(note)await form.locator('[name=note]').fill(note)
  await result(field,'field',form.locator('button.primary'))
  await field.getByText('Thao tác đã ghi · '+c.field.length,{exact:true}).waitFor()
 }
 if(mode==='retry'){
  await form.locator('[name=note]').fill('Kiểm tra lại kết nối')
  await field.route('**/api/cases/*/field',route=>route.abort('internetdisconnected'),{times:1})
  await form.locator('button.primary').click()
  await button(field,"Gửi lại").waitFor()
  await shot(field,'draft')
  await field.reload()
  await result(field,'field',button(field,'Gửi lại'))
  assert.equal(c.field.length,1)
 }
 for(const a of c.work.actions.slice(mode==='retry'?1:0))await log('Đối chiếu van diễn tập')
 await log("Hoàn tất sửa chữa","03:59")
 if(c.type==='leak'){
  const repair=field.locator('#proof-'+c.field.at(-1).event_id)
  await repair.locator('summary').click()
  await repair.locator('[type=file]').setInputFiles('leak-visit-2.png')
  const uploaded=field.waitForResponse(r=>r.url().endsWith('/photos')&&r.request().method()==='POST')
  await button(repair,"Lưu ảnh").click()
  const r=await uploaded
  assert(r.ok())
  await repair.locator('img').first().waitFor()
 }
 for(const a of c.work.actions)await log('Khôi phục và đối chiếu','04:00')
 const pressure=form.locator('[name=pressure_m]')
 async function reading(value,time){
  await pressure.fill(String(value))
  await form.locator('[name=supplied]').selectOption('true')
  await log(value===12?'Dưới ngưỡng, kiểm tra lại':'',time)
 }
 if(c.type==='leak'){
  await form.locator('select[name=asset]').selectOption('n350')
  await reading(12,'04:02')
  await form.locator('select[name=asset]').selectOption('n350')
  await reading(17,'04:05')
 }
 for(const point of Object.keys(c.progress.pending))await reading(18)
 assert.deepEqual(c.progress.pending,{})
 await shot(field,'measured')
 await result(field,'field',button(field,"Xác nhận đã gửi đủ"))
 await lead.goto(origin)
 await lead.locator('#w-'+c.id).click()
 const close=lead.locator('#field form').filter({has:lead.locator('[name=minute]')})
 await close.locator('[name=note]').fill("Đã đối chiếu kết quả và hồ sơ")
 await result(lead,'field',close.locator('button.primary'))
 assert.equal(c.state,"closed")
 await lead.getByText("Đã chốt · Chỉ đọc").first().waitFor()
 await lead.getByText("Đang tải tác động…",{exact:true}).waitFor({state:"hidden"})
 await lead.locator('.diagram').first().waitFor()
 await shot(lead,'closed')
 console.log('history',c.field.map(e=>[e.action,e.asset,e.minute,e.pressure_m??''].join('/')))
}

async function leak(ks,field,other){
 await button(ks,"Bắt đầu diễn tập").click()
 await button(ks,"Phát tín hiệu").click()
 await ks.getByTestId("detection").waitFor({timeout:60000})
   const form=ks.locator('form.inquiry')
   await form.waitFor()
   assert.equal(await form.locator('[name=pipe_id]').count(),0)
   assert(!(await ks.locator('body').innerText()).includes('p257'))
   await form.locator('textarea').fill("Kiểm tra nguồn tin "+Date.now())
   await ks.screenshot({path:'leak-intake'+'.png',fullPage:true})
   await form.locator('button.primary').click()
   await ks.getByText('Chưa có địa điểm để giao khảo sát').waitFor()
   const url = ks.url()
   assert.match(url,/investigation=[a-f0-9]{32}/)
   await ks.reload()
   await ks.getByText('Chưa có địa điểm để giao khảo sát').waitFor()
   await ks.locator('[name=location]').fill('Gần n350')
   await ks.locator('form.inquiry textarea').fill('Tin độc lập cần xác minh')
   await ks.locator('form.inquiry button.primary').click()
   await ks.getByText('Gần n350',{exact:true}).waitFor()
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
   await ks.screenshot({path:'leak-scope-'+round+'.png',fullPage:true})
   await assign.locator('button.primary').click()
   await ks.getByText(/Chờ đội trả kết quả/).waitFor()
   const tech=round===1?field:other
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
     await form.locator('input[type=file]').setInputFiles('leak-scope-1.png')
   }
   await form.locator('textarea').fill(round===1?'Đã kiểm tra đoạn đầu':'BB-02 tại n350–n351')
   await tech.locator('.diagram text').filter({hasText:round===1?'p256':'p257'}).first().waitFor()
   await tech.screenshot({path:'leak-visit-'+round+'.png',fullPage:true})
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

 await ks.getByRole('button',{name:/Đối chiếu kết quả lượt 2/}).click()
 await ks.locator('input[name=reviewed]').check()
 await result(ks,'confirm',ks.locator('button[value=isolate]'))
 assert.equal(c.pipe_id,'p257')
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||undefined})
 const pages=[]
 try{
  async function login(name,width){
   const p=await browser.newPage({viewport:{width,height:width===390?844:900}})
   p.setDefaultTimeout(11000)
   p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)})
   p.on("dialog",d=>d.accept())
   counts[name]={click:0,field:0}
   await p.exposeFunction('tick',k=>counts[name][k]++)
   await p.addInitScript(()=>{
    document.addEventListener('click',e=>{if(e.target.closest("button,a,summary"))window.tick('click')},true)
    document.addEventListener('change',e=>{if(e.target.matches('select,input,textarea'))window.tick('field')},true)
   })
   pages.push([name,p])
   assert((await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[name]}})).ok())
   return p
  }
  const [ks,lead,field,other]=await Promise.all([login("ky-su",1440),login("truong-ca",1440),login("to-02",390),login("to-03",390)])
  await ks.goto(origin)
  if(mode==='leak')await leak(ks,field,other)
  else await maintenance(ks)
  await simulate(ks)
  await dispatch(ks,lead,field)
  await finish(field,lead)
  console.log("action events",counts)
  assert.deepEqual(errors,[])
 } catch(e){
  for(const [name,p] of pages)if(p.url().startsWith(origin))await shot(p,'error-'+name)
  throw e
 } finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
