import { stamp } from "./time.js";
import React, { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Activity,
  Clock3,
  ChartNoAxesCombined,
  FilePenLine,
  CheckCircle2,
} from "lucide-react";
import { Lookup } from "./Lookup";
import {Coverage} from "./Zones";
import NetworkDiagram from "./NetworkDiagram";
import { clock, labels, colors } from "./common";
import { request } from "../api/client";

function SupplyChart({ series, index, t }) {
  if (!series) return null;
  const y = (s) => s.out || 0;
  const max = Math.max(1, ...series.map(y));
  const x = (i) => (i * 300) / (series.length - 1);
  const p = series.map((s, i) => x(i) + "," + (52 - (45 * y(s)) / max)).join(" ");
  return (
    <div className="chart">
      <b>{t("Số nút mất nước", "Nodes without water")}</b>
      <svg
        viewBox="0 0 300 60"
        width="100%"
        height="60"
        role="img"
        aria-label={String(y(series[index]))}
      >
        <polygon points={"0,52 " + p + " 300,52"} fill="#fff1ee" />
        <polyline points={p} stroke="#ce293d" fill="none" strokeWidth="2" />
        <line x1={x(index)} x2={x(index)} y1="0" y2="59" stroke="#075bd9" strokeDasharray="3 2" />
        <circle cx={x(index)} cy={52 - (45 * y(series[index])) / max} r="4" fill="#075bd9" />
      </svg>
    </div>
  );
}

