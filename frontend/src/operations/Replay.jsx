import { Identity } from "./Access";
import { localISO, dateText } from "./time";
import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, RadioTower, ShieldCheck, Activity, TriangleAlert } from "lucide-react";
import { send, clock } from "./common";
import { PipeField } from "./Ticket";
import NetworkDiagram from "./NetworkDiagram";
import { request } from "../api/client";

function Trace({ samples, channel, count, threshold, title, unit, scale = 1 }) {
  const values = samples.map((s) => (channel == null ? s.score : s.values[channel]));
  const valid = values.filter((x) => x != null);
  const low = threshold ? 0 : Math.min(...valid),
    hi = threshold ? 1 : Math.max(...valid);
  const y = (x) => (hi === low ? 46 : 83 - (72 * (x - low)) / (hi - low));
  const d = values
    .map((v, i) =>
      v == null ? "" : (values[i - 1] == null ? "M" : "L") + (6 + (448 * i) / (count - 1)) + " " + y(v),
    )
    .join(" ");
  const current = values.at(-1);
  return (
    <div className="trace">
      <div className="row between">
        <b>{title}</b>
        <strong>
          {current == null ? "—" : (current * scale).toFixed(3)} {unit}
        </strong>
      </div>
      <svg viewBox="0 0 460 96" width="100%" height="100" preserveAspectRatio="none" aria-hidden="true">
        {[11, 47, 83].map((v) => (
          <path key={v} d={"M6 " + v + "h448"} stroke="#d4e0eb" />
        ))}
        {(threshold != null || valid.length > 0) && (
          <path d={"M6 " + y(threshold ?? valid[0]) + "h448"} stroke="#b14200" strokeDasharray="5 4" />
        )}
        <path d={d} fill="none" stroke={threshold ? "#075edc" : "#098281"} strokeWidth="2.5" />
        {current != null && (
          <circle
            cx={6 + (448 * (values.length - 1)) / (count - 1)}
            cy={y(current)}
            r="4"
            fill="#074dac"
          />
        )}
      </svg>
      <div className="row between muted">
        <span>
          {low === Infinity ? "—" : (low * scale).toFixed(3)} –{" "}
          {hi === -Infinity ? "—" : (hi * scale).toFixed(3)} {unit}
        </span>
        <span>00:00 → {clock((count - 1) * 300)}</span>
      </div>
    </div>
  );
}

