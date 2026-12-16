const assert=require('node:assert/strict')
module.exports=async({p,ctx,c,api,origin,unlock,errors})=>{
  await ctx.setOffline(false)
  const live=await ctx.newPage()
  await live.goto(origin+'/?case='+c.id)
  await live.getByText(/Còn bản ngoại tuyến cần xử lý/).waitFor({timeout:12000})
  const transfer=live.locator('.case-tabs').getByText('Giao ca',{exact:true})
  assert.equal(await transfer.count(),0)
  const path=origin+'/api/cases/'+c.id
  const remote=c.work.points.at(-1)
  const r=await api.post(path+'/field',{data:{revision:c.revision,event_id:crypto.randomUUID(),checksum:c.work.checksum,action:'reading',
    minute:c.progress.last,device:'LT-B',pressure_m:22,supplied:true,asset:remote,operator:'to-02'}})
  assert(r.ok(),await r.text().then(x=>x.slice(0,160)))
  let lost=false,photo=false
  await p.route(path+'/offline',async route=>{
    if(!lost){
      const res=await route.fetch()
      assert(res.ok(),await res.text())
      lost=true
      return route.abort()
    }
    return route.continue()
  })
  await p.route(path+'/photos',async route=>{
    if(!photo){photo=true;return route.abort()}
    return route.continue()
  })
  const send=async()=>p.getByText('Gửi mục đang chờ').click()
  await send()
  await p.getByText(/Mất kết nối/).waitFor()
  assert(lost)
  await send()
  await p.locator('summary').filter({hasText:'Chờ ảnh'}).waitFor()
  assert(photo)
  await p.goto(origin+'/offline.html')
  await unlock()
  await send()
  await p.locator('summary').filter({hasText:'Cần đối chiếu'}).waitFor()
  assert.equal(await p.locator('summary').filter({hasText:'Đã gửi'}).count(),5)
  assert.match(await p.textContent('#work'),/LT-B/)
  await p.screenshot({path:'conflict.png',fullPage:true})
  const after=await (await api.get(path)).json(), readings=after.field.filter(e=>e.action==='reading')
  assert.equal(readings.length,6)
  assert.equal(readings.filter(e=>e.offline).length,5)
  assert.equal(readings.find(e=>e.asset===remote).pressure_m,22)
  assert.equal((await (await api.get(path+'/photos')).json()).filter(e=>e.kind==='meter').length,1)
  assert(after.closing_blocks.some(b=>b.code==='finish'))
  const marker=()=>p.evaluate(id=>localStorage.getItem('at-pending:'+localStorage.getItem('at-user')+':'+id),c.id)
  assert(await marker())
  p.once('dialog',d=>d.accept())
  await p.getByText('Đã đối chiếu, giữ bản máy chủ').click()
  await p.locator('summary').filter({hasText:'Đã đối chiếu'}).waitFor()
  assert.equal(await marker(),null)
  await transfer.waitFor({timeout:9000})
  console.log("Second tab transfer blocked until resolution")
  assert.deepEqual(errors,[])
  console.log('5 received once, 1 conflict, 22 m preserved, 1 delayed photo, finish blocked, review OK')
}
