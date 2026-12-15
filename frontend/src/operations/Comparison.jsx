import React, { useState } from "react";
import { clock, seconds, send } from "./common";

function order(a, b) {
  for (let i = 0; i < a.score.length; i++) {
    if (a.score[i] !== b.score[i]) return a.score[i] - b.score[i];
  }
  return 0;
}
export default function Comparison({ record: c, t, run, open, busy, engineer }) {
  const editable = engineer && c.state === "simulated";
  const [start, setStart] = useState("");
  const [manual, setManual] = useState(false);
  const [closed, setClosed] = useState(
    c.isolation.actions
      .filter((a) => a.status === "CLOSED")
      .map((a) => a.valve_id)
      .join(", "),
  );
  const [opened, setOpened] = useState([]);
  const valid = (c.options || []).filter((o) => !o.reason).sort(order);
  const submit = (action, payload) =>
    run(
      async () => open(await send("cases/" + c.id + "/" + action, { revision: c.revision, ...payload })),
      action === "compare",
    );
  const reasons = {
    path: t("Còn đường cấp", "Supply path remains"),
    priority: t("Ảnh hưởng điểm ưu tiên", "Priority affected"),
    uncertain: t("Thiếu dữ liệu tin cậy", "Uncertain result"),
    invalid: t("Lỗi kiểm tra", "Validation failed"),
  };
  if (!c.options?.length || (!editable && c.options.length < 2 && !c.rejected?.length)) return null;
  return (
    <section id="alternatives" tabIndex="-1" className="panel block">
      {(valid.length > 1 || (valid.length === 1 && valid[0].plan_id !== c.plan_id)) && (
        <>
          <b>
            {t("So sánh phương án", "Compare plans")} ·{" "}
            {c.search?.method === "GA"
              ? t("Tốt nhất tìm được trong lượt GA", "Best found in GA run")
              : t("Theo thứ tự ưu tiên", "Ranked")}
          </b>
          <small>
            {t(
              "Phút-nút mất cấp → thiếu áp hoặc thiếu lượng → m³ thất thoát → số van",
              "Outage node-min → deficit node-min → m³ lost → valves",
            )}
          </small>
          {valid.map((v, i) => (
            <button
              key={v.plan_id}
              className="line option"
              disabled={busy || !editable}
              aria-pressed={v.plan_id === c.plan_id}
              onClick={() => submit("choice", { plan_id: v.plan_id })}
            >
              <span>
                {v.plan_id === c.plan_id ? t("Đang chọn · ", "Selected · ") : ""}#{i + 1} ·{" "}
                {clock(v.planned_start)}–{clock(v.planned_end)} ·{" "}
                {v.score.map((x) => +x.toFixed(2)).join(" / ")}
              </span>
              <span>
                {v.isolation.actions
                  .map((a) => (a.status === "OPEN" ? "+" : "−") + a.valve_id)
                  .join(" · ")}
              </span>
              <small>
                {t("Nút ảnh hưởng", "Affected nodes")} · {v.affected.join(", ") || "0"}
              </small>
            </button>
          ))}
        </>
      )}
      {[...c.options, ...(c.rejected || [])]
        .filter((v) => v.reason)
        .map((v, i) => (
          <div className="warn" key={i}>
            {reasons[v.reason]} · {v.path?.join(" → ") || v.detail || v.affected?.join(", ")}
          </div>
        ))}
      {editable && (
        <details>
          <summary>{t("Thử phương án khác", "Try alternatives")}</summary>
          <fieldset disabled={busy} className="block">
            <label className="row">
              <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
              {t("Chọn van thủ công", "Manual valves")}
            </label>
            {manual ? (
              <>
                <label>
                  {t("Van cần đóng, cách nhau bằng dấu phẩy", "Valves to close, comma separated")}
                  <input value={closed} onChange={(e) => setClosed(e.target.value)} />
                </label>
                {c.standby?.map((v) => (
                  <label className="row" key={v}>
                    <input
                      type="checkbox"
                      checked={opened.includes(v)}
                      onChange={(e) =>
                        setOpened(e.target.checked ? [...opened, v] : opened.filter((x) => x !== v))
                      }
                    />
                    {t("Mở", "Open")} {v}
                  </label>
                ))}
              </>
            ) : (
              c.type === "maintenance" && (
                <label>
                  {t("Thử thêm giờ dừng", "Additional start time")}
                  <input
                    type="time"
                    step="300"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
              )
            )}
            <button
              onClick={() =>
                submit(
                  "compare",
                  manual
                    ? {
                        manual: closed
                          .split(",")
                          .map((v) => v.trim())
                          .filter(Boolean),
                        opened,
                      }
                    : { alternate_start: start ? seconds(start) : null },
                )
              }
            >
              {t("Kiểm tra phương án", "Check alternatives")}
            </button>
            {c.search && (
              <small>
                {c.search.method} · {c.search.evaluated}/{c.search.space} · seed {c.search.seed}
              </small>
            )}
          </fieldset>
        </details>
      )}
    </section>
  );
}
