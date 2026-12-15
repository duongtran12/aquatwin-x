# LT13 · Hồ sơ và xuất tệp

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

[Báo cáo](../backend/app/services/reports.py) · [PDF](../frontend/src/operations/report.js) · [Tra cứu](../frontend/src/operations/Archive.jsx). Chạy Chromium qua Node Playwright, tìm theo mã, tải [PDF](../data/processed/ltown/finish-84f1ec7/report.pdf), [CSV](../data/processed/ltown/finish-84f1ec7/report.csv), [JSON](../data/processed/ltown/finish-84f1ec7/report.json). Dùng Python -X utf8 với PyMuPDF mở và render [trang 1](../data/processed/ltown/finish-84f1ec7/print-0.png), [trang 2](../data/processed/ltown/finish-84f1ec7/print-1.png), kiểm tra tiếng Việt và khung chữ. CSV có 782 × 73 dòng, 1 nút mất cấp lúc 02:00 khớp JSON và UI. Giải mã INP từ JSON, kiểm tra SHA-256.

[TestClient](../data/processed/ltown/finish-84f1ec7/lt13.json) mở LT09 thiếu options và mô phỏng đầu vào lịch sử không còn truy cập được. Kết quả cũ vẫn đọc được. Các lượt mới lưu cả INP và danh mục van trong kho frame. LT14 đo tải truy vấn và kiểm tra chạy đồng thời.
