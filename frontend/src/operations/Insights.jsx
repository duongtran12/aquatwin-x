import React, { useEffect, useState } from "react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { request } from "../api/client";
import { labels, clock, caseCode } from "./common";
import Guide from "./Guide";

function csv(columns, rows) {
  const escape = (value) => {
    const v = String(value);
    return '"' + (/^[=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(
    ["\ufeff" + [columns, ...rows].map((row) => row.map(escape).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = "AquaTwin-X.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export default function Insights({ t }) {
  const [filters, setFilters] = useState({
    source: import.meta.env.VITE_INVITE_PILOT==="1"?"exercise":"example",
    kind: "",
    status: "",
    pipe: "",
    network: "l-town-24h",
    start: "",
    end: "",
  });
  const [items, setItems] = useState(null);
  const [error, fail] = useState("");
  const [focus, filter] = useState("");
  const [caseRow, inspect] = useState(null);
  const [selection, select] = useState(null);
  const [loading, wait] = useState(false);
  const names = labels(t);
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  useEffect(() => {
    const ctrl = new AbortController();
    fail("");
    setItems(null);
    filter("");
    inspect(null);
    select(null);
    request("/api/insights?" + params, { signal: ctrl.signal })
      .then((data) => {
        if (!ctrl.signal.aborted) setItems(data);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [params]);
  const bind = (key) => ({
    value: filters[key],
    onChange: (e) => setFilters({ ...filters, [key]: e.target.value }),
  });
  const days = new Map();
  const rows = items || [];
  const done = rows.filter((r) => r.state === "closed");
  const known = done.filter((r) => r.outage != null);
  const sum = (key) => done.reduce((n, r) => n + (r[key] ?? 0), 0);
  const failed = new Map();
  for (const r of done) {
    days.set(r.day, (days.get(r.day) || 0) + 1);
    for (const node of new Set(r.readings.filter((e) => !e.passed).map((e) => e.node)))
      failed.set(node, (failed.get(node) || 0) + 1);
  }
  const cards = [
    ["closed", t("Ca đã chốt", "Closed cases"), done.length, (r) => r.state === "closed"],
    [
      "out",
      t("Phút-nút mất cấp dự báo", "Forecast outage node-min"),
      known.length ? sum("outage") : "—",
      (r) => r.outage != null,
    ],
    [
      "pass",
      t("Đạt lần đo đầu", "First check passed"),
      sum("measured") ? sum("first_pass") + " / " + sum("measured") : "—",
      (r) => r.measured > 0,
    ],
    [
      "repeat",
      t("Điểm đo lại", "Rechecked points"),
      done.some((r) => r.measured != null) ? done.reduce((n, r) => n + r.retries.length, 0) : "—",
      (r) => r.retries.length > 0,
    ],
    [
      "open",
      t("Ca đang chờ", "Open cases"),
      rows.length - done.length,
      (r) => r.state !== "closed",
    ],
  ];
  const predicate = cards.find(([id]) => id === focus)?.[3];
  const visible = rows.filter((r) =>
    predicate
      ? predicate(r)
      : !focus || r.day === focus || r.readings.some((e) => !e.passed && e.node === focus),
  );
  const columns = [
    t("Mã ca", "Case"),
    t("Cập nhật", "Updated"),
    t("Ống", "Pipe"),
    t("Trạng thái", "State"),
    t("Phút-nút", "Node-min"),
    t("Đạt lần đầu", "First pass"),
    t("Đo lại", "Rechecked"),
  ];
  const values = visible.map((r) => [
    caseCode(r),
    r.day,
    r.pipe,
    names[r.state] || r.state,
    r.outage ?? "—",
    r.measured == null ? "—" : r.first_pass + "/" + r.measured,
    r.retries.map(n=>n+" "+(r.confirmed?.[n]||"—")).join(", ") || "—",
  ]);
  const sources = {
    example: t("Ca mẫu", "Examples"),
    exercise: t("Diễn tập", "Exercises"),
    legacy: t("Chưa phân loại", "Unclassified"),
  };
  const context = [
    filters.network,
    sources[filters.source],
    filters.start,
    filters.end,
    names[filters.kind],
    names[filters.status],
    filters.pipe,
    focus,
  ]
    .filter(Boolean)
    .join(" · ");
  async function view(row, event) {
    wait(true);
    fail("");
    try {
      const c =
        row.source === "example"
          ? (await request("/api/examples")).find((i) => i.id === row.id)
          : await request("/api/cases/" + row.id);
      if (!c || c.revision !== row.revision)
        throw Error(t("Hồ sơ đã đổi. Hãy tải lại.", "Case changed. Reload."));
      if (!c.options?.some((o) => o.plan_id && o.plan_id === c.plan_id))
        throw Error(t("Hồ sơ chưa có kết quả mô phỏng.", "No simulation is available."));
      inspect(c);
      select(event);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  if (caseRow)
    return (
      <>
        <div className="row wrap">
          <button onClick={() => inspect(null)}>← {t("Về tổng kết", "Back to summary")}</button>
          <b>
            {caseCode(caseRow)} · {caseRow.pipe_id}
          </b>
        </div>
        <Guide t={t} record={caseRow} initialEvent={selection} />
      </>
    );
  return (
    <section className="panel block stack">
      <fieldset className="row wrap" disabled={loading}>
        <label>
          {t("Nguồn hồ sơ", "Record source")}
          <select {...bind("source")}>
            {Object.entries(sources).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Loại ca", "Type")}
          <select {...bind("kind")}>
            <option value="">{t("Tất cả", "All")}</option>
            {["leak", "maintenance"].map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Trạng thái ca", "Status")}
          <select {...bind("status")}>
            <option value="">{t("Tất cả", "All")}</option>
            {[
              "draft",
              "blocked",
              "isolated_plan",
              "simulated",
              "pending",
              "returned",
              "approved",
              "active",
              "closed",
            ].map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Mã ống", "Pipe")}
          <input {...bind("pipe")} placeholder="p123" />
        </label>
        <label>
          {t("Từ ngày", "From")}
          <input type="date" {...bind("start")} />
        </label>
        <label>
          {t("Đến ngày", "To")}
          <input type="date" {...bind("end")} />
        </label>
      </fieldset>
      <small>
        {context} ·{" "}
        {t(
          "Ngày ghi nhận cuối theo UTC+7. Hồ sơ đang mở tính riêng.",
          "Last update in UTC+7. Open cases counted separately.",
        )}
      </small>
      {error && <div role="alert">{error}</div>}
      {!items && !error && <p>{t("Đang tải…", "Loading…")}</p>}
      {items && !items.length && (
        <p>{t("Chưa có ca theo bộ lọc này.", "No cases match these filters.")}</p>
      )}
      {!!items?.length && (
        <>
          <div className="mh-counters">
            {cards.map(([id, label, value]) => (
              <button
                key={id}
                aria-pressed={focus === id}
                onClick={() => filter(focus === id ? "" : id)}
              >
                <strong>{value}</strong>
                {label}
              </button>
            ))}
          </div>
          <small>
            {t("Có dự báo", "Forecast coverage")} {known.length}/{done.length} ·{" "}
            {t("Chưa đo", "Missing checks")}{" "}
            {done.some((r) => r.missing != null) ? sum("missing") : "—"}
          </small>
          {days.size > 0 && (
            <div>
              <b>{t("Ca đã chốt theo ngày", "Closed cases by date")}</b>
              <ResponsiveContainer width="100%" height={145}>
                <BarChart
                  data={Array.from(days, ([day, total]) => ({ day, total })).sort((a, b) =>
                    a.day.localeCompare(b.day),
                  )}
                >
                  <XAxis dataKey="day" />
                  <YAxis width={35} allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="total"
                    name={t("Ca", "Cases")}
                    fill="#007673"
                    isAnimationActive={false}
                    maxBarSize={62}
                    onClick={(entry) => filter(entry.day)}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {!!failed.size && (
            <div className="row wrap">
              {t("Điểm từng chưa đạt", "Points below target")}
              {[...failed].map(([node, count]) => (
                <button key={node} onClick={() => filter(node)}>
                  {node} · {count}
                </button>
              ))}
            </div>
          )}
          <div className="row wrap">
            <b>
              {visible.length} {t("hồ sơ", "records")}
            </b>
            {focus && <button onClick={() => filter("")}>{t("Xem tất cả", "Show all")}</button>}
            <button
              onClick={() =>
                csv(
                  [...columns, t("Bộ lọc", "Filter")],
                  values.map((v) => [...v, context]),
                )
              }
            >
              CSV
            </button>
            <button
              onClick={async () => {
                const mod = await import("./report");
                mod.summaryPDF(context, columns, values, t);
              }}
            >
              PDF
            </button>
          </div>
          {visible.map((r, i) => (
            <div key={r.id} className="line wrap">
              <button
                disabled={loading || ["draft", "blocked", "isolated_plan"].includes(r.state)}
                onClick={() => view(r)}
              >
                {values[i][0]} · {r.pipe}
              </button>
              <span>
                {r.day} · {names[r.state]} · {values[i][4]} {t("phút-nút", "node-min")}
              </span>
              {r.measured!=null&&<span>
                v{r.revision} · {t("Đạt lần đầu","First pass")} {values[i][5]} · {t("Chưa đo","Not measured")} {r.missing}
                {r.retries.length>0&&<> · {t("Xác nhận đạt sau đo lại","Passed on recheck")} {values[i][6]}</>}
                {r.closed_at&&<> · {t("Chốt","Closed")} {new Date(r.closed_at).toLocaleString()}</>}
                {r.pending_review&&<b> · {t("Cần kiểm tra lại","Follow-up pending")}</b>}
              </span>}
              {r.readings.map((e) => (
                <button key={e.event_id} disabled={loading} onClick={() => view(r, e.event_id)}>
                  {clock(e.minute * 60)} · {e.node} · {e.pressure} m {e.passed ? "✓" : "!"}
                </button>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
