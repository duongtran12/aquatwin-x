# CT07 · Đọc tác động và so sánh

Kiểm tra WNTR qua ba khung. Số nút mất cấp p257 là 0 → 5 → 0, p123 chuẩn là 0 → 0 → 0. Ca LT10 có cấu hình mất cấp n159 trong 120 phút và cấu hình ba thao tác tránh mất cấp. Xem trước giữ nguyên phiên bản. Thử bỏ một trong hai van ở p123, ứng dụng loại phương án và [tô đường cấp còn lại](../docs/ca-truc/bang-chung/backfeed-map.png). Thử chặn một khung bằng HTTP 404 trên Playwright, bấm Thử lại tải được khung thật. Test Python kiểm tra 429 khi hai lượt tính đều bận và GA dừng ở 8/16 cấu hình bằng hàm chấm điểm kiểm thử. Số liệu thủy lực lấy riêng từ WNTR.

Lệnh chính trên bản thử tách biệt · `node scripts/check_shift.cjs`. [Bằng chứng](../docs/ca-truc/bang-chung/comparison.png) · [Môi trường, bộ kiểm tra đi kèm và giới hạn](../docs/ca-truc/README.md) · [Kế hoạch](implementation-plan-aquatwin-x-ca-truc.md)

CT08 chỉ trình lựa chọn đã ghi. Không suy ra số hộ hoặc lịch vận hành thật.
