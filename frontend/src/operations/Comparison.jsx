import { stamp, elapsed } from "./time";
import NetworkDiagram from "./NetworkDiagram";
import React, { useState } from "react";
import { clock, seconds, send } from "./common";

function order(a, b) {
  for (let i = 0; i < a.score.length; i++) {
    if (a.score[i] !== b.score[i]) return a.score[i] - b.score[i];
  }
  return 0;
}
export default function Comparison({ record: c, geo, t, run, open, busy, engineer, preview, view }) {
  const editable = engineer && c.state === "simulated";
  const [showPath, setPath] = useState(null);
  const [start, setStart] = useState("");
  const [manual, setManual] = useState(false);
  const [closed, setClosed] = useState(
    c.isolation.actions
      .filter((a) => a.status === "CLOSED")
      .map((a) => a.valve_id)
      .join(", "),
  );
  const [opened, setOpened] = useState([]);
  const valid = (c.options || []).filter((o) => !o.reason).sort(order);
  const submit = (action, payload) =>
    run(
      async () => open(await send("cases/" + c.id + "/" + action, { revision: c.revision, ...payload })),
      action === "compare",
    );
  const reasons = {
    path: t("Còn đường cấp", "Supply path remains"),
    priority: t("Ảnh hưởng điểm ưu tiên", "Priority affected"),
    uncertain: t("Thiếu dữ liệu tin cậy", "Uncertain result"),
    invalid: t("Lỗi kiểm tra", "Validation failed"),
  };
  if (!c.options?.length) return null;
  return (
    <section id="alternatives" tabIndex="-1" className="panel block">
      <Tradeoff record={c} t={t}/>
      {(valid.length > 1 || (valid.length === 1 && valid[0].plan_id !== c.plan_id)) && (
        <>
          <b>
            {t("So sánh phương án", "Compare plans")} ·{" "}
            {c.search?.method === "GA"
              ? t("Tốt nhất tìm được trong lượt GA", "Best found in GA run")
              : t("Theo thứ tự ưu tiên", "Ranked")}
          </b>
          <small>
            {t(
              "Phút-nút mất cấp → thiếu áp hoặc thiếu lượng → m³ thất thoát → số van",
              "Outage node-min → deficit node-min → m³ lost → valves",
            )}
          </small>
          {valid.map((v, i) => (
            <button
              key={v.plan_id}
              className="line option"
              disabled={busy || !editable}
              aria-pressed={v.plan_id === (preview?.plan_id || c.plan_id)}
              onClick={() => view(v.plan_id === c.plan_id ? null : v)}
            >
              <span>
                {v.plan_id === c.plan_id ? t("Đang chọn · ", "Selected · ") : ""}#{i + 1} ·{" "}
                {stamp(c, v.planned_start)}–{stamp(c, v.planned_end)} · {v.score[0]}{" "}
                {t("phút-nút mất cấp", "outage node-min")} · {v.score[1]}{" "}
                {t("phút-nút thiếu", "deficit node-min")} · {v.score[2].toFixed(2)} m³ · {v.score[3]}{" "}
                {t("thao tác", "actions")}
              </span>
              <span>
                {v.isolation.actions
                  .map((a) => (a.status === "OPEN" ? "+" : "−") + a.valve_id)
                  .join(" · ")}
              </span>
              <small>
                {t("Nút ảnh hưởng", "Affected nodes")} · {v.affected.join(", ") || "0"}
              </small>
            </button>
          ))}
        </>
      )}
      {preview && editable && (
        <button
          className="primary"
          disabled={busy}
          onClick={() => submit("choice", { plan_id: preview.plan_id })}
        >
          {t("Dùng phương án này", "Use this plan")}
        </button>
      )}
      {[...c.options, ...(c.rejected || [])]
        .filter((v) => v.reason)
        .map((v, i) => (
          <div className="warn" key={i}>
            <b>
              {t("Phương án bị loại", "Rejected plan")} · {reasons[v.reason]}
            </b>
            {v.path?.length && geo ? (
              <>
                <p>{v.path.slice(-5).join(" → ")}</p>
                <p>
                  {t(
                    "Vẫn còn nước vào ống cần sửa. Kết quả bên dưới thuộc phương án đang chọn.",
                    "Supply still reaches the repair pipe. The impact below is for the selected plan.",
                  )}
                </p>
                <button
                  type="button"
                  aria-expanded={showPath === i}
                  onClick={() => setPath(showPath === i ? null : i)}
                >
                  {showPath === i
                    ? t("Ẩn đường cấp", "Hide path")
                    : t("Xem đường còn cấp", "Show remaining path")}
                </button>
                {showPath === i && (
                  <>
                    <NetworkDiagram
                      geo={geo}
                      pipe={c.pipe_id}
                      remaining={v.path}
                      searchable={false}
                      t={t}
                      sourceLabel={t(
                        "Phương án bị loại · sơ đồ kết nối",
                        "Rejected plan · connectivity",
                      )}
                    />
                    <small>{v.path.join(" → ")}</small>
                  </>
                )}
              </>
            ) : (
              <p>{v.path?.join(" → ") || v.detail || v.affected?.join(", ")}</p>
            )}
          </div>
        ))}
      {editable && (c.type === "maintenance" || manual || !c.standby?.length) && (
        <details>
          <summary>{t("Thử phương án khác", "Try alternatives")}</summary>
          <fieldset disabled={busy} className="block">
            <label className="row">
              <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
              {t("Chọn van thủ công", "Manual valves")}
            </label>
            {manual ? (
              <>
                <label>
                  {t("Van cần đóng, cách nhau bằng dấu phẩy", "Valves to close, comma separated")}
                  <input value={closed} onChange={(e) => setClosed(e.target.value)} />
                </label>
                {c.standby?.map((v) => (
                  <label className="row" key={v}>
                    <input
                      type="checkbox"
                      checked={opened.includes(v)}
                      onChange={(e) =>
                        setOpened(e.target.checked ? [...opened, v] : opened.filter((x) => x !== v))
                      }
                    />
                    {t("Mở", "Open")} {v}
                  </label>
                ))}
              </>
            ) : (
              c.type === "maintenance" && (
                <label>
                  {t("Thử thêm giờ dừng", "Additional start time")}
                  <input
                    type={c.origin ? "datetime-local" : "time"}
                    step="300"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
              )
            )}
            <button
              disabled={busy || (!manual && c.type === "leak")}
              onClick={() =>
                submit(
                  "compare",
                  manual
                    ? {
                        manual: closed
                          .split(",")
                          .map((v) => v.trim())
                          .filter(Boolean),
                        opened,
                      }
                    : { alternate_start: start ? elapsed(c, start) : null },
                )
              }
            >
              {t("Kiểm tra phương án", "Check alternatives")}
            </button>
            {c.search && (
              <small>
                {c.search.method} · {c.search.evaluated}/{c.search.space} · seed {c.search.seed}
              </small>
            )}
          </fieldset>
        </details>
      )}
    </section>
  );
}

