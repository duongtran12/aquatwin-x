# VH10 · Kiểm chứng ca bảo trì và nghi rò từ hàng đợi đến chốt

Đầu vào `5cc18ad` · Mốc 1, FR01–05, FR07–10, FR13, FR15 · T01–02, T06. `options` thêm số phút mất cấp theo nút vào JSON, API giữ đường cấp ngược bị loại khi chạy thêm phương án. Ticket, Comparison, Impact, Handover, Guide và Field phân biệt trạng thái đầu, lượng thao tác, hướng van, lý do loại, ảnh hưởng và khả năng trình khi chỉ có một phương án. Lùi bằng bản sao VH09, không xóa lịch sử hay tính số theo nút cho hồ sơ cũ thiếu kết quả.

`node scripts/vh/journeys.cjs` lần lượt với `standard`, `bypass`, `leak`, `retry` trên VH10 sạch, pilot ẩn đáp án. Đăng nhập qua phiên riêng, chỉ thao tác bằng UI từ Việc trong ca, WNTR 1.5.0. Xem `output/van-hanh/VH10/`, nhật ký bốn tên trên, ảnh `bypass-rejected.png`, `bypass-compare.png`, `leak-intake.png`, `leak-visit-1.png`, `leak-visit-2.png`, `leak-measured.png`, `retry-draft.png` và `retry-closed.png`. Một số ảnh chốt lượt đầu chụp khi tác động còn tải, đã bổ sung đợi sơ đồ ở lượt cuối. Ảnh khảo sát và sửa là ảnh màn hình minh họa.

| Ca | Kết quả | Bấm + đổi trường qua sự kiện trình duyệt |
|---|---|---|
| p123 mạng mặc định | 0 phút-nút, 2 thao tác, chốt v16 | 20 + 20 |
| p123 hai nhánh đóng | n159 từ 120 xuống 0 phút, 1 → 3 thao tác. Loại đường n162 → p84 → n159 → p123. Chốt v21 | 30 + 26 |
| Nghi rò | Cảnh báo toàn mạng, thêm n350, 2 lượt 2 tổ, xác minh p257, dự báo 5 nút × 120 phút. n350 12 m 04:02 → 17 m 04:05, chốt v20 | 40 + 45 |
| Lỗi và thử lại | Mã ống không tồn tại bị chặn. Ngắt yêu cầu đầu, mở lại nháp, gửi đúng một lần, chốt v16 | 21 + 20 |

Đếm nút, liên kết, mở chi tiết và sự kiện đổi trường, không tính gõ từng ký tự, cuộn, tải lại, chờ, đăng nhập hoặc xác nhận hộp thoại hệ thống. Lượt so sánh 50,7 giây. Đây là số thao tác tự động, chờ VH23 đo người thật.

- `pytest -q backend/tests simulation/tests` 148 đạt, `npm --prefix frontend test` 33 đạt, build Vite pilot đạt. `pytest.log`, `node.log`. `deploy/pilot/verify_release.py` trên bản sao riêng, sửa kiểm tra tin cũ chỉ cho phép thông báo thu hồi không chứa ống. 32 phiên bản, 5 QR, XLSX, lỗi mô phỏng, thu hồi tài khoản và push giả lập đạt, `release2/release.log`.
- `VH_LOCAL=1 node deploy/pilot/check_sync.cjs` ở thư mục VH10, 5 phiên Edge, 30 lần ghi, p95 1557 ms, tối đa 3016 ms (`sync.log`). Backend chỉ nghe loopback. Chưa phát hành. VH11 dùng bản thử riêng kiểm chuyển tin ngoài hệ thống.
