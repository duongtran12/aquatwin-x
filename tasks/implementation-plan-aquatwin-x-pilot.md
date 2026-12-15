# Kế hoạch thực thi theo phiên Codex · AquaTwin-X Pilot

[PRD](prd-aquatwin-x-pilot.md) · [Hiện trạng, số tiền và cách mở web](../docs/ca-truc/bao-cao-pilot.md) · [Phiếu MH16](../docs/ca-truc/phieu-mh16.pdf)

## Quyết định kiến trúc

Điện thoại hoặc laptop → HTTPS tại Nginx → API FastAPI chỉ nghe loopback → SQLite trên ổ bền. Cùng một mạng L-Town, một bộ hồ sơ chuẩn. Web dùng tệp tĩnh dựng ở máy phát triển. API chạy model có trọng số sẵn, WNTR và tổng hợp dữ liệu. Gemini là dịch vụ ngoài cho ca mẫu được phép. Kiểm tra sức khỏe riêng với khả năng trả lời câu hỏi. Giữ MajorMatch chạy độc lập.

**Thứ tự ưu tiên** — khóa bản báo cáo đang chạy. Làm tài khoản và giao việc trước khi thêm push. Trợ lý hướng dẫn và giải thích có thể triển khai trên dữ liệu mẫu trước phần phân tích lịch sử. Chỉ chuyển tải sang máy cá nhân sau khi đo được nghẽn. Không đổi hạ tầng khi chưa có lý do và số liệu.

## Mốc đã thực hiện

- [x] **PL00** · Đối chiếu chủ tài khoản EC2, gói Free, dung lượng máy, DNS, giá và hạn sử dụng. Không gọi Cost Explorer tính phí hoặc bật thêm dịch vụ.
- [x] **PL01** · Chạy ứng dụng trên máy chủ chung, giới hạn container, tách Nginx và DB, xác nhận 3 mẫu, chạy mới ca p123, kiểm tra MajorMatch.
- [x] **PL02** · Cấp 5 mã cá nhân tạm thời theo 4 vai. Kiểm thử phiên, 401, 403, ví dụ và Gemini. Đóng truy cập công cụ thí nghiệm trên pilot.
- [x] **PL03** · PWA cơ bản, manifest, icon, HTTPS, trang mất mạng. Kiểm tra Chromium và màn 390×844. Còn bước cài thiết bị thực trong PL14.

## Phần việc tiếp theo

