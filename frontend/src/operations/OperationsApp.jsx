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
  Wrench,
  RadioTower,
  Activity,
  Network,
  MapPin,
  LoaderCircle,
} from "lucide-react";
import { languages, translate } from "../i18n";
import { request, getNetwork } from "../api/client";
import NetworkDiagram from "./NetworkDiagram";
import { labels, draft, formData, caseCode, clock } from "./common";
import Ticket from "./Ticket";
import Impact from "./Impact";
import Replay from "./Replay";

function Records({ items, t, open }) {
  const names = labels(t);
  return (
    <section className="panel">
      <h2>
        <History />
        {t("Hồ sơ gần đây", "Recent cases")}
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
          <span className="pill">{names[c.state]}</span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}

export default function OperationsApp() {
  const [lang, language] = useState(() => localStorage.getItem("aquatwin_language") || "vi");
  const t = (vi, en) => (lang === "vi" ? vi : en || translate(lang, vi));
  const [page, route] = useState(location.search.includes("alert=") ? "alerts" : "home"),
    [items, list] = useState([]),
    [geo, network] = useState(null);
  const [record, select] = useState(null),
    [initial, fill] = useState(null),
    [editing, edit] = useState(false);
  const [error, fail] = useState(""),
    [busy, wait] = useState(""),
    [reload, retry] = useState(0);
  const names = labels(t);
  function nav(target, c = null) {
    route(target);
    fail("");
    select(c);
    edit(false);
    window.history.replaceState(null, "", location.pathname + (c ? "?case=" + c.id : ""));
    window.scrollTo(0, 0);
  }
  function open(c) {
    list((old) => [c, ...old.filter((x) => x.id !== c.id)]);
    fill(formData(c));
    nav("ticket", c);
  }
  function start(type, pipe_id = "") {
    fill({ ...draft(type), pipe_id });
    nav("ticket");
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
      getNetwork("l-town-24h"),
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
  const stage = page === "alerts" ? 0 : editing ? 1 : record?.plan_id ? 3 : record?.isolation ? 2 : 1;
  const manual = (
    <button onClick={() => start("leak")} disabled={!!busy}>
      {t("Đã xác minh rò · Lập phiếu", "Verified leak · Create case")}
      <ArrowRight />
    </button>
  );
  return (
    <div className="ops">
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
          ].map(([Icon, key]) => (
            <button
              disabled={!!busy}
              key={key}
              aria-current={key === page ? "page" : undefined}
              onClick={() => (key === "ticket" ? !current && start("maintenance") : nav(key))}
            >
              <Icon />
              {modes[key]}
            </button>
          ))}
          <a href="?tools">
            <FlaskConical />
            {t("Công cụ", "Tools")}
          </a>
        </nav>
        <div className="aside-end">
          <Network /> L-Town
          <br />
          WNTR · EPANET<small>{t("Van giả định", "Virtual valves")}</small>
        </div>
      </aside>
      <main>
        <header>
          <div className="head">
            <div>
              <h1>{title}</h1>
              <span>
                <MapPin /> L-Town · {t("Dữ liệu mô phỏng", "Simulated data")}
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
          </div>
          {(current || page === "alerts") && (
            <div className="stages">
              {[
                modes.alerts,
                t("Lập phiếu", "Case"),
                t("Cô lập", "Isolation"),
                t("Tác động", "Impact"),
              ].map((s, i) =>
                i === 0 && current && !record?.alert ? null : (
                  <React.Fragment key={i}>
                    <span
                      aria-current={stage === i ? "step" : undefined}
                      className={stage > i ? "done" : ""}
                    >
                      <b>{stage > i ? <Check /> : i + (current && !record?.alert ? 0 : 1)}</b>
                      {s}
                    </span>
                    {i < 3 && <ArrowRight />}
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
          {geo && page === "home" && (
            <>
              <div className="starters">
                <button onClick={() => nav("alerts")}>
                  <RadioTower />
                  <div>
                    <b>{t("Kiểm tra nghi rò", "Investigate a possible leak")}</b>
                    {t(
                      "Phát dữ liệu cảm biến và xác minh cảnh báo",
                      "Replay readings and verify alerts",
                    )}
                  </div>
                  <ChevronRight />
                </button>
                <button onClick={() => start("maintenance")}>
                  <Wrench />
                  <div>
                    <b>{t("Lên lịch bảo trì", "Schedule maintenance")}</b>
                    {t(
                      "Chọn ống, thử đóng van và xem nơi thiếu nước",
                      "Pick a pipe and check service impact",
                    )}
                  </div>
                  <ChevronRight />
                </button>
              </div>
              <div className="cols home">
                <NetworkDiagram t={t} geo={geo} onPipe={(id) => start("maintenance", id)} />
                <div className="stack">
                  <section className="panel">
                    <h2>
                      <Activity />
                      {t("Mạng đang xét", "Active network")}
                    </h2>
                    <div className="stats">
                      {[
                        ["junction", t("Nút", "Nodes")],
                        ["pipe", t("Ống", "Pipes")],
                        ["reservoir", t("Hồ", "Reservoirs")],
                      ].map(([type, l]) => (
                        <div key={type}>
                          {l}
                          <strong>
                            {
                              (type === "pipe" ? geo.links : geo.nodes).filter((v) => v.type === type)
                                .length
                            }
                          </strong>
                        </div>
                      ))}
                    </div>
                    <p className="block">
                      {t(
                        "Chọn ống trên sơ đồ để lập phiếu. Xem nơi có thể mất nước, nước yếu và thời gian bị ảnh hưởng trước khi sửa.",
                        "Pick a pipe to check where and how long supply may be affected.",
                      )}
                    </p>
                  </section>
                  {manual}
                </div>
              </div>
              <Records items={items.slice(0, 4)} open={open} t={t} />
            </>
          )}
          {page === "history" && <Records items={items} open={open} t={t} />}
          {geo && page === "alerts" && (
            <Replay {...{ geo, t, open, manual }} resume={location.search.includes("alert=")} />
          )}
          {current &&
            (record?.plan_id && !editing ? (
              <Impact key={record.plan_id} record={record} edit={() => edit(true)} t={t} />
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
