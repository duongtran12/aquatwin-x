# AquaTwin-X · Kịch bản thuyết minh

**Mục tiêu** · Sau khi xem, người nghe giải thích được vì sao cần mô phỏng trước khi dừng ống và cần số đo sau khi sửa. Trình diễn trên L-Town với dữ liệu mô phỏng, van giả định, khóa theo vai. Các giờ trong ca là giờ diễn tập. Phần chờ tính toán và các thao tác ghi lặp được rút gọn.

## 1. Từ một điểm rò đến quyết định cấp nước

Đội vận hành cần sửa một đoạn ống từ hai giờ đến bốn giờ sáng. Nếu khóa van, khu nào sẽ mất nước? Sau khi sửa, làm sao biết nước đã về?

## 2. Hai cách bắt đầu một ca

AquaTwin-X giúp đội vận hành trả lời hai câu hỏi đó trước và sau khi sửa. Trên màn hình Việc trong ca, kỹ sư có thể tiếp nhận cảnh báo, hoặc lên lịch bảo trì.

## 3. Phát lại tín hiệu trên L-Town

Hãy bắt đầu với một ca nghi rò. Kỹ sư mở Cảnh báo rồi chọn Phát tín hiệu. Mạng L-Town mô phỏng 33 điểm đo áp lực và 3 điểm đo lưu lượng, mỗi 5 phút một mẫu.

## 4. 01:00   /   Cảnh báo nghi rò

Mô hình hồi quy logistic đã học các dấu hiệu thay đổi áp lực và lưu lượng. Lúc 01:00, điểm nghi rò vượt ngưỡng. Mã ống vẫn để trống vì cần kiểm tra tại chỗ.

## 5. Xác minh vị trí trước khi lập phiếu

Sau khi kiểm tra, đội hiện trường báo rò trên ống p257. Kỹ sư chọn Xác nhận rò, nhập mã ống, người xác minh và căn cứ, rồi lập phiếu.

## 6. Đặt khoảng thời gian sửa ống

Giả sử đội cần dừng ống từ 02:00 đến 04:00. Kỹ sư kiểm tra lịch và các giả định về điểm rò. Chọn Xác định van cô lập để tìm các đường nước có thể đi vào đoạn cần sửa.

## 7. Vì sao chỉ cần một van?

Trên sơ đồ này, chỉ cần đóng một van để chặn nguồn cấp vào p257. Số van cần đóng phụ thuộc vào các nhánh thông nhau và vị trí van trên mạng.

## 8. Thử trên mô hình trước khi quyết định

Kỹ sư chạy WNTR để mô phỏng nước sẽ chảy thế nào khi thay đổi trạng thái van. Có đường ống nối tới một nơi chưa chắc nước đến đó còn đủ áp lực.

## 9. 01:55   /   Trước khi cô lập

Chọn mốc 01:55. Cả 747 nút có nhu cầu đều được cấp đủ nước. 35 nút chỉ đo được đếm riêng. Mỗi nút trên bản đồ có thể đại diện cho nhiều nơi dùng nước.

## 10. 02:00   /   Năm nút mất cấp

Đến 02:00, van đóng. 742 nút vẫn đủ nước, nhưng 5 nút mất nước trong 2 giờ. Đây là lý do phải xem từng cụm. Tỷ lệ chung cao vẫn có thể che mất một khu bị gián đoạn.

## 11. 04:00   /   Dự báo khi mở lại

Khi mở lại lúc 04:00, mô hình dự báo cả 747 nút đều đủ nước. Đội hiện trường vẫn phải đo kiểm trước khi chốt ca.

## 12. Trình phương án có căn cứ

Kỹ sư đối chiếu đoạn ống, lịch, van và danh sách điểm ảnh hưởng. Sau đó ghi lý do chọn phương án và trình cho trưởng ca.

## 13. Trưởng ca kiểm tra và duyệt

Trưởng ca có thể trả phiếu kèm yêu cầu sửa. Trong ca này, lịch đã phù hợp nên trưởng ca duyệt. Phiên bản đã duyệt được khóa để cả đội thực hiện trên cùng một phiếu.