| Phiên | Nối từ | Hạng mục và tệp bắt đầu | Điều kiện kết thúc |
|---|---|---|---|
| PL04 · Quan sát dịch vụ | PL01 | Bổ sung trạng thái quản trị qua `deploy/pilot/pilot.py`, API và màn Trạng thái. Đo thời gian giải gần nhất, hàng chờ, phiên bản model, lỗi khởi chạy và trạng thái Gemini có mốc | Mô phỏng hỏng solver, mất Gemini, mất mạng. Phân biệt chưa thử, đang chạy, lỗi và dùng dự phòng. Không gọi Gemini mỗi lần thăm dò. Ngoài quyền quản trị chỉ thấy trạng thái tối thiểu |
| PL05 · Danh tính | PL02 | Tạo migration người dùng, đội, vai, phiên, lời mời. Chuyển từ `members.db` và `Access.jsx` sang danh tính cá nhân của API. Mời một lần, thu hồi phiên, quản trị thành viên | Sao lưu và lùi được schema. Hai người cùng vai đăng nhập riêng, thu hồi một người không làm mất phiên người kia. Từ chối tài khoản bị khóa qua cả liên kết cũ |
| PL06 · Giao việc đích danh | PL05 | Sửa `Coordination.jsx`, `Field.jsx`, `backend/app/services/shift.py` và endpoint coordination. Chọn người từ đội, hiển thị người nhận và hạn. Phiếu cũ thiếu ID đưa vào hàng đối chiếu | Trưởng ca giao A, B cùng vai không đọc được tài liệu riêng và không nhận thay. Chuyển B, A bị thu hồi, xử lý đồng thời trả 409 đúng chỗ |
| PL07 · Hộp tin theo người | PL06 | Mở rộng `evidence.py` và `Inbox.jsx`. Thêm người nhận vào thông báo, số thứ tự, liên kết, read receipt và outbox cùng giao dịch lưu ca | Giao, trả, quá hạn, đo chưa đạt và chuyển người đúng một lần. Xem tin không nhận việc. Giao dịch thất bại không để tin mồ côi |
| PL08 · Đồng bộ trực tiếp | PL07 | SSE theo người với cookie phiên, tắt đệm Nginx cho luồng sự kiện. Con trỏ phục hồi, thăm dò dự phòng, cảnh báo biểu mẫu cũ. Đồng bộ cả thanh đếm | 30 thay đổi trên hai trình duyệt, p95 dưới 5 giây với 5 người. Rớt mạng, đổi vai, mở tab lại không sót hoặc nhân đôi |
| PL09 · Điện thoại và push | PL03, PL07 | Trang thiết bị, xin quyền theo thao tác, Web Push VAPID, lưu endpoint có chủ sở hữu, bấm mở phiếu. Xóa liên kết khi đăng xuất và xử lý 404/410. Bổ sung trạng thái lưu nháp ngoại tuyến | Thử Android và iOS Home Screen khi mở, nền, đóng và từ chối thông báo. Không dùng chung đăng ký trên máy đổi người. Ảnh lỗi có thể thử lại riêng |
| PL10 · Chat hướng dẫn | PL02 | Tạo kho hướng dẫn VI/EN có phiên bản từ `docs/ca-truc`. Thêm nút toàn ứng dụng tại `OperationsApp.jsx`, tái sử dụng `AskCase.jsx`. Phân loại ý định và truy xuất điều kiện nút theo vai, trạng thái | 10 câu hướng dẫn có liên kết hợp lệ. Hỏi ở màn không có ca vẫn dùng được. Đổi người xóa ngữ cảnh. Chạy được khi thiếu khóa |
| PL11 · Chat phân tích ca | PL10 | Tách hàm tạo dữ kiện trong `explanation.py`. Chuẩn hóa nút, cặp kế hoạch, thời điểm, nguồn và đơn vị. Cho Gemini chọn ý giải thích có dẫn chứng. Chỉ gửi dữ liệu mẫu hợp lệ. Giới hạn lượt lưu trong DB | Giữ 20 câu cũ. Đổi A/B, quay mốc, phiên bản cũ, yêu cầu tương lai, 429, timeout và mã bịa không làm rò dữ liệu. Câu trả lời kèm nút mở bằng chứng |
| PL12 · Chat lịch sử | PL05, PL11 | Dùng chung truy vấn `insights.py` với `Insights.jsx` và `report.js`. Thêm hàm lấy top điểm đo lại, so kỳ và đối chiếu dự báo với đo. Không để model tự viết SQL | 10 câu lịch sử khớp bản xuất kể cả khoảng trống và đổi ngày. Mẫu p257 cho 600 phút-nút, 5/6 điểm đạt lần đầu. Thử 10 ca phân quyền hoặc dữ liệu đối nghịch |
| PL13 · Máy cá nhân dự phòng | PL04, có bằng chứng nghẽn | Đưa phép tính vào hàng đợi một worker. Laptop chủ động nhận việc qua HTTPS có xác thực, không mở cổng máy. Chỉ gửi mô hình và tham số được phép. Heartbeat, lease, kiểm tra phiên bản, thời hạn và checksum | Ngắt laptop giữa lượt, EC2 lấy lại việc hoặc hiển thị mẫu có nhãn. Không nhân đôi kết quả. Đo chênh lệch thời gian và RAM trước khi bật |
| PL14 · Nghiệm thu | PL04–12, PL13 nếu bật | Kiểm thử độc lập ba vai và một người cùng vai không được giao. Chạy CT14 và MH16 riêng. Kiểm tra khôi phục, hạn tài khoản, chi phí, PWA và MajorMatch | Có bằng chứng người thật, số liệu lỗi, biên bản, danh sách giới hạn còn mở. Chỉ triển khai bản đã qua hồi quy |

## Giao diện trợ lý cần giao cho lập trình viên

