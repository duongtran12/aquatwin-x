import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Pause, Play, Maximize, Minimize } from "lucide-react";
import { request } from "../api/client";
import { labels, send, colors, caseCode } from "./common";
import { stamp } from "./time";
import { sceneLayout, supplyMinutes } from "./hydraulicView";
import NetworkDiagram from "./NetworkDiagram";
import WaterScene from "./WaterScene";
import AskCase from "./AskCase";
import { AlarmSignal, DispatchProof } from "./GuideEvidence";
import "./guide.css";

const Cutaway = lazy(() => import("./Cutaway"));

export function Examples({ t, copy }) {
  const [rows, setRows] = useState([]);
  const [key, select] = useState("bypass");
  const [error, fail] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    request("/api/examples", { signal: ctrl.signal })
      .then(setRows)
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, []);
  const row = rows.find((c) => c.request_id === key) || rows.find((c) => c.type === "leak");
  if (error) return <div role="alert">{error}</div>;
  if (!row) return <p>{t("Đang tải ca mẫu…", "Loading examples…")}</p>;
  return (
    <>
      <div className="mh-choices">
        {[
          ["bypass", t("Giữ nước khi sửa ống", "Keep water flowing")],
          ["standard", t("Mạng mở sẵn", "Open connections")],
          ["leak", t("Từ cảnh báo đến chốt ca", "Alert to closure")],
        ].map(([id, name]) => (
          <button key={id} aria-pressed={key === id} onClick={() => select(id)}>
            {name}
          </button>
        ))}
        {copy && (
          <button className="mh-copy" onClick={() => copy(row)}>
            <Copy />
            {t("Tạo bản thực hành", "Practice copy")}
          </button>
        )}
      </div>
      <Guide key={row.id} record={row} t={t} />
    </>
  );
}

function milestones(c, compare, rejected, t, initialEvent) {
  const before = Math.max(0, c.planned_start - 300);
  const steps = [];
  if (c.alert) steps.push(["alert", t("Cảnh báo", "Alert"), c.alert.detected_at]);
  steps.push(
    ["before", t("Trước khi sửa", "Before"), before],
    ["during", compare ? t("Cách A", "Plan A") : t("Cô lập", "Isolate"), c.planned_start],
  );
  if (rejected) steps.push(["reject", t("Cấp ngược", "Backfeed"), c.planned_start]);
  if (compare)
    steps.push(
      ["compare", t("So sánh A/B", "Compare A/B"), c.planned_start],
      ["better", t("Cách B", "Plan B"), c.planned_start],
    );
  if (c.work && c.dispatch) steps.push(["dispatch", t("Giao việc", "Dispatch"), c.planned_start]);
  steps.push(["after", t("Mở lại", "Reopen"), c.planned_end]);
  const events = c.field?.filter((e) => e.checksum === c.work?.checksum) || [];
  for (const e of events) {
    if (e.action === "reading" && (e.asset === "n350" || e.event_id === initialEvent))
      steps.push(["measure", t("Đo", "Read") + " " + stamp(c, e.minute * 60), c.planned_end, e]);
    if (e.action === "close") steps.push(["closed", t("Chốt ca", "Close"), c.planned_end, e]);
  }
  return steps;
}

function useSnapshot(record, option, seconds) {
  const [data, save] = useState(null);
  const cache = React.useRef(new Map());
  const [retry, reload] = useState(0);
  const base =
    "/api/" + (record.example ? "examples" : "plans") + "/" + option?.plan_id + "/impact";
  const key = [record.id, record.revision, base, seconds, retry].join(":");
  useEffect(() => {
    if (!option) return;
    const ctrl = new AbortController();
    const read = async (path) => {
      const id = base + path;
      if (cache.current.has(id)) return cache.current.get(id);
      const result = await request(id, { signal: ctrl.signal });
      if (!ctrl.signal.aborted) cache.current.set(id, result);
      return result;
    };
    Promise.all([
      read(""),
      read("?phase=geometry&seconds=0"),
      read("?phase=plan&seconds=" + seconds),
    ])
      .then(([summary, geo, frame]) => {
        if (ctrl.signal.aborted) return;
        if (
          summary.case_id !== record.id ||
          frame.time_seconds !== seconds ||
          summary.run_id !== option.plan_id
        )
          throw Error("Dữ liệu khác phiên bản / Inconsistent snapshot");
        save({ key, summary, geo, frame });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) save({ key, error: e.message });
      });
    return () => ctrl.abort();
  }, [key]);
  return data?.key === key ? { ...data, again: () => reload(retry + 1) } : {};
}

