const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const creds = require(process.cwd()+'/web/test-users/private.json')
const origin = 'http://127.0.0.1:8137'
;(async function verify() {
  const browser = await chromium.launch({executablePath: process.env.LT_CHROME || undefined})
  try {
    for (const width of [390,1440]) {
      for (const name of ['truong-ca','to-03']) {
        const page = await browser.newPage({viewport:{width,height:width===390?844:900}})
        page.setDefaultTimeout(10000)
        const errors = []
        page.on('pageerror',error=>errors.push(error.message))
        const login = await page.request.get(origin+'/api/session',{headers:{Authorization:'Bearer '+creds[name]}})
        assert(login.ok())
        await page.goto(origin)
        await page.locator('.q-tabs').waitFor()
        if(name==='truong-ca') {
          await page.getByText('Tên cũ cần đối chiếu',{exact:false}).click()
          await page.getByText('no-member',{exact:false}).waitFor()
        } else {
          await page.locator('.q-tabs button').nth(2).click()
          await page.waitForFunction(()=>!document.querySelector('.q-reload')?.disabled)
          assert(!(await page.locator('body').innerText()).includes('no-member'))
          assert.equal(await page.locator('.queue details').count(),0)
        }
        await page.screenshot({path:name+'-'+width+'.png',fullPage:true})
        assert.deepEqual(errors,[])
        const contentWidth=await page.evaluate(()=>document.documentElement.scrollWidth)
        assert.equal(contentWidth,width)
        console.log('OK',name,width,contentWidth)
        await page.close()
      }
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error.message.replace(/Bearer [^\s]+/g,'[redacted]'));process.exitCode=1})
