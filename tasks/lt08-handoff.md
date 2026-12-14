# LT08 · Cảnh báo nối vào phiếu

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

Chạy `python -m pytest -q backend/tests/test_operations.py simulation/tests/test_ltown_detector.py simulation/tests/test_ltown_impact.py` → [14 đạt](../data/processed/ltown/lt08.txt). Có kiểm thử model hỏng, thiếu mẫu, sai phiên bản, gửi lại, nhảy mốc và lệch tín hiệu. Phát một mốc 300 giây mỗi tick, chỉ tính từ cửa sổ đã đến. Điểm chấm do model sinh. Giao diện tự dừng ở cảnh báo đầu tiên.

Chromium · [01:00 báo nghi rò, chưa điền mã ống](../data/processed/ltown/lt08-signal.png) → nhập p257 và xác nhận giả định → [cô lập](../data/processed/ltown/lt08-valves.png) → [kết quả](../data/processed/ltown/lt08-impact.png) · ca `d0c248eff1674d2a989227bef37e6c73`. Đối chiếu 24 mốc × 36 kênh trước 02:00 với mẫu giữ riêng, atol 1e-9 và rtol 1e-7 theo đơn vị SI. Ghi nhận thay đổi tham số là biến thể. [Thử kết luận báo nhầm](../data/processed/ltown/lt08-dismiss.png) sau reload, không tạo phiếu. LT09 chạy lại qua kịch bản tự động và ghi hình.
