# CT02 · Nguồn việc theo quyền

Kiểm tra bốn vai và phân trang 10 ca. API lọc theo vai, lịch, loại, từ khóa, tách cảnh báo chưa lập phiếu và tin khẩn. Không có khóa trả 401, vai không được ghi trả 403.

Lệnh chính trên bản thử tách biệt · `python -m pytest -q backend/tests/test_shift.py`. [Bằng chứng](../docs/ca-truc/bang-chung/checks.json) · [Môi trường, bộ kiểm tra đi kèm và giới hạn](../docs/ca-truc/README.md) · [Kế hoạch](implementation-plan-aquatwin-x-ca-truc.md)

CT03 dùng /api/work-items. Khóa theo vai chỉ phù hợp diễn tập.
