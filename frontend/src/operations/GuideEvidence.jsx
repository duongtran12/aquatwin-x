import React from "react";
import { stamp } from "./time";

export function AlarmSignal({ record, t }) {
  const { samples, channels } = record.signal || {};
  if (!samples?.length) return null;
  const points = samples.filter(
    (r) => r.time <= record.alert.detected_at && Number.isFinite(r.score),
  );
  if (!points.length) return null;
  const x = (sample) =>
    16 +
    (568 * (sample.time - points[0].time)) / Math.max(1, record.alert.detected_at - points[0].time);
  const y = (value) => 116 - 100 * value;
  const last = points.at(-1);
  return (
    <div className="mh-signal">
      <svg
        viewBox="0 0 600 137"
        role="img"
        aria-label={t("Điểm nghi rò của mô hình theo thời gian", "Detector score over time")}
      >
        <line x1="16" x2="584" y1="116" y2="116" stroke="#b0cbd0" />
        <line
          x1="16"
          x2="584"
          y1={y(record.alert.threshold)}
          y2={y(record.alert.threshold)}
          stroke="#a65d09"
          strokeWidth="2"
          strokeDasharray="7 6"
        />
        <polyline
          points={points.map((p) => x(p) + "," + y(p.score)).join(" ")}
          fill="none"
          stroke="#087a8c"
          strokeWidth="4"
        />
        {points.map((p) => (
          <circle
            key={p.time}
            cx={x(p)}
            cy={y(p.score)}
            r={p === last ? 7 : 4}
            fill={p === last ? "#bc4530" : "#087a8c"}
          >
            <title>
              {stamp(record, p.time)} · {p.score.toFixed(3)}
            </title>
          </circle>
        ))}
      </svg>
      <small>
        {stamp(record, points[0].time)} – {stamp(record, last.time)} · {channels.length}{" "}
        {t("kênh đo · 5 phút/mẫu", "channels · 5 min/sample")}
      </small>
    </div>
  );
}

export function DispatchProof({ record, t }) {
  const work = record.work;
  return (
    <div className="mh-meter">
      <b>
        {t("Phiếu đã duyệt", "Approved order")} · v{work.revision}
      </b>
      <strong>
        {record.dispatch.team} · {record.dispatch.recipient}
      </strong>
      <p>
        {record.dispatch.accepted
          ? t("Đội đã nhận việc", "Accepted by field team")
          : t("Chờ xác nhận nhận phiếu", "Awaiting acceptance")}
      </p>
      <div>
        {work.points.map((id) => (
          <span className="good" key={id}>
            {id}
          </span>
        ))}
      </div>
      <small>
        {t("Điểm cần kiểm tra sau sửa", "Post-repair checks")} · {work.required_m} m
      </small>
    </div>
  );
}
