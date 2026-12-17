// L-Town channels are pinned to simulation/ltown/config.py by a parity test.
export function sensorLocations(nodes, links, channels) {
  const byId = new Map(links.map(l => [l.id, l]));
  return [
    ...channels.pressure.filter(id => nodes[id]).map(id => ({id, kind:"pressure", point:nodes[id]})),
    ...channels.flow.filter(id => byId.has(id)).map(id => {
      const {a,b} = byId.get(id);
      // Only the measured link is known. Its midpoint is a map symbol, not a surveyed coordinate.
      return {id, kind:"flow", a:a.id, b:b.id,
        point:{x:(a.x+b.x)/2, y:(a.y+b.y)/2, z:(a.z+b.z)/2}};
    })
  ];
}

export function sensorValue(sensor, frame, t) {
  const {kind,id} = sensor;
  if (!frame) return t("Chỉ vị trí · Chưa có mô phỏng", "Location only · No simulation");
  const missing = t("Thiếu dữ liệu", "No data");
  if (kind === "pressure") {
    const m = frame.nodes?.[id]?.pressure_m;
    return Number.isFinite(m) ? m.toFixed(2)+" m" : missing;
  }
  const flows = frame.flow_m3_s;
  if (Object.hasOwn(flows ?? {}, id+"_LEAK_SEGMENT"))
    return t("Ống tách tại điểm rò · Chưa rõ cảm biến ở phía nào",
      "Split at leak · Sensor side unknown");
  const q = flows?.[id];
  if (!Number.isFinite(q)) return missing;
  const direction = frame.closed?.includes(id) || Math.abs(q) <= 1e-9 ? "" :
    " · " + (q > 0 ? sensor.a+" → "+sensor.b : sensor.b+" → "+sensor.a);
  return (Math.abs(q)*1000).toFixed(3)+" L/s"+direction;
}

// Keep distinct hit targets in the overview. A leader connects displaced icons to their anchors.
export function placeSensors(items, project, w, h, obstacles, reserved = []) {
  const marks = [];
  for (const item of items) {
    const [ax,ay] = project(item.point);
    if (ax<0 || ax>w || ay<0 || ay>h) continue;
    let x=ax, y=ay;
    for (let i=0; i<192; i++) {
      const r= i===0 ? 0 : 16+12*Math.floor((i-1)/16);
      x=ax+r*Math.cos(i*Math.PI/8);
      y=ay+r*Math.sin(i*Math.PI/8);
      if (x<13 || x>w-13 || y<13 || y>h-13 || (x>w-62 && y<180)) continue;
      if (reserved.some(([left,top]) => Math.abs(left+25-x)<37 && Math.abs(top+10-y)<22)) continue;
      if (obstacles.some(([px,py]) => Math.hypot(px-x,py-y)<18)) continue;
      if (marks.every(m => Math.hypot(m.x-x,m.y-y)>=25)) break;
    }
    marks.push({...item,x,y,ax,ay});
  }
  return marks;
}