- `POST /api/assistant/query` nhận mode, question, language, case_id, revision, plan_ids, node, seconds, event_id, filters và conversation_id tùy màn hình. Server tự suy ra user và quyền. ID hội thoại không dùng để vượt quyền.
- Trả về answer, provider, as_of, sources, limitations, allowed_links và context_version. Nguồn chỉ gồm dữ kiện người hỏi có quyền xem. Ví dụ mở mốc 04:02 sẽ chỉ truy vấn các số đo đến mốc đó.
- `GET /api/me/inbox?after=…` và `GET /api/me/events` trả cập nhật theo phiên. `POST /api/cases/{id}/assignment` nhận assignee_id, revision, checksum và idempotency_key. `POST /api/me/devices` yêu cầu quyền chủ thiết bị. Mọi thao tác ghi dùng API nghiệp vụ riêng.
- `GET /api/admin/status` trả số liệu rút gọn không lộ thông tin máy. `POST /api/workers/heartbeat` và đường nhận việc chỉ triển khai nếu PL13 được kích hoạt. Đây là hợp đồng đề xuất.

## Kỷ luật phát hành

1. Trước mỗi phiên, đọc PRD và báo cáo. Kiểm tra nhánh thật. Không sửa nhầm worktree cũ. Sao lưu SQLite bằng SQLite Backup hoặc admin backup, sao lưu danh tính riêng. Dùng dữ liệu tách riêng cho mọi thử nghiệm ghi.
2. Chạy `python -m pytest -q backend/tests simulation/tests`, `npm --prefix frontend test` và `npm --prefix frontend run build` theo phạm vi. Với pilot, build thêm Vite theo tên miền và cờ pilot, đóng gói PWA, chạy kiểm tra HTTPS, login, manifest và API. Không lấy image nhánh main làm bản pilot khi chưa kiểm tra lớp giới hạn truy cập.
3. Chạy kịch bản mới trên bản sao. Mỗi lần bàn giao ghi commit, thay đổi schema, lệnh, kết quả, ảnh đã lọc nếu cần, vấn đề còn lại và điều kiện quay lui. Không ghi mã, URL có token, dữ liệu riêng hoặc tệp bí mật.
4. Giữ trang báo cáo ổn định. Triển khai bằng thư mục phát hành mới, sao lưu bản cũ, kiểm tra Nginx trước reload và thử cả hai website sau đổi. Hỏng thì quay lại site và container trước, không xóa DB. Không tự động cập nhật máy EC2 từ nhánh chưa nghiệm thu.
5. Trước hết hạn, kiểm tra lại tài khoản, số dư và CPU credit. Hết thời hạn thử thì từ chối mã hết hạn. Chỉ tắt phần AquaTwin-X nếu cần, không dừng EC2 dùng chung.

**Prompt cũ trước khi thực hiện PL04 · lưu để đối chiếu**

> Đọc tasks/prd-aquatwin-x-pilot.md, tasks/implementation-plan-aquatwin-x-pilot.md và docs/ca-truc/bao-cao-pilot.md. Thực hiện PL04 trên bản thử cô lập, kiểm tra vai, trạng thái lỗi và dự phòng, sau đó ghi bằng chứng. Giữ MajorMatch và bản báo cáo hiện tại nguyên vẹn. Không bật hạ tầng trả phí, không gửi dữ liệu riêng ra ngoài.

## Mở rộng trước nghiệm thu · Thứ tự thực hiện có hiệu lực

Giữ các mã ban đầu. PL14 luôn đứng cuối. Cập nhật dòng của từng phiên sau khi chạy, ghi rõ phạm vi có chứng cứ và điều kiện chờ.

