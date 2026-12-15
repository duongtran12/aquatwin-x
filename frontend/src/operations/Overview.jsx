import React, { useEffect, useState } from "react";
import { RadioTower, Wrench, ChevronRight } from "lucide-react";
import NetworkDiagram from "./NetworkDiagram";
import { request } from "../api/client";
import { caseCode } from "./common";

export function Overview({ geo, items, open, start, alerts, role, t, Records }) {
  const [preview, show] = useState(null),
    [pipe, select] = useState("");
  const engineer = role === "engineer" || role === "local";
  const recent = items.find(
    (c) => c.plan_id && !c.origin && !c.standby?.length && c.network_id === "l-town-24h",
  );
  const plan = recent?.plan_id;
  useEffect(() => {
    if (!plan) return;
    const controller = new AbortController();
    const read = (phase) =>
      request("/api/plans/" + plan + "/impact?phase=" + phase + "&seconds=0", {
        signal: controller.signal,
      });
    Promise.all([read("baseline"), read("geometry")])
      .then(([frame, model]) => {
        if (controller.signal.aborted) return;
        const byId = new Map(geo.links.map((l) => [l.id, l]));
        const matches =
          model.links.length === geo.links.length &&
          model.links.every(({ id, source, target, diameter }) => {
            const link = byId.get(id);
            return (
              link && link.source === source && link.target === target && link.diameter === diameter
            );
          });
        show(matches ? { frame, model } : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) show(null);
      });
    return () => controller.abort();
  }, [plan, geo]);

  return (
    <>
      <div className="cols home">
        <NetworkDiagram
          geo={preview?.model || geo}
          frame={preview?.frame}
          onPipe={select}
          t={t}
          sourceLabel={
            preview
              ? t("Mô phỏng nền", "Baseline") + " · " + caseCode(recent) + " · 00:00"
              : t("Sơ đồ kết nối", "Connectivity")
          }
        />
        <div className="desk">
          {engineer ? (
            <section className="starters">
              <h2>{pipe ? t("Xử lý ống ", "Work on ") + pipe : t("Bắt đầu công việc", "Start work")}</h2>
              <button onClick={alerts}>
                <RadioTower />
                <div>
                  <b>{t("Kiểm tra nghi rò", "Investigate a possible leak")}</b>
                  {t(
                    "Phát số đo, xem cảnh báo và xác minh vị trí rò.",
                    "Replay readings, review alerts and verify the leak.",
                  )}
                </div>
                <ChevronRight />
              </button>
              <button onClick={() => start("maintenance", pipe)}>
                <Wrench />
                <div>
                  <b>
                    {t("Lên lịch bảo trì", "Schedule maintenance")}
                    {pipe && " · " + pipe}
                  </b>
                  {t(
                    "Thử đóng van để biết nơi nào sẽ thiếu nước và trong bao lâu.",
                    "Simulate valve closure to check who loses supply and for how long.",
                  )}
                </div>
                <ChevronRight />
              </button>
              <button className="manual" onClick={() => start("leak", pipe)}>
                {t("Đã xác minh rò · Lập phiếu", "Verified leak · Create case")}
                {pipe && " " + pipe}
                <ChevronRight />
              </button>
            </section>
          ) : (
            <section className="block">
              <h2>
                {role === "viewer"
                  ? t("Tra cứu mạng lưới", "Explore the network")
                  : t("Công việc trong ca", "Shift work")}
              </h2>
              <p>
                {role === "field"
                  ? t(
                      "Mở phiếu đã duyệt để ghi thao tác van và kiểm tra cấp lại.",
                      "Open approved work to record valve actions and verify supply.",
                    )
                  : role === "lead"
                    ? t(
                        "Mở phiếu chờ duyệt để xem tác động. Kiểm tra nhật ký trước khi chốt ca.",
                        "Review pending work and check field readings before closure.",
                      )
                    : t(
                        "Chọn ống để xem thông số. Mở hồ sơ để xem diễn biến và tải báo cáo.",
                        "Inspect a pipe or open a case for its timeline and reports.",
                      )}
              </p>
            </section>
          )}
          <div className="brief">
            <b>{t("Mạng cấp nước L-Town", "L-Town water network")}</b>
            <p>
              {t(
                "Chọn ống trên sơ đồ để xem hai đầu nối, chiều dài và đường kính.",
                "Select a pipe to inspect endpoints, length and diameter.",
              )}
            </p>
            {preview && (
              <p>
                {t(
                  "Vệt sáng chỉ chiều và vận tốc tương đối. Chọn ống để đọc lưu lượng và vận tốc tại 00:00.",
                  "Pulses show direction and relative speed. Select a pipe for flow and velocity at 00:00.",
                )}
              </p>
            )}
            <small>
              {geo.links.filter((l) => l.type === "pipe").length} {t("ống", "pipes")} ·{" "}
              {geo.nodes.filter((n) => n.type === "junction").length} {t("nút", "nodes")} ·{" "}
              {geo.nodes.filter((n) => n.type === "reservoir").length} {t("nguồn", "sources")}
            </small>
          </div>
        </div>
      </div>
      <Records items={items.slice(0, 5)} open={open} t={t} />
    </>
  );
}
