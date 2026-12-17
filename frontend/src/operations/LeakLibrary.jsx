import React, {useState} from "react";
import {Plus, Copy, Archive} from "lucide-react";
import {clock, seconds, send} from "./common";
import {Lookup} from "./Lookup";
import "./leakLibrary.css";

export function LeakLibrary({t, geo, items, selected, change, busy, playing, act, editing, edit, loading, retry}) {
  const [remove,ask]=useState(false);
  const item=items.find(s=>s.id===selected);
  const locked=playing||busy;
  const [draft,set]=useState({});
  function start(source) {
    set({pipe_id:source?.pipe_id||"", name:"",
      start_time:source?.start_time??3600, position_percent:source?.position_percent??50,
      area_mm2:source?.area_mm2??350});
    ask(false);
    edit(true);
  }
  const update = changes=>set(old=>({...old,...changes}));
  const pipes=geo?.links.filter(l=>l.type==="pipe")||[];
  const link=pipes.find(l=>l.id===draft.pipe_id);
  function save(e){
    e.preventDefault();
    if(!link || busy || !draft.name.trim())return;
    act(async()=>{
      const result=await send("replays/scenarios",{...draft,area_mm2:+draft.area_mm2,position_percent:+draft.position_percent});
      change(result.id,[result,...items.filter(s=>s.id!==result.id)]);
      edit(false);
    });
  }
  function archive(){
    act(async()=>{
      await send("replays/scenarios/"+item.id,null,"DELETE");
      change("",items.filter(s=>s.id!==item.id));
      ask(false);
    });
  }
  return <section className="panel leak-library">
    {editing?<h2>{t("Tạo kịch bản rò","New leak scenario")}</h2>:<div className="leak-tools">
      <label>{t("Kịch bản rò của tôi","My leak scenarios")}
        <select aria-label={t("Kịch bản rò của tôi","My leak scenarios")} value={selected}
          disabled={locked||editing||loading==="pending"}
          onChange={e=>{ask(false);change(e.target.value,items)}}>
          <option value="">{t("Ca mẫu L-Town","L-Town example")}</option>
          {selected && !item && <option value={selected}>{t("Bản phát đã lưu","Saved playback")}</option>}
          {items.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {loading==="error" ? <button onClick={retry} disabled={locked}>{t("Tải lại thư viện","Retry library")}</button> :
        !editing && <button type="button" onClick={()=>start()} disabled={locked||!geo||loading}>
          <Plus/>{t("Tạo kịch bản rò","New leak scenario")}</button>}
      {item&&!editing&&<>
        <button onClick={()=>start(item)} disabled={locked||!geo}><Copy/>{t("Nhân bản","Duplicate")}</button>
        <button onClick={()=>ask(!remove)} disabled={locked}><Archive/>{t("Lưu trữ","Archive")}</button>
      </>}
    </div>}
    {loading==="error" && <small role="alert">{t("Chưa tải được kịch bản cá nhân.","Cannot load personal scenarios.")}</small>}
    {remove&&item&&<div className="leak-tools">
      <span>{t("Ẩn khỏi thư viện và giữ lịch sử đã phát?","Hide from library and keep past replays?")}</span>
      <button disabled={locked} onClick={archive}>{t("Xác nhận lưu trữ","Confirm archive")}</button>
      <button onClick={()=>ask(false)}>{t("Hủy","Cancel")}</button>
    </div>}
    {editing?<form onSubmit={save}>
      <fieldset disabled={busy} className="leak-fields">
      <div className="leak-grid">
        <label>{t("Tên kịch bản","Scenario name")}
          <input required maxLength={72} value={draft.name} placeholder={t("VD. Rò nhỏ đầu ca","e.g. Small early leak")}
            onChange={e=>update({name:e.target.value})}/></label>
        <div><b>{t("Ống giả định rò","Simulated leaking pipe")}</b>
          <Lookup t={t} items={pipes} label={t("Mã ống rò","Leak pipe ID")} required hint="p726"
            value={draft.pipe_id} onType={pipe_id=>update({pipe_id})} onPick={pipe_id=>update({pipe_id})}/>
          {link?<small>{link.source} → {link.target}</small>:draft.pipe_id&&<small role="alert">{t("Kiểm tra mã ống","Check pipe ID")}</small>}
        </div>
        <label>{t("Bắt đầu rò","Leak onset")}
          <select value={clock(draft.start_time)} onChange={e=>update({start_time:seconds(e.target.value)})}>
            {Array.from({length:16},(_,i)=>clock(1800+i*300)).map(s=><option key={s} value={s}>{s}</option>)}
          </select></label>
        <label>{t("Vị trí từ đầu ống (%)","Position from start (%)")}
          <input type="number" min="5" max="95" required value={draft.position_percent}
            onChange={e=>update({position_percent:e.target.value})}/></label>
        <label>{t("Diện tích lỗ rò (mm²)","Leak area (mm²)")}
          <input type="number" min="1" max="1000" required value={draft.area_mm2}
            onChange={e=>update({area_mm2:e.target.value})}/></label>
      </div>
      <small>{t("WNTR mô phỏng 2 giờ, mỗi 5 phút một mẫu. Dành 30 phút đầu để model có dữ liệu so sánh.",
        "WNTR simulates two hours in five-minute steps. The first 30 minutes form the comparison window.")}</small>
      <div className="leak-tools">
        <button className="primary" disabled={busy||!link||!draft.name.trim()}>{busy?t("Đang tính WNTR…","Simulating…"):t("Mô phỏng và lưu","Simulate and save")}</button>
        <button type="button" disabled={busy} onClick={()=>edit(false)}>{t("Hủy","Cancel")}</button>
      </div>
      </fieldset>
    </form>:<>
      {item&&<details key={item.id}><summary>{t("Xem giả định đã lưu","View saved assumptions")}</summary>
        <p>{item.pipe_id} · {clock(item.start_time)} · {item.position_percent}% · {item.area_mm2} mm²</p>
      </details>}
      <small>{t("Mỗi lần phát một kịch bản. Model chỉ nhận 36 kênh đo, có thể bỏ sót rò nhỏ.",
        "One scenario per replay. The model only receives 36 measurement channels and can miss small leaks.")}</small>
    </>}
  </section>
}
