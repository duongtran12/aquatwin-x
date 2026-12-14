# LT04 · Hồ sơ chung trên SQLite

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

[API](../backend/app/api/operations.py) dùng [kiểu ca riêng](../backend/app/schemas/operations.py) và [kho hồ sơ](../backend/app/services/operations.py) trong cùng DB lịch sử. POST /api/cases chấp nhận bảo trì với leaks rỗng, ca rò thủ công cần xác minh. Các thao tác dùng request_id, revision và giao dịch SQLite. Cảnh báo xác nhận lặp chỉ mở một ca. Dữ liệu cũ và payload đa rò được giữ qua các API thí nghiệm.

Đã chạy `python -m pytest -q backend/tests/test_operations.py backend/tests/test_simulations_api.py backend/tests/test_history.py` trong Docker. [19 bài đạt](../data/processed/ltown/lt04.txt), có thử migration, sai mạng, sai thời gian, báo nhầm và hai yêu cầu đồng thời. LT05 nhận mã ca và revision. LT06 sẽ ghi run_history khi chạy kế hoạch.
