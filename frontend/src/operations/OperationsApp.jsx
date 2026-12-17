import PointJob from "./PointJob";
import React, { useState, useEffect } from "react";
import {
  Bell,
  Map,
  House,
  ClipboardList,
  History,
  FlaskConical,
  Check,
  ChevronRight,
  ArrowRight,
  MapPin,
  LoaderCircle,
  Presentation,
} from "lucide-react";
import { languages, translate } from "../i18n";
import { request, getNetwork } from "../api/client";
import { Overview } from "./Overview";
import WorkCase from "./WorkCase";
import WorkQueue, { Emergency } from "./WorkQueue";
import { stamp } from "./time";
import { labels, draft, formData, caseCode, clock } from "./common";
import Ticket from "./Ticket";
import { Archive } from "./Archive";
import { Role, SignOut } from "./Access";
import Survey from "./Survey";
import { Investigation } from "./Investigation";
import Replay from "./Replay";
import { Examples } from "./Guide";
import {Live,Tools} from "./Pilot";
import Inbox from "./Inbox";

function Records({ items, t, open, title }) {
  const names = labels(t);
  return (
    <section className="panel">
      <h2>
        <History />
        {title || t("Hồ sơ gần đây", "Recent cases")}
      </h2>
      {!items.length && (
        <p className="block">
          {t(
            "Chưa có phiếu. Chọn một trong hai cách bắt đầu.",
            "No cases yet. Choose a starting point.",
          )}
        </p>
      )}
      {items.map((c) => (
        <button className="record" key={c.id} onClick={() => open(c)}>
          <strong>{caseCode(c)}</strong>
          <span>
            {names[c.type]} · {c.pipe_id}
          </span>
          <span>
            {stamp(c, c.planned_start)} – {stamp(c, c.planned_end)}
          </span>
          <span className={"pill " + c.state}>{names[c.state]}</span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}

export default function OperationsApp() {
  const role = React.useContext(Role);
  const engineer = ["local", "engineer"].includes(role);
  const [lang, language] = useState(() => localStorage.getItem("aquatwin_language") || "vi");
  const t = (vi, en) => (lang === "vi" ? vi : en || translate(lang, vi));
  const requested = new URLSearchParams(location.search);
  const newTicket = engineer && requested.get("page") === "ticket";
  const [urgent, setUrgent] = useState(false),
    [refresh, update] = useState(0);
  const [page, route] = useState(
      requested.has("point") ? "point" : requested.has("survey") ? "survey" : requested.has("investigation") ? "investigation" : requested.get("page") === "guide" ? "guide" : requested.get("page") === "map"
        ? "map"
        : requested.get("page") === "history"
          ? "history"
          : engineer && (requested.has("alert") || requested.get("page") === "alerts")
            ? "alerts"
            : newTicket
              ? "ticket"
              : "home",
    ),
    [items, list] = useState([]),
    [geo, network] = useState(null);
  const [record, select] = useState(null),
    [initial, fill] = useState(() =>
      newTicket
        ? {
            ...draft(history.state?.kind === "leak" ? "leak" : "maintenance"),
            pipe_id: history.state?.pipe || "",
          }
        : null,
    ),
    [editing, edit] = useState(false);
  const [error, fail] = useState(""),
    [conflict, setConflict] = useState(null),
    [busy, wait] = useState(""),
    [reload, retry] = useState(0);
  const names = labels(t);
  function point(id){
    if(nav("point")===false)return;
    window.history.replaceState(null,"","?point="+encodeURIComponent(id));
    update(n=>n+1);
  }
  function survey(id) {
    if (nav("survey")===false) return;
    window.history.replaceState(null,"","?survey="+encodeURIComponent(id));
    update(n=>n+1);
  }
  function go(id) {
    if (page !== "investigation" && nav("investigation") === false) return;
    window.history.replaceState(null, "", "?investigation=" + encodeURIComponent(id));
    update(n => n + 1);
  }
  function nav(target, c = null, alertId = null) {
    if (
      !c &&
      document.querySelector("[data-dirty=true]") &&
      !window.confirm(t("Rời phiếu và bỏ thay đổi chưa lưu?", "Leave and discard unsaved changes?"))
    )
      return false;
    setConflict(null);
    route(target);
    fail("");
    select(c);
    edit(false);
    const path =
      location.pathname +
      (alertId ? "?alert=" + alertId : c ? "?case=" + c.id : target === "home" ? "" : "?page=" + target);
    if (location.pathname + location.search !== path)
      window.history[location.search === "?page=ticket" && c ? "replaceState" : "pushState"](
        null,
        "",
        path,
      );
    if (record?.work && c?.work && record.id === c.id && c.state !== "closed") {
      requestAnimationFrame(() => {
        const field = document.getElementById("field");
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: "start" });
      });
      return;
    }
    requestAnimationFrame(() => document.querySelector("h1")?.focus({ preventScroll: true }));
    window.scrollTo(0, 0);
  }
  function open(c) {
    list((old) => [c, ...old.filter((x) => x.id !== c.id)]);
    fill(formData(c));
    nav("ticket", c);
  }
  function start(type, pipe_id = "") {
    if (nav("ticket") !== false) {
      history.replaceState({ kind: type, pipe: pipe_id }, "", "?page=ticket");
      fill({ ...draft(type), pipe_id });
    }
  }
  async function run(fn, simulation = false) {
    setConflict(null);
    fail("");
    wait(simulation ? "wntr" : "save");
    try {
      await fn();
    } catch (e) {
      if (e.status === 409 && record) {
        const fresh = await request("/api/cases/" + record.id).catch(() => null);
        if (fresh && fresh.revision !== record.revision) setConflict(fresh);
      }
      fail(
        e.message === "Case, network or valves changed. Reload before continuing."
          ? t("Hồ sơ, mạng hoặc van đã thay đổi. Hãy đối chiếu bản mới trước khi tiếp tục.", e.message)
          : e.message,
      );
      requestAnimationFrame(() =>
        document.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" }),
      );
    } finally {
      wait("");
    }
  }
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("aquatwin_language", lang);
  }, [lang]);
  useEffect(() => {
    let alive = true;
    const qr = new URLSearchParams(location.search).get("document");
    const id = new URLSearchParams(location.search).get("case");
    wait("load");
    fail("");
    Promise.all([
      getNetwork("l-town-24h").catch((err) => {
        if (!id) throw err;
        return { elements: null };
      }),
      qr ? request("/api/documents/"+encodeURIComponent(qr)+"?metadata=true").then(d=>{
        if(role==="viewer" && d.kind==="TB"){
          location.replace("/api/documents/"+encodeURIComponent(qr));
          return null;
        }
        return request("/api/cases/"+d.case_id);
      }):id ? request("/api/cases/" + encodeURIComponent(id)) : null,
    ])
      .then(([net, c]) => {
        if (alive) {
          network(net.elements);

          if (c){open(c); if(qr)history.replaceState({document:qr},"","?document="+encodeURIComponent(qr))}
        }
      })
      .catch((err) => {
        if (alive) fail(err.message);
      })
      .finally(() => {
        if (alive) wait("");
      });
    return () => {
      alive = false;
    };
  }, [reload]);
  useEffect(() => {
    if (!["map", "history"].includes(page)) return;
    const ctrl = new AbortController();
    request("/api/cases", { signal: ctrl.signal })
      .then((rows) => {
        if (!ctrl.signal.aborted) list(rows);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [page]);
  useEffect(() => {
    const back = () => {
      if (location.pathname + location.search === currentPath && !location.search.includes("alert="))
        return;
      location.reload();
    };
    const currentPath = location.pathname + location.search;
    const unload = (e) => {
      if (document.querySelector("[data-dirty=true]")) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("popstate", back);
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("beforeunload", unload);
    };
  }, [page, record]);
  const modes = {
    home: t("Việc trong ca", "Shift work"),
    map: t("Bản đồ", "Map"),
    point:t("Đo lại","Recheck"),
    survey: t("Khảo sát hiện trường","Field survey"),
    investigation: t("Xác minh nghi rò", "Leak investigation"),
    alerts: t("Cảnh báo", "Alerts"),
    ticket: t("Phiếu công việc", "Work case"),
    history: t("Hồ sơ", "Cases"),
    guide: t("Minh họa", "Walkthrough"),
  };
  const current = page === "ticket";
  const title = record
    ? caseCode(record) + " · " + names[record.type] + " " + record.pipe_id
    : current
      ? initial.type === "maintenance"
        ? t("Lập phiếu bảo trì", "Schedule maintenance")
        : t("Ghi nhận rò đã xác minh", "Verified leak")
      : page === "home"
        ? modes.home
        : modes[page];
  const stage =
    page === "alerts"
      ? 0
      : editing
        ? 1
        : record?.work
          ? 5
          : record?.state === "pending"
            ? 4
            : record?.plan_id
              ? 3
              : record?.isolation
                ? 2
                : 1;
  const manual = (
    <button onClick={() => start("leak")} disabled={!!busy}>
      {t("Đã xác minh rò · Lập phiếu", "Verified leak · Create case")}
      <ArrowRight />
    </button>
  );
  return (
    <div className="ops">
      <a href="#workspace" className="skip">
        {t("Đến nội dung", "Skip to content")}
      </a>
      <aside>
        <div className="brand">
          <svg width="32" height="40" viewBox="0 0 32 40">
            <defs>
              <linearGradient id="water" x2="1" y2="1">
                <stop stopColor="#cbf4ff" />
                <stop offset="1" stopColor="#0ab7f7" />
              </linearGradient>
            </defs>
            <path
              d="M16 0 Q2 18 2 24 A14 14 0 0 0 30 24 Q30 18 16 0 M16 17 Q10 24 10 26 A6 6 0 0 0 22 26 Q22 24 16 17"
              fillRule="evenodd"
              fill="url(#water)"
            />
          </svg>
          <div>
            AquaTwin-X<small>{t("Vận hành mạng cấp nước", "Water operations")}</small>
          </div>
        </div>
        <nav>
          {[
            [House, "home"],
            [Presentation, "guide"],
            [Map, "map"],
            [Bell, "alerts"],
            [ClipboardList, "ticket"],
            [History, "history"],
          ].map(([Icon, key]) =>
            !engineer && ["ticket", "alerts"].includes(key) ? null : (
              <button
                disabled={!!busy}
                key={key}
                aria-current={key === page ? "page" : undefined}
                onClick={() =>
                  key === "ticket"
                    ? current
                      ? document.querySelector("h1")?.focus()
                      : start("maintenance")
                    : nav(key)
                }
              >
                <Icon />
                {modes[key]}
              </button>
            ),
          )}
            {engineer && import.meta.env.VITE_INVITE_PILOT !== "1" && (
            <a href="?tools">
              <FlaskConical />
              {t("Công cụ", "Tools")}
            </a>
          )}
        </nav>
      </aside>
      <main id="workspace" tabIndex="-1">
        <header>
          <div className="head">
            <div>
              <h1 tabIndex="-1">{title}</h1>
              <span>
                <MapPin /> L-Town · {t("Dữ liệu mô phỏng", "Simulated data")}
                {" · " + t("Van giả định", "Virtual valves")}
                {record?.versions?.inp_hash && " · " + record.versions.inp_hash.slice(0, 8)}
                {record && " · " + names[record.state] + " · v" + record.revision}
              </span>
            </div>
            <select
              aria-label="Language / Ngôn ngữ"
              value={lang}
              onChange={(e) => language(e.target.value)}
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            {engineer && (
              <button className="urgent-open" onClick={() => setUrgent(true)}>
                {t("Tin khẩn", "Emergency")}
              </button>
            )}
            <Live record={record} t={t} refresh={update}/><Tools t={t} record={record}/>
            <Inbox {...{t,role,open,survey,point}} revision={record?.revision}/>
            <SignOut t={t} />
          </div>
          {((current && !record?.plan_id) || page === "alerts") && (
            <div className="stages">
              {[
                modes.alerts,
                t("Lập phiếu", "Case"),
                t("Cô lập", "Isolation"),
                t("Tác động", "Impact"),
                t("Duyệt", "Review"),
                t("Tái cấp", "Restore"),
              ].map((s, i) =>
                i === 0 && current && !record?.alert ? null : (
                  <React.Fragment key={i}>
                    <span
                      aria-current={stage === i ? "step" : undefined}
                      className={stage > i ? "done" : ""}
                    >
                      <b>
                        {stage > i || record?.state === "closed" ? (
                          <Check />
                        ) : (
                          i + (current && !record?.alert ? 0 : 1)
                        )}
                      </b>
                      {s}
                    </span>
                    {i < 5 && <ArrowRight />}
                  </React.Fragment>
                ),
              )}
            </div>
          )}
        </header>
        {urgent && (
          <Emergency
            t={t}
            onClose={() => {
              setUrgent(false);
              update((n) => n + 1);
            }}
          />
        )}
        <div className="content stack">
          {error && (
            <div role="alert">
              {t("Chưa hoàn thành", "Could not complete")} · {error}
              {conflict && (
                <div>
                  <p>
                    {t("Đang xem", "Viewing")} v{record.revision} · {record.pipe_id} ·{" "}
                    {names[record.state]} → {t("Bản đã lưu", "Saved")} v{conflict.revision} ·{" "}
                    {conflict.pipe_id} · {names[conflict.state]}
                  </p>
                  <button
                    onClick={() => {
                      if (
                        !document.querySelector("[data-dirty=true]") ||
                        window.confirm(
                          t(
                            "Bỏ sửa đổi trên màn hình để tải bản mới?",
                            "Discard unsaved changes to open the latest version?",
                          ),
                        )
                      )
                        open(conflict);
                    }}
                  >
                    {t("Mở bản mới", "Open newer version")}
                  </button>
                </div>
              )}
              <button
                onClick={() => {
                  if (!geo) retry(reload + 1);
                  else fail("");
                }}
              >
                {geo ? t("Đóng", "Dismiss") : t("Thử lại", "Retry")}
              </button>
            </div>
          )}
          {busy && (
            <div className="note" role="status">
              <LoaderCircle />
              {busy === "wntr"
                ? t("Đang mô phỏng WNTR. Hồ sơ đã được lưu.", "Running WNTR. Case saved.")
                : t("Đang tải…", "Loading…")}
            </div>
          )}
          {!geo && !busy && !error && page !== "home" && page !== "history" && (
            <div role="alert">
              {t(
                "Mạng hiện tại chưa tải được. Có thể tra cứu hồ sơ đã lưu.",
                "Network unavailable. Saved cases remain accessible.",
              )}
              <button onClick={() => retry(reload + 1)}>{t("Thử lại", "Retry")}</button>
            </div>
          )}
          {page === "home" && !requested.has("case") && (
            <WorkQueue
              {...{ role, t, start, open, run, refresh }}
              go={go} survey={survey} point={point}
              alerts={(id) => nav("alerts", null, id)}
            />
          )}
          {geo && page === "map" && (
            <Overview {...{ geo, items, open, start, role, t, Records }} alerts={() => nav("alerts")} />
          )}
          {page === "history" && <Archive {...{ items, open, t, Records }} />}
          {page === "guide" && <Examples t={t} copy={engineer ? c => {
            if (nav("ticket") === false) return;
            fill({...formData(c),request_id:crypto.randomUUID()});
          } : null} />}
          {page==="point"&& <PointJob key={requested.get("point")} id={requested.get("point")} {...{t,role,run,busy}}/>}
          {page==="survey" && <Survey key={requested.get("survey")} id={requested.get("survey")} {...{t,geo}}/>}
          {page==="investigation" && <Investigation key={requested.get("investigation")} id={requested.get("investigation")} {...{go,t,role,geo,open,run,busy}}/>}
          {engineer && page === "alerts" && (
            <Replay {...{ go, t, open, manual, geo }} resume={location.search.includes("alert=")} />
          )}
          {current &&
            (record && !editing ? (
              <WorkCase
                key={record.id + "-" + record.revision}
                {...{ record, role, engineer, geo, t, run, open, busy, edit, initial, editing }}
                back={() => nav("home")}
              />
            ) : !geo ? (
              <p>{t("Không tải được mạng", "Network unavailable")}</p>
            ) : !engineer ? (
              <p>{t("Đang chờ kỹ sư lập phương án", "Awaiting engineer")}</p>
            ) : (
              <Ticket
                key={initial.request_id + "-" + record?.revision + editing}
                {...{ geo, record, initial, t, run, open, editing, busy: !!busy }}
                edit={() => edit(true)}
              />
            ))}
        </div>
      </main>
    </div>
  );
}
