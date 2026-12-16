const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const creds=require(process.cwd()+"/web/test-users/private.json")
const origin="http://127.0.0.1:8137"
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME})
 try{
  for(const [who,width] of [["truong-ca",1440],["ky-su",390]]){
   const page=await browser.newPage({viewport:{width,height:width===390?844:900}})
   page.setDefaultTimeout(11000)
   page.on("dialog",d=>d.accept())
   assert((await page.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[who]}})).ok())
   await page.goto(origin+'/?page=map')
   await page.getByText("Nhập và kiểm tra danh mục").click()
   await page.getByText("Dùng mẫu giả lập").click()
   const edit=page.getByLabel("Nội dung JSON")
   const example=JSON.parse(await edit.inputValue())
   await edit.fill(JSON.stringify({...example,nodes:["n159","bad-id"]}))
   await page.getByText('Xem trước danh mục').click()
   await page.getByText(/Nút · bad-id/).waitFor()
   await page.getByText("Dùng mẫu giả lập").click()
   await page.getByText('Xem trước danh mục').click()
   await page.getByText(/Van giả định hoặc chưa rõ/).waitFor()
   const apply=page.getByText("Áp dụng danh mục",{exact:true})
   if(width===1440){
    await apply.click()
    await page.getByText(/Danh mục địa bàn · v/).waitFor()
   }else{
    assert.equal(await apply.count(),0)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
   }
   await page.screenshot({path:"catalog-"+width+".png",fullPage:true})
   console.log(width,"invalid node, sample review, role check OK")
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
