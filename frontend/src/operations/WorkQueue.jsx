import {Identity} from "./Access";
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  RefreshCw,
  RadioTower,
  Wrench,
  MapPin,
  ClipboardList,
  Inbox,
  TriangleAlert,
} from "lucide-react";
import { request } from "../api/client";
import { clock, send, labels } from "./common";
import { dateText, localISO } from "./time";
import "./shift.css";

export function taskNames(t) {
  return {
    ...labels(t),
    point:t("Điểm đo","Reading"),
    point_assigned:t("Nhận điểm đo","Accept point"),
    point_accepted:t("Đo lại","Recheck"),
    point_hold:t("Điểm chờ đối chiếu","Point on hold"),
    survey:t("Khảo sát","Survey"),
    survey_accept:t("Nhận khảo sát","Accept survey"),
    survey_return:t("Trả kết quả khảo sát","Submit survey findings"),
    surveying:t("Chờ kết quả khảo sát","Waiting for findings"),
    investigation:t("Tin nghi rò","Possible leak"),
    unlocated:t("Bổ sung vị trí","Gather location clues"),
    investigating:t("Xác minh khu vực","Check area"),
    escalated:t("Xem lại tin quá hẹn","Review overdue report"),
    verified:t("Đã xác minh và lập phiếu","Verified and linked"),
    verify: t("Xác minh nghi rò", "Verify possible leak"),
    monitoring: t("Kiểm tra lại tín hiệu", "Check readings again"),
    false_alarm: t("Đã đóng báo nhầm", "False alarm closed"),
    reconcile: t("Đối chiếu trạng thái van", "Reconcile valve positions"),
    isolated_plan: t("Xem dự báo cấp nước", "Forecast supply"),
    simulated: t("Đánh giá tác động", "Review impact"),
    excluded: t("Chỉnh phương án bị loại", "Resolve excluded plan"),
    draft: t("Hoàn thiện phiếu", "Finish case"),
    returned: t("Sửa phiếu bị trả", "Revise returned case"),
    blocked: t("Kiểm tra đường còn cấp", "Check remaining supply"),
    review: t("Duyệt phương án", "Review plan"),
    assign: t("Giao đội hiện trường", "Dispatch team"),
    accept: t("Nhận phiếu", "Accept work order"),
    isolate: t("Ghi thao tác theo phiếu", "Record valve actions"),
    repair: t("Xác nhận sửa xong", "Confirm repair"),
    restore: t("Ghi khôi phục van", "Record restoration"),
    reading: t("Kiểm tra cấp lại", "Verify supply"),
    replan: t("Xử lý van kẹt", "Resolve stuck valve"),
    finish:t("Xác nhận gửi đủ","Confirm submission"),
    close: t("Đối chiếu và chốt", "Review and close"),
    notice: t("Rà soát thông báo", "Review notice"),
    change:t("Phiếu đã thay đổi","Order changed"),
    stop_review:t("Đối chiếu sau tạm dừng","Reconcile suspended work"),
    amend_review:t("Duyệt đính chính","Review correction"),
    verify_change:t("Kiểm tra lại kết luận","Recheck conclusion"),
    cancelled:t("Đã hủy","Cancelled"),
    hold:t("Tạm giữ để đối chiếu","On hold"),
    release:t("Đã đối chiếu","Reconciled"),
    recall:t("Thu hồi bàn giao","Recall handoff"),
    revoked:t("Lượt cũ hết hiệu lực","Assignment revoked"),
    decline:t("Từ chối nhận","Decline"),
    receive: t("Nhận bàn giao ca", "Receive shift"),
    forwarded: t("Đã chuyển, chưa rõ kết quả", "Referred, outcome unknown"),
    acknowledged:t("Đã tiếp nhận, chờ kết quả","Acknowledged, awaiting outcome"),
    resolved:t("Đã ghi kết quả","Outcome recorded"),
    alert: t("Nghi rò", "Possible leak"),
    emergency: t("Tin khẩn", "Emergency"),
    engineer: t("Kỹ sư", "Engineer"),
    lead: t("Trưởng ca", "Shift lead"),
    field: t("Hiện trường", "Field team"),
    mine: t("Đến lượt tôi", "My turn"),
    waiting: t("Đang chờ", "Waiting"),
    done: t("Đã xong", "Done"),
  };
}