## 14. Năm nút ảnh hưởng, sáu điểm cần đo

Phiếu ghi 5 nút dự báo mất cấp và 6 điểm phải đo, gồm cả hai đầu đoạn sửa. Khi chưa có địa chỉ khách hàng, thông báo chỉ là bản nháp nội bộ theo mã nút.

## 15. Giao việc cho đúng đội

Trưởng ca chọn đội, nhập người nhận và hạn nhận phiếu. Ứng dụng phân biệt rõ việc đã giao và việc đội hiện trường đã xác nhận nhận.

## 16. Nhận phiếu tại hiện trường

Trên điện thoại, Lan kiểm tra mã ca và xác nhận nhận phiếu. Lúc này đội mới có thể ghi nhật ký vào đúng phiên bản đã duyệt.

## 17. Ghi nhận thao tác, sửa và khôi phục

Đội ghi giờ thực hiện, xác nhận sửa xong, rồi ghi nhận đã khôi phục van. Nút Lưu nhật ký chỉ ghi lại công việc. Ứng dụng không điều khiển van thật.

## 18. 04:02   /   Một điểm vẫn chưa đạt

Ở lần kiểm tra đầu, điểm n350 có nước nhưng chỉ đạt 12 mét cột nước. Ngưỡng của bài diễn tập là 15 mét. Phải ghi người xử lý và đo lại, ca vẫn chưa được chốt.

## 19. 04:05   /   Kiểm tra lại áp lực

Sau khi xử lý, đội đo lại n350 được 17 mét cột nước. Kết quả cũ vẫn được giữ. Trưởng ca chỉ được chốt khi đủ cả 6 điểm đạt yêu cầu.

## 20. 04:10   /   Đối chiếu và chốt ca

Trưởng ca xem nhật ký, xác nhận đã sửa xong, khôi phục van và đo đủ điểm. Bây giờ mới có căn cứ để chốt ca và khóa hồ sơ.

## 21. Lưu bằng chứng cho ca sau

Mở Hồ sơ ca để xem từng phiên bản và tải báo cáo PDF, bảng dữ liệu hoặc hồ sơ JSON. Khi cần đối chiếu, đội biết ai đã duyệt, dự báo ban đầu là gì và kết quả đo ra sao.

## 22. Lối vào thứ hai   /   Bảo trì theo lịch

Với bảo trì định kỳ, kỹ sư đã biết đoạn cần sửa nên vào thẳng Lên lịch bảo trì. Chọn ống p123, nhập lịch và lý do. Các bước cô lập, mô phỏng và bàn giao được dùng lại.

## 23. Cùng lịch sửa, tác động khác nhau

Vẫn dừng từ 02:00 đến 04:00, nhưng lần này mô hình cần hai van và dự báo không nút nào mất cấp. Những nhánh còn lại đủ sức cấp nước. Đội vẫn cần kiểm tra hai đầu ống sau khi sửa.

## 24. Dự báo trước, xác minh sau

Với AquaTwin-X, kỹ sư biết nơi nào có thể thiếu nước, trưởng ca biết phải giao việc gì. Đội hiện trường dùng số đo để xác nhận nước đã về. Đó là cách một ca đi từ cảnh báo đến quyết định có căn cứ.

## Để chạy lại

Dùng [hướng dẫn theo vai trò](README.md) trên bản Docker. Khi chuyển vai, mở đúng ca vừa lập. Trong kịch bản này, một van biên ở p257 là đủ theo mô hình. Năm nút mất cấp gồm n1, n347, n348, n349 và n350. Đo thêm n351 ở đầu kia đoạn sửa. Người diễn tập nhập 12 m và 17 m cho hai lượt đo n350, 20 m cho các điểm còn lại. Các giá trị này minh họa cách xử lý một điểm không đạt. Với p123 chuẩn, dừng ở bước xem dự báo để đối chiếu.

Kịch bản dùng bộ máy WNTR và mô hình Logistic Regression hiện có. Phần hướng dẫn có đáp án dành cho người thuyết trình. Khi thử mù CT14, chỉ phát [thẻ nhiệm vụ](the-thu.pdf) đúng giai đoạn.
