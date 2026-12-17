import {test} from "node:test";
import assert from "node:assert/strict";
import {sensorLocations,placeSensors,sensorValue} from "./sensorMap.js";

const n={id:"n54",x:10,y:20,z:1}, b={id:"T1",x:20,y:24,z:5};
const [node,pump]=sensorLocations({n54:n},[{id:"PUMP_1",a:n,b}],
  {pressure:["n54"],flow:["PUMP_1"]});
const t=(_,en)=>en;

test("pressure attaches to the node, flow to the projected pump link",()=>{
  assert.deepEqual(node.point,n);
  assert.deepEqual(pump.point,{x:15,y:22,z:3});
  const frame={nodes:{n54:{pressure_m:0}},flow_m3_s:{PUMP_1:-0.005}};
  assert.equal(sensorValue(node,frame,t),"0.00 m");
  assert.equal(sensorValue(pump,frame,t),"5.000 L/s · T1 → n54");
});
test("missing, zero, and split data stay distinct",()=>{
  assert.match(sensorValue(node,null,t),/Location only/);
  assert.equal(sensorValue(pump,{flow_m3_s:{}},t),"No data");
  assert.equal(sensorValue(pump,{flow_m3_s:{PUMP_1:0}},t),"0.000 L/s");
  const split={flow_m3_s:{p227:0.003,p227_LEAK_SEGMENT:0.001}};
  assert.match(sensorValue({kind:"flow",id:"p227"},split,t),/unknown/);
});
test("coincident markers keep their original anchors and avoid labels",()=>{
  const points=placeSensors([node,pump],()=>[90,80],390,335,[],[[65,70]]);
  for(const m of points){
    assert.deepEqual([m.ax,m.ay],[90,80]);
    assert.ok(Math.abs(m.x-90)>=37 || Math.abs(m.y-80)>=22);
  }
  assert.ok(Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)>=25);
});
