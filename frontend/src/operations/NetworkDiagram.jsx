import { useSensors } from "./SensorLayer";
import { legs } from "./hydraulicView";
import React, { useState, useRef, useMemo, useEffect, useCallback, lazy, Suspense } from "react";
import { Plus, Minus, Maximize, LocateFixed, Pause, Play } from "lucide-react";
import { colors, labels } from "./common";
import { Lookup } from "./Lookup";

const PipeScene = lazy(() => import("./PipeScene"));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);
const empty = [];
function Inspector({ link, frame, position, t }) {
  const values = legs(link, frame, position);
  return (
    <div className="inspection" aria-live="polite">
      <div>
        <strong>{link.id}</strong>　{link.source} ↔ {link.target}
        {link.length != null && (
          <span>
            {t("Dài", "Length")} {link.length.toFixed(1)} m
          </span>
        )}
        {link.diameter > 0 && <span>Ø {Math.round(link.diameter * 1000)} mm</span>}
      </div>
      {frame && <small>{[link.source,link.target].map(n=>n+" · "+(frame.nodes[n]?.pressure_m?.toFixed(1)??"—")+" m").join(" / ")}</small>}
      {frame &&
        values.map(({ id, q, velocity, closed }, i) => {
          const ends = [
            i ? t("Điểm rò", "Leak") : link.source,
            !i && values.length === 2 ? t("Điểm rò", "Leak") : link.target,
          ];
          if (q < 0) ends.reverse();
          const moving = !closed && Math.abs(q) > 1e-9;
          return (
            <div key={id} className="reading">
              <b>{ends.join(moving ? " → " : " ↔ ")}</b>
              {closed
                ? t("Đã đóng", "Closed")
                : q == null
                  ? t("Thiếu số đo", "No data")
                  : !moving
                    ? t("Không có dòng", "No flow")
                    : null}
              {q != null && <span>{(Math.abs(q) * 1000).toFixed(3)} L/s</span>}
              {velocity != null && <span>{velocity.toFixed(3)} m/s</span>}
            </div>
          );
        })}
    </div>
  );
}

