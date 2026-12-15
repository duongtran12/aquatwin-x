# CT12 · Giờ qua ngày và gia hạn

Kiểm tra gốc 20:00, dừng 21:00, mở lại 03:00 hôm sau. 145 khung so với phép tính từ nửa đêm, 4 nút, 1 bơm và lịch 2 van. Gia hạn giữ dự báo gốc và yêu cầu rà soát.

Lệnh chính trên bản thử tách biệt · `python -m scripts.check_overnight`. [Bằng chứng](../docs/ca-truc/bang-chung/overnight.txt) · [Môi trường, bộ kiểm tra đi kèm và giới hạn](../docs/ca-truc/README.md) · [Kế hoạch](implementation-plan-aquatwin-x-ca-truc.md)

Kiểm tra văn bản qua ngày, giờ gia hạn, nhóm nước yếu và mất cấp bằng test_overnight_notice_preserves_forecast_and_review. [Đã kiểm tra PDF, CSV và JSON](../docs/ca-truc/bang-chung/verify.txt) tại phiên bản 10 sau gia hạn. CT13 phân biệt lịch gốc và thời gian dự kiến mới. Không ngoại suy các khung thiếu.
