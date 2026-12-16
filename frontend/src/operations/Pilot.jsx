import React, { useContext, useState, useEffect } from "react";
import { Settings2, Radio, CircleHelp } from "lucide-react";
import { Identity, Role } from "./Access";
import { request } from "../api/client";
import "./pilot.css";

export function Live({ record, refresh, t }) {
  const user = useContext(Identity);
  const [stale, set] = useState(false);
  useEffect(() => {
    if (!user) return;
    set(false);
    let last = record?.revision;
    const stream = new EventSource("/api/me/events");
    const read = () => {
      window.dispatchEvent(new Event("at-refresh"));
      refresh((n) => n + 1);
      if (record)
        request("/api/cases/" + record.id)
          .then((c) => set(c.revision !== last))
          .catch(() => set(true));
    };
    const expired = () => {
      stream.close();
      window.dispatchEvent(new Event("lt-session-expired"));
    };
    stream.onmessage = read;
    stream.addEventListener("expired", expired);
    const timer = setInterval(() => {
      if (stream.readyState !== 1 && !document.hidden) read();
    }, 4000);
    return () => {
      clearInterval(timer);
      stream.close();
    };
  }, [user, record?.id, record?.revision]);
  return stale ? (
    <button
      className="at-stale"
      onClick={() => {
        if (
          !document.querySelector("[data-dirty=true]") ||
          confirm(t("Bỏ thay đổi chưa lưu?", "Discard unsaved changes?"))
        )
          location.reload();
      }}
    >
      {t("Phiếu đã thay đổi · Tải lại", "Ticket changed · Reload")}
    </button>
  ) : null;
}

