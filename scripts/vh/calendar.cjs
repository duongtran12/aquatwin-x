const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const creds=require(process.cwd()+"/web/test-users/private.json")
const origin="http://127.0.0.1:8137"
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME})
 try{
  async function login(name,width){
   const p=await browser.newPage({viewport:{width,height:width===390?844:900}})
   p.setDefaultTimeout(12000)
   assert((await p.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[name]}})).ok())
   return p
  }
  const [ks,lead]=await Promise.all([login("ky-su",390),login("truong-ca",1440)])
  const root=origin+"/api/cases"
  const submit=async(action,p,c)=>p.request.post(root+'/'+c.id+'/decision',{data:{action,operator:'x',revision:c.revision,reason:'Rà lịch',plan_id:c.plan_id}})
  async function ok(res){
   if(!res.ok())throw Error(res.status()+' '+(await res.text()).slice(0,160))
   return res.json()
  }
  async function draft(){
   let c=await ok(await ks.request.post(root,{data:{type:'maintenance',request_id:crypto.randomUUID(),pipe_id:'p123',origin:'2026-12-17T21:00:00+07:00'}}))
   for(const endpoint of ['isolation','plans'])c=await ok(await ks.request.post(root+'/'+c.id+'/'+endpoint,{data:{revision:c.revision},timeout:180000}))
   return ok(await submit("submit",ks,c))
  }
  const a=await draft(),b=await draft()
  console.log("two pending WNTR plans")
  await lead.goto(origin+'/?case='+a.id)
  await lead.getByText(/Trùng lịch sử dụng/).first().waitFor()
  await lead.screenshot({path:'two-tentative.png',fullPage:true})
  const responses=await Promise.all([a,b].map(c=>submit('approve',lead,c)))
  assert.deepEqual(responses.map(r=>r.status()).sort(),[200,409])
  const blocked=[a,b][responses.findIndex(r=>r.status()===409)]
  await ks.goto(origin+'/?case='+blocked.id)
  await ks.getByText(/Đã giữ · cần điều phối/).first().waitFor()
  await ks.screenshot({path:'reserved.png',fullPage:true})
  console.log("approval race",responses.map(r=>r.status()))
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
