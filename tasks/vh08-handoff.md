# VH08 · Giao đo lại theo điểm và giới hạn quyền theo lượt

Đầu vào `edb3431` · FR09, T04. Tên ngoài danh bạ được nhận trước sửa. API `point-jobs`, `point_work`, `field` và pilot nay kiểm cùng đội, gắn mã điểm, phiên bản, hạn và người giữ đến khi nhận. Việc con trong JSON của ca, lưu cùng giao dịch và lịch sử, không cấp thêm quyền mở ca. Hộp tin, hàng đợi, màn ghi và `PointJob` dùng mã riêng. Dùng 30 phút làm hạn gợi ý diễn tập, có thể đổi. Khi lùi, giữ bản mới để đối chiếu việc con, tách bản VH07 trước khi mở ghi.

- `pytest -q backend/tests` 98 đạt rồi thêm tình huống giữ và giao lại. `pytest -q backend/tests/test_point_work.py` 2 đạt sau định dạng, Ruff đạt trên hai file mới. Có thử người lạ, hạn quá khứ, nhận trùng và nhận muộn, hai điểm, giao lại sau khi đối chiếu. `npm --prefix frontend test` 33 đạt, Vite pilot thành công.
- `node scripts/vh/point.cjs` trên bản sao VH07, Edge 390×844. Tổ 02 ghi n347 12 m, tổ 03 có thông báo và việc, GET ca trả 403. Nhận rồi đo 17 m. Tổ 02 thấy kết quả sau tải lại, chỉ n347 được gỡ. Xem `output/van-hanh/VH08/point.log`, `delegate.png` và `point.png`.
- VH09 còn n1, n348, n349, n351. Kiểm tra gửi đủ bằng chứng và chặn chốt ngay trên máy chủ. Chưa xác minh thiết bị thật.