| Phiên | Phụ thuộc và công việc | Kiểm chứng | Tiến độ |
|---|---|---|---|
| PL04 | PL01 · trạng thái quản trị | Phân quyền, runtime và lỗi | Đã kiểm tra quyền, lỗi 503 và cache trên EC2. Chờ thử lỗi kết nối kéo dài |
| PL04A | PL04 · nền WNTR độc lập, cache và bản đồ FR23–24 | DB mới, lỗi, đúng khung, local và EC2 | Đạt trên DB trống và EC2. 289 mốc WNTR, 782 nút, lưu lượng có dấu, cache và xử lý lỗi |
| PL05 | PL02 · tài khoản, mời, thu hồi | Phiên riêng, phân quyền, di trú | Đạt đăng nhập 5 mã cũ và quản trị, mời một lần, thu hồi riêng. Có chức năng cấp lại lời mời |
| PL06 | PL05 · giao theo danh tính | A nhận, B bị chặn, đổi người | p123 giao lan rồi chuyển bao, kiểm tra API quyền và hộp tin cả hai chiều đạt |
| PL06A | PL06 · phiếu điện tử, ảnh và nghiệm thu FR21–22 | Sáu trạng thái, đo lại, trả lại, tự nhận người | p123 v19 trên DB thử đã ghi ảnh, trả đo lại và chốt. Chờ thử nghiệp vụ với người mới |
| PL07 | PL06 · inbox và outbox | Cách ly người đọc, chống lặp | Thông báo và biên nhận theo tài khoản. Đã thử chuyển người trong ca p123 |
| PL08 | PL07 · đồng bộ trạng thái | Nhiều cửa sổ, mạng rớt, xung đột | 30 thay đổi với 5 phiên Edge trên cùng máy, p95 nhận tín hiệu 1,529 giây. Chờ thiết bị và mạng yếu |
| PL09 | PL03, PL07 · PWA và push | Đăng ký thiết bị, thu hồi, ngoại tuyến | Đã cấu hình VAPID và thử hủy đăng ký lỗi 410 bằng mô phỏng. Chờ push Android và iOS thực |
| PL09A | PL04A, PL06A · snapshot, phiên bản, QR FR20 | Bất biến, lỗi và quyền tài liệu | p123 thử có 30 bản. EC2 5/5 tài liệu có PDF và SHA. Kiểm tra đúng QR, quyền, tải lại và giữ nguyên qua phát hành |
| PL09B | PL09A · 5 mẫu A4 FR19 | Dữ liệu thật từ ca, sơ đồ và ảnh, đọc QR | Đọc ngược QR trên đủ DX CV TB NT KC, kiểm tra A4 và XLSX qua bản sao thử |
| PL09C | PL09B · thư viện PDF, in và xuất FR25–26 | Loại TXT, đọc CSV/XLSX/JSON và xem di động | Đạt xem và đổi phiên bản PDF trên HTTPS ở 1440 và 390 px. Chờ in giấy |
| PL10 | PL05 · trợ lý hướng dẫn | Mở xuyên màn hình, chỉ dẫn theo vai | Trợ lý VI và EN từ thanh công cụ. Đã thử 11 chủ đề |
| PL11 | PL10 · phân tích ca | Cặp kế hoạch và căn cứ đúng mốc | Giữ giải thích theo ca và hạn mức lưu SQLite. Thử ca p123 và từ chối bản cũ |
| PL12 | PL11 · lịch sử | Đối soát tổng kết, giới hạn dữ liệu | 10 truy vấn theo ống. p257 khớp 600 phút-nút và 5/6 điểm đạt lần đầu. Đã thêm ghép mốc đo và so kỳ, chờ kiểm thử đủ tổ hợp |
| PL13 | PL04 · chỉ bật worker riêng khi có bằng chứng nghẽn | Đo thực tế và quyết định | Không kích hoạt. Chưa thấy nghẽn phải chuyển WNTR sang laptop |
| PL14 | Tất cả phiên trên · kiểm thử, khôi phục, phát hành và báo cáo | Ghi riêng nghiệm thu kỹ thuật và thử người thật | Đã triển khai 770dd28, kiểm tra dữ liệu và MajorMatch. 129 Python, 33 frontend đạt. Chờ CT14, MH16 và thiết bị thật |


## Bàn giao ngày 15/12/2026

- [x] Đã chuyển bản 770dd28 lên EC2. [Báo cáo và hướng dẫn](../docs/ca-truc/bao-cao-pilot-pl14.md) · [Lệnh và bằng chứng](../docs/ca-truc/kiem-chung-pl14.md).
- [x] Đã thử thao tác trọn ca trên dữ liệu cách ly và kiểm tra chỉ đọc trên website. Giữ dữ liệu cũ, bản sao và phương án quay lui. PL13 chưa cần kích hoạt.
- [ ] Đo thao tác của 5 người mới và một lượt phối hợp ba vai. Ghi CT14 và MH16 riêng. Chưa có biên bản người thật.
- [ ] Kiểm tra cài đặt và push trên Android, iOS, camera, quét QR, in A4, mạng không ổn định và tình huống mất máy chủ. Bổ sung ma trận câu hỏi và đối chiếu theo kỳ.
- [ ] Kiểm tra lại tài khoản, tín dụng và hạn pilot trước khi quyết định gia hạn. Giữ nguyên MajorMatch.
