import React, { useEffect, useState } from "react";
import { RadioTower, Wrench, ChevronRight } from "lucide-react";
import Zones from "./Zones";
import NetworkDiagram from "./NetworkDiagram";
import { request } from "../api/client";


export function Overview({ geo, items, open, start, alerts, role, t, Records }) {
  const [zone,setZone]=useState(null);
  const [preview, show] = useState(null),
    [pipe, select] = useState("");
  const engineer = role === "engineer" || role === "local";
  const [tick, at]=useState(0),[retry,refresh]=useState(0),[error,fail]=useState(false);
  const hour=new Date(tick*1000).toISOString().slice(11,16);
  useEffect(()=>{
    const ctl=new AbortController();
    show(null);fail(false);
    request("/api/normal?seconds="+tick,{signal:ctl.signal}).then(data=>{
      if(!ctl.signal.aborted){
        if(data.frame.time_seconds!==tick || !geo.links.every(l=>Object.hasOwn(data.frame.flow_m3_s,l.id))) throw Error();
        show(data);
      }
    }).catch(()=>{if(!ctl.signal.aborted)fail(true)});
    return ()=>ctl.abort();
  },[geo,tick,retry]);
  return (
    <>
      <div className="cols home">
        <NetworkDiagram
          geo={geo}
          priority={zone?.priority}
          frame={preview?.frame}
          onPipe={select}
          t={t}
          sourceLabel={
            preview
              ? t("Bình thường", "Normal") + " · WNTR " +preview.versions.wntr+" · "+hour
              : t("Sơ đồ kết nối", "Connectivity")
          }
        />
        <div className="desk">
          {(engineer||role==="lead")&&<Zones {...{role,t,setZone}}/>}
          <section className="block">
            <h2>{t("Cấp nước bình thường","Normal supply")}</h2>
            <label>{t("Giờ mô phỏng","Model time")} · {hour}
            <input type="range" min={0} max={86100} step={300} value={tick} onChange={e=>at(+e.target.value)} style={{width:"100%"}}/></label>
            {error?<p role="alert">{t("Thiếu kết quả WNTR. Chỉ hiện kết nối.","No WNTR data. Connectivity only.")} <button onClick={()=>refresh(retry+1)}>{t("Thử lại","Retry")}</button></p>:preview?<small>{preview.frame.counts.ok} {t("điểm đủ nước · chọn ống để xem áp lực và lưu lượng","supplied points · select a pipe for pressure and flow")}</small>:<p role="status">{t("Đang chuẩn bị mô phỏng nền…","Preparing baseline…")}</p>}
          </section>
          {engineer ? (
            <section className="starters">
              <h2>{pipe ? t("Xử lý ống ", "Work on ") + pipe : t("Bắt đầu công việc", "Start work")}</h2>
              <button onClick={alerts}>
                <RadioTower />
                <div>
                  <b>{t("Kiểm tra nghi rò", "Investigate a possible leak")}</b>
                  {t(
                    "Phát số đo, xem cảnh báo và xác minh vị trí rò.",
                    "Replay readings, review alerts and verify the leak.",
                  )}
                </div>
                <ChevronRight />
              </button>
              <button onClick={() => start("maintenance", pipe)}>
                <Wrench />
                <div>
                  <b>
                    {t("Lên lịch bảo trì", "Schedule maintenance")}
                    {pipe && " · " + pipe}
                  </b>
                  {t(
                    "Thử đóng van để biết nơi nào sẽ thiếu nước và trong bao lâu.",
                    "Simulate valve closure to check who loses supply and for how long.",
                  )}
                </div>
                <ChevronRight />
              </button>
              <button className="manual" onClick={() => start("leak", pipe)}>
                {t("Đã xác minh rò · Lập phiếu", "Verified leak · Create case")}
                {pipe && " " + pipe}
                <ChevronRight />
              </button>
            </section>
          ) : (
            <section className="block">
              <h2>
                {role === "viewer"
                  ? t("Tra cứu mạng lưới", "Explore the network")
                  : t("Công việc trong ca", "Shift work")}
              </h2>
              <p>
                {role === "field"
                  ? t(
                      "Mở phiếu đã duyệt để ghi thao tác van và kiểm tra cấp lại.",
                      "Open approved work to record valve actions and verify supply.",
                    )
                  : role === "lead"
                    ? t(
                        "Mở phiếu chờ duyệt để xem tác động. Kiểm tra nhật ký trước khi chốt ca.",
                        "Review pending work and check field readings before closure.",
                      )
                    : t(
                        "Chọn ống để xem thông số. Mở hồ sơ để xem diễn biến và tải báo cáo.",
                        "Inspect a pipe or open a case for its timeline and reports.",
                      )}
              </p>
            </section>
          )}
          <div className="brief">
            <b>{t("Mạng cấp nước L-Town", "L-Town water network")}</b>
            <p>
              {t(
                "Chọn ống trên sơ đồ để xem hai đầu nối, chiều dài và đường kính.",
                "Select a pipe to inspect endpoints, length and diameter.",
              )}
            </p>
            {preview && (
              <p>
                {t(
                  "Vệt sáng chỉ chiều và vận tốc tương đối. Chọn ống để đọc lưu lượng và vận tốc tại mốc đã chọn.",
                  "Pulses show direction and relative speed. Select a pipe for flow and velocity at the selected time.",
                )}
              </p>
            )}
            <small>
              {geo.links.filter((l) => l.type === "pipe").length} {t("ống", "pipes")} ·{" "}
              {geo.nodes.filter((n) => n.type === "junction").length} {t("nút", "nodes")} ·{" "}
              {geo.nodes.filter((n) => n.type === "reservoir").length} {t("nguồn", "sources")}
            </small>
          </div>
        </div>
      </div>
      <Records items={items.slice(0, 5)} open={open} t={t} />
    </>
  );
}
