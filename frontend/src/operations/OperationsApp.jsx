import React, { useState, useEffect } from "react";
import {
  Bell,
  House,
  ClipboardList,
  History,
  FlaskConical,
  Check,
  ChevronRight,
  ArrowRight,
  MapPin,
  LoaderCircle,
} from "lucide-react";
import { languages, translate } from "../i18n";
import { request, getNetwork } from "../api/client";
import { Overview, NextStep } from "./Overview";
import { labels, draft, formData, caseCode, clock } from "./common";
import Ticket from "./Ticket";
import Impact from "./Impact";
import Comparison from "./Comparison";
import Handover from "./Handover";
import { Field } from "./Field";
import { Archive, Exports } from "./Archive";
import { Role, SignOut } from "./Access";
import Replay from "./Replay";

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
            {clock(c.planned_start)} – {clock(c.planned_end)}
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
  const [page, route] = useState(
      requested.get("page") === "history"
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
    [busy, wait] = useState(""),
    [reload, retry] = useState(0);
  const names = labels(t);
  function nav(target, c = null) {
    if (
      !c &&
      document.querySelector("[data-dirty=true]") &&
      !window.confirm(t("Rời phiếu và bỏ thay đổi chưa lưu?", "Leave and discard unsaved changes?"))
    )
      return false;
    route(target);
    fail("");
    select(c);
    edit(false);
    const path = location.pathname + (c ? "?case=" + c.id : target === "home" ? "" : "?page=" + target);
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
    fail("");
    wait(simulation ? "wntr" : "save");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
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
    const id = new URLSearchParams(location.search).get("case");
    wait("load");
    fail("");
    Promise.all([
      getNetwork("l-town-24h").catch((err) => {
        if (!id) throw err;
        return { elements: null };
      }),
      request("/api/cases"),
      id ? request("/api/cases/" + encodeURIComponent(id)) : null,
    ])
      .then(([net, cases, c]) => {
        if (alive) {
          network(net.elements);
          list(cases);
          if (c) open(c);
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
    const back = () => {
      if (location.pathname + location.search === currentPath) return;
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
    home: t("Tổng quan", "Overview"),
    alerts: t("Cảnh báo", "Alerts"),
    ticket: t("Phiếu công việc", "Work case"),
    history: t("Hồ sơ", "Cases"),
  };
  const current = page === "ticket";
  const title = record
    ? caseCode(record) + " · " + names[record.type] + " " + record.pipe_id
    : current
      ? initial.type === "maintenance"
        ? t("Lập phiếu bảo trì", "Schedule maintenance")
        : t("Ghi nhận rò đã xác minh", "Verified leak")
      : page === "home"
        ? t("Tổng quan vận hành", "Operations overview")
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
          {engineer && (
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
            <SignOut t={t} />
          </div>
          {(current || page === "alerts") && (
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
        <div className="content stack">
          {error && (
            <div role="alert">
              {t("Chưa hoàn thành", "Could not complete")} · {error}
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
          {!geo && !busy && !error && page !== "history" && (
            <div role="alert">
              {t(
                "Mạng hiện tại chưa tải được. Có thể tra cứu hồ sơ đã lưu.",
                "Network unavailable. Saved cases remain accessible.",
              )}
              <button onClick={() => retry(reload + 1)}>{t("Thử lại", "Retry")}</button>
            </div>
          )}
          {geo && page === "home" && (
            <Overview {...{ geo, items, open, start, role, t, Records }} alerts={() => nav("alerts")} />
          )}
          {page === "history" && <Archive {...{ items, open, t, Records }} />}
          {geo && engineer && page === "alerts" && (
            <Replay {...{ geo, t, open, manual }} resume={location.search.includes("alert=")} />
          )}
          {current &&
            (record?.plan_id && !editing ? (
              <React.Fragment key={record.plan_id}>
                <NextStep c={record} role={role} t={t} editing={editing} />
                <Comparison {...{ record, t, run, open, busy, engineer }} />
                <Impact record={record} edit={engineer && geo ? () => edit(true) : null} t={t} />
                <Handover {...{ record, t, run, open, busy }} />
                {record.work && <Field key={record.revision} {...{ record, t, run, open, busy }} />}
                <Exports {...{ record, run, t }} />
              </React.Fragment>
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
