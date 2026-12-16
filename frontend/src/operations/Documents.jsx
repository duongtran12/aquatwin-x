import React, { useEffect, useState, useRef } from "react";
import { request } from "../api/client";
import { FileText } from "lucide-react";
export default function Documents({ c, t, task }) {
  const [rows, list] = useState([]),
    [id, pick] = useState(""),
    [blob, url] = useState(""),
    [error, fail] = useState(""),
    [retry, again] = useState(0);
  const modal = useRef(),
    preview = useRef();
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  const doc = rows.find((r) => r.id === id);
  const phase =
    c.state === "closed"
      ? 5
      : task === "close"
        ? 4
        : c.dispatch?.accepted
          ? 3
          : c.work
            ? 2
            : c.state === "pending"
              ? 1
              : 0;
  const names = t(
    [
      "Dự thảo",
      "Chờ duyệt",
      "Đã duyệt",
      "Đang thực hiện",
      "Chờ nghiệm thu",
      "Hoàn thành",
    ],
    ["Draft", "Pending", "Approved", "In progress", "Acceptance", "Complete"],
  );
  useEffect(() => {
    let active = true;
    const qr =
      new URLSearchParams(location.search).get("document") ||
      history.state?.document;
    request("/api/cases/" + c.id + "/documents")
      .then((data) => {
        if (!active) return;
        list(data);
        if (data.some((r) => r.id === qr)) {
          pick(qr);
          modal.current.showModal();
        } else
          pick(
            data.find(
              (r) => r.kind === ["DX", "DX", "CV", "CV", "NT", "KC"][phase],
            )?.id ||
              data[0]?.id ||
              "",
          );
      })
      .catch((e) => active && fail(e.message));
    return () => {
      active = false;
    };
  }, [c.id, c.revision, retry]);
  useEffect(() => {
    return () => {
      if (blob) URL.revokeObjectURL(blob);
    };
  }, [blob]);
  async function view() {
    pending.current?.abort();
    const ctl = new AbortController();
    pending.current = ctl;
    fail("");
    url("");
    if (!modal.current.open) modal.current.showModal();
    try {
      const bytes = await request("/api/documents/" + id, {
        blob: true,
        signal: ctl.signal,
      });
      if (!ctl.signal.aborted) url(URL.createObjectURL(bytes));
    } catch (e) {
      if (!ctl.signal.aborted) fail(e.message);
    }
  }
  useEffect(() => {
    if (id && modal.current.open) view();
  }, [id]);
  return (
    <div className="at-docs">
      <div className="at-line">
        <b>
          {phase + 1}/6 · {names[phase]}
        </b>
        {rows.length > 0 && (
          <button onClick={view}>
            <FileText size={16} />
            {t("Hồ sơ PDF", "PDF library")} · {rows.length}
          </button>
        )}
      </div>
      {error && (
        <button onClick={() => again((n) => n + 1)}>
          {error} · {t("Thử lại", "Retry")}
        </button>
      )}
      <dialog
        ref={modal}
        className="at-dialog"
        onClose={() => {
          pending.current?.abort();
          url("");
        }}
      >
        <div className="at-line">
          <b>
            {c.pipe_id} · {t("Hồ sơ A4", "A4 documents")}
          </b>
          <button onClick={() => modal.current.close()}>
            {t("Đóng", "Close")}
          </button>
        </div>
        <label>
          {t("Tài liệu và phiên bản", "Document version")}
          <select
            value={id}
            onChange={(e) => {
              pending.current?.abort();
              url("");
              pick(e.target.value);
            }}
          >
            {rows.map((r) => (
              <option value={r.id} key={r.id}>
                {r.kind} · {r.title} · v{r.revision}
              </option>
            ))}
          </select>
        </label>
        {(doc?.withdrawn||doc?.suspended)&&<b role="alert">{t("Hết hiệu lực thao tác · chỉ tra cứu","Not valid for work · reference only")}</b>}
        {[doc?.replaces,doc?.replaced_by].map((rev,i)=>rev&&<button key={rev} onClick={()=>pick(rows.find(r=>r.kind===doc.kind&&r.revision===rev)?.id||id)}>
          {i?t("Bản thay thế","Replacement"):t("Bản gốc","Original")} · v{rev}</button>)}
        {doc && (
          <p>
            {new Date(doc.issued).toLocaleString()} · {doc.id.slice(0, 8)}{" "}
            {doc.revision !== c.revision &&
              t("· Bản trước", "· Earlier version")}
          </p>
        )}
        {error ? (
          <button onClick={view}>
            {error} · {t("Thử lại", "Retry")}
          </button>
        ) : blob && doc ? (
          <>
            <div className="at-line">
              <a
                href={blob}
                download={
                  doc.kind + "-" + c.pipe_id + "-v" + doc.revision + ".pdf"
                }
              >
                {t("Tải PDF", "Download PDF")}
              </a>
              <a href={blob} target="_blank" rel="noreferrer">
                {t("Mở toàn màn hình", "Open PDF")}
              </a>
              <button
                onClick={() => {
                  try {
                    preview.current.contentWindow.print();
                  } catch {
                    window.open(blob, "_blank", "noopener");
                  }
                }}
              >
                {t("In A4", "Print A4")}
              </button>
            </div>
            <iframe
              className="at-pdf"
              ref={preview}
              title="PDF"
              src={blob + "#view=FitH"}
            />
          </>
        ) : (
          <p>…</p>
        )}
      </dialog>
    </div>
  );
}
