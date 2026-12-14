# LT10 · So sánh phương án

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

[Bộ tìm phương án](../simulation/ltown/options.py), [bộ giải](../simulation/ltown/impact.py), [API](../backend/app/api/operations.py) và [giao diện](../frontend/src/operations/Comparison.jsx). Chạy Python qua `docker exec -i aquatwin-ltown-api python -` với TestClient. Tạo ca p123 theo maintenance.json, giả định đóng V_p84_START và V_p570_START từ đầu. POST isolation, plans và compare. Thử thủ công đóng V_p123_START và mở V_p84_START, BFS loại vì vẫn cấp ngược. Duyệt cả 4 cấu hình mở liên thông trên cùng kỳ, cô lập lại rồi chạy WNTR. Một van làm n159 mất cấp 120 phút, 3 van giữ đủ nước. API choice và Chromium chọn phương án, số nút mất cấp đổi đúng 0 → 1. [JSON kèm đường còn cấp](../data/processed/ltown/finish-84f1ec7/lt10.json) · [Ảnh](../data/processed/ltown/finish-84f1ec7/lt10.png).

Mạng gốc có các tuyến đang mở. Ca mặc định chỉ có phương án cơ bản. Bảo trì có thể đề nghị lịch khác trong cùng chuỗi nhu cầu. Tập trên 8 cấu hình dùng GA seed 42, 8 lượt kể cả cơ bản, thử tính lặp lại trên 32 cấu hình với hàm điểm kiểm thử. Kết quả GA chỉ là tốt nhất tìm được trong ngân sách. LT11 khóa lựa chọn đủ điều kiện theo revision. Các nút ưu tiên và van dự phòng do người diễn tập khai báo.
