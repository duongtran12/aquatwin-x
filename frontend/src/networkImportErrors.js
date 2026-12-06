const messages = [
  [/^Only EPANET \.inp files/, "Chỉ nhận file mạng EPANET .inp."],
  [/^The uploaded network file is empty/, "File mạng đang rỗng."],
  [/^The uploaded network file exceeds/, "File mạng vượt giới hạn 5 MB."],
  [/^The INP file must use UTF-8/, "File INP cần được lưu với mã hóa UTF-8."],
  [/^INP node, pipe or coordinate row is malformed/, "Một hàng nút, ống hoặc tọa độ bị sai cấu trúc. Hãy kiểm tra các cột trong file INP."],
  [/^WNTR is required to verify/, "Cần cài WNTR trên backend để kiểm tra file INP."],
  [/^INP is missing \[([^\]]+)\]/, (_, section) => `File INP thiếu mục [${section}]. Hãy bổ sung mục này trong EPANET rồi nhập lại.`],
  [/^INP \[OPTIONS\] must declare/, "Trong [OPTIONS], khai báo UNITS hợp lệ, ví dụ LPS hoặc GPM."],
  [/^INP \[TIMES\] must declare DURATION/, "Trong [TIMES], khai báo DURATION, ví dụ 24:00."],
  [/^INP \[TIMES\] must declare HYDRAULIC/, "Trong [TIMES], khai báo HYDRAULIC TIMESTEP, ví dụ 1:00."],
  [/^INP \[TIMES\] DURATION must be/, "DURATION phải từ 1 giờ đến 7 ngày."],
  [/^INP HYDRAULIC TIMESTEP must divide/, "HYDRAULIC TIMESTEP phải chia hết DURATION và tạo tối đa 288 khoảng."],
  [/^INP needs at least two nodes/, "Mạng cần ít nhất 2 nút và 1 ống."],
  [/^INP needs at least one/, "Mạng cần ít nhất một nguồn trong [RESERVOIRS] hoặc [TANKS]."],
  [/^INP contains duplicate node IDs/, "ID nút bị trùng. Mỗi nút cần một ID riêng."],
  [/^INP contains duplicate link IDs/, "ID ống/bơm/van bị trùng. Mỗi phần tử cần một ID riêng."],
  [/^Junctions are not connected to a reservoir or tank: (.+)\.$/, (_, nodes) => `Các nút ${nodes} chưa nối tới nguồn nước. Hãy kiểm tra các ống kết nối.`],
  [/^Link (\S+) references an unknown node/, (_, link) => `Ống hoặc phần tử ${link} nối tới ID nút không tồn tại.`],
  [/^WNTR could not read this INP/, "WNTR không đọc được file INP. Kiểm tra các hàng dữ liệu và ID tham chiếu trong EPANET."],
  [/^WNTR could not complete the hydraulic simulation/, "WNTR không chạy được mô phỏng thủy lực. Kiểm tra áp lực nguồn, nhu cầu và thông số ống trong EPANET."],
  [/^INP line (\d+): section header/, (_, line) => `Dòng ${line}: tên mục cần có dạng [PIPES].`],
  [/^INP line (\d+): \[COORDINATES\]/, (_, line) => `Dòng ${line}: tọa độ cần ID nút hợp lệ, X và Y.`],
  [/^INP line (\d+): coordinate values/, (_, line) => `Dòng ${line}: tọa độ phải là số hữu hạn và mỗi nút chỉ xuất hiện một lần.`],
];

export function describeNetworkImportError(message, language) {
  if (language !== "vi") return message;
  for (const [pattern, translation] of messages) {
    const match = message.match(pattern);
    if (match) return typeof translation === "function" ? translation(...match) : translation;
  }
  return message;
}
