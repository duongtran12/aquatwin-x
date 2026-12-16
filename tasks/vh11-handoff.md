# VH11 · Theo dõi chuyển tin khẩn đến khi có phản hồi

Đầu vào `1e179ff` · FR06 · T08. Trước đây tin chuyển được tính ngay vào Đã xong, thử mới bị 422 vì chưa hỗ trợ căn cứ và hạn. Mở rộng JSON tại operation_urgent, API theo mã, đối chiếu phiên bản và mã sự kiện trong giao dịch, hàng đợi của người lập và trưởng ca cùng đơn vị. Ghi chứng cứ tiếp nhận trước khi kết thúc. Tin cũ thiếu hạn dùng giờ tạo để chuyển trưởng ca rà lại. Hạn gợi ý 15 phút cho diễn tập. Khi lùi giữ bản VH11, không dùng thống kê Đã xong cũ.

- `pytest -q backend/tests/test_shift.py backend/tests/test_vh_access.py backend/tests/test_emergency.py` 15 đạt. Chặn hai kỹ sư ngoài phạm vi và trưởng ca đơn vị khác, gửi trùng không lặp, chuyển tin được khi hết suất mô phỏng.
- Vite pilot và `node scripts/vh/referral.cjs` trên bản thử riêng. Edge 390×844, 1440×900, chặn yêu cầu mạng mô phỏng và phát lại. Cả hai lượt đi đủ chuyển → xác nhận → kết quả. `output/van-hanh/VH11/referral.log`, `referral-390.png` và `referral-1440.png`.
- Đây là nhật ký nội bộ. Phản hồi do người dùng ghi theo nguồn bên ngoài, chưa kiểm chứng đầu mối thật. VH12 tiếp tục kiểm soát thay đổi phiếu.
