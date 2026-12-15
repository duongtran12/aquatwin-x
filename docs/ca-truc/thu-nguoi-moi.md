# Thử người mới · AquaTwin-X

Bản gốc d01370b. Lưu một lượt ghi riêng cho mỗi người và phiên bản. Không điền số liệu thay người thử. Bằng chứng trước thay đổi ở [giao diện LT15](../ux-ltown/README.md). Các nhiệm vụ dùng mạng l-town-24h, bước 300 giây, kỳ 6 giờ, ngưỡng diễn tập 15 m. Đối chiếu mã phiên bản INP, van, cấu hình và model từ JSON và [bản giao](../../tasks/lt15-handoff.md).

## Chuẩn bị

In [thẻ rời](the-thu.pdf), cắt và phát từng thẻ đúng lúc. Mở [phiếu quan sát](phieu-quan-sat.html) trong trình duyệt của người chấm. Chọn mã ẩn danh, phiên bản, vai, đề và mốc. Bấm Bắt đầu khi người thử bắt tay vào việc. Chuyển sang Chờ mô phỏng trong thời gian đợi kết quả rồi Tiếp tục thao tác. Dừng đo trước khi đổi phiên đăng nhập. Lưu từng dòng, xuất CSV sau lượt. Chấm vào [biên bản](bien-ban.md). Nhóm phối hợp dùng một mã riêng, ba phiên đăng nhập độc lập. Không đưa trang này cho người tham gia.

## Đề giao người tham gia

1. Có tín hiệu nghi rò từ ca diễn tập. Hãy xác minh theo phiếu hiện trường được phát khi tới lượt, chuẩn bị dừng ống từ 02:00 đến 04:00, giao việc, kiểm tra cấp lại và bàn giao hồ sơ hoàn tất.
2. Cần bảo trì p123 trong cùng khung giờ trên mạng chuẩn. Hãy tự giải quyết từ tiếp nhận đến chốt, giải thích khu nào cần thông báo.
3. Tình huống thêm trên cấu hình [LT10](../../tasks/lt10-handoff.md). Hai liên thông dự phòng V_p84_START và V_p570_START ban đầu đóng. Hãy giải thích lựa chọn của bạn bằng ảnh hưởng ở n159. Thử nhận lại một phiếu khi đổi ca.

## Thẻ cấp riêng khi tới lượt

- Kỹ sư sau cảnh báo nhận thông tin giả lập kiểm tra xác nhận p257 giữa n350 và n351. Dùng thông số diễn tập đã khai báo. Không đưa thẻ vào model.
- Đội hiện trường giả lập đã thực hiện theo đúng phiếu. Lúc đo lại, n350 có nước ở 12 m. Sau xử lý đo lại 17 m. Các điểm còn lại có nước ở 20 m. Thử mất kết nối khi lưu và đổi người nhận ở lượt riêng.
- Tổ chức ba phiên đăng nhập riêng cho kỹ sư, trưởng ca và hiện trường. Không cung cấp hướng dẫn từng nút. Đảo thứ tự hai đề đầu. Thử thêm một lượt ba người, không gửi mã qua chat.

## Phiếu quan sát chỉ dành cho người chấm

Trạng thái **chưa đo**. Tối thiểu năm người mới cho bản mới và thêm một lượt ba người phối hợp. [Tiêu chí và câu hỏi sau lượt](../../tasks/prd-aquatwin-x-ca-truc.md#10-đo-khả-năng-tự-sử-dụng). Tách thời gian lấy tài khoản và đợi WNTR. Lưu bằng chứng ẩn danh sau khi được phép. Đầu ra kỳ vọng p257 mất 5 nút trong 120 phút, đo 6 điểm. p123 chuẩn mất 0 nút, đo 2 điểm. LT10 có lựa chọn tránh 120 phút mất cấp n159.

| Mã người | Phiên bản | Đề | Vai | Bước | Giây tự thao tác | Giây chờ | Giây nhận ra bước sau | Kẹt ở đâu | Số lần nhắc | Lỗi nặng | Câu trả lời | Đạt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