export function Tradeoff({record:c,t}){
  const valid=(c.options||[]).filter(o=>!o.reason);
  if(!valid.length)return null;
  const base=valid[0];
  const nodes=[...new Set([...c.priority||[],...valid.flatMap(o=>o.affected||[])])];
  return <section className="note wrap">
    <b>{t("Trạng thái ban đầu","Initial conditions")} · {c.standby?.length?
      t("Đóng sẵn","Initially closed")+" "+c.standby.join(", "):t("Theo tệp mạng","Model defaults")}</b>
    {valid.length===1&&<p>{t("Một phương án đạt trong lượt này. Có thể trình sau khi kiểm tra tác động.","One valid plan in this run. Review its impact before submitting.")}</p>}
    {c.zone&&<small>{c.zone.name} · v{c.zone.revision} · {c.zone.source}</small>}
    <p>{t("Dự báo WNTR · mốc so sánh là lần tính khả thi đầu tiên.","WNTR forecast · compared to the first feasible run.")}</p>
    {valid.map((o,i)=><p key={o.plan_id}>
      <b>{o.plan_id===c.plan_id?t("Đang chọn","Selected"):t("Đã thử","Tested")} · {o.score[3]} {t("thao tác","actions")}</b>
      {" · "}{o.score[0]} {t("phút-nút mất cấp","outage node-min")}
      {i>0&&" · Δ "+(o.score[3]-base.score[3])+" "+t("thao tác","actions")}
      <br/>{o.outage_by_node&&nodes.slice(0,8).map(n=><span key={n}>{n}{c.priority?.includes(n)?" ★":""} · {o.outage_by_node[n]||0} {t("phút mất cấp","min outage")}
        {!!i&&base.outage_by_node&&" (Δ "+((o.outage_by_node[n]||0)-(base.outage_by_node[n]||0))+")"}{"  "}</span>)}
      {nodes.length>8&&"…"}
      <small>{t("Tổng số nút chịu ảnh hưởng","Total affected nodes")} · {o.affected.length}</small>
    </p>)}
  </section>
}
