# VH24 · Chờ đơn vị và dữ liệu đã đối chiếu

Đầu vào `106915c` · FR14–15, FR19–23. Đã chuẩn bị biểu mẫu và kiểm điều kiện theo [mục 7 PRD](prd-aquatwin-x-van-hanh.md). Không có biên bản VH23, đơn vị tiếp nhận, địa bàn, hồ sơ hiệu chỉnh và thẩm quyền vận hành. Quyết định hiện tại là **giữ phạm vi diễn tập L-Town**. Chưa làm quan sát thật, chưa xác nhận lợi ích thực địa.

## Trước khi bắt đầu

| Người xác nhận | Bằng chứng cần có | Trạng thái |
|---|---|---|
| Trưởng vận hành | Đơn vị, khu vực, ca bảo trì đã chọn, quy trình hiện hành, người chịu trách nhiệm, hạn phản hồi, nguyên tắc dừng | Chờ |
| Phụ trách tài sản | Mã mạng, ngày cập nhật, đối chiếu tuyến, trạng thái và khả năng thao tác, điểm ưu tiên, thông tin chưa biết | Chờ |
| Kỹ sư mô hình | Phiên bản mô hình, giờ, nhu cầu, kiểm định bằng số đo, sai lệch chấp nhận được từng điểm | Chờ |
| Phụ trách hiện trường | Quy trình độc lập, thiết bị cho phép, quy tắc đo và lưu ảnh, thời gian mất mạng, xác nhận đã gửi đủ | Chờ |
| Quản trị và phụ trách dữ liệu | Phạm vi xử lý, thời hạn lưu, kiểm quyền, máy phục hồi riêng, biên bản người thứ hai, ngưỡng mất dữ liệu và thời gian khôi phục | Chờ |
| Nhóm đánh giá | Kết quả thử VH23, tiêu chí chi phí, lợi ích, sai lệch và quyết định sau quan sát | Chờ |

## Mẫu ghi một ca quan sát song song

Ghi trên bản sao được phép trong nơi lưu của đơn vị. Giữ dữ liệu cá nhân và sơ đồ nội bộ ngoài Git. Dùng ca bảo trì đã biết tuyến trước. Nhân viên có thẩm quyền tự xử lý theo quy trình đơn vị. App chỉ dự báo để so sau đó. Không dùng lệnh thử làm chỉ thị hiện trường, không gửi thông báo ra ngoài. Giữ AI tắt ở mạng mới, chỉ tiếp nhận tin thủ công.

1. Mã ca ẩn danh ______ · mã mạng và phiên bản ______ · khu vực ______ · múi giờ ______ · khung dự kiến ______ · khung thực hiện ______
2. Phương án đơn vị chọn ______ · căn cứ ______ · phương án ứng dụng đề xuất trước khi biết kết quả ______ · phiên bản tính ______ · điểm khác biệt ______
3. Từng điểm ghi theo [bảng đối chiếu trống](../docs/ca-truc/vh24-doi-chieu.csv). Chỉ tính chênh lệch bằng số đo trừ dự báo khi cùng điểm, đơn vị, cấu hình và thời gian. Không điền 0 cho giá trị thiếu. Ghi giờ đo đạt tách khỏi thời điểm khôi phục thực tế nếu biết.
4. Thời gian chuẩn bị ca theo cách cũ ______ · thời gian với ứng dụng ______ · thời gian cập nhật mạng ______ · đào tạo ______ · số lần nhập lại ______ · việc phải xử lý bên ngoài ______
5. Kết quả kiểm tra dữ liệu và quyền ______ · vấn đề phát sinh ______ · điều kiện dừng chạm ngưỡng ______ · giải pháp và người theo dõi ______
6. Quyết định sau quan sát ☐ tiếp tục ☐ giới hạn ☐ dừng · căn cứ ______ · người duyệt ______ · ngày ______

Dừng mở rộng khi nhầm tài sản, sai quyền, mất bằng chứng, không phục hồi được hoặc vượt ngưỡng đã thống nhất. Bảo toàn bằng chứng, đối chiếu thủ công và quay về quy trình hiện hành. Không dựa vào một ca để hứa giảm thất thoát toàn mạng.

[Đọc báo cáo kỹ thuật và các giới hạn](../docs/ca-truc/bao-cao-van-hanh-vh24.md). Phiên này không thay đổi phần mềm hoặc cơ sở dữ liệu.

Kiểm thử tài liệu tại thời điểm bàn giao. Đủ 24 tệp, các liên kết cục bộ của báo cáo và bộ hướng dẫn cuối mở được, CSV chỉ có hàng tiêu đề. Không có kết quả thực địa để kiểm. Khi thay đổi biểu mẫu cần giữ phiên bản đã dùng cùng biên bản gốc.
