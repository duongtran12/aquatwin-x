import { stamp } from "./time.js";
import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import { caseCode, clock, labels } from "./common";
pdfMake.addVirtualFileSystem(fonts);

export function summaryPDF(filters,columns,rows,t) {
  pdfMake.createPdf({
    pageOrientation:"landscape", defaultStyle:{fontSize:10},
    content:[
      {text:t("AquaTwin-X · Tổng kết ca","AquaTwin-X · Shift summary"),fontSize:20,bold:true},
      {text:filters+" · "+new Date().toISOString(),margin:[0,10,0,12]},
      {text:t("Diễn tập L-Town · Phút-nút mất cấp dự báo, không quy đổi số hộ.","L-Town exercise · Predicted outage node-minutes, no household mapping."),margin:[0,0,0,10]},
      {table:{headerRows:1,widths:columns.map(()=>"*"),body:[columns,...rows].map(row=>[...row])},layout:"lightHorizontalLines"}
    ],
  }).download("AquaTwin-X.pdf");
}

export function pdf(report) {
  const { case: c, summary: s } = report;
  const vi = labels((v) => v);
  const heading = (text) => ({
    text,
    bold: true,
    fontSize: 14,
    color: "#115393",
    margin: [0, 14, 0, 6],
  });
  const table = (header, rows, widths) => ({
    table: {
      headerRows: 1,
      widths,
      body: [header.map((text) => ({ text, bold: true, fillColor: "#e6f0fa" })), ...rows],
    },
    layout: "lightHorizontalLines",
  });
  const actions = {
    submit: "Trình duyệt",
    approve: "Duyệt diễn tập",
    return: "Trả lại",
    isolate: "Cô lập",
    repair: "Sửa xong",
    restore: "Khôi phục",
    reading: "Đo kiểm",
    stuck: "Van kẹt",
    extend: "Gia hạn",
    replan: "Lập lại",
    close: "Chốt ca",
  };
  const content = [
    { text: "AquaTwin-X   /   " + caseCode(c), fontSize: 21, bold: true, color: "#07244b" },
    report.assumptions,
    report.source,
    heading(vi[c.type] + " · " + c.pipe_id + " · " + vi[c.state]),
    "Lịch dự kiến " +
      stamp(c, c.planned_start) +
      " – " +
      stamp(c, c.planned_end) +
      "  ·  Phiên bản hồ sơ " +
      c.revision,
    "Mạng " + c.versions.inp_hash.slice(0, 16) + "  ·  Van " + c.versions.valve_version.slice(0, 16),
    "Lượt tính " + c.plan_id + "  ·  Bước " + s.step_s + " s  ·  Áp lực yêu cầu " + s.required_m + " m",
    "Xác minh / ghi chú  " + (c.verified_by || "") + "  " + (c.notes || "—"),
    "Điểm ưu tiên  " + (c.priority?.join(", ") || "Chưa khai báo"),
  ];
  if (c.alert)
    content.push(
      "Cảnh báo " +
        stamp(c, c.alert.detected_at) +
        " · điểm " +
        c.alert.score.toFixed(4) +
        " · ngưỡng " +
        c.alert.threshold +
        " · model " +
        c.alert.model_version.slice(0, 12),
    );
  if (c.type === "leak")
    content.push(
      "Giả định rò từ " +
        stamp(c, c.start_time) +
        " · " +
        c.area +
        " m² · vị trí " +
        c.position_percent +
        "%",
    );
  content.push(
    heading("Kết quả mô phỏng WNTR"),
    table(
      ["Kịch bản", "Mất nước tối đa", "Yếu tối đa", "Thất thoát (m³)"],
      s.phases.map((p) => [
        vi[p],
        s.comparison[p].peak_out,
        s.comparison[p].peak_weak,
        s.comparison[p].loss_m3.toFixed(2),
      ]),
      ["*", "auto", "auto", "auto"],
    ),
    heading("Thao tác dự kiến"),
    table(
      ["Van", "Trước", "Trong", "Sau"],
      s.actions.map((a) => [
        a.valve_id,
        ...[a.before, a.status, a.before].map((state) => (state === "OPEN" ? "Mở" : "Đóng")),
      ]),
      ["*", "auto", "auto", "auto"],
    ),
    heading("Phạm vi ảnh hưởng theo lịch van"),
  );
  const intervals = Object.entries(s.intervals).flatMap(([id, list]) =>
    list.map((v) => [id, vi[v.status], stamp(c, v.start), stamp(c, v.end), vi[v.baseline]]),
  );
  content.push(
    intervals.length
      ? table(["Nút", "Trạng thái", "Từ", "Đến", "Nền"], intervals, ["auto", "*", "auto", "auto", "*"])
      : "Duy trì đủ nước ở các nút tiêu thụ.",
  );
  if (s.warnings.length || !report.inputs) content.push("Cần đối chiếu kết nối hoặc phiên bản đầu vào.");
  content.push(
    { text: "Nhật ký diễn tập", pageBreak: "before", fontSize: 18, bold: true },
    heading("Lịch sử phiên bản"),
    ...report.history.map(
      (v) =>
        "v" +
        v.revision +
        " · " +
        v.updated_at +
        " · " +
        (vi[v.state] || v.state) +
        " · " +
        (v.actor || "—"),
    ),
    heading("Xét duyệt"),
    ...(c.decisions || []).map(
      ({ request: r }) => actions[r.action] + " · " + r.operator + " · " + r.reason,
    ),
    heading("Ghi nhận hiện trường"),
  );
  if (!c.field?.length) content.push("Chưa có ghi nhận.");
  for (const e of c.field || [])
    content.push(
      [
        stamp(c, e.minute * 60),
        actions[e.action],
        e.asset,
        e.actual_status,
        e.expected_end && "đến " + stamp(c, e.expected_end * 60),
        e.pressure_m != null && e.pressure_m + " m · " + (e.supplied ? "có nước" : "mất nước"),
        e.operator,
        e.note,
        e.owner,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  if (c.progress) content.push("Còn kiểm tra  " + (Object.keys(c.progress.pending).join(", ") || "0"));
  pdfMake
    .createPdf({
      content,
      pageMargins: [38, 42, 38, 46],
      defaultStyle: { fontSize: 10, lineHeight: 1.3 },
      footer: (i, total) => ({
        text: caseCode(c) + "   ·   " + i + " / " + total,
        alignment: "center",
        fontSize: 9,
      }),
    })
    .download(caseCode(c) + ".pdf");
}