export default function NetworkDiagram({
  geo,
  pipe,
  onPipe,
  node,
  onNode,
  frame,
  actions = empty,
  area = empty,
  priority = empty,
  remaining = empty,
  survey,
  surveyed = empty,
  t,
  children,
  position = 0.5,
  sourceLabel,
  searchable = true,
}) {
  const sheet = useRef();
  const [sheetOpen, showSheet] = useState(false);
  const plot = useRef(),
    drag = useRef(),
    [size, resize] = useState([700, 410]);
  const [w, h] = size;
  const [view, move] = useState(null),
    [detail, inspect] = useState(""),
    [hover, over] = useState("");
  const [three, toggle] = useState(() => !survey && !remaining.length && !matchMedia("(max-width: 767px)").matches),
    [supported, support] = useState(true);
  const fallback = useCallback(() => {
    support(false);
    toggle(false);
  }, []);
  const [motion, animate] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    );
    ro.observe(plot.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    move(null);
    inspect("");
  }, [pipe]);
  useEffect(() => {
    if (!detail) move(null);
    else {
      const link = links.find((l) => l.id === detail);
      if (link) move(fit([link.a, link.b], Math.min(180, w * 0.46), full.k * 32));
    }
  }, [three]);
  const names = labels(t);
  const { nodes, links, pipes } = useMemo(() => {
    const tilt = three ? 0.56 : 0,
      cos = Math.cos(tilt),
      sin = Math.sin(tilt);
    const nodes = Object.fromEntries(
      geo.nodes.map((n) => {
        const z = n.elevation ?? 0;
        return [n.id, { ...n, y: -n.y * cos - z * sin, z: z * cos - n.y * sin }];
      }),
    );
    const links = geo.links.map((l) => ({ ...l, a: nodes[l.source], b: nodes[l.target] }));
    return { nodes, links, pipes: links.filter((l) => l.type === "pipe") };
  }, [geo, three]);
  const selected = links.find((l) => l.id === pipe),
    info = links.find((l) => l.id === (detail || pipe));
  function fit(points, margin, max) {
    const xs = points.map((n) => n.x),
      ys = points.map((n) => n.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      k: Math.min(
        max,
        (w - margin) / Math.max(1, right - left),
        (h - margin) / Math.max(1, bottom - top),
      ),
    };
  }
  const full = fit(Object.values(nodes), 76, 10);
  const boundary = survey?.length ? links.filter(l=>survey.includes(l.id)).flatMap(l=>[l.a,l.b]) : [];
  const focus = boundary.length ? fit(boundary, Math.min(170,w * 0.44),full.k*28) : selected
    ? fit(
        [selected.a, selected.b, ...[...area, ...remaining].map((id) => nodes[id]).filter(Boolean)],
        Math.min(170, w * 0.44),
        full.k * 28,
      )
    : full;
  const v = view || focus;
  const project = (n) => [(n.x - v.x) * v.k + w / 2, (n.y - v.y) * v.k + h / 2, n.z * v.k];
  const zoom = (factor, x = w / 2, y = h / 2) => {
    const k = clamp(v.k * factor, full.k, full.k * 120);
    move(
      k === full.k
        ? full
        : { k, x: v.x + (x - w / 2) * (1 / v.k - 1 / k), y: v.y + (y - h / 2) * (1 / v.k - 1 / k) },
    );
  };
  function choose(id) {
    const link = links.find((l) => l.id === id);
    if (!link) return;
    inspect(id);
    if (matchMedia("(max-width: 767px)").matches) {
      showSheet(true);
      sheet.current?.showModal();
    }
    if (onPipe && link.type === "pipe") onPipe(id);
    move(fit([link.a, link.b], Math.min(180, w * 0.46), full.k * 32));
  }
  useEffect(() => {
    if (!node || !nodes[node]) return;
    const [x, y] = project(nodes[node]);
    if (x < 15 || y < 15 || x > w - 15 || y > h - 15) move({ ...v, x: nodes[node].x, y: nodes[node].y });
  }, [node]);
  const segments = useMemo(() => {
    const rows = [];
    for (const l of links) {
      const start = project(l.a),
        end = project(l.b);
      if (
        Math.min(start[0], end[0]) > w + 10 ||
        Math.max(start[0], end[0]) < -10 ||
        Math.min(start[1], end[1]) > h + 10 ||
        Math.max(start[1], end[1]) < -10
      )
        continue;
      const chosen = l.id === pipe,
        highlight = survey ? survey.includes(l.id) : l.id === detail;
      for (const leg of legs(l, frame, position)) {
        const a = mix(start, end, leg.from),
          b = mix(start, end, leg.to);
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const color = surveyed.includes(l.id) ? "#5a429c" : remaining.includes(l.id)
          ? "#b11d46"
          : leg.closed
            ? "#72818e"
            : chosen
              ? "#e26816"
              : highlight
                ? "#007b65"
                : l.diameter >= 0.25
                  ? "#084e82"
                  : "#0a85b4";
        const radius =
          clamp((1 + (l.diameter || 0.12) * 3) * Math.sqrt(v.k / full.k), 1.1, 6) +
          (chosen || highlight || remaining.includes(l.id) ? 2 : 0);
        rows.push({ ...leg, link: l, a, b, color, length, radius, chosen, highlight });
      }
    }
    return rows.sort((a, b) => Number(a.chosen || a.highlight) - Number(b.chosen || b.highlight));
  }, [links, v.x, v.y, v.k, w, h, pipe, detail, frame, position, remaining, survey, surveyed]);
  const obstacles = Object.values(nodes).filter(n =>
    n.type !== "junction" || n.id === node || priority.includes(n.id) ||
    (frame?.nodes[n.id]?.status && !["ok","monitor"].includes(frame.nodes[n.id].status))
  ).map(project);
  for (const s of segments) {
    if (s.chosen || s.to < 1) obstacles.push(s.a, s.b, mix(s.a,s.b,0.5));
    for (const a of actions) {
      if (a.link_id === s.link.id) obstacles.push(mix(s.a,s.b,a.endpoint === "start" ? .14 : .86));
    }
  }
  const tags = [],
    taken = [];
  function tag(id, [x, y], color, marks = []) {
    if (x < 0 || y < 0 || x > w || y > h) return;
    const left = clamp(x - 25, 3, y < 185 ? w - 105 : w - 54);
    for (const top of [y - 37, y + 12, y - 63, y + 38]) {
      if (
        top < 0 ||
        top > h - 23 ||
        marks.some(m => Math.abs(m.x-left-25)<37 && Math.abs(m.y-top-10)<22) ||
        taken.some(([a, b]) => Math.abs(left - a) < 55 && Math.abs(top - b) < 24)
      )
        continue;
      taken.push([left, top]);
      tags.push(
        <g key={id} transform={"translate(" + left + " " + top + ")"}>
          <rect width="50" height="21" rx="4" fill={color} />
          <text x="25" y="15" textAnchor="middle" fontSize="12" fontWeight="600" fill="white">
            {id}
          </text>
        </g>,
      );
      break;
    }
  }
  for (const id of new Set([pipe, detail, hover, ...(survey || [])])) {
    const l = links.find((l) => l.id === id);
    if (l) tag(id, mix(project(l.a), project(l.b), 0.5), surveyed.includes(id) ? "#5a429c" : id === pipe ? "#a53c00" : "#07586a");
  }
  if (nodes[node]) tag(node, project(nodes[node]), "#163849");
  // Keep critical labels visible even on compact maps.
  for (const n of Object.values(nodes)) {
    if (n.type !== "junction" && n.id !== node) tag(n.id, project(n), "#006553");
  }
  const sensors = useSensors({
    nodes, links, frame, t, project, w, h, obstacles, reserved: taken, drag,
    focus: ({x,y}) => move({x,y,k:Math.max(v.k,full.k*5)}),
  });
  function keyboard(e) {
    const deltas = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (deltas[e.key]) {
      e.preventDefault();
      const [x, y] = deltas[e.key];
      move({ ...v, x: v.x + (x * 60) / v.k, y: v.y + (y * 60) / v.k });
    } else if (["+", "=", "-"].includes(e.key)) zoom(e.key === "-" ? 0.7 : 1.4);
    else if (e.key === "Home") {
      e.preventDefault();
      move(full);
    }
  }
  return (
    <section className="panel diagram">
      <div className="mapbar">
        {searchable ? (
          <Lookup
            label={t("Tìm ống trên bản đồ", "Find pipe on map")}
            hint={t("Tìm ống, ví dụ p123…", "Find pipe, e.g. p123…")}
            items={pipes}
            value={detail}
            onPick={choose}
            onType={(s) => {
              if (!s) {
                inspect("");
                move(null);
                if (sourceLabel) onPipe?.("");
              }
            }}
            t={t}
          />
        ) : (
          <b>{t("Bản đồ mạng lưới", "Network map")}</b>
        )}
        <div className="switch">
          {[false, true].map((enabled) => (
            <button
              key={String(enabled)}
              type="button"
              aria-pressed={three === enabled}
              disabled={enabled && !supported}
              onClick={() => toggle(enabled)}
            >
              {enabled ? "3D" : "2D"}
            </button>
          ))}
        </div>
        {frame && (
          <button
            type="button"
            className="flow-toggle"
            aria-pressed={motion}
            onClick={() => animate(!motion)}
          >
            {motion ? <Pause /> : <Play />}
            {t("Dòng chảy", "Flow")}
          </button>
        )}
      </div>
      {sensors.toolbar}
      {!supported && (
        <small role="status">
          {t("Đang dùng 2D do trình duyệt thiếu WebGL 2.", "Using 2D because WebGL 2 is unavailable.")}
        </small>
      )}
      <div className="plot" ref={plot}>
        {three && (
          <Suspense fallback={null}>
            <PipeScene width={w} height={h} segments={segments} onUnavailable={fallback} />
          </Suspense>
        )}
        <svg
          width="100%"
          height="100%"
          tabIndex="0"
          role="group"
          aria-label={t(
            "Sơ đồ L-Town. Phím mũi tên để di chuyển, cộng trừ để thu phóng.",
            "L-Town map. Arrow keys to pan, plus and minus to zoom.",
          )}
          onKeyDown={keyboard}
          onWheel={(e) => {
            if (e.shiftKey)
              zoom(e.deltaY > 0 ? 0.8 : 1.25, e.nativeEvent.offsetX, e.nativeEvent.offsetY);
          }}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, v };
          }}
          onPointerUp={() => {
            if (drag.current) drag.current.ended = true;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerLeave={() => over("")}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons || d.ended) return;
            const x = e.clientX - d.x,
              y = e.clientY - d.y;
            if (Math.abs(x) + Math.abs(y) > 4) {
              d.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              over("");
              move({ ...d.v, x: d.v.x - x / d.v.k, y: d.v.y - y / d.v.k });
            }
          }}
        >
          {segments.map(
            ({
              id,
              link: l,
              a,
              b,
              color,
              radius,
              length,
              q,
              closed,
              velocity,
              chosen,
              highlight,
              from,
              to,
            }) => {
              const [x, y] = a,
                [X, Y] = b;
              const angle = (Math.atan2(Y - y, X - x) * 180) / Math.PI;
              const mark = (f) =>
                "translate(" + (x + f * (X - x)) + " " + (y + f * (Y - y)) + ") rotate(" + angle + ")";
              const path = "M" + x + " " + y + "L" + X + " " + Y;
              const flows = !closed && q !== null && Math.abs(q) > 1e-9 && length > 14;
              return (
                <g
                  key={id}
                  className="network-link"
                  data-pipe={l.id}
                  onPointerEnter={(e) => {
                    if (!e.buttons && e.pointerType === "mouse") over(l.id);
                  }}
                  onPointerLeave={() => over("")}
                  onClick={() => {
                    if (!drag.current?.moved) choose(l.id);
                  }}
                >
                  <title>
                    {l.id} · {l.source} ↔ {l.target}
                  </title>
                  <path d={path} stroke="transparent" strokeWidth={Math.max(12, radius * 2 + 6)} />
                  {
                    <path
                      d={path}
                      fill="none"
                      stroke={chosen ? "#e06415" : color}
                      opacity={three ? 0.55 : 1}
                      strokeWidth={three && !highlight && !chosen ? 1.6 : radius * 2}
                      strokeLinecap="round"
                      strokeDasharray={closed ? "6 4" : undefined}
                    />
                  }
                  {flows && motion && (
                    <path
                      className="current"
                      d={path}
                      stroke="#c9ffff"
                      strokeWidth={Math.min(3, radius)}
                      strokeDasharray="6 22"
                      strokeLinecap="round"
                      style={{
                        animationDuration: 1.5 / (0.35 + Math.min(3, velocity ?? 0)) + "s",
                        animationDirection: q < 0 ? "reverse" : "normal",
                      }}
                    />
                  )}
                  {flows && length > 36 && (
                    <path
                      transform={mark(0.5) + " rotate(" + (q < 0 ? 180 : 0) + ")"}
                      d="M-4 -4 L3 0 L-4 4"
                      fill="none"
                      stroke={radius >= 3 ? "white" : "#053b5d"}
                      strokeWidth="2.3"
                    />
                  )}
                  {frame && length > 50 && !flows && q != null && (
                    <text
                      transform={mark(0.5)}
                      textAnchor="middle"
                      y="-9"
                      fontSize="12"
                      fontWeight="bold"
                      fill="#253f50"
                      stroke="white"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {closed ? "×" : "≈0"}
                    </text>
                  )}
                  {actions
                    .filter(
                      (a) => a.link_id === l.id && (a.endpoint === "start" ? from === 0 : to === 1),
                    )
                    .map((a) => (
                      <path
                        key={a.valve_id}
                        transform={mark(a.endpoint === "start" ? 0.14 : 0.86)}
                        d="M-8 -6L8 6V-6L-8 6Z"
                        fill="white"
                        strokeWidth="2.6"
                        stroke={
                          frame?.valve_closed?.[a.valve_id] == null
                            ? "#995300"
                            : frame.valve_closed[a.valve_id]
                              ? "#b52832"
                              : "#007356"
                        }
                      >
                        <title>{a.valve_id}</title>
                      </path>
                    ))}
                  {to < 1 && frame.leak_m3_s > 1e-9 && (
                    <circle cx={X} cy={Y} r="7" stroke="white" strokeWidth="2" fill="#d41e33" />
                  )}
                </g>
              );
            },
          )}
          {Object.values(nodes).map((n) => {
            const point = project(n),
              [x, y] = point;
            if (x < 0 || y < 0 || x > w || y > h) return null;
            const state = frame?.nodes[n.id]?.status;
            const affected = state && !["ok", "monitor"].includes(state);
            const source = n.type !== "junction",
              picked = node === n.id;
            const fill = source ? "#006553" : colors[state] || "#07537b";
            if (
              !picked && !source &&
              (affected || (v.k > full.k * 3 && [info?.source, info?.target].includes(n.id)))
            )
              tag(n.id, point, affected ? fill : "#15485d", sensors.marks);
            if (!affected && !source && !picked && v.k < full.k * 2.5) return null;
            return (
              <g
                key={n.id}
                style={{ cursor: onNode && state ? "pointer" : "inherit" }}
                onClick={() => {
                  if (!drag.current?.moved && state) onNode?.(n.id);
                }}
              >
                <title>
                  {n.id} {names[state]}
                </title>
                {priority.includes(n.id)&&<><circle cx={x} cy={y} r="15" fill="none" stroke="#5020ac" strokeWidth="2"/>
                  <text x={x+16} y={y-7} fill="#5020ac">★ {n.id}</text></>}
                {picked && <circle cx={x} cy={y} r="11" stroke="#173748" strokeWidth="2" fill="white" />}
                <circle
                  cx={x}
                  cy={y}
                  r={source || affected || picked ? 6 : 3.5}
                  fill={fill}
                  stroke="white"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
          {sensors.markers}
          <g pointerEvents="none">{tags}</g>
        </svg>
        <div className="zoom">
          {[
            [Plus, () => zoom(1.6), t("Phóng to", "Zoom in")],
            [Minus, () => zoom(0.625), t("Thu nhỏ", "Zoom out")],
            [Maximize, () => move(full), t("Toàn mạng", "Entire network")],
            ...(pipe || detail
              ? [
                  [
                    LocateFixed,
                    () => {
                      if (pipe) {
                        inspect("");
                        move(null);
                      } else choose(detail);
                    },
                    t("Đến ống", "Focus pipe"),
                  ],
                ]
              : []),
          ].map(([Icon, click, title]) => (
            <button type="button" key={title} onClick={click} title={title} aria-label={title}>
              <Icon />
            </button>
          ))}
        </div>
        {sourceLabel && <div className="map-info">{sourceLabel}</div>}
      </div>
      <dialog
        ref={sheet}
        onClose={() => showSheet(false)}
        className="asset-sheet"
        aria-label={t("Chi tiết đường ống", "Pipe details")}
      >
        <button type="button" onClick={() => sheet.current.close()}>
          {t("Đóng chi tiết", "Close details")}
        </button>
        {sheetOpen && info && <Inspector link={info} frame={frame} position={position} t={t} />}
      </dialog>
      {!sheetOpen && info && <Inspector link={info} frame={frame} position={position} t={t} />}
      <div className="legend">
        <span>━ {t("Ống", "Pipe")}</span>
        {surveyed.length > 0 && <span style={{color:"#5a429c"}}>━ {t("Đã kiểm tra","Checked")}</span>}
        {survey && <span style={{color:"#007b65"}}>━ {t("Phạm vi khảo sát","Survey area")}</span>}
        {remaining.length > 0 && (
          <span style={{ color: "#b11d46" }}>━ {t("Đường còn cấp", "Remaining path")}</span>
        )}
        {pipe && <span style={{ color: "#a43e00" }}>━ {t("Tuyến sửa", "Repair")}</span>}
        <span style={{ color: "#006553" }}>● {t("Nguồn / bể", "Source / tank")}</span>
        {frame && (
          <>
            <span style={{ color: "#ae152a" }}>● {names.out}</span>
            <span style={{ color: "#915300" }}>● {names.weak}</span>
            <span>→ {t("Chiều dòng", "Direction")}</span>
          </>
        )}
        {actions.length > 0 && <span>⋈ {t("Van giả định", "Virtual valves")}</span>}
      </div>
      {children}
    </section>
  );
}
