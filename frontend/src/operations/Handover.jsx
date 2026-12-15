import { Identity } from "./Access";
import { stamp } from "./time.js";
import React, { useState } from "react";
import { ClipboardCheck, Download } from "lucide-react";
import { request } from "../api/client";
import { clock, send, labels } from "./common";
import { Role } from "./Access";

export async function download(path, name) {
  const blob = await request(path, { blob: true });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Handover({ record: c, t, run, open, busy }) {
  const user=React.useContext(Identity); const [operator, setOperator] = useState(user);
  const [reason, setReason] = useState("");
  const pending = c.state === "pending",
    work = c.work;
  const selected = c.options?.find((o) => o.plan_id === c.plan_id);
  const names = labels(t);
  const path = "cases/" + c.id + "/";
  const actionLabels = {
    submit: t("Trình duyệt", "Submit"),
    return: t("Trả lại", "Return"),
    approve: t("Duyệt diễn tập", "Approve exercise"),
  };
  const role = React.useContext(Role);
  const canReview =
    selected &&
    !selected.reason &&
    (pending || c.state === "simulated") &&
    ["local", pending ? "lead" : "engineer"].includes(role);
  function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    if (!action) return;
    if (
      action === "approve" &&
      !window.confirm(
        t("Duyệt và khóa phương án cho ", "Approve and lock the plan for ") + c.pipe_id + "?",
      )
    )
      return;
    run(async () =>
      open(
        await send(path + "decision", {
          action,
          operator,
          reason,
          revision: c.revision,
          plan_id: c.plan_id,
        }),
      ),
    );
  }
  return (
    <section id="review" tabIndex="-1" className="panel">
      <h2>
        <ClipboardCheck />
        {t("Duyệt và bàn giao", "Review and handover")}
        <small>{names[c.state]}</small>
      </h2>
      <div className="block">
        <div className="row wrap">
          <b>
            {c.pipe_id} · {stamp(c, c.planned_start)}–{stamp(c, c.planned_end)}
          </b>
          <small>
            {t("Van giả định", "Virtual valves")} · {c.versions.valve_version.slice(0, 8)} ·{" "}
            {t("Mạng mô phỏng", "Simulated network")} {c.versions.inp_hash.slice(0, 8)}
          </small>
        </div>
        {c.type === "leak" && (
          <small>
            {t("Giả định rò", "Leak assumptions")} · {stamp(c, c.start_time)} · {c.area} m² ·{" "}
            {c.position_percent}%
          </small>
        )}
        <div className="row wrap">
          {c.isolation.actions.map((a) => (
            <span className="pill" key={a.valve_id}>
              {a.valve_id} · {a.status === "OPEN" ? t("Mở", "Open") : t("Đóng", "Close")}
            </span>
          ))}
        </div>
        <div>
          {t("Điểm ưu tiên", "Priority nodes")} · {c.priority?.join(", ") || "—"}
          {" | "}
          {t("Nút ảnh hưởng", "Affected nodes")} · {selected?.affected.join(", ") || "—"}
        </div>
        {c.decisions?.map(({ request: r, at }) => (
          <div key={at}>
            {actionLabels[r.action]} · {r.operator} · {r.reason} <small>v{r.revision}</small>
          </div>
        ))}
        {canReview && (
          <form key={c.revision} onSubmit={submit}>
            <fieldset className="row wrap" disabled={!!busy}>
              <label>
                {t("Người thực hiện", "Operator")}
                <input
                  required
                  maxLength="80"
                  readOnly={!!user} value={operator}
                  onChange={(e) => setOperator(e.target.value)}
                />
              </label>
              <label>
                {t("Lý do", "Reason")}
                <input
                  required
                  maxLength="500"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button className="primary" value={pending ? "approve" : "submit"}>
                {pending ? actionLabels.approve : actionLabels.submit}
              </button>
              {pending && <button value="return">{actionLabels.return}</button>}
            </fieldset>
          </form>
        )}
        {work && (
          <>
            <small>
              {t("Phiếu đã khóa", "Locked work order")} · {work.checksum.slice(0, 12)} ·{" "}
              {t("Kiểm tra", "Check")} {work.points.join(", ")}
            </small>
            <div className="row wrap">
              {["work", "notice"].map((kind) => (
                <button
                  key={kind}
                  onClick={() =>
                    run(() =>
                      download("/api/" + path + "documents/" + kind, kind + "-" + c.pipe_id + ".txt"),
                    )
                  }
                >
                  <Download />
                  {kind === "work"
                    ? t("Tải phiếu công việc", "Download work order")
                    : t("Nháp thông báo", "Notice draft")}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