export default function Replay({ geo, t, open, manual, resume }) {
  const [mode, modeChange] = useState("exercise"),
    [speed, rate] = useState(2);
  const [r, set] = useState(null),
    [playing, play] = useState(false),
    [busy, wait] = useState(false);
  const [error, fail] = useState(""),
    [channel, watch] = useState(0);
  const [decision, decide] = useState("confirmed"),
    user=React.useContext(Identity), [operator, who] = useState(user),
    [note, reason] = useState(""),
    [pipe, choose] = useState("");
  const last = r?.samples.at(-1);
  const alerted = r?.detected_at != null,
    end = r && r.samples.length >= r.count;
  const closed = r?.status === "false_alarm";
  const modes = {
    exercise: t("Ca diễn tập", "Exercise"),
    normal: t("Bình thường", "Normal"),
    surge: t("Nhu cầu tăng", "Demand surge"),
  };
  async function act(fn) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      play(false);
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("alert");
    if (!id || !resume) return;
    let live = true;
    act(async () => {
      const saved = await request("/api/replays/" + encodeURIComponent(id));
      if (live && saved.case_id) open(await request("/api/cases/" + saved.case_id));
      else if (live) {
        set(saved);
        modeChange(saved.mode);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  function restart() {
    act(async () => {
      play(false);
      set(null);
      choose("");
      reason("");
      decide("confirmed");
      const next = await send("replays", { mode });
      window.history.replaceState(null, "", "?alert=" + next.id);
      set(next);
      play(true);
    });
  }
  useEffect(() => {
    if (!playing || !r || busy || end) return;
    const timeout = setTimeout(
      () =>
        act(async () => {
          const next = await send("replays/" + r.id + "/tick", { index: r.samples.length });
          set(next);
          if ((next.detected_at != null && !alerted) || next.samples.length === next.count) play(false);
        }),
      900 / speed,
    );
    return () => clearTimeout(timeout);
  }, [playing, r, busy, speed]);
  function verify(e) {
    e.preventDefault();
    play(false);
    act(async () => {
      if (
        decision === "confirmed" &&
        !geo.links.some((link) => link.type === "pipe" && link.id === pipe)
      )
        throw new Error(t("Chọn đúng mã ống L-Town.", "Choose a valid L-Town pipe."));
      if (
        decision === "false_alarm" &&
        !window.confirm(t("Đóng cảnh báo này là báo nhầm?", "Close this as a false alarm?"))
      )
        return;
      const saved = await send("alerts/" + r.id + "/verification", {
        operator,
        note,
        due: decision === "monitoring" ? localISO(e.target.elements.due.value) : null,
        decision,
        pipe_id: decision === "confirmed" ? pipe : null,
      });
      if (decision === "confirmed") open(saved);
      else set(saved);
    });
  }
  return (
    <div className="stack">
      {error && <div role="alert">{error}</div>}
      <div className="panel row controls">
        <b>{t("Diễn tập", "Exercise")}</b>
        <label>
          {t("Kịch bản", "Scenario")}
          <select
            aria-label={t("Nguồn phát", "Replay source")}
            value={mode}
            disabled={busy || playing}
            onChange={(e) => {
              modeChange(e.target.value);
              set(null);
              window.history.replaceState(null, "", "?page=alerts");
            }}
          >
            {Object.entries(modes).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Tốc độ", "Speed")}
          <select
            aria-label={t("Tốc độ", "Speed")}
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[1, 2, 4, 8].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        {!r ? (
          <button className="primary" disabled={busy} onClick={restart}>
            <Play />
            {t("Phát tín hiệu", "Start replay")}
          </button>
        ) : (
          <>
            {!end && !closed && (
              <button className="primary" onClick={() => play(!playing)}>
                {playing ? <Pause /> : <Play />}
                {playing ? t("Tạm dừng", "Pause") : t("Tiếp tục", "Resume")}
              </button>
            )}
            <button disabled={busy} onClick={restart}>
              <RotateCcw />
              {t("Phát lại", "Restart")}
            </button>
          </>
        )}
        <b data-testid="replay-time">{last ? clock(last.time) : "00:00"}</b>
        <small>{t("Mỗi mẫu 5 phút", "5 min per sample")}</small>
      </div>
      <div className="cols results">
        <section className="panel">
          <h2>
            <RadioTower />
            {t("Tín hiệu cảm biến", "Sensor readings")}
            <small>{t("33 áp lực · 3 lưu lượng", "33 pressure · 3 flow")}</small>
          </h2>
          {r ? (
            <div className="block">
              <label>
                {t("Kênh quan sát", "Channel")}
                <select value={channel} onChange={(e) => watch(+e.target.value)}>
                  {r.channels.map((id, i) => (
                    <option key={id} value={i}>
                      {id} · {i < 33 ? "m" : "L/s"}
                    </option>
                  ))}
                </select>
              </label>
              <Trace
                samples={r.samples}
                channel={channel}
                count={r.count}
                title={channel < 33 ? t("Áp lực", "Pressure") : t("Lưu lượng", "Flow")}
                unit={channel < 33 ? "m" : "L/s"}
                scale={channel < 33 ? 1 : 1000}
              />
              <Trace
                samples={r.samples}
                channel={channel < 33 ? 33 : 0}
                count={r.count}
                title={
                  channel < 33 ? t("Lưu lượng", "Flow") + " · p227" : t("Áp lực", "Pressure") + " · n1"
                }
                unit={channel < 33 ? "L/s" : "m"}
                scale={channel < 33 ? 1000 : 1}
              />
              <small>
                {t(
                  "Nét đứt trên số đo là giá trị đầu tiên.",
                  "Dashed sensor line marks the initial reading.",
                )}
              </small>
              <Trace
                samples={r.samples}
                count={r.count}
                title={
                  t("Điểm nghi rò", "Leak score") + " · " + t("Ngưỡng", "Threshold") + " " + r.threshold
                }
                threshold={r.threshold}
              />
              <small>
                Logistic Regression · {r.model_version.slice(0, 10)} · {r.window} {t("mẫu", "samples")}
              </small>
              <small>
                {t(
                  "Model thử nghiệm. Kỹ sư cần xác minh vị trí rò.",
                  "Experimental model. An engineer must verify the leak location.",
                )}
              </small>
            </div>
          ) : (
            <div className="block">
              <p>
                {t(
                  "Phát lần lượt số đo mô phỏng của L-Town. Model so sánh biến động áp lực và lưu lượng trong 30 phút gần nhất.",
                  "Replay simulated L-Town measurements. The model evaluates the last 30 minutes of pressure and flow.",
                )}
              </p>
              <p>
                {t(
                  "Khi có cảnh báo, kỹ sư kiểm tra và nhập mã ống đã xác minh.",
                  "When alerted, verify the pipe and enter its ID.",
                )}
              </p>
            </div>
          )}
        </section>
        <div className="stack">
          <section className="panel">
            <h2>
              {alerted && !closed ? <TriangleAlert /> : <Activity />}
              <span role="status">
                {closed
                  ? t("Đã đóng · Báo nhầm", "Closed · False alarm")
                  : alerted
                    ? t("Cảnh báo nghi rò", "Possible leak")
                    : end
                      ? t("Kết thúc · Không cảnh báo", "Finished · No alert")
                      : last?.state === "missing"
                        ? t("Thiếu dữ liệu", "Missing samples")
                        : last?.state === "warmup"
                          ? t("Đang tích lũy mẫu", "Warming up")
                          : last
                            ? t("Đang theo dõi", "Monitoring")
                            : t("Chờ phát", "Ready")}
              </span>
            </h2>
            {alerted && (
              <div className="line">
                <strong data-testid="detection">{clock(r.detected_at)}</strong>
                <span>
                  {t("Điểm", "Score")} {r.score.toFixed(3)} ≥ {r.threshold}
                </span>
              </div>
            )}
            {r?.verification && (
              <p className="block">
                {r.verification.operator} · {r.verification.note}{" "}
                {r.verification.due && "· " + dateText(r.verification.due, true) + " UTC+7"}
              </p>
            )}
            {alerted && !closed ? (
              <form onSubmit={verify} className="block">
                <small>
                  {t(
                    "Chỉ xác nhận khi đã có thông tin hiện trường. Cảnh báo chưa xác định ống.",
                    "Confirm only with field evidence. This alert does not identify a pipe.",
                  )}
                </small>
                <select
                  aria-label={t("Kết luận", "Decision")}
                  value={decision}
                  onChange={(e) => decide(e.target.value)}
                >
                  <option value="confirmed">{t("Xác nhận rò", "Confirm leak")}</option>
                  <option value="monitoring">{t("Tiếp tục theo dõi", "Monitor")}</option>
                  <option value="false_alarm">{t("Báo nhầm", "False alarm")}</option>
                </select>
                {decision === "monitoring" && (
                  <label>
                    {t("Hẹn kiểm tra lại (UTC+7)", "Follow-up (UTC+7)")}
                    <input type="datetime-local" name="due" required />
                  </label>
                )}
                {decision === "confirmed" && <PipeField geo={geo} value={pipe} change={choose} t={t} />}
                <label>
                  {t("Người xác minh", "Verified by")}
                  <input
                    required
                    maxLength={100}
                    readOnly={!!user} value={operator}
                    onChange={(e) => who(e.target.value)}
                  />
                </label>
                <label>
                  {t("Ghi nhận xác minh", "Verification note")}
                  <input
                    required
                    maxLength={500}
                    value={note}
                    onChange={(e) => reason(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy || playing}>
                  <ShieldCheck />
                  {decision === "confirmed"
                    ? t("Xác minh và lập phiếu", "Verify and create case")
                    : t("Lưu kết luận", "Save decision")}
                </button>
              </form>
            ) : (
              <p className="block muted">
                {t(
                  "Điểm dự đoán chỉ báo nghi rò. Mã ống do kỹ sư xác minh.",
                  "The score flags anomalies. An engineer identifies the pipe.",
                )}
              </p>
            )}
          </section>
          {manual}
        </div>
      </div>
      {alerted && !closed && decision === "confirmed" && (
        <NetworkDiagram searchable={false} geo={geo} t={t} pipe={pipe} onPipe={choose} />
      )}
    </div>
  );
}
