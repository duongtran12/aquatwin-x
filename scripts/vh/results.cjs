const {chromium}=require('playwright')
const creds=require(process.cwd()+'/web/test-users/private.json')
const origin='http://127.0.0.1:8137'
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.LT_CHROME})
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:900}})
   p.setDefaultTimeout(8000)
   await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds['truong-ca']}})
   if(width===1440)await p.addInitScript(()=>localStorage.setItem('aquatwin_language','en'))
   await p.goto(origin+'/?page=history')
   await p.getByRole('button',{name:/^(Tổng kết|Summary)$/}).first().press('Enter')
   await p.locator('select').filter({has:p.locator('option[value=exercise]')}).first().selectOption('exercise')
   const row=p.locator('.line').filter({hasText:/n350 04:05/}).filter({hasText:'5/6'})
   await row.first().scrollIntoViewIfNeeded()
   console.log(width,(await row.first().innerText()).slice(0,185))
   await p.screenshot({path:'summary-'+width+'.png'})
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
