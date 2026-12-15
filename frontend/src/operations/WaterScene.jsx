import React from "react";
import { colors, labels } from "./common";

function Valve({ valve, t }) {
  const [x, y] = valve.point;
  return (
    <g transform={`translate(${x} ${y})`}>
      <title>
        {valve.id} · {valve.closed ? t("Đóng", "Closed") : t("Mở", "Open")}
      </title>
      <circle r="15" fill={valve.closed ? "#b93238" : "#057762"} stroke="#fff" strokeWidth="2.8" />
      <g transform={`rotate(${valve.vertical ? 90 : 0})`}>
        <path
          className="mh-turn"
          d={valve.closed ? "M-5 -5L5 5M-5 5L5 -5" : "M-7 0H7"}
          strokeWidth="3"
          stroke="white"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Pipe({ part, selected, t }) {
  const { a, b, q, direction, closed, link } = part;
  const path = `M${a.join(" ")} L${b.join(" ")}`;
  const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const status =
    q === undefined
      ? t("Kiểm tra đường nối", "Connectivity")
      : closed
        ? t("Đã đóng", "Closed")
        : q === null
          ? t("Chưa có dữ liệu", "No data")
          : direction
            ? (q * 1000).toFixed(3) + " L/s"
            : t("Không có dòng", "No flow");
  return (
    <g data-segment={part.id} data-direction={direction}>
      <title>
        {link.id} · {link.source} → {link.target} · {status}
      </title>
      {selected && <path d={path} stroke="#f2ae5d" strokeWidth="28" strokeLinecap="round" />}
      <path d={path} stroke="#fff" strokeWidth="21" strokeLinecap="round" />
      <path
        d={path}
        stroke={direction ? "#087bbd" : closed ? "#8295a2" : "#a8bac5"}
        strokeWidth="14"
        strokeLinecap="round"
      />
      {direction !== 0 && (
        <>
          <path
            d={path}
            className="mh-current"
            strokeDasharray="4 24"
            strokeWidth="4"
            stroke="#9ceafb"
            style={{ animationDirection: direction > 0 ? "normal" : "reverse" }}
          />
          <path
            d="M-6 -5L5 0 -6 5Z"
            fill="white"
            transform={`translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${angle + (direction < 0 ? 180 : 0)})`}
          />
        </>
      )}
      <text
        x={(a[0] + b[0]) / 2 + (a[0] === b[0] ? -39 : 0)}
        y={(a[1] + b[1]) / 2 + (a[1] === b[1] ? -26 : 6)}
        textAnchor="middle"
        className="mh-pipe-label"
      >
        {link.id}
        {q === undefined ? "" : q === null ? " ?" : closed ? " ×" : direction === 0 ? " ≈0" : ""}
      </text>
    </g>
  );
}

function Tap({ status, node, t }) {
  const supplied = ["weak", "short", "ok"].includes(status);
  const color = colors[status];
  return (
    <g>
      <path d="M-39 2H-14Q20 2 20 28V38" stroke="#4c6c7b" strokeWidth="18" fill="none" />
      <path d="M-39 -1H-14Q20 -1 20 28V38" stroke="#b0c9ce" strokeWidth="7" fill="none" />
      <path d="M-18 4V-19M-33 -19H-3" stroke="#324d60" strokeWidth="8" strokeLinecap="round" />
      <rect x="7" y="32" width="26" height="10" rx="3" fill="#244356" />
      {supplied && (
        <g className="mh-stream">
          <path
            d="M20 43V87"
            stroke={color}
            strokeWidth={status === "ok" ? 8 : 3}
            strokeDasharray="12 4"
          />
          <ellipse cx="20" cy="89" rx="21" ry="5" fill={color} opacity=".25" />
        </g>
      )}
      {status === "out" && (
        <path d="M10 56L30 76M10 76L30 56" stroke={color} strokeWidth="5" strokeLinecap="round" />
      )}
      <text
        x="0"
        y="119"
        textAnchor="middle"
        style={{ fill: color, fontSize: 19, fontWeight: 700 }}
      >
        {node} · {labels(t)[status]}
      </text>
    </g>
  );
}

function House({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx="40" ry="9" cy="21" fill="#cddfda" />
      <path d="M-27 20V-8L-3 -26 25 -8V20Z" fill="#fff" stroke="#aac4c2" strokeWidth="2" />
      <path d="M25 20V-8L-3 -26H12L37 -8V16Z" fill="#b7d3cf" />
      <path
        d="M-32 -6L-3 -29 29 -6"
        fill="none"
        stroke="#34647a"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path d="M-6 20V2H6V20" fill="#628496" />
      <path d="M-21 5H-13M13 5H21" stroke="#59afba" strokeWidth="8" />
    </g>
  );
}

export default function WaterScene({ layout, frame, pipe, node, pick, t, rejected }) {
  const status = frame?.nodes[node]?.status || "unknown";
  const bypass = pipe === "p123";
  const pos = layout.points[node];
  return (
    <svg
      viewBox="0 0 710 366"
      className="mh-water"
      role="group"
      aria-label={t("Sơ đồ nhánh cấp nước", "Supply branch diagram")}
    >
      <path d="M0 294L208 20H338L76 366H0Z M530 0H710V76L541 171Z" fill="#dcece7" opacity=".62" />
      <path
        d="M0 277L132 277 241 68H710M0 98H191L333 301H710"
        fill="none"
        stroke="white"
        strokeWidth="21"
        opacity=".9"
      />
      <House x={127} y={70} />
      <House x={183} y={85} />
      {bypass && <House x={620} y={62} />}
      {layout.segments.map((part) => (
        <Pipe
          key={part.id}
          part={rejected ? { ...part, direction: 0, closed: false, q: undefined } : part}
          t={t}
          selected={part.link.id === pipe}
        />
      ))}
      {rejected && (
        <path
          d="M412 40V183H229"
          stroke="#ae5412"
          strokeDasharray="10 6"
          strokeWidth="6"
          fill="none"
        />
      )}
      {layout.valves.map((valve) => (
        <Valve
          key={valve.id}
          valve={rejected && valve.id === "V_p84_START" ? { ...valve, closed: false } : valve}
          t={t}
        />
      ))}
      {layout.leak && (
        <g transform={`translate(${layout.leak.join(" ")})`}>
          <circle r="9" fill="#dd5325" stroke="white" strokeWidth="3" />
          <path
            className="mh-spray"
            d="M0 -8Q-10 -63 -38 -70M0 -8Q6 -76 27 -84M0 -8V-96"
            stroke="#0981c8"
            strokeWidth="5"
            strokeDasharray="7 6"
            fill="none"
          />
          <text y="-106" textAnchor="middle" fill="#b83d18">
            {t("Rò", "Leak")} · {(frame.leak_m3_s * 1000).toFixed(2)} L/s
          </text>
        </g>
      )}
      {Object.entries(layout.points).map(([id, [x, y]]) => {
        const color = rejected
          ? colors.unknown
          : colors[frame?.nodes[id]?.status] || colors.unknown;
        return (
          <g
            key={id}
            transform={`translate(${x} ${y})`}
            role="button"
            tabIndex="0"
            aria-label={id}
            aria-pressed={id === node}
            onClick={() => pick(id)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                pick(id);
              }
            }}
            className="mh-node"
          >
            <circle r="23" fill="transparent" />
            {id === node && <circle r="20" fill={color} opacity=".17" />}
            <circle r="10" fill="white" stroke={color} strokeWidth="5" />
            <text
              textAnchor={bypass && x === 412 ? "start" : "middle"}
              x={bypass && x === 412 ? 22 : 0}
              y={bypass && x === 412 ? 6 : 39}
              style={{ fill: color }}
            >
              {id}
            </text>
          </g>
        );
      })}
      {rejected && (
        <g>
          <path d="M221 183L242 172V194Z M400 122L412 137 424 122Z" fill="#ae5412" />
          <text x="157" y="110" fill="#a34209">
            {t("Có thể cấp ngược", "Possible backfeed")}
          </text>
        </g>
      )}
      {pos && !rejected && (
        <g transform={bypass ? "translate(586 144)" : "translate(535 235) scale(.90)"}>
          <Tap {...{ node, status, t }} />
        </g>
      )}
    </svg>
  );
}
