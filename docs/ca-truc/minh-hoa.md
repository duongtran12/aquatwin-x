# Trình diễn AquaTwin-X trên L-Town

Mở [Minh họa](http://127.0.0.1:5191/?page=guide) trên máy đã chạy Docker. Đăng nhập bằng mã **viewer** để chỉ xem. Người tổ chức xem tệp `ltown-keys.json` trong thư mục dữ liệu đã cài, bản CD mặc định ở `output/playwright/ct/release-data`. Không chiếu màn hình khi lấy mã. Chọn biểu tượng phóng to để trình chiếu, nhấn Esc để thoát. Có thể dừng hoạt ảnh bằng nút tạm dừng.

**Câu mở đầu** — Khi sửa ống, làm thế nào để giữ nước cho dân mà vẫn ngăn nước chảy ngược vào chỗ sửa? AquaTwin-X cho phép kỹ sư thử trước trên mạng mô phỏng, rồi đối chiếu dự báo với ghi nhận sau sửa.

### 90 giây với p123

| Thời lượng | Thao tác | Điều cần chỉ trên hình |
|---|---|---|
| 0–15 giây | Giữ nước khi sửa ống → Trước khi sửa | Chỉ vòi n159. Nước đến qua p123. Hai nhánh dự phòng p84 và p570 ban đầu đóng. |
| 15–30 giây | Cách A | Một thao tác tách đoạn sửa. n159 mất cấp từ 02:00 tới 04:00. |
| 30–45 giây | Cấp ngược | Nét đứt đi từ n162 qua p84 và n159 trở về p123. Chỉ mở thêm p84 vẫn để nước tới đoạn sửa. Đây là kiểm tra kết nối. |
| 45–70 giây | So sánh A/B → Cách B → 3D | Cách B đóng cả hai đầu p123 và mở p84. Thêm 2 thao tác, giảm từ 120 xuống 0 phút mất cấp tại n159. Kéo xoay để chỉ hai van đỏ và vòi đang chảy. p570 cũng có phương án đồng hạng. |
| 70–90 giây | Hỏi về đoạn này → Vì sao thêm hai thao tác? → Mở bằng chứng | Xem mã van và so sánh. Nếu chọn một cặp khác, câu hỏi và số liệu theo cặp đang xem. |

Dùng **Mạng mở sẵn** để minh họa tình huống dễ hơn. Đóng hai đầu p123 đã đủ trong ca đó. Nước tự phân phối theo điều kiện thủy lực. Mũi tên biểu thị chiều dòng. Tốc độ hoạt ảnh, nhà và độ sâu ống chỉ để minh họa. Màu xanh lá ở van là mở, dấu × đỏ là đóng. Áp lực dùng mét cột nước, 15 m là ngưỡng của bài diễn tập.

### Từ cảnh báo đến chốt ca

1. **Cảnh báo** phát lại điểm nghi rò trên dữ liệu mô phỏng. Kỹ sư cần xác minh. Vị trí p257 do người diễn tập xác nhận, mô hình không tự định vị.
2. **Trước khi sửa → Cô lập** cho thấy hai nửa ống và kết quả WNTR. Số điểm đủ nước đổi từ 747 xuống 742. Có 5 điểm mất nước và 35 điểm chỉ theo dõi. Không có bảng quy đổi số hộ. 5 điểm × 120 phút = 600 phút-nút.
3. **Giao việc → Mở lại** cho thấy phiếu, đội nhận và dự báo 747 điểm đủ nước lúc 04:00. **Đo 04:02** cho thấy n350 chỉ đạt 12 m. **Đo 04:05** giữ lại lần đầu và bổ sung 17 m. Trưởng ca rà soát 6/6 điểm và điều kiện còn lại trước khi chốt.
4. **Hồ sơ → Tổng kết → Ca mẫu**. Mở dòng 04:02 để xem lại đúng mốc. Xuất CSV hoặc PDF. Đo đạt lần đầu là 5/6. Chỉ số theo ca chốt tách riêng dữ liệu cũ và bản thực hành.

### Tự thực hành và dự phòng

- **Kỹ sư** dùng **Tạo bản thực hành** để vào luồng nhập liệu riêng. Làm theo [quy trình ba vai](README.md). Hộp tin đánh dấu đã đọc độc lập với nhận việc. Đội hiện trường chỉ gắn ảnh sau khi sự kiện đã lưu. Giữ ảnh gốc tới khi xác nhận đồng bộ thành công.
- Khi mất Internet, giữ Docker chạy. Dùng 2D, hỏi bằng chứng cục bộ. Khi mất WebGL, chuyển 2D. Nếu trình duyệt không chạy, dùng video lưu sẵn hoặc [sơ đồ in](minh-hoa-p123.svg). Máy khác cần cài riêng vì máy chủ chỉ lắng nghe trên loopback.
- Chế độ xem mẫu dùng hồ sơ đã tính sẵn. Bản thực hành mới chạy lại mô phỏng sau khi nhập điều kiện. Mọi van đều giả định. Ứng dụng không tác động thiết bị thật.
- [Phiếu đánh giá MH16](phieu-mh16.pdf) gồm hai trang. Phát riêng trang 1, giữ trang 2 để chấm. Dùng [bộ CT14](thu-nguoi-moi.md) ở lượt độc lập, trước khi cho người thử mù xem hướng dẫn. Chờ kết quả thật.