function Measurement({ record, event, t }) {
  const log = record.field
    .slice(0, record.field.indexOf(event) + 1)
    .filter((e) => e.checksum === record.work.checksum && e.action === "reading");
  const last = new Map(log.map((e) => [e.asset, e]));
  const required = record.work.required_m;
  const passed = (e) => e?.supplied && e.pressure_m >= required;
  const count = record.work.points.filter((id) => passed(last.get(id))).length;
  return (
    <div className="mh-meter">
      <strong>
        {count} / {record.work.points.length} {t("điểm đạt", "points passed")}
      </strong>
      <div>
        {record.work.points.map((id) => (
          <span key={id} className={passed(last.get(id)) ? "good" : ""}>
            {id} {passed(last.get(id)) ? "✓" : "!"}
          </span>
        ))}
      </div>
      {log
        .filter((e) => e.asset === (event.asset || "n350"))
        .map((e) => (
          <div key={e.event_id} className="mh-reading">
            <b>
              {stamp(record, e.minute * 60)} · {e.asset}
            </b>
            <meter
              min="0"
              max={Math.max(required * 1.5, e.pressure_m)}
              low={required}
              optimum={required * 1.5}
              value={e.pressure_m}
            />
            <strong>
              {e.pressure_m} m {passed(e) ? "✓" : "!"}
            </strong>
          </div>
        ))}
      <p>
        {t("Ngưỡng diễn tập", "Exercise threshold")} · {required} m
      </p>
    </div>
  );
}