export function Tools({ t, record }) {
  const role = useContext(Role),
    user = useContext(Identity);
  const [mode, show] = useState(""),
    [members, team] = useState([]),
    [status, health] = useState(null),
    [msg, say] = useState("");
  const [source, setSource] = useState(null),
    [scope, choose] = useState("help");
  const ref = React.useRef(null);
  async function load() {
    if (role === "admin") {
      health(await request("/api/admin/status"));
      team(await request("/api/me/team"));
    }
  }
  async function call(path, body) {
    try {
      setSource(null);
      const data = await request(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSource(data.allowed_links ? data : null);
      say(data.code || data.answer || t("Đã cập nhật", "Updated"));
      await load();
    } catch (e) {
      say(e.message);
    }
  }
  function toggle(k) {
    setSource(null);
    say("");
    choose("help");
    show(k);
    ref.current.showModal();
    load().catch((e) => say(e.message));
  }
  return (
    <>
      <button
        title={t("Trợ lý và thiết bị", "Help and devices")}
        onClick={() => toggle("help")}
      >
        <CircleHelp size={18} />
      </button>
      {role === "admin" && (
        <button onClick={() => toggle("admin")}>
          <Settings2 size={18} /> {t("Quản trị", "Admin")}
        </button>
      )}
      <dialog ref={ref} className="at-dialog">
        <div className="at-line">
          <h2>
            {mode === "admin"
              ? t("Trạng thái & thành viên", "Health & members")
              : t("Trợ lý vận hành", "Operations assistant")}
          </h2>
          <button onClick={() => ref.current.close()}>
            {t("Đóng", "Close")}
          </button>
        </div>
        {mode === "admin" ? (
          <>
            {status && (
              <div className="at-grid">
                {Object.entries({
                  WNTR: status.engine,
                  Model: status.model,
                  DB: status.db,
                  "Đang chạy": status.running,
                  "Bị từ chối": status.rejected,
                  "Còn trống": status.disk_mb + " MB",
                  "Mô phỏng": status.solver,
                  Nền: status.baseline,
                  Gemini:
                    status.gemini ||
                    (status.gemini_enabled ? "Chưa gọi" : "Tắt"),
                }).map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <br />
                    {v?.result
                      ? v.result +
                        " · " +
                        (v.seconds ?? "—") +
                        " s · " +
                        new Date(v.at).toLocaleString()
                      : (v ?? "Chưa thử")}
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => load().catch((e) => say(e.message))}>
              Cập nhật
            </button>
            {members.map((m) => (
              <div className="at-line" key={m.username}>
                {m.username} · {m.role} · {m.team}
                {m.invited && (
                  <button
                    onClick={() =>
                      confirm("Thu hồi phiên cũ và tạo mã mới?") &&
                      call("/api/admin/renew/" + m.username, {})
                    }
                  >
                    Cấp lại mã
                  </button>
                )}
                {m.role !== "admin" && (
                  <button
                    onClick={() =>
                      confirm(
                        "Khóa " + m.username + " và thu hồi các phiên?",
                      ) && call("/api/admin/revoke/" + m.username, {})
                    }
                  >
                    Thu hồi
                  </button>
                )}
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(
                  "/api/admin/invite",
                  Object.fromEntries(new FormData(e.target)),
                );
              }}
            >
              <label>
                Tên thành viên
                <input
                  name="username"
                  required
                  pattern="[a-z][a-z0-9\-]{1,30}"
                />
              </label>
              <label>
                Đội
                <input name="team" defaultValue="L-Town" required />
              </label>
              <label>
                Vai trò
                <select name="role">
                  {["field", "lead", "engineer", "viewer"].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <button className="primary">Tạo mã một lần</button>
            </form>
          </>
        ) : (
          <>
            <form
              key={record?.id || "general"}
              onSubmit={(e) => {
                e.preventDefault();
                call("/api/assistant/query", {
                  ...Object.fromEntries(
                    [...new FormData(e.target)].filter(([, v]) => v),
                  ),
                  language: t("vi", "en"),
                  case_id: record?.id,
                  revision: record?.revision,
                });
              }}
            >
              <select
                name="mode"
                value={scope}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="help">{t("Cách sử dụng", "Help")}</option>
                {record?.plan_id && (
                  <option value="case">{record.pipe_id}</option>
                )}
                <option value="history">
                  {t("Lịch sử diễn tập", "History")}
                </option>
              </select>
              {scope === "history" && (
                <>
                  <label>
                    {t("Nguồn", "Source")}
                    <select name="example">
                      <option value="false">{t("Diễn tập", "Exercise")}</option>
                      <option value="true">{t("Ca mẫu", "Examples")}</option>
                    </select>
                  </label>
                  <label>
                    {t("Từ", "From")}
                    <input name="start" type="date" />
                  </label>
                  <label>
                    {t("Đến", "To")}
                    <input name="end" type="date" />
                  </label>
                  <label>
                    {t("Mã ống", "Pipe")}
                    <input name="pipe" placeholder="p123" />
                  </label>
                </>
              )}
              {scope === "case" && (
                <>
                  <label>
                    {t("Nút", "Node")}
                    <input name="node" placeholder="n159" />
                  </label>
                  <label>
                    {t("Mốc mô phỏng (giây)", "Simulation seconds")}
                    <input
                      type="number"
                      step="300"
                      min="0"
                      name="seconds"
                      defaultValue={record?.planned_start}
                    />
                  </label>
                </>
              )}
              <label>
                {t("Bạn muốn biết gì?", "Your question")}
                <input
                  name="question"
                  placeholder={t(
                    "Ví dụ, nhận phiếu thế nào?",
                    "How to accept a ticket?",
                  )}
                  maxLength="300"
                  required
                />
              </label>
              <button className="primary">{t("Hỏi trợ lý", "Ask")}</button>
            </form>
            {user && (
              <button onClick={() => subscribe(say)}>
                <Radio size={16} />
                {t("Bật thông báo trên thiết bị", "Enable notifications")}
              </button>
            )}
          </>
        )}
        <p role="status">{msg}</p>
        {source && (
          <div>
            <small>
              {source.provider} · {source.sources.join(", ")} ·{" "}
              {source.limitations[0]}
            </small>
            <p>
              <a href={source.allowed_links[0]}>
                {t("Mở nguồn đối chiếu", "Open reference")}
              </a>
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
async function subscribe(say) {
  try {
    const key = await request("/api/me/devices");
    if (!key.public_key)
      throw Error("Chưa bật Web Push. Xem chuông thông báo trong ứng dụng.");
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      throw Error("Thiết bị chưa hỗ trợ. Hãy mở PWA từ màn hình chính.");
    if ((await Notification.requestPermission()) !== "granted")
      throw Error("Chưa cấp quyền thông báo.");
    const worker = await navigator.serviceWorker.ready;
    const sub = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key.public_key,
    });
    await request("/api/me/devices", {
      method: "POST",
      body: JSON.stringify(sub),
    });
    say("Đã đăng ký thiết bị");
  } catch (e) {
    say(e.message);
  }
}
