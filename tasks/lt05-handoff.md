# LT05 · Cô lập theo từng đầu ống

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

[BFS theo đầu ống](../simulation/engine/isolation.py) đi ngược về phía nguồn rồi kiểm tra lại từ nguồn. Có các đường đi một chiều và nút giữa đoạn sửa. Phân biệt van đã đóng, chưa rõ, kẹt mở và thiếu van. [API](../backend/app/api/operations.py) ghi đề xuất cùng revision. Trong giao diện diễn tập, đánh dấu van không khả dụng mô phỏng tình huống kẹt mở.

`python -m pytest -q simulation/tests/test_isolation.py backend/tests/test_operations.py` trong Docker [đạt 6/6](../data/processed/ltown/lt05.txt). [Kiểm tra trực tiếp L-Town](../data/processed/ltown/lt05-isolation.json) bằng find_isolation cho p257 chọn V_p257_END và 5 nút tách nguồn. Khi van này kẹt mở, V_p258_START thay thế và thêm n351. p123 cần cả hai đầu, 0 nút mất kết nối. LT06 kiểm tra lại trạng thái động trong từng mốc WNTR.
