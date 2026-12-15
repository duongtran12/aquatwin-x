# AquaTwin-X · Báo cáo cập nhật pilot

**Ngày 15/12/2026 · Bản ứng dụng `770dd28` · [Mở website](https://aquatwinx.vanhoang.online/)**

Bản pilot trên EC2 phục vụ diễn tập có đăng nhập đến hết **19/12/2026 theo giờ Việt Nam**. Đã kiểm tra kỹ thuật trên máy phát triển và EC2. Nghiệm thu với người dùng và thiết bị thật còn mở.

## Một ca làm việc

| Vai | Thao tác trên web hoặc PWA | Kết quả cần thấy |
|---|---|---|
| Kỹ sư | Mở **Bản đồ**, chọn mốc giờ và ống. Với bảo trì, tạo phiếu và đặt thời gian dừng. Với cảnh báo, xác minh vị trí trước khi lập phiếu. | Bản đồ có dòng chảy bình thường dù chưa từng xử lý ca. Cảnh báo nghi rò vẫn cần người xác minh. |
| Kỹ sư | Xác định phạm vi cô lập, chạy WNTR, so sánh phương án cùng lịch và trình duyệt. | So sánh nút yếu, mất cấp, thời lượng, lượng thất thoát và số thao tác. Giữ nguyên phương án đơn giản khi đã đáp ứng mục tiêu. |
| Trưởng ca | Mở **Việc trong ca**, xem đề xuất và bản đồ, trả lại kèm lý do hoặc duyệt. Giao cho một thành viên hiện trường và đặt hạn nhận. | Phiếu có mã phiên bản, người nhận và thông báo. Có thể đổi người trước khi nhận. |
| Hiện trường | Đăng nhập đúng tài khoản, mở **Hộp tin**, kiểm tra mã bản duyệt rồi nhận việc. Ghi từng thao tác, sửa xong, hoàn trả, ghi số đo và ảnh. | Mở tin chưa nhận việc. Hệ thống lấy người ghi từ phiên. Khi mất mạng, kiểm tra nháp lưu trên thiết bị và gửi lại. Ảnh phải tải thành công riêng. |
| Trưởng ca | Đối chiếu từng điểm sau phục hồi. Trả lại điểm cần đo kèm lý do hoặc chốt khi đạt và đã xử lý yêu cầu thông báo. | Đo lại giữ nguyên lần đo trước. Biên bản nghiệm thu và báo cáo kết thúc có thể tra cứu sau khi chốt. |
| Quản trị | Mở **Quản trị** để xem dịch vụ, mời thành viên, cấp lại mã một lần hoặc thu hồi phiên. | Mời mới tạo mã một lần. Phiên có thời hạn tối đa 12 giờ, bị giới hạn thêm bởi ngày hết hạn pilot. Cấp lại mã làm mất hiệu lực phiên trước. |

Khi diễn tập nhiều vai trên một máy, sử dụng các hồ sơ trình duyệt tách biệt. Các tab chung hồ sơ dùng chung cookie. Giữ mã ngoài Git và ngoài ảnh chụp. Mã cũ của 5 tài khoản hiện hữu được bảo toàn. Mã quản trị lưu riêng trên máy triển khai.

## Cách kiểm tra ngay

1. Vào [Bản đồ](https://aquatwinx.vanhoang.online/?page=map), đổi giờ rồi chọn ống. Giá trị áp lực hiển thị theo mét cột nước, lưu lượng theo L/s. Hướng chuyển động lấy từ dấu lưu lượng. Tốc độ hoạt ảnh chỉ phục vụ minh họa. Mất kết quả WNTR sẽ có cảnh báo và nút thử lại.
2. Mở [Hồ sơ](https://aquatwinx.vanhoang.online/?page=history) với quyền trưởng ca. Chọn ca p123 đã duyệt, mở **Hồ sơ PDF**, chọn mã và phiên bản. Dùng **Tải PDF**, **Mở toàn màn hình** hoặc **In A4**. Khi quét QR, đăng nhập đúng người có quyền. Không chuyển trạng thái ca thật để thử giao diện.
3. Dùng dấu hỏi ở thanh trên. Chọn lịch sử và nguồn **Ca mẫu**, nhập p257, hỏi “Đối chiếu dự báo”. Mẫu có 600 phút-nút mất cấp, 5/6 điểm đạt lần đầu và n350 đo lại. Phút-nút cộng thời gian của từng nút, không quy đổi ra số hộ. Đối chiếu áp lực chỉ ghép khi trùng nút và mốc, không tự nội suy. Để so kỳ, chọn cả ngày bắt đầu và kết thúc.
4. Trong **Minh họa**, mở kịch bản so sánh và phần hỏi về ca. Gemini chỉ được phép sắp xếp dữ kiện mẫu công khai đã lọc khi người dùng bật. Trợ lý ở hồ sơ nội bộ dùng quy tắc và truy vấn tại máy chủ. Nếu Gemini không khả dụng, vẫn có trả lời cục bộ. Không có thao tác điều khiển van qua chat. Bản này không thực hiện thêm cuộc gọi Gemini thật.
5. Trên điện thoại, cài từ trình duyệt hoặc thêm vào màn hình chính. Mở ứng dụng đã cài, đăng nhập và chọn **Bật thông báo trên thiết bị** trong dấu hỏi. Nếu từ chối hoặc thiết bị không hỗ trợ, theo dõi **Hộp tin**. Đăng xuất trước khi giao máy cho người khác.

## Tài liệu và dữ liệu

| Mã | Khi tạo | Nội dung chính |
|---|---|---|
| DX | Chạy mô phỏng và thay đổi trạng thái đề xuất | Sơ đồ, kết quả WNTR, phương án và lý do duyệt hoặc trả |
| CV | Duyệt, giao và ghi nhận thực hiện | Van, kế hoạch, danh tính, checklist, đo và ảnh đã lưu |
| TB | Duyệt hoặc cần rà soát thông báo | Khoảng thời gian và nhóm nút bị ảnh hưởng. Chỉ là dự thảo nội bộ |
| NT | Đủ điều kiện nghiệm thu, trả đo lại hoặc chốt | Từng lần đo, ngưỡng, kết quả kiểm tra, ảnh và nhận xét |
| KC | Chốt | Dự báo, diễn biến, ngoại lệ, kết quả và số lần đo lại |

Một lần lưu tạo dữ liệu phiên bản trong cùng giao dịch với ca. Tiến trình nền dựng PDF từ bản ghi đó. Mở sớm có thể dựng ngay. Tệp đã lưu có SHA-256 và nhật ký truy cập. Đổi người nhận làm thay đổi quyền đọc cả bản trước. QR chỉ dẫn đến mã tài liệu ngẫu nhiên. SHA-256 hỗ trợ kiểm tra toàn vẹn, chưa có chữ ký số hay kho lưu chống sửa của bên thứ ba. CSV phục vụ chuỗi theo nút, XLSX có bảng tóm tắt WNTR và số đo, JSON giữ cấu trúc hồ sơ.

## Kết quả kỹ thuật

| Kiểm tra | Bằng chứng ngày 15/12 |
|---|---|
| Hồi quy | 129 kiểm thử Python và 33 kiểm thử frontend đạt. Vite build thành công, có cảnh báo kích thước gói và cảnh báo thư viện TestClient. |
| Nền | WNTR 1.5.0, 289 mốc cách nhau 300 giây gồm cả điểm cuối 24 giờ, 782 nút. Lúc 00:00 trên máy thử có 747 nút đủ nước và 35 nút theo dõi. EC2 ghi nhận cache 0,01 giây trong một lượt kiểm tra. Khi gây lỗi đầu vào mô phỏng, API trả 503. |
| Nghiệp vụ | Ca thử p123 trên DB riêng hoàn tất ở v19, có chuyển người, ảnh thử, trả đo lại và 30 bản tài liệu. Cả năm loại giải mã đúng QR, tải lại cùng byte. Người bị thay bị chặn. Mã mời đã dùng không đăng nhập lại được. |
| Đồng bộ | 30 thay đổi trong 5 phiên Edge độc lập trên cùng máy. p95 đến tín hiệu làm mới là 1.529 ms, tối đa 1.532 ms. Chưa đo thời gian vẽ xong trên điện thoại mạng yếu. |
| Điện thoại và desktop | Edge 390 × 844 và 1440 × 900 trên HTTPS. Mở bản đồ, hỏi lịch sử p257, xem phiếu và đổi nhanh phiên bản. So sánh byte PDF đang xem với bản đã chọn đều khớp. Thử phản hồi push 410 bằng mô phỏng, không gửi tin thử tới người thật. |
| EC2 | 5 tài khoản cũ và quản trị đăng nhập thành công. Thiếu phiên nhận 401, ngoài quyền quản trị nhận 403. Mở lại PDF và kiểm tra QR đúng miền, đúng mã. 5/5 tài liệu của ca có sẵn đã được dựng. |
| Dữ liệu | SQLite kiểm tra toàn vẹn đạt. Truy vấn so với bản sao không thiếu dòng trong operation_cases, operation_events, run_history, field_images hoặc members. Không ghi thêm ca kiểm thử lên website. |
| MajorMatch | HTTPS 200 sau cả hai lần đổi bản. Thời điểm khởi động container giữ nguyên 13/12/2026 05:48:09 UTC. |

Các lệnh và đường dẫn kiểm chứng có trong [biên bản kỹ thuật](kiem-chung-pl14.md). [PRD](../../tasks/prd-aquatwin-x-pilot.md) và [kế hoạch](../../tasks/implementation-plan-aquatwin-x-pilot.md) giữ tiến độ trước khi mở rộng.

## Giới hạn và quyết định nghiệm thu

- **Chưa nghiệm thu người thật.** Dùng [phiếu quan sát](phieu-quan-sat.html) và [phiếu MH16](phieu-mh16.pdf) cho 5 người mới và lượt phối hợp ba vai. Cần kiểm tra cài PWA, quyền camera, push khi đóng ứng dụng trên Android và iOS, in giấy và quét QR bằng máy thật.
- **Phạm vi diễn tập L-Town.** Van giả định, chưa có địa chỉ hộ, số đo thử do người kiểm tra nhập và ảnh thử. Không phát hành thông báo cho cư dân. Biết sẵn đoạn ống cần sửa vẫn cần kiểm tra khả năng cấp nước sau cô lập theo cụm. Không dùng phiếu này làm lệnh điều khiển thiết bị.
- **Dữ liệu và đồng bộ.** Máy local và EC2 dùng cơ sở dữ liệu khác nhau. Bản local cần cùng mã nguồn, biến nguồn gốc URL, runtime và tài khoản pilot để thử chức năng cá nhân. Chưa xác minh lại Docker Desktop trên máy Windows. Chưa kiểm thử phục hồi thảm họa toàn máy, gửi lại push khi mạng lỗi kéo dài hay mọi tổ hợp thiết bị dùng chung. Chưa kiểm chứng toàn bộ ma trận câu hỏi đối nghịch và từng tổ hợp lịch sử.
- **Chi phí.** AWS CLI trả gói FREE đang ACTIVE với 158,51026 USD tín dụng khi kiểm tra. Giữ nguyên EC2 t3.small dùng chung, giới hạn API 0,60 CPU và 640 MiB. Không tạo dịch vụ AWS mới, không bật S3/SNS thật hay gói trả phí. Tín dụng thay đổi theo toàn tài khoản, chưa thể cam kết hóa đơn bằng 0. PL13 không kích hoạt vì chưa ghi nhận nghẽn cần laptop. Kiểm tra lại mức sử dụng trước khi gia hạn pilot.
