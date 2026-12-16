import React, { useEffect, useState } from "react";
import { request } from "../api/client";
const pilot = import.meta.env.VITE_INVITE_PILOT === "1";
export const Identity=React.createContext("");
export const Role = React.createContext("local");
export function Access({ children }) {
  const [username,setUsername]=useState("");
  const [role, setRole] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const en = localStorage.getItem("aquatwin_language") === "en";
  async function authenticate() {
    wait(true);
    try {
      const session = await request("/api/session");
      if(session.scope){
        if(localStorage.getItem("at-user")!==session.scope)localStorage.removeItem("at-active");
        localStorage.setItem("at-user",session.scope);
      }
      setUsername(session.username||"");
      if(session.username)sessionStorage.removeItem("lt-access");
      setRole(session.role);
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    function expired() {
      localStorage.removeItem("at-active");
      sessionStorage.removeItem("lt-access");
      setRole("");
      fail({ status: 401, expired: true });
    }
    window.addEventListener("lt-session-expired", expired);
    authenticate();
    return () => window.removeEventListener("lt-session-expired", expired);
  }, []);
  if (role) return <Role.Provider value={role}><Identity.Provider value={username}>{children}</Identity.Provider></Role.Provider>;
  if (!error) return <div role="status">{en ? "Loading…" : "Đang tải…"}</div>;
  if (error.status !== 401)
    return (
      <div className="ops">
        <div role="alert">
          {error.message}
          <button onClick={authenticate}>{en ? "Retry" : "Thử lại"}</button>
        </div>
      </div>
    );
  return (
    <div className="ops signin">
      <form
        className="panel block"
        onSubmit={(e) => {
          e.preventDefault();
          sessionStorage.setItem("lt-access", e.currentTarget.token.value.trim());
          authenticate();
        }}
      >
        <h1>AquaTwin-X</h1>
        <b>{en ? "L-Town water operations" : "Vận hành mạng cấp nước L-Town"}</b>
        <p>
          {pilot ? (en ? "Private L-Town exercise. Enter the invitation code assigned to you." : "Diễn tập L-Town dành cho thành viên được mời. Dùng mã riêng đã cấp cho bạn.") : en
            ? "Use the access key for your shift role."
            : "Dùng mã được cấp cho vai trò của bạn trong ca trực."}
        </p>
        {error.expired && (
          <p role="alert">
            {en ? "Session expired. Sign in again." : "Phiên đã hết hạn. Đăng nhập lại để tiếp tục."}
          </p>
        )}
        <label>
          {pilot ? (en ? "Personal access code" : "Mã truy cập cá nhân") : en ? "Role access key" : "Mã truy cập theo vai trò"}
          <input
            required
            pattern=".*\S.*"
            name="token"
            type="password"
            autoComplete="current-password"
          />
        </label>
        <button disabled={busy} className="primary">
          {busy ? "…" : en ? "Sign in" : "Đăng nhập"}
        </button>
        {!busy && sessionStorage.getItem("lt-access") && (
          <div role="alert">
            {en
              ? "Invalid or expired code. Please check and try again."
              : "Mã chưa đúng hoặc đã hết hạn. Kiểm tra mã rồi thử lại."}
          </div>
        )}
      </form>
    </div>
  );
}
export function SignOut({ t }) {
  const role = React.useContext(Role);
  const user=React.useContext(Identity);
  const names = {
    admin:t("Quản trị","Admin"),
    lead: t("Trưởng ca", "Shift lead"),
    engineer: t("Kỹ sư", "Engineer"),
    field: t("Hiện trường", "Field team"),
    viewer: t("Chỉ xem", "Viewer"),
  };
  if (role === "local") return null;
  return (
    <button
      type="button"
      onClick={() => {
        const dirty = document.querySelector("[data-dirty=true]");
        if (
          dirty &&
          !window.confirm(
            t("Đăng xuất và bỏ thay đổi chưa lưu?", "Sign out and discard unsaved changes?"),
          )
        )
          return;
        if (dirty) dirty.dataset.dirty = "false";
        sessionStorage.removeItem("lt-access");
        if (user) localStorage.removeItem("at-active");
        if (user) request("/api/session",{method:"DELETE"}).then(()=>location.reload()).catch(()=>alert(t("Không thể đăng xuất. Kiểm tra mạng.","Could not sign out. Check connection.")));
        else location.reload();
      }}
    >
      {user} {names[role]} · {t("Đăng xuất", "Sign out")}
    </button>
  );
}