export default function Impact({ record: c, t, edit }) {
  const [phase, choose] = useState("plan"),
    [time, seek] = useState(c.planned_start);
  const [data, setData] = useState(null),
    [playing, play] = useState(false),
    [node, pick] = useState("");
  const [error, fail] = useState(""),
    [retry, refresh] = useState(0);
  const [pending, wait] = useState(false);
  const url = "/api/plans/" + c.plan_id + "/impact";
  const { summary, frame, geo } = data || {};
  const names = labels(t);
  useEffect(() => {
    const ctrl = new AbortController();
    const read = (path) => request(url + path, { signal: ctrl.signal });
    wait(true);
    fail("");
    Promise.all([
      summary || read(""),
      geo || read("?phase=geometry&seconds=0"),
      read("?phase=" + phase + "&seconds=" + time),
    ])
      .then(([s, g, f]) => {
        if (ctrl.signal.aborted) return;
        setData({ summary: s, geo: g, frame: f, phase });
        const l = g.links.find((l) => l.id === c.pipe_id);
        pick((n) => n || Object.keys(s.intervals)[0] || l.target);
        wait(false);
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          fail(err.message);
          wait(false);
          play(false);
        }
      });
    return () => ctrl.abort();
  }, [url, phase, time, retry]);
  useEffect(() => {
    if (!playing || pending || !data) return;
    const id = setTimeout(() => (time >= c.duration ? play(false) : seek(time + summary.step_s)), 600);
    return () => clearTimeout(id);
  }, [time, playing, pending, data]);
  const index = summary?.times.indexOf(frame.time_seconds);
  const n = frame?.nodes[node],
    stats = frame?.counts;
  const F = (q) => (q == null ? "—" : (q * 1000).toFixed(3));
  const go = (s) => {
    play(false);
    seek(s);
  };
  const backup = data?.phase === "plan";
  return (
    <>
      {error && (
        <div role="alert">
          {t("Không tải được mốc", "Frame unavailable")} · {error}{" "}
          <button onClick={() => refresh(retry + 1)}>{t("Thử lại", "Retry")}</button>
        </div>
      )}
      {!frame && !error && <p role="status">{t("Đang tải tác động…", "Loading impact…")}</p>}
      {frame && (
        <div className="cols results" aria-busy={pending}>
          <div className="stack">
            <div className="row between">
              <div className="switch">
                {summary.phases.map((p) => (
                  <button
                    key={p}
                    aria-pressed={data.phase === p}
                    onClick={() => {
                      choose(p);
                      play(false);
                    }}
                  >
                    {names[p]}
                  </button>
                ))}
              </div>
              <strong>{pending ? t("Đang tải…", "Loading…") : stamp(c, frame.time_seconds)}</strong>
            </div>
            <NetworkDiagram
              geo={geo}
              pipe={c.pipe_id}
              position={(c.position_percent ?? 50) / 100}
              frame={frame}
              actions={summary.actions}
              priority={c.priority}
              area={c.isolation.disconnected}
              node={node}
              onNode={pick}
              t={t}
            >
              <div className="timeline">
                <div className="row">
                  <button
                    className="primary"
                    aria-label={playing ? t("Dừng", "Pause") : t("Phát", "Play")}
                    onClick={() => {
                      if (!playing && time >= c.duration) seek(0);
                      play(!playing);
                    }}
                  >
                    {playing ? <Pause /> : <Play />}
                  </button>
                  <b data-testid="time">{stamp(c, frame.time_seconds)}</b>
                  <input
                    aria-label={t("Thời điểm", "Time")}
                    type="range"
                    min="0"
                    max={c.duration}
                    step={summary.step_s}
                    value={time}
                    onChange={(e) => go(+e.target.value)}
                  />
                  {stamp(c, c.duration)}
                </div>
                <div className="row between">
                  {[
                    [c.planned_start - summary.step_s, t("Trước", "Before")],
                    [c.planned_start, t("Đóng van", "Close")],
                    [c.planned_end, t("Mở lại", "Reopen")],
                  ].map(([s, l]) => (
                    <button key={s} onClick={() => go(s)} aria-pressed={s === frame.time_seconds}>
                      {l} · {stamp(c, s)}
                    </button>
                  ))}
                </div>
              </div>
            </NetworkDiagram>
            <section className="panel">
              <h2>
                <Clock3 />
                {t("Trạng thái van", "Valve state")}
                <small>{names[data.phase]} · {data.phase==="baseline"?t("Bình thường","Normal"):data.phase==="failure"?t("Sự cố","Incident"):time<c.planned_start?(c.type==="leak" && time>=c.start_time?t("Sự cố","Incident"):t("Bình thường","Normal")):time===c.planned_start?t("Cô lập","Isolation"):time<c.planned_end?t("Sửa chữa","Repair"):t("Phục hồi","Recovery")}</small>
              </h2>
              {summary.actions.map((a) => (
                <div className="line" key={a.valve_id}>
                  {a.valve_id}
                  <b>
                    {!backup
                      ? t("Theo mạng gốc", "Original network")
                      : frame.valve_closed[a.valve_id]
                        ? t("Đóng", "Closed")
                        : t("Mở", "Open")}
                  </b>
                  <span>
                    {stamp(c, a.close_at)} → {stamp(c, a.reopen_at)}
                  </span>
                </div>
              ))}
              {summary.warnings.length > 0 && (
                <p role="alert">
                  {t("Kết nối khác dự báo. Kiểm tra lại van.", "Connectivity differs. Review valves.")}
                </p>
              )}
              {c.alert && (
                <p className="muted">
                  AI · {stamp(c, c.alert.detected_at)} · {c.verified_by} ·{" "}
                  {summary.replay?.matched
                    ? t("Đã khớp tín hiệu", "Signals matched")
                    : t("Kịch bản khác", "Variant")}
                </p>
              )}
            </section>
          </div>
          <div className="stack">
            <section className="panel">
              <h2>
                <ChartNoAxesCombined />
                {t("Tác động tại", "Impact at")} {stamp(c, frame.time_seconds)}
                <small>WNTR · PDD</small>
              </h2>
              <p className="finding">
                {stats.unknown
                  ? t(
                      "Chưa đủ dữ liệu. Kiểm tra trước khi trình.",
                      "Incomplete data. Check before submitting.",
                    )
                  : stats.out || stats.weak || stats.short
                    ? t("Dự báo", "Forecast") +
                      " · " +
                      (stats.out || 0) +
                      t(" nút mất cấp, ", " out, ") +
                      (stats.weak || 0) +
                      t(" nước yếu, ", " low pressure, ") +
                      (stats.short || 0) +
                      t(" thiếu lượng.", " shortfall.")
                    : t(
                        "Tất cả nút có nhu cầu đều được cấp đủ nước.",
                        "All demand nodes have full supply.",
                      )}
                {Object.keys(summary.intervals).length > 0 && (
                  <span className="impact-times">
                    {t("Trong ca", "During shift")} ·{" "}
                    {Object.entries(summary.intervals)
                      .slice(0, 3)
                      .map(
                        ([id, entries]) =>
                          id +
                          " " +
                          entries.map((v) => stamp(c, v.start) + "–" + stamp(c, v.end)).join(", "),
                      )
                      .join(" · ")}
                    {Object.keys(summary.intervals).length > 3 ? " …" : ""}
                  </span>
                )}
                {c.priority?.length > 0 && (
                  <b>
                    {t("Ưu tiên", "Priority")} ·{" "}
                    {c.priority.map((n) => n + " " + names[frame.nodes[n]?.status]).join(", ")}
                  </b>
                )}
              </p>
              <div className="stats">
                {["ok", "weak", "out", "short", "monitor", "unknown"].map((s) => (
                  <div key={s}>
                    {names[s]}
                    <strong style={{ color: colors[s] }} data-testid={s}>
                      {stats[s] || 0}
                    </strong>
                  </div>
                ))}
              </div>
              <SupplyChart series={summary.trends?.[data.phase]} index={index} t={t} />
              {c.type === "leak" && (
                <div className="line">
                  {t("Thất thoát cả ca", "Total loss")}
                  <b>{summary.comparison[data.phase].loss_m3.toFixed(2)} m³</b>
                </div>
              )}
            </section>
            <section className="panel">
              <h2>
                <Activity />
                {t("Chi tiết nút", "Node details")}
                <Lookup
                  items={Object.keys(frame.nodes).map((id) => ({ id }))}
                  value={node}
                  onPick={pick}
                  label={t("Chọn nút", "Choose node")}
                  hint={t("Tìm nút…", "Find node…")}
                  t={t}
                />
              </h2>
              {n && (
                <>
                  <div className="line">
                    <b data-testid="node-status" style={{ color: colors[n.status] }}>
                      {names[n.status]}
                    </b>
                    {n.connected ? t("Còn kết nối nguồn", "Connected") : t("Tách nguồn", "Disconnected")}
                  </div>
                  <div className="line">
                    {t("Áp lực / yêu cầu", "Pressure / required")}
                    <b>
                      {n.pressure_m?.toFixed(2) ?? "—"} / {summary.required_m} m
                    </b>
                  </div>
                  <div className="line">
                    {t("Thực cấp / nhu cầu", "Delivered / demand")}
                    <b>
                      {F(n.delivered_m3_s)} / {F(n.requested_m3_s)} L/s
                    </b>
                  </div>
                </>
              )}
              <div className="block">
                <b>{t("Ảnh hưởng theo lịch van", "Valve schedule impact")}</b>
                <Coverage option={c.options?.find(o=>o.plan_id===c.plan_id)} t={t}/>
                {Object.keys(summary.intervals).length === 0 ? (
                  <p className="success">
                    <CheckCircle2 />
                    {t("Mô phỏng không ghi nhận nút thiếu nước. Có thể giữ nguyên các nhánh còn lại.", "No predicted deficits. Other branches can remain unchanged.")}
                  </p>
                ) : (
                  <div className="node-list">
                    {Object.entries(summary.intervals).map(([id, list]) => (
                      <button
                        key={id}
                        aria-pressed={node === id}
                        onClick={() => {
                          pick(id);
                          choose("plan");
                          go(list[0].start);
                        }}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                )}
                {summary.intervals[node]?.map((r) => (
                  <p key={r.start}>
                    {names[r.status]} · {stamp(c, r.start)}–{stamp(c, r.end)} ·{" "}
                    {Math.round((r.end - r.start) / 60)} {t("phút", "min")}
                    <br />
                    {names.baseline} · {names[r.baseline]}
                  </p>
                ))}
              </div>
            </section>
            {edit && ["simulated", "returned"].includes(c.state) && (
              <button onClick={edit}>
                <FilePenLine />
                {t("Chỉnh sửa và thử lại", "Edit and retry")}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
