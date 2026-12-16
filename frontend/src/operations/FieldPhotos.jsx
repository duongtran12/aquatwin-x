import React, { useEffect, useState } from "react";
import { request } from "../api/client";
import { Camera } from "lucide-react";

function Photo({ url, image, t }) {
  const [small, setSmall] = useState("");
  const [large, setLarge] = useState("");
  const [error, fail] = useState("");
  const [full, expand] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    let object;
    request(url + (full ? "" : "?thumbnail=true"), { blob: true, signal: ctrl.signal })
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        object = URL.createObjectURL(blob);
        if (full) setLarge(object);
        else setSmall(object);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => {
      ctrl.abort();
      if (object) URL.revokeObjectURL(object);
    };
  }, [url, full]);
  const category = {
    before: t("Trước sửa", "Before"),
    after: t("Sau sửa", "After"),
    meter: t("Đồng hồ", "Meter"),
  };
  return (
    <button
      type="button"
      className="mh-photo"
      aria-expanded={full}
      onClick={() => {
        fail("");
        setSmall("");
        setLarge("");
        expand(!full);
      }}
    >
      {error ||
        ((full ? large : small) && <img alt={category[image.kind]} src={full ? large : small} />)}
      <small>
        {category[image.kind]} ·{" "}
        {image.sync === "local" ? t("Đã lưu tại máy", "Saved locally") : "S3 · " + image.sync}
      </small>
    </button>
  );
}

export default function FieldPhotos({ record, event, editable, photos, reload, t }) {
  const url = "/api/cases/" + record.id + "/photos";
  const [file, select] = useState(null);
  const [preview, show] = useState("");
  useEffect(()=>{
    if(!file||file.size>5*1024*1024){show("");return}
    const url=URL.createObjectURL(file);show(url);return ()=>URL.revokeObjectURL(url)
  },[file]);
  const [kind, choose] = useState(
    event.action === "reading" ? "meter" : event.action === "isolate" ? "before" : "after",
  );
  const [loading, wait] = useState(false);
  const [error, fail] = useState("");
  async function upload(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!file || loading) return;
    if (file.size > 5 * 1024 * 1024) {
      fail(t("Ảnh vượt 5 MB", "Photo exceeds 5 MB"));
      return;
    }
    const data = new FormData();
    data.append("photo", file);
    data.append("event", event.event_id);
    data.append("checksum", event.checksum);
    data.append("kind", kind);
    fail("");
    wait(true);
    try {
      const saved=await request(url, { method: "POST", body: data });
      form.reset();
      select(null);
      reload(saved.case);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const entries = photos.filter(
    (p) => p.event_id === event.event_id && p.checksum === event.checksum,
  );
  if (!entries.length && !editable) return null;
  return (
    <div className="mh-photos">
      {entries.map((p) => (
        <Photo key={p.id} url={url + "/" + p.id} image={p} t={t} />
      ))}
      {editable && entries.length < 3 && (
        <details>
          <summary>
            <Camera /> {t("Thêm ảnh", "Attach photo")} · {entries.length}/3
          </summary>
          <form onSubmit={upload} data-dirty={!!file}>
            <fieldset className="row wrap" disabled={loading}>
              <select
                value={kind}
                aria-label={t("Loại ảnh", "Photo type")}
                onChange={(e) => choose(e.target.value)}
              >
                {!(event.action==="repair"&&record.work.photo_policy==="repair_after")&&<option value="before">{t("Trước sửa", "Before")}</option>}
                <option value="after">{t("Sau sửa", "After")}</option>
                {event.action === "reading" && (
                  <option value="meter">{t("Đồng hồ", "Meter")}</option>
                )}
              </select>
              <input
                aria-label={t("Ảnh tối đa 5 MB", "Photo up to 5 MB")}
                type="file" capture="environment"
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => select(e.target.files?.[0])}
              />
              {preview&&<img src={preview} width="156" alt={t("Xem trước ảnh","Photo preview")}/>}
              <button>
                {loading ? "…" : error ? t("Thử lại", "Retry") : t("Lưu ảnh", "Save photo")}
              </button>
            </fieldset>
          </form>
          {error && (
            <p role="alert">
              {t("Chưa lưu ảnh", "Not uploaded")} · {error}
            </p>
          )}
        </details>
      )}
    </div>
  );
}