export function Emergency({ t, onClose }) {
 const user=React.useContext(Identity);
  const [id] = useState(() => crypto.randomUUID()),
    [saving, wait] = useState(false),
    [error, fail] = useState(""),
    [sent, done] = useState(null);
  const dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    fail("");
    try {
      done(
        await send("emergencies", { ...fields, occurred: localISO(fields.occurred), due:localISO(fields.due), request_id: id }),
      );
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      className="urgent"
      ref={dialog}
      aria-labelledby="urgent-title"
      onClose={onClose}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
    >
      <h2 id="urgent-title">
        <TriangleAlert />
        {t("Ghi nhận chuyển tin khẩn", "Record emergency referral")}
      </h2>
      {sent ? (
        <div role="status" className="note">
          {t("Đã lưu chuyển tin cho", "Recorded referral to")} {sent.recipient} · KC-
          {sent.id.slice(0, 6).toUpperCase()}
        </div>
      ) : (
        <form onSubmit={submit} className="block">
          <p>
            {t(
              "Chuyển tin theo quy trình của đơn vị trước. Đây là nhật ký nội bộ, không gửi tin hay phê duyệt thay.",
              "Follow your emergency procedure first. This entry only records an existing referral.",
            )}
          </p>
          {Object.entries({
            source: t("Nguồn tin", "Source"),
            operator: t("Người tiếp nhận", "Received by"),
            recipient: t("Đã chuyển đến", "Referred to"),
            occurred: t("Thời điểm chuyển (UTC+7)", "Referred at (UTC+7)"),
            reference:t("Mã ngoài hoặc căn cứ đã chuyển","External reference or evidence"),
            due:t("Hạn phản hồi · UTC+7","Response due · UTC+7"),
            note: t("Vị trí và diễn biến", "Location and details"),
          }).map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                name={k} defaultValue={k==="operator"?user:["occurred","due"].includes(k)?new Date(Date.now()+7*3600000+(k==="due"?900000:0)).toISOString().slice(0,16):undefined} readOnly={k==="operator"&&!!user}
                type={["occurred","due"].includes(k) ? "datetime-local" : "text"}
                required
                maxLength={k === "note" ? 500 : 80}
              />
            </label>
          ))}
          {error && <p role="alert">{error}</p>}
          <button disabled={saving} className="primary">
            {t("Lưu chuyển tin", "Record referral")}
          </button>
        </form>
      )}
      <button disabled={saving} onClick={() => dialog.current.close()}>
        {t("Đóng", "Close")}
      </button>
    </dialog>
  );
}

