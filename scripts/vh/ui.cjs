const {chromium}=require('playwright')
const root="http://127.0.0.1:8137",creds=require(process.cwd()+'/web/test-users/private.json')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.LT_CHROME || undefined})
try{
const mode=process.argv[2], mobile=mode==='field'||mode==='accept',role=mobile?'to-02':mode==='alert'?'ky-su':'truong-ca'
const p=await b.newPage({viewport:{width:mobile?390:1440,height:mobile?844:900},serviceWorkers:'block',hasTouch:mobile})
p.setDefaultTimeout(6500)
p.on('pageerror',e=>console.log('error',e.message.slice(0,100)))
const r=await p.request.get(root+'/api/session',{headers:{Authorization:'Bearer '+creds[role]}})
if(!r.ok())throw Error('session')
const url=mode==='alert'?'page=alerts':'case='+require(process.cwd()+(mode==='field'?'/ready.json':'/assign.json')).id
await p.goto(root+'/?'+url)
const l=s=>p.locator(s).first()
const stats=async()=>console.log(await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.body.innerText.slice(-330)]))
const shot=async(selector,name)=>{const el=l(selector);await el.scrollIntoViewIfNeeded();await el.screenshot({path:name+'.png'})}
const wait=n=>p.waitForTimeout(n)
await wait(1400)
await stats()
if(mode==='alert'){
await p.getByRole('button',{name:'Phát tín hiệu'}).click()
await l('select[aria-label="Kết luận"]').waitFor({timeout:30000})
console.log('decision',await l('select[aria-label="Kết luận"]').inputValue())
await l('form.block .pipe-input input').fill('p123')
await l('form.block input[maxlength="500"]').fill('?')
await shot('form.block','wrong')
await p.getByRole('button',{name:'Xác minh và lập phiếu'}).click()
await l('.case-tabs').waitFor()
await stats()
}
if(mode==='field'){
const q=sel=>l('#field '+sel)
console.log('default',await q('[name=minute]').inputValue(),await q('[name=asset]').inputValue())
await q('[name=pressure_m]').fill('170')
await q('[name=supplied]').selectOption('true')
await q('[name=note]').fill('Đã đo')
await shot('#field form','typo')
const saved=p.waitForResponse(a=>a.url().endsWith('/field')&&a.request().method()==='POST')
await q('button.primary').click()
const out=await (await saved).json()
console.log(out.revision,out.progress?.pending,out.field?.at(-1).pressure_m)
await wait(700)
console.log('next',await q('[name=minute]').inputValue(),await q('[name=asset]').inputValue(),await q('[name=pressure_m]').inputValue())
await q('[name=pressure_m]').fill('12')
await q('[name=supplied]').selectOption('true')
await q('[name=owner]').fill('nguoi-khong-ton-tai')
await q('[name=note]').fill('Cần đo lại')
await p.context().setOffline(true)
await q('button.primary').click()
await wait(700)
await stats()
await shot('#field .note.wrap','offline')
console.log('measurement forms while offline',await q('[name=pressure_m]').count())
await p.context().setOffline(false)
}
if(mode==='lead'||mode==='accept'){
const q=sel=>l('.coord '+sel)
if(mode==='lead'){
await q('select[name=recipient]').selectOption('to-02')
await q('[name=due]').fill(new Date(Date.now()+86400000).toISOString().slice(0,16))
}
await q('[name=note]').fill('Đo tại sáu điểm')
await shot('form.coord, .coord form','step-'+mode)
const saved=p.waitForResponse(a=>a.url().endsWith('/coordination')&&a.request().method()==='POST')
await q('button.primary').click()
const response=await saved
console.log('workflow',response.status(),(await response.json()).revision)
}
}finally{await b.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
