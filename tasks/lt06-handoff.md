# LT06 · Tác động WNTR theo mốc

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

Chạy trong image backend tại /app với dữ liệu LT01. `python -m simulation.ltown.check_impact` qua API thật. [Rò p257](../data/processed/ltown/leak-api.json) 16,29 s, thất thoát 64,04 → 21,30 m³ trong 6 giờ. 5 nút mất nước 02:00–04:00. [Bảo trì p123](../data/processed/ltown/maintenance-api.json) 8,85 s, 747 nút tiêu thụ đủ nước. Số liệu mô phỏng, van giả định, Real WNTR. Các tệp có mốc và kích thước phản hồi.

`python -m pytest -q simulation/tests/test_ltown_impact.py simulation/tests/test_isolation.py backend/tests/test_operations.py` → [14 đạt](../data/processed/ltown/lt06.txt). LT07 lấy hình học và từng mốc qua /api/plans/{id}/impact, LT08 đối chiếu tín hiệu gốc trước cô lập.