function Diagram({
  record,
  option,
  snapshot,
  node,
  pick,
  t,
  mode,
  fallback,
  paused,
  rejected,
  tag,
  cameraState,
  area,
}) {
  const { frame, summary, geo, error, again } = snapshot;
  const layout = useMemo(
    () =>
      geo && ["p123", "p257"].includes(record.pipe_id)
        ? sceneLayout(geo, record, frame, option)
        : null,
    [geo, frame, option, record],
  );
  if (error)
    return (
      <div role="alert">
        {error}
        <button onClick={again}>{t("Thử lại", "Retry")}</button>
      </div>
    );
  if (!frame)
    return (
      <div className="mh-load" role="status">
        {t("Đang tải mốc…", "Loading snapshot…")}
      </div>
    );
  const info = frame.nodes[node];
  const status = info?.status || "unknown";
  const out = supplyMinutes(summary, node);
  const map =
    mode === "network" ||
    !layout ||
    (rejected && rejected.slice(-4).join("/") !== "n162/p84/n159/p123");
  return (
    <div className="mh-diagram">
      <div className="mh-caption">
        <b>
          {tag} · {stamp(record, frame.time_seconds)}
        </b>
        {!rejected && (
          <span style={{ color: colors[status] }}>
            {node} · {labels(t)[status]}
          </span>
        )}
      </div>
      {map ? (
        <NetworkDiagram
          geo={geo}
          pipe={record.pipe_id}
          node={node}
          onNode={pick}
          t={t}
          frame={rejected ? null : frame}
          actions={rejected ? [] : summary.actions}
          area={area || option.isolation.disconnected}
          position={(record.position_percent ?? 50) / 100}
          remaining={rejected || []}
          searchable={false}
        />
      ) : mode === "3d" && !rejected ? (
        <Suspense fallback={<div className="mh-load">3D…</div>}>
          <Cutaway {...{ layout, frame, node, t, paused, fallback, cameraState }} />
        </Suspense>
      ) : (
        <WaterScene {...{ layout, frame, node, pick, t, rejected }} pipe={record.pipe_id} />
      )}
      {!rejected && (
        <div className="mh-values">
          <div>
            <strong>{option.isolation.actions.length}</strong>
            {t("thao tác van", "valve actions")}
          </div>
          <div>
            <strong>{info && !summary.warnings.length ? out + "′" : "—"}</strong>
            {t("mất cấp cả ca", "outage across shift")}
          </div>
          <div>
            <strong>{info?.pressure_m == null ? "—" : info.pressure_m.toFixed(1) + " m"}</strong>
            {t("áp lực lúc này", "current pressure")}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Guide({ record: c, t, initialEvent, engineer, locked, busy, run, open }) {
  const [mode, setMode] = useState("2d");
  const [wide, expand] = useState(false);
  const [paused, pause] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [lost, lose] = useState(false);
  const fallback = useCallback(() => {
    lose(true);
    setMode("2d");
  }, []);
  const [node, pick] = useState(
    () =>
      c.field?.find((e) => initialEvent && e.event_id === initialEvent)?.asset ||
      (c.pipe_id === "p123"
        ? "n159"
        : c.pipe_id === "p257"
          ? "n350"
          : c.isolation?.disconnected?.[0] || ""),
  );
  const [question, ask] = useState(false);
  const options = c.options.filter(
    (o) => !o.reason && o.planned_start === c.planned_start && o.planned_end === c.planned_end,
  );
  const [pins, pin] = useState({});
  const chosen = options.find((o) => o.plan_id === c.plan_id);
  const a =
    options.find((o) => o.plan_id === pins.a) ||
    options[0] ||
    c.options.find((o) => o.plan_id === c.plan_id);
  const others = options.filter((o) => o !== a);
  const b =
    others.find((o) => o.plan_id === pins.b) ||
    others.find((o) => o.open_links.length === 1 && o.open_links[0] === "p84") ||
    others[0];
  const path = c.rejected?.find((r) => r.reason === "path" && r.path?.length)?.path;
  const steps = milestones(c, b, path, t, initialEvent);
  const [index, go] = useState(() =>
    initialEvent
      ? Math.max(
          0,
          steps.findIndex((s) => s[3]?.event_id === initialEvent),
        )
      : 0,
  );
  const [step, , seconds, event] = steps[index] || steps[0];
  const compare = step === "compare";
  const rejected = step === "reject" && path;
  const followOrder = step === "after" || step === "dispatch" || !!event;
  const option = rejected
    ? options[0] || a
    : followOrder
      ? chosen || a
      : step === "better" && b
        ? b
        : a;
  const left = useSnapshot(c, a, seconds);
  const right = useSnapshot(c, b, seconds);
  const extra = useSnapshot(c, option !== a && option !== b ? option : null, seconds);
  const primary = option === a ? left : option === b ? right : extra;
  const frame = primary.frame;
  const leak = c.type === "leak";
  const standard = c.pipe_id === "p123" && !c.standby?.length;
  const reference =
    c.pipe_id === "p123" &&
    b?.open_links.includes("p84") &&
    a.score[0] === 120 &&
    a.score[3] === 1 &&
    b.score[3] === 3 &&
    b.score[0] === 0;
  const role =
    step === "dispatch"
      ? t("Trưởng ca", "Shift lead")
      : event?.action === "close"
        ? t("Trưởng ca", "Shift lead")
        : event
          ? t("Hiện trường", "Field")
          : t("Kỹ sư", "Engineer");
  const source =
    step === "dispatch"
      ? t("Phiếu đã duyệt", "Approved order")
      : event
        ? t("Ghi nhận diễn tập", "Field exercise")
        : step === "alert"
          ? t("Tín hiệu phát lại", "Replay")
          : rejected
            ? t("Kiểm tra kết nối", "Connectivity")
            : t("Dự báo WNTR", "WNTR forecast");
  const title =
    step === "dispatch"
      ? t("Ai sẽ kiểm tra sau khi sửa?", "Who checks the repair?")
      : step === "alert"
        ? t("Có gì bất thường?", "What changed?")
        : event
          ? step === "closed"
            ? t("Đủ điều kiện chốt ca", "Ready to close")
            : t("Nước đã về đủ mạnh chưa?", "Has pressure recovered?")
          : rejected
            ? t("Vì sao cách này bị loại?", "Why was this rejected?")
            : compare
              ? reference
                ? t("Thêm hai thao tác để làm gì?", "Why two more actions?")
                : t("Hai cách khác nhau thế nào?", "How do the plans differ?")
              : step === "after"
                ? t("Mở lại, nước đã về chưa?", "Has supply returned?")
                : t(
                    "Sửa " + c.pipe_id + ", " + node + " còn nước không?",
                    "Will " + node + " have water during repairs to " + c.pipe_id + "?",
                  );
  const names = labels(t);
  const fact = () => {
    if (step === "dispatch")
      return t(
        "Trưởng ca giao đúng phiên bản phiếu. Danh sách đo gồm cả hai đầu ống và các điểm bị ảnh hưởng.",
        "The lead assigns the approved revision. Checks cover both pipe ends and affected points.",
      );
    if (step === "alert")
      return t(
        "Điểm nghi rò vượt ngưỡng. Kỹ sư cần xác minh vị trí trước khi lập phiếu.",
        "The alarm threshold was crossed. Verify the location before creating a case.",
      );
    if (event)
      return step === "closed"
        ? t(
            "Trưởng ca đã đối chiếu nhật ký và chốt hồ sơ. Hai lần đo được lưu riêng.",
            "The lead reviewed the log and closed the case. Both readings remain available.",
          )
        : event.supplied && event.pressure_m >= c.work.required_m
          ? t(
              "Điểm đo đạt. Trưởng ca kiểm tra các điểm còn lại và nhật ký trước khi chốt.",
              "This point passed. Review all points and the log before closure.",
            )
          : t(
              "Điểm này chưa đạt ngưỡng. Giao người xử lý và đo lại trước khi chốt.",
              "Below the threshold. Assign a follow-up and measure again.",
            );
    if (rejected)
      return (
        (path.slice(-4).join("/") === "n162/p84/n159/p123"
          ? t(
              "Thử mở p84 khi đầu p123 phía n159 còn mở. ",
              "Try opening p84 with the n159 end of p123 open. ",
            )
          : "") +
        t(
          "Nước có thể đi ngược vào ống. Loại trước mô phỏng. Đường còn cấp đi qua " + path.slice(-5).join(" → "),
          "A supply path still reaches the repair. This configuration fails the isolation check.",
        )
      );
    if (!frame) return "…";
    if (step === "before" && c.alert)
      return t(
        "Đội hiện trường đã xác minh " +
          c.pipe_id +
          ". Hai nửa ống có thể có lưu lượng khác nhau tại chỗ rò.",
        "Field verification identified " +
          c.pipe_id +
          ". Flow may differ on either side of the leak.",
      );
    if (step === "after")
      return t(
        "Kiểm tra lại bằng số đo tại hiện trường. Dự báo đủ nước vẫn cần đối chiếu trước khi chốt.",
        "Check field readings against the forecast before closing.",
      );
    if (reference && node === "n159") {
      if (step === "before")
        return t(
          "Hai nhánh dự phòng p84 và p570 đang đóng. Nước tới n159 qua p123.",
          "Both standby lines are closed. Water reaches n159 via p123.",
        );
      if (step === "during")
        return t(
          "Đóng một van phía n155 đã tách đoạn sửa khỏi nguồn. n159 cũng mất đường cấp duy nhất.",
          "Closing one valve at n155 isolates the repair, but n159 loses its only supply.",
        );
      return t(
        "Mở p84 để cấp cho n159. Đóng thêm van phía n159 để nước không quay vào p123.",
        "Opening p84 supplies n159. Closing the valve at n159 also prevents backfeed into p123.",
      );
    }
    if (standard)
      return t(
        "Các nhánh dự phòng đã mở sẵn. Xem hướng dòng tại từng mốc và kiểm tra áp lực ở n159.",
        "The connections start open. Check flow directions and pressure at n159.",
      );
    if (leak && step === "during")
      return t(
        "Đếm theo điểm có nhu cầu. Điểm chỉ đo được theo dõi riêng. Trưởng ca cần rà soát vùng ảnh hưởng.",
        "Review the affected demand points separately from monitoring points.",
      );
    return node + " · " + (names[frame.nodes[node]?.status] || names.unknown);
  };
  const move = (i) => {
    if (steps[i]?.[3]?.asset) pick(steps[i][3].asset);
    go(i);
    ask(false);
  };
  const jump = (f) => {
    if (c.pipe_id === "p123" && ["cost", "route"].includes(f.id)) pick("n159");
    const source =
      f.source === "during" && (f.plan_id || option.plan_id) === b?.plan_id ? "better" : f.source;
    const target = steps.findIndex(([key, , , e]) =>
      f.event_id ? e?.event_id === f.event_id : key === source,
    );
    if (target !== -1) move(target);
    ask(true);
  };
  const cameraState = React.useRef(null);
  const area = useMemo(
    () =>
      compare ? [...new Set([...a.isolation.disconnected, ...b.isolation.disconnected])] : null,
    [compare, a, b],
  );
  const props = {
    record: c,
    node,
    pick,
    t,
    mode,
    paused,
    fallback,
    rejected,
    area,
    cameraState: compare ? cameraState : null,
  };
  const supported = ["p123", "p257"].includes(c.pipe_id);
  useEffect(() => {
    if (!node && primary.geo) pick(primary.geo.links.find((l) => l.id === c.pipe_id)?.target || "");
  }, [node, primary.geo, c.pipe_id]);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <section className={`mh-guide ${paused ? "mh-paused" : ""} ${wide ? "mh-wide" : ""}`}>
      <div className="mh-bar">
        <span>
          {role} · {source}
        </span>
        {step !== "alert" && step !== "dispatch" && !event && (
          <>
            {(supported ? ["2d", "3d", "network"] : ["network"]).map((m) => (
              <button
                key={m}
                disabled={m === "3d" && (lost || !!rejected)}
                aria-pressed={
                  (supported ? (rejected && mode === "3d" ? "2d" : mode) : "network") === m
                }
                onClick={() => setMode(m)}
              >
                {m === "network" ? t("Toàn mạng", "Network") : m.toUpperCase()}
              </button>
            ))}
            <button
              onClick={() => pause(!paused)}
              aria-label={
                paused ? t("Chạy hiệu ứng", "Animate") : t("Dừng hiệu ứng", "Pause motion")
              }
            >
              {paused ? <Play /> : <Pause />}
            </button>
          </>
        )}
        <button
          onClick={() => expand(!wide)}
          aria-label={t("Chế độ trình chiếu", "Presentation mode")}
        >
          {wide ? <Minimize /> : <Maximize />}
        </button>
      </div>
      {lost && (
        <small>{t("WebGL không khả dụng, đang dùng 2D.", "WebGL unavailable. Using 2D.")}</small>
      )}
      <div className="mh-steps">
        {steps.map((s, i) => (
          <button key={i} aria-current={i === index ? "step" : undefined} onClick={() => move(i)}>
            {s[1]}
          </button>
        ))}
      </div>
      <div className="mh-grid">
        <div className={compare ? "mh-pair" : "mh-single"}>
          {step === "alert" ? (
            <div className="mh-alarm">
              <p>{stamp(c, seconds)} · L-Town</p>
              <strong>{t("Nghi rò", "Possible leak")}</strong>
              <AlarmSignal record={c} t={t} />
              <p>
                {c.alert.score.toFixed(3)} / {t("ngưỡng", "threshold")}{" "}
                {c.alert.threshold.toFixed(3)}
              </p>
            </div>
          ) : step === "dispatch" ? (
            <DispatchProof record={c} t={t} />
          ) : event ? (
            <Measurement record={c} event={event} t={t} />
          ) : compare ? (
            <>
              <Diagram {...props} option={a} snapshot={left} tag="A" />
              <Diagram {...props} option={b} snapshot={right} tag="B" />
            </>
          ) : (
            <Diagram
              {...props}
              option={option}
              snapshot={primary}
              tag={
                rejected
                  ? t("Bị loại", "Excluded")
                  : b && option === a
                    ? "A"
                    : option === b
                      ? "B"
                      : c.pipe_id
              }
            />
          )}
        </div>
        <div className="mh-why" aria-live="polite">
          <h2>{title}</h2>
          <p>{fact()}</p>
          {compare && options.length > 2 && (
            <div className="mh-pins">
              {[
                [a, "a"],
                [b, "b"],
              ].map(([item, id]) => (
                <label key={id}>
                  {id.toUpperCase()}
                  <select
                    value={item.plan_id}
                    onChange={(e) => {
                      pin({ a: a.plan_id, b: b.plan_id, [id]: e.target.value });
                      ask(false);
                    }}
                  >
                    {options.map((o) => (
                      <option
                        key={o.plan_id}
                        disabled={o !== item && (o === a || o === b)}
                        value={o.plan_id}
                      >
                        {o.open_links.join(" + ") || t("Không mở nhánh", "No bypass")} ·{" "}
                        {o.score[3]} {t("thao tác", "actions")}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {rejected ? (
            <b>{path.slice(-6).join(" → ")}</b>
          ) : compare &&
            left.summary &&
            right.summary &&
            left.frame.nodes[node] &&
            right.frame.nodes[node] &&
            !left.summary.warnings.length &&
            !right.summary.warnings.length ? (
            <strong>
              {supplyMinutes(left.summary, node)} → {supplyMinutes(right.summary, node)}{" "}
              {t("phút", "min")}
            </strong>
          ) : (
            !event &&
            step !== "alert" &&
            frame && (
              <b>
                {frame.counts.ok || 0} {t("đủ nước", "supplied")} · {frame.counts.out || 0}{" "}
                {t("mất nước", "out")}
              </b>
            )
          )}
          {step !== "alert" && (
            <button onClick={() => ask(!question)} aria-expanded={question}>
              {t("Xem căn cứ", "Show evidence")}
            </button>
          )}
          {step !== "alert" && frame && (
            <AskCase
              key={[index, node, a.plan_id, b?.plan_id, c.revision, t("vi", "en")].join("-")}
              pair={b ? [a.plan_id, b.plan_id] : undefined}
              reference={reference}
              record={c}
              {...{ option, node, seconds, event, t, jump }}
            />
          )}
          {question && (
            <div className="mh-evidence">
              {caseCode(c)} · v{c.revision} · {c.versions.inp_hash.slice(0, 8)}
              {event ? (
                <p>
                  {event.asset} · {event.note}
                </p>
              ) : rejected ? (
                <p>{path.join(" → ")}</p>
              ) : (
                (compare ? [a, b] : [option]).map((o) => (
                  <p key={o.plan_id}>
                    {o.isolation.actions
                      .map((v) => (v.status === "OPEN" ? "+" : "−") + v.valve_id)
                      .join(" · ")}
                  </p>
                ))
              )}
            </div>
          )}
          {engineer &&
            !locked &&
            c.state === "simulated" &&
            step === "better" &&
            b.plan_id !== c.plan_id && (
              <button
                disabled={!!busy}
                onClick={() =>
                  run(async () =>
                    open(
                      await send("cases/" + c.id + "/choice", {
                        revision: c.revision,
                        plan_id: b.plan_id,
                      }),
                    ),
                  )
                }
              >
                {t("Dùng phương án này", "Use this plan")}
              </button>
            )}
        </div>
      </div>
      <div className="mh-bottom">
        <button disabled={!index} onClick={() => move(index - 1)}>
          <ChevronLeft />
          {t("Trước", "Back")}
        </button>
        <small>
          {step === "alert"
            ? t("Chờ xác minh vị trí", "Awaiting verification")
            : event
              ? t("Số đo do người diễn tập nhập", "Rehearsal readings")
              : t(
                  "Van giả định · Xanh lá mở, đỏ đóng · Mũi tên chỉ chiều nước",
                  "Virtual valves · Green open, red closed · Arrows indicate flow",
                )}
        </small>
        <button className="primary" onClick={() => move((index + 1) % steps.length)}>
          {index === steps.length - 1 ? t("Xem lại", "Restart") : t("Tiếp", "Next")}
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
