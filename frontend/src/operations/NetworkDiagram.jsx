import React, { useState, useEffect, useRef, useMemo } from "react";
import { Map, Maximize, Plus, Minus, LocateFixed } from "lucide-react";
import { labels, colors } from "./common";

export default function NetworkDiagram({
  geo,
  pipe,
  onPipe,
  node,
  onNode,
  frame,
  actions = [],
  area = [],
  t,
  children,
}) {
  const canvas = useRef(),
    drag = useRef();
  const [[w, h], resize] = useState([700, 390]);
  const [view, setView] = useState(null);
  const [detail, setDetail] = useState("");
  useEffect(() => {
    const ro = new ResizeObserver(([{ contentRect: r }]) => resize([r.width, r.height]));
    ro.observe(canvas.current);
    return () => ro.disconnect();
  }, []);
  const { nodes, links, bounds } = useMemo(() => {
    const nodes = Object.fromEntries((geo?.nodes || []).map((n) => [n.id, { ...n, y: -n.y }]));
    const x = Object.values(nodes).map((n) => n.x),
      y = Object.values(nodes).map((n) => n.y);
    const links = (geo?.links || []).map((l) => ({ ...l, a: nodes[l.source], b: nodes[l.target] }));
    return { nodes, links, bounds: [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)] };
  }, [geo]);
  const selected = links.find((l) => l.id === pipe);
  useEffect(() => {
    setView(null);
    setDetail("");
  }, [pipe]);
  const [x0, x1, y0, y1] = bounds;
  const scale = Math.min((w - 48) / (x1 - x0), (h - 42) / (y1 - y0));
  const full = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: 1 };
  const center = selected
    ? {
        x: (selected.a.x + selected.b.x) / 2,
        y: (selected.a.y + selected.b.y) / 2,
        z: Math.min(
          16,
          Math.max(
            2,
            (Math.min(w, h) * 0.35) /
              (scale * Math.hypot(selected.a.x - selected.b.x, selected.a.y - selected.b.y)),
          ),
        ),
      }
    : full;
  const focus = { ...center };
  if (selected && area.length) {
    const affected = [selected.a, selected.b, ...area.map((id) => nodes[id]).filter(Boolean)];
    for (const [key, size] of [
      ["x", w],
      ["y", h],
    ]) {
      const points = affected.map((n) => n[key]);
      const min = Math.min(...points),
        max = Math.max(...points);
      focus[key] = (min + max) / 2;
      focus.z = Math.max(1, Math.min(focus.z, (size - 130) / (scale * (max - min))));
    }
  }
  const v = view || focus;
  const k = scale * v.z;
  const project = (n) => [(n.x - v.x) * k + w / 2, (n.y - v.y) * k + h / 2];
  const zoom = (f) => setView({ ...v, z: Math.max(1, Math.min(100, v.z * f)) });
  const visible = (x, y) => x >= -10 && x < w + 10 && y >= -10 && y < h + 10;
  const active = links.filter((l) => {
    const [x, y] = project(l.a),
      [X, Y] = project(l.b);
    return Math.max(x, X) >= 0 && Math.min(x, X) <= w && Math.max(y, Y) >= 0 && Math.min(y, Y) <= h;
  });
  function pipeLine(l) {
    const [x, y] = project(l.a),
      [X, Y] = project(l.b);
    const chosen = l.id === pipe,
      flow = frame?.flow_m3_s[l.id];
    const split = frame?.flow_m3_s[l.id + "_LEAK_SEGMENT"];
    const blocked = frame?.closed.includes(l.id) || frame?.closed.includes(l.id + "_LEAK_SEGMENT");
    const color = chosen ? "#ed6300" : blocked ? "#7e8794" : "#0874ed";
    const angle = (Math.atan2(Y - y, X - x) * 180) / Math.PI;
    const point = (f) => "translate(" + (x + f * (X - x)) + " " + (y + f * (Y - y)) + ")";
    const arrow = (q, f) =>
      Math.abs(q) > 1e-9 &&
      Math.hypot(X - x, Y - y) > 35 && (
        <path
          transform={point(f) + " rotate(" + (angle + (q < 0 ? 180 : 0)) + ")"}
          d="M-5 -5 L6 0 L-5 5Z"
          fill={color}
        />
      );
    return (
      <g
        key={l.id}
        style={{ cursor: "pointer" }}
        onClick={() => {
          if (drag.current?.moved) return;
          if (onPipe && l.type === "pipe") onPipe(l.id);
          setDetail(l.id);
        }}
      >
        <title>
          {l.id} · {l.source} → {l.target}
        </title>
        <path d={`M${x} ${y}L${X} ${Y}`} stroke="transparent" strokeWidth="13" />
        <line
          x1={x}
          y1={y}
          x2={X}
          y2={Y}
          stroke={color}
          strokeDasharray={blocked ? "7 4" : ""}
          strokeWidth={chosen ? 5 : v.z > 3 ? 2.6 : 1.55}
          strokeLinecap="round"
        />
        {arrow(flow, split == null ? 0.5 : 0.27)}
        {arrow(split, 0.74)}
        {frame && Math.hypot(X - x, Y - y) > 42 && (blocked || Math.abs(flow) <= 1e-9) && (
          <text
            transform={point(0.5)}
            textAnchor="middle"
            fill="#263f60"
            stroke="white"
            strokeWidth="3"
            paintOrder="stroke"
            fontWeight="bold"
          >
            {blocked ? "×" : "≈0"}
          </text>
        )}
        {actions
          .filter((a) => a.link_id === l.id)
          .map((a) => (
            <g
              key={a.valve_id}
              transform={point(a.endpoint === "start" ? 0.14 : 0.86) + " rotate(" + angle + ")"}
            >
              <title>{a.valve_id}</title>
              <path
                d="M-8 -6L8 6V-6L-8 6Z"
                fill="white"
                strokeWidth="2.6"
                stroke={!frame ? "#9e5900" : frame.valve_closed[a.valve_id] ? "#d62239" : "#138450"}
              />
            </g>
          ))}
      </g>
    );
  }
  const names = labels(t);
  const info = detail || pipe;
  const q = frame?.flow_m3_s[info],
    q2 = frame?.flow_m3_s[info + "_LEAK_SEGMENT"];
  const tags = [];
  const occupied = [];
  function tag(n, label, color, always = false) {
    const [x, y] = project(n);
    if (!visible(x, y)) return;
    const left = Math.min(w - 65, Math.max(6, x - 26));
    for (const top of [y - 33, y + 12, y - 61, y + 39]) {
      if (
        top < 0 ||
        top > h - 23 ||
        occupied.some(([a, b]) => Math.abs(left - a) < 62 && Math.abs(top - b) < 24)
      )
        continue;
      occupied.push([left, top]);
      tags.push(
        <g key={label} transform={"translate(" + left + " " + top + ")"} pointerEvents="none">
          <rect width="54" height="21" rx="5" stroke={color} fill={always ? color : "white"} />
          <text
            x="27"
            y="15"
            textAnchor="middle"
            fill={always ? "white" : color}
            fontSize="12"
            fontWeight="700"
          >
            {label}
          </text>
        </g>,
      );
      break;
    }
  }
  if (selected) tag({ ...center, y: center.y - 16 / k }, pipe, "#b84300", true);
  if (nodes[node]) tag(nodes[node], node, "#12305b", true);
  return (
    <section className="panel diagram">
      <h2>
        <Map />
        {t("Bản đồ mạng lưới", "Network map")}
        <small>L-Town · EPANET</small>
      </h2>
      <div className="plot" ref={canvas}>
        <svg
          width="100%"
          height="100%"
          aria-label={t("Sơ đồ L-Town", "L-Town diagram")}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, v };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons) return;
            const x = e.clientX - d.x,
              y = e.clientY - d.y;
            if (Math.abs(x) + Math.abs(y) > 4) {
              d.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              setView({ ...d.v, x: d.v.x - x / k, y: d.v.y - y / k });
            }
          }}
        >
          {active.filter((l) => l !== selected).map(pipeLine)}
          {selected && pipeLine(selected)}
          {Object.values(nodes).map((n) => {
            const [x, y] = project(n);
            if (!visible(x, y)) return null;
            const state = frame?.nodes[n.id]?.status;
            const affected = state && !["ok", "monitor"].includes(state);
            if (
              n.id !== node &&
              (affected || (v.z > 4 && [selected?.source, selected?.target].includes(n.id)))
            )
              tag(n, n.id, colors[state] || "#0957ba");
            const fill = colors[state] || "#0874ed";
            return (
              <g
                key={n.id}
                onClick={() => {
                  if (!drag.current?.moved && state) onNode?.(n.id);
                }}
                style={{ cursor: state ? "pointer" : "inherit" }}
              >
                <title>
                  {n.id} {names[state]}
                </title>
                {node === n.id && (
                  <circle cx={x} cy={y} r="11" stroke="#0c2848" strokeWidth="2" fill="white" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={affected ? 6 : v.z > 3 ? 4 : 1.8}
                  stroke={fill}
                  strokeWidth="2"
                  fill={affected ? fill : "white"}
                />
              </g>
            );
          })}
          {tags}
        </svg>
        <div className="zoom">
          {[
            [Plus, () => zoom(1.6), t("Phóng to", "Zoom in")],
            [Minus, () => zoom(0.625), t("Thu nhỏ", "Zoom out")],
            [Maximize, () => setView(full), t("Toàn mạng", "Entire network")],
            [LocateFixed, () => setView(null), t("Đến ống", "Focus pipe")],
          ].map(([Icon, click, title]) => (
            <button key={title} type="button" title={title} aria-label={title} onClick={click}>
              <Icon />
            </button>
          ))}
        </div>
        {info && (
          <div className="map-info">
            {info}
            {q != null &&
              " · " +
                (q * 1000).toFixed(2) +
                (q2 == null ? "" : " / " + (q2 * 1000).toFixed(2)) +
                " L/s"}
          </div>
        )}
      </div>
      <div className="legend">
        <span style={{ color: "#075fbd" }}>━ {t("Ống", "Pipe")}</span>
        <span style={{ color: "#ac4900" }}>━ {t("Tuyến sửa", "Repair")}</span>
        {frame && (
          <>
            <span style={{ color: "#bc1731" }}>● {names.out}</span>
            <span style={{ color: "#915300" }}>● {names.weak}</span>
            <span>→ {t("Dòng chảy", "Flow")}</span>
          </>
        )}
        {actions.length > 0 && <span>⋈ {t("Van giả định", "Virtual valves")}</span>}
      </div>
      {children}
    </section>
  );
}
