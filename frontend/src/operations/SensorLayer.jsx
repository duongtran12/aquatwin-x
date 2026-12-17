import React, {useMemo, useState} from "react";
import channels from "./sensors.json";
import {sensorLocations, placeSensors, sensorValue} from "./sensorMap";
import "./sensorLayer.css";

const kinds = ["pressure", "flow"];
function symbol(kind) {
  return kind === "pressure" ? <>
    <circle r="8.5" fill="#6a36b2" stroke="white" strokeWidth="1.6"/>
    <path d="M-4 2a4 4 0 0 1 8 0M0 3l2-4" fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round"/>
  </> : <>
    <rect x="-9" y="-9" width="18" height="18" rx="4" fill="#005654" stroke="white" strokeWidth="1.6"/>
    <path d="M-5 -3Q-2 -5 0 -3T5 -3M-5 1Q-2 -1 0 1T5 1M-5 5Q-2 3 0 5T5 5" stroke="white" strokeWidth="1.5" fill="none"/>
  </>;
}

export function useSensors({nodes,links,frame,t,project,w,h,obstacles,reserved,focus,drag}) {
  const [enabled,setEnabled]=useState({pressure:true,flow:true});
  const [id,select]=useState("");
  const all=useMemo(()=>sensorLocations(nodes,links,channels),[nodes,links]);
  const active=all.find(s=>s.id===id);
  const title={pressure:t("Áp lực","Pressure"),flow:t("Lưu lượng","Flow")};
  // Give the three meters at the sources first choice of space.
  const visible=all.filter(s=>enabled[s.kind]).sort((a,b)=>Number(a.kind==="pressure")-Number(b.kind==="pressure"));
  const marks=placeSensors(visible,project,w,h,obstacles,reserved);
  const label=s=>title[s.kind]+" · "+s.id+" · "+sensorValue(s,frame,t);
  const choose=s=>{
    select(s?.id ?? "");
    if(s){
      setEnabled(prev=>({...prev,[s.kind]:true}));
      focus(s.point);
    }
  };
  const toolbar=<div className="sensor-tools">
    {kinds.map(kind=><button type="button" key={kind} aria-pressed={enabled[kind]}
      onClick={()=>{
        if(active?.kind===kind) select("");
        setEnabled(prev=>({...prev,[kind]:!prev[kind]}));
      }}>
      <svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true">{symbol(kind)}</svg>
      {title[kind]} · {all.filter(s=>s.kind===kind).length}
    </button>)}
    <select aria-label={t("Định vị cảm biến","Locate sensor")} value={id}
      onChange={e=>choose(all.find(s=>s.id===e.target.value))}>
      <option value="">{t("Tìm cảm biến","Find sensor")}</option>
      {kinds.map(k=><optgroup key={k} label={title[k]}>
        {all.filter(s=>s.kind===k).map(s=><option key={s.id} value={s.id}>{s.id}</option>)}
      </optgroup>)}
    </select>
    {active && <div className="sensor-result" role="status">
      <div><b>{label(active)}</b>
        <small>{frame && t("Mô phỏng WNTR","WNTR simulation")}
          {active.kind==="flow" && (frame?" · ":"")+t("Ký hiệu giữa liên kết, vị trí lắp chưa xác định","Link midpoint symbol, installation point unknown")}
        </small>
      </div>
      <button type="button" aria-label={t("Đóng thông tin cảm biến","Close sensor details")} onClick={()=>select("")}>×</button>
    </div>}
  </div>;
  const markers=marks.map(s=>{
    const {x,y,ax,ay,kind}=s;
    return <g key={s.id} data-sensor={s.id} className="sensor-pin"
      transform={"translate("+x+" "+y+")"} role="button" tabIndex="0"
      aria-pressed={s.id===id} aria-label={label(s)}
      onClick={e=>{e.stopPropagation();if(!drag.current?.moved)select(s.id===id?"":s.id)}}
      onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(s.id===id?"":s.id)}}}>
      <title>{label(s)}</title>
      {(ax!==x || ay!==y) && <g pointerEvents="none">
        <line x2={ax-x} y2={ay-y} stroke="#47556c" strokeWidth="1.3"/>
        <circle cx={ax-x} cy={ay-y} r="2.5" fill="#263952" stroke="white"/>
      </g>}
      <circle className="sensor-hit" r="12" fill="transparent"/>
      <g transform={w<510?"scale(.85)":undefined}>{symbol(kind)}</g>
    </g>
  });
  return {toolbar,markers,marks};
}
