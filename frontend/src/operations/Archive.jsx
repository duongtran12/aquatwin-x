import { stamp } from "./time.js";
import React, { useState } from "react";
import { labels, caseCode, clock } from "./common";
import { request } from "../api/client";
import { download } from "./Handover";
import Insights from "./Insights";

export function Archive({ items, open, t, Records }) {
  const [summary,toggle]=useState(false);
  const [query, filter] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const names = labels(t);
  const rows = items.filter((c) => {
    const origin = c.alert ? "AI" : c.type === "maintenance" ? "maintenance" : "manual";
    const text = [
      caseCode(c),
      c.id,
      c.pipe_id,
      stamp(c, c.planned_start),
      stamp(c, c.planned_end),
      c.created_at,
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!status || status === c.state) &&
      (!source || source === origin) &&
      text.includes(query.toLowerCase().trim())
    );
  });
  const tabs=<div className="row wrap">
    <button aria-pressed={!summary} onClick={()=>toggle(false)}>{t("Danh sách ca","Case list")}</button>
    <button aria-pressed={summary} onClick={()=>toggle(true)}>{t("Tổng kết","Summary")}</button>
  </div>;
  if(summary)return <>{tabs}<Insights t={t}/></>;
  return (
    <>
      {tabs}
      <div className="row wrap panel block">
        <label>
          {t("Mã ca, ống hoặc giờ", "Case, pipe or time")}
          <input
            type="search"
            placeholder={t("Ví dụ p257…", "e.g. p257…")}
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        <label>
          {t("Nguồn", "Source")}
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">{t("Tất cả", "All")}</option>
            <option>AI</option>
            <option value="maintenance">{names.maintenance}</option>
            <option value="manual">{t("Thủ công", "Manual")}</option>
          </select>
        </label>
        <label>
          {t("Trạng thái", "Status")}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t("Tất cả", "All")}</option>
            {[...new Set(items.map((c) => c.state))].map((id) => (
              <option key={id} value={id}>
                {names[id] || id}
              </option>
            ))}
          </select>
        </label>
        {(query || status || source) && (
          <button
            onClick={() => {
              filter("");
              setStatus("");
              setSource("");
            }}
          >
            {t("Xóa bộ lọc", "Clear filters")}
          </button>
        )}
      </div>
      {rows.length ? (
        <Records title={t("Hồ sơ", "Cases") + " (" + rows.length + ")"} items={rows} open={open} t={t} />
      ) : (
        <p role="status">{t("Không có hồ sơ phù hợp", "No matching cases")}</p>
      )}
    </>
  );
}
export function Exports({ record: c, run, t }) {
  const url = "/api/cases/" + c.id + "/report?revision=" + c.revision;
  const [history, show] = useState([]);
  async function exportFile(type) {
    if (type !== "pdf") return download(url + "&format=" + type, caseCode(c) + "." + type);
    const { pdf } = await import("./report");
    pdf(await request(url));
  }
  return (
    <section id="exports" tabIndex="-1" className="panel block">
      <div className="row wrap">
        <button
          onClick={() => run(async () => show(history.length ? [] : (await request(url)).history))}
        >
          {t("Lịch sử phiên bản", "Revision history")}
        </button>
        {["csv", "xlsx", "json"].map((type) => (
          <button key={type} onClick={() => run(() => exportFile(type))}>
            {type.toUpperCase()}
          </button>
        ))}
      </div>
      {history.map((h) => (
        <div className="line" key={h.revision}>
          v{h.revision} · {labels(t)[h.state]} · {h.actor} · {h.updated_at} <small>{h.plan_id}</small>
        </div>
      ))}
    </section>
  );
}