export default function WorkQueue({ point, survey, go, role, t, start, alerts, open, run, refresh }) {
  const engineer = ["local", "engineer"].includes(role);
  const key = "ct-list-" + role;
  const defaults = {
    query: "",
    kind: "",
    day: "",
    cursor: 0,
    bucket: role === "viewer" ? "waiting" : "mine",
  };
  const [f, filter] = useState(() => JSON.parse(sessionStorage.getItem(key) || "null") || defaults);
  const [data, set] = useState(null),
    [pending, wait] = useState(true),
    [error, fail] = useState(""),
    [retry, reload] = useState(0),
    [detail, show] = useState(null);
  const [unmatched, updateReview] = useState([]);
  const names = taskNames(t);
  useEffect(()=>{
    const key=new URLSearchParams(location.search).get("emergency");
    if(key)request("/api/emergencies/"+encodeURIComponent(key)).then(show).catch(err=>fail(err.message));
  },[]);
  const change = (fields) => {
    wait(true);
    set(null);
    filter({ ...f, cursor: 0, ...fields });
    show(null);
  };
  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(f));
    const ctrl = new AbortController();
    wait(true);
    fail("");
    const timer = setTimeout(
      async () => {
        try {
          const res = await request("/api/work-items?" + new URLSearchParams({ ...f, limit: 10 }), {
            signal: ctrl.signal,
          });
          if (!ctrl.signal.aborted) {
            if (!res.items.length && f.cursor > 0) {
              change({});
              return;
            }
            set(res);
            if (role === "lead" || role === "local") {
              const rows = await request("/api/work-items/review", { signal: ctrl.signal });
              if (!ctrl.signal.aborted) updateReview(rows);
            }
            const saved = sessionStorage.getItem(key + "-return");
            if (saved) {
              sessionStorage.removeItem(key + "-return");
              requestAnimationFrame(() => document.getElementById(saved)?.focus());
            }
          }
        } catch (e) {
          if (!ctrl.signal.aborted) fail(e.message);
        } finally {
          if (!ctrl.signal.aborted) wait(false);
        }
      },
      f.query ? 200 : 0,
    );
    const focus = () => {
      if (!ctrl.signal.aborted) reload((n) => n + 1);
    };
    window.addEventListener("focus", focus);
    const poll = setInterval(() => {
      if (!document.hidden) focus();
    }, 30000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      ctrl.abort();
      window.removeEventListener("focus", focus);
    };
  }, [f, retry, refresh, role]);
  const enter = (item) => {
    if(item.source==="point")return point(item.id);
    if (item.source === "survey") return survey(item.id);
    if (item.source === "investigation") return go(item.id);
    if (item.detail || (item.source === "alert" && !engineer)) {
      show(item.detail || { alert: item });
      requestAnimationFrame(() => document.getElementById("queue-detail")?.focus());
      return;
    }
    sessionStorage.setItem(key + "-return", "w-" + item.row_key);
    if (item.source === "alert") {
      alerts(item.id);
      return;
    }
    run(async () => open(await request("/api/cases/" + item.id)));
  };
  const filtered = f.kind || f.day || f.query;
  return (
    <div className="work-grid">
      <section className="panel queue">
        <div className="q-tabs">
          {["mine", "waiting", "done"]
            .filter((k) => role !== "viewer" || k !== "mine")
            .map((k) => (
              <button key={k} aria-pressed={k === f.bucket} onClick={() => change({ bucket: k })}>
                {names[k]} <b>{data?.counts[k] ?? "–"}</b>
              </button>
            ))}
          {role==="field"&&<a href="/offline.html">{t("Gói ngoại tuyến","Offline work")}</a>}
          <button
            className="q-reload"
            title={t("Cập nhật", "Refresh")}
            aria-label={t("Cập nhật", "Refresh")}
            disabled={pending}
            onClick={() => reload(retry + 1)}
          >
            <RefreshCw />
          </button>
        </div>
        {role === "lead" || role === "local" ? unmatched.length > 0 && (
          <details className="note wrap">
            <summary>{t("Tên cũ cần đối chiếu", "Unverified legacy names")} · {unmatched.length}</summary>
            <p>{t("Thông tin tham khảo từ hồ sơ cũ. Tên nhập tay chưa được giao quyền.",
              "Historical references only. Typed names do not grant access.")}</p>
            <ul>{unmatched.map(item => (
              <li key={[item.kind,item.object_id,item.reference].join(":")}>
                {({urgent:names.emergency,reading:names.reading,dispatch:names.assign,handoff:names.receive})[item.kind]}
                {" · "}{item.object_id.slice(0,6).toUpperCase()} · {item.original}
              </li>
            ))}</ul>
          </details>
        ) : null}
        <div className="q-filters">
          <input
            aria-label={t("Tìm việc", "Search work")}
            type="search"
            placeholder={t("Tìm mã ca, ống, người nhận…", "Case, pipe or recipient…")}
            value={f.query}
            onChange={(e) => change({ query: e.target.value })}
          />
          <select
            aria-label={t("Loại việc", "Work type")}
            value={f.kind}
            onChange={(e) => change({ kind: e.target.value })}
          >
            <option value="">{t("Mọi loại việc", "All types")}</option>
            {["alert", "investigation", "survey", "point", "leak", "maintenance", "returned", "emergency"].map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Mốc lịch", "Period")}
            value={f.day}
            onChange={(e) => change({ day: e.target.value })}
          >
            <option value="">{t("Mọi thời điểm", "Any time")}</option>
            <option value="exercise">{t("Giờ diễn tập", "Exercise time")}</option>
            <option value={dateText(new Date())}>{t("Hôm nay · UTC+7", "Today · UTC+7")}</option>
          </select>
          {filtered && (
            <button onClick={() => change({ ...defaults, bucket: f.bucket })}>
              {t("Xóa lọc", "Clear")}
            </button>
          )}
        </div>
        {error ? (
          <div role="alert">
            {error}
            <button onClick={() => reload(retry + 1)}>{t("Thử lại", "Retry")}</button>
          </div>
        ) : pending && !data ? (
          <p role="status" className="block">
            {t("Đang lấy danh sách…", "Loading work…")}
          </p>
        ) : data?.items.length ? (
          <div aria-busy={pending}>
            <div className="queue-row headings">
              <span>{t("Việc cần làm", "Task")}</span>
              <span>{t("Phụ trách", "Responsible")}</span>
              <span>{t("Mốc hẹn / lịch", "Due / scheduled")}</span>
              <span />
            </div>
            {data.items.map((item) => (
              <button
                key={item.row_key}
                className="queue-row"
                id={"w-" + item.row_key}
                onClick={() => enter(item)}
              >
                <span>
                  <b>{names[item.task]}</b>
                  <small>
                    {item.code} · {item.pipe || names[item.source]}
                    {item.priority !== "normal" && (
                      <em>
                        {item.priority === "blocked"
                          ? t("Cần xử lý", "Blocked")
                          : t("Quá hẹn", "Overdue")}
                      </em>
                    )}
                  </small>
                </span>
                <span>
                  {names[item.owner] || "—"}
                  <small>{item.person}</small>
                  <small>
                    {t("Cập nhật", "Updated")} {dateText(item.updated_at, true)}
                  </small>
                </span>
                <span>
                  {item.due
                    ? dateText(item.due, true)
                    : item.planned
                      ? dateText(item.planned, true)
                      : item.start != null
                        ? clock(item.start)
                        : item.detected != null
                          ? clock(item.detected)
                          : "—"}
                  <small>
                    {item.due
                      ? t("Hạn nhận / kiểm tra", "Response due")
                      : item.planned
                        ? t("Lịch UTC+7", "UTC+7")
                        : item.start != null || item.detected != null
                          ? t("Giờ diễn tập", "Exercise time")
                          : names.done}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-queue">
            <Inbox />
            <b>
              {filtered
                ? t("Không khớp bộ lọc", "No matching work")
                : t("Chưa có việc trong mục này", "Nothing here yet")}
            </b>
            <span>
              {filtered
                ? t("Thử đổi mã hoặc xóa bộ lọc.", "Try a different search or clear filters.")
                : engineer
                  ? t(
                      "Tạo một phiếu hoặc mở bài diễn tập bên cạnh.",
                      "Create a case or start an exercise.",
                    )
                  : t(
                      "Kiểm tra mục Đang chờ hoặc tra cứu hồ sơ.",
                      "Check Waiting or review saved cases.",
                    )}
            </span>
          </div>
        )}
        <div className="q-bottom">
          <small>
            {data && t("Cập nhật ", "Updated ")}
            {data && dateText(data.as_of, true)} · UTC+7
          </small>
          {f.cursor > 0 && (
            <button onClick={() => change({ cursor: f.cursor - 10 })}>
              {t("Trang trước", "Previous")}
            </button>
          )}
          {data?.next_cursor != null && (
            <button onClick={() => change({ cursor: data.next_cursor })}>
              {t("Trang tiếp", "Next")}
            </button>
          )}
        </div>
      </section>
      <div className="stack q-side">
        {detail && (
          <section className="panel block" role="status" id="queue-detail" tabIndex={-1}>
            {detail.alert ? (
              <>
                <b>
                  {detail.alert.code} · {names[detail.alert.task]}
                </b>
                <span>
                  {t("Thời điểm tín hiệu", "Signal time")} · {clock(detail.alert.detected)}
                </span>
                {detail.alert.due && (
                  <span>
                    {t("Hẹn kiểm tra", "Check again")} · {dateText(detail.alert.due, true)}
                  </span>
                )}
                <p>
                  {t(
                    "Kỹ sư phụ trách xác minh tín hiệu. Cảnh báo chưa xác định vị trí rò.",
                    "Engineers verify the signal. An alert does not identify the leak location.",
                  )}
                </p>
              </>
            ) : (
              <>
                <b>{names[detail.state||"forwarded"]}</b>
                <span>
                  {detail.source} · {dateText(detail.occurred, true)}
                </span>
                <span>
                  {detail.operator} → {detail.recipient}
                </span>
                <p>{detail.note} · {detail.reference||"—"}</p>
                {detail.follow_up&&<p>{t("Hạn phản hồi","Follow up by")} · {dateText(detail.follow_up,true)} UTC+7</p>}
                <Referral key={detail.id+detail.revision} item={detail} t={t} refresh={v=>{show(v);reload(n=>n+1)}}/>
              </>
            )}
            <button onClick={() => show(null)}>{t("Đóng", "Close")}</button>
          </section>
        )}
        {engineer && (
          <section className="panel starters">
            <h2>
              <ClipboardList />
              {t("Tạo phiếu", "New case")}
            </h2>
            <button onClick={() => start("maintenance")}>
              <Wrench />
              <div>
                <b>{t("Lên lịch bảo trì", "Schedule maintenance")}</b>
                {t(
                  "Chọn tuyến và kiểm tra phạm vi dừng nước.",
                  "Select a pipe and check service impact.",
                )}
              </div>
              <ArrowUpRight />
            </button>
            <button onClick={() => go("new")}>
              <RadioTower />
              <div>
                <b>{t("Tiếp nhận nghi rò","Report a possible leak")}</b>
                {t("Chưa xác định đoạn ống.","Pipe not yet identified.")}
              </div>
              <ArrowUpRight />
            </button>
            <button onClick={() => start("leak")}>
              <MapPin />
              <div>
                <b>{t("Rò đã xác minh", "Verified leak")}</b>
                {t("Đã có mã ống từ hiện trường.", "Use a pipe confirmed in the field.")}
              </div>
              <ArrowUpRight />
            </button>
          </section>
        )}
        <section className="panel block coach">
          <div className="row">
            <RadioTower />
            <b>{t("Diễn tập L-Town", "L-Town exercise")}</b>
          </div>
          <p>
            {engineer
              ? t(
                  "Lần đầu sử dụng? Phát lại tín hiệu để tập tiếp nhận nghi rò.",
                  "New here? Replay a signal to investigate a possible leak.",
                )
              : role === "lead"
                ? t(
                    "Kiểm tra phạm vi, duyệt và giao đội. Chỉ chốt khi đủ điểm đo.",
                    "Review impact, sign off and assign. Close after all checks.",
                  )
                : role === "field"
                  ? t(
                      "Nhận phiếu đã duyệt. Ghi việc đã làm và kiểm tra lại từng điểm.",
                      "Accept the order, log work and check each point.",
                    )
                  : t("Bạn có thể tra cứu hồ sơ và tải báo cáo.", "View cases and download reports.")}
          </p>
          {engineer && (
            <button className="primary" onClick={() => alerts()}>
              {t("Bắt đầu diễn tập", "Start exercise")}
              <ArrowRight />
            </button>
          )}
          <details>
            <summary>{t("Cách bàn giao giữa các vai", "How to switch roles")}</summary>
            <p>
              {t(
                "Dùng phiên đăng nhập riêng cho mỗi vai. Sau khi chuyển việc, người nhận mở Đến lượt tôi và kiểm tra mã phiếu. Khi tập một người, đăng xuất rồi đăng nhập bằng mã vai tiếp theo.",
                "Use separate sessions for each role. The recipient opens My turn. When practising alone, sign out and use the next role key.",
              )}
            </p>
          </details>
        </section>
      </div>
    </div>
  );
}

function Referral({item,t,refresh}){
  const [busy,wait]=useState(false),[error,fail]=useState(""),[cases,list]=useState([]);
  const [event]=useState(()=>crypto.randomUUID());
  const accepted=item.state==="acknowledged";
  useEffect(()=>{if(accepted)request("/api/cases").then(list).catch(()=>list([]))},[accepted]);
  async function submit(e){
    e.preventDefault();
    wait(true);
    try{
      refresh(await send("emergencies/"+item.id,{...Object.fromEntries(new FormData(e.currentTarget)),
        event_id:event,revision:item.revision||1,action:accepted?"resolve":"ack"}));
    }catch(err){fail(err.message)}finally{wait(false)}
  }
  return <>
    <small>{t("Nhật ký nội bộ. Phản hồi phải do đầu mối cung cấp.","Internal log. Record the external contact’s actual response.")}</small>
    {item.events?.map(e=><p key={e.event_id}>{dateText(e.at,true)} · {e.by} · {e.note} · {e.evidence}</p>)}
    {item.case_id&&<a href={"?case="+item.case_id}>{t("Mở ca liên quan","Open linked case")}</a>}
    {item.state!=="resolved"&&<form className="block" onSubmit={submit}>
      <label>{accepted?t("Kết quả xử lý","Outcome"):t("Người xác nhận và phản hồi","Contact and response")}<input required minLength="3" name="note" maxLength="500"/></label>
      <label>{t("Căn cứ phản hồi","Response evidence")}<input required minLength="3" name="evidence" maxLength="220"/></label>
      {accepted&&<label>{t("Ca liên quan nếu có","Linked case if any")}<select name="case_id"><option value="">—</option>
        {cases.map(c=><option key={c.id} value={c.id}>{c.pipe_id} · {c.id.slice(0,6)}</option>)}</select></label>}
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy} className="primary">{accepted?t("Ghi kết quả và kết thúc","Record outcome and close"):t("Ghi xác nhận tiếp nhận","Record acknowledgement")}</button>
    </form>}
  </>
}
