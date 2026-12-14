import React, { useEffect, useState } from "react";
import { request } from "../api/client";
export const Role = React.createContext("local");
export function Access({ children }) {
  const [role, setRole] = useState("");
  const [error, fail] = useState("");
  const en = localStorage.getItem("aquatwin_language") === "en";
  async function authenticate() {
    try {
      const session = await request("/api/session");
      setRole(session.role);
    } catch (e) {
      fail(e);
    }
  }
  useEffect(() => {
    authenticate();
  }, []);
  if (role) return <Role.Provider value={role}>{children}</Role.Provider>;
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
    <div className="ops">
      <form
        style={{ maxWidth: 420, margin: "12vh auto" }}
        className="panel block"
        onSubmit={(e) => {
          e.preventDefault();
          sessionStorage.setItem("lt-access", e.currentTarget.token.value.trim());
          authenticate();
        }}
      >
        <h1>AquaTwin-X · L-Town</h1>
        <label>
          {en ? "Role access key" : "Mã truy cập theo vai trò"}
          <input name="token" type="password" autoComplete="current-password" />
        </label>
        <button className="primary">{en ? "Sign in" : "Đăng nhập"}</button>
        {sessionStorage.getItem("lt-access") && <div role="alert">{error.message}</div>}
      </form>
    </div>
  );
}
export function SignOut({ t }) {
  const role = React.useContext(Role);
  const names = {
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
        sessionStorage.removeItem("lt-access");
        location.reload();
      }}
    >
      {names[role]} · {t("Đăng xuất", "Sign out")}
    </button>
  );
}
