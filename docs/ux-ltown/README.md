# AquaTwin-X · Vận hành trên bản đồ L-Town

Bản kiểm tra ngày 15/12/2026. Các ảnh trước và sau dùng cùng bản dữ liệu trên Docker. Mở [ứng dụng cục bộ](http://127.0.0.1:5191/) và đăng nhập bằng mã vai trò của ca trực.

## Từ tín hiệu đến quyết định

- **Kỹ sư** mở Cảnh báo, phát số đo và kiểm tra cảnh báo nghi rò. Khi có kết quả xác minh, chọn ống trên bản đồ hoặc tìm theo mã. Khi bảo trì theo lịch, chọn thẳng ống trên Tổng quan rồi chọn Lên lịch bảo trì.
- **Kỹ sư** nhập thời gian, kiểm tra danh sách van và đường cấp còn lại. Kết quả cô lập chỉ cho biết kết nối. Chạy mô phỏng WNTR để xem trước, trong và sau khi dừng ống. Đối chiếu các nút ưu tiên, mức cấp và thời gian gián đoạn trước khi trình duyệt.
- **Trưởng ca** xem tác động, duyệt hoặc trả phiếu kèm lý do. **Đội hiện trường** ghi thao tác, sửa chữa, tái cấp và số đo kiểm tra. Trưởng ca chốt sau khi đủ điều kiện. **Người xem** tra cứu hồ sơ và báo cáo theo quyền.

## Vấn đề ban đầu và thay đổi

| Trước, trên bản 750c9da | Sau | Lợi ích |
| --- | --- | --- |
| Tổng quan tách các lựa chọn khỏi bản đồ. Nhiều nút giống nhau cùng xuất hiện | Gắn lựa chọn công việc với ống đang xem, ưu tiên nguồn, bể và vùng ảnh hưởng | Giữ ngữ cảnh từ chọn ống sang lập phiếu |
| Ticket.jsx dòng 19 dùng datalist cho 905 ống. Impact.jsx dòng 233 liệt kê 782 nút | Chọn trực tiếp, tìm theo tiền tố, tối đa 6 gợi ý, hỗ trợ phím mũi tên, Enter và Escape | Tìm nhanh vị trí, tránh cuộn danh sách dài |
| Khó đọc hai phía của điểm rò ở tỷ lệ toàn mạng | Dựng ống và mối nối bằng Three.js, tập trung vào đoạn sửa và các nút tách nguồn. Đặt chiều dòng, lưu lượng và vận tốc bên dưới sơ đồ | Đọc riêng hai đoạn, kể cả khi dòng đổi chiều |
| Phải cuộn để tìm bước tiếp theo | Chỉ dẫn theo vai trò và trạng thái, liên kết tới duyệt, hiện trường hoặc báo cáo | Biết hồ sơ đang chờ ai và cần làm gì |
| Dễ bỏ thay đổi khi chuyển trang, khó nhận ra giờ không hợp lệ | Cảnh báo khi rời phiếu đang sửa, kiểm tra giờ, xác nhận trước các thao tác quan trọng, giữ vị trí nhật ký sau khi ghi | Hạn chế nhập lại và thao tác nhầm |

## Ảnh chụp trên Chromium

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Đăng nhập | [Cũ](before-login.png) | [Mới](after-login.png) |
| Tổng quan | [Cũ](before-home.png) | [Mới](after-home.png) · [Chọn p257](after-selected.png) |
| Bảo trì p123 | [Cũ](before-ticket.png) | [Mới](after-ticket.png) |
| Rò p257 | [Cũ](before-impact.png) | [Trước cô lập](after-flow.png) · [Sau cô lập](after-impact.png) |
| Điện thoại 390 × 844 | [Cũ](before-mobile.png) | [Mới](after-mobile.png) |

![p257 trước khi đóng van](after-flow.png)

![Năm nút mất nước sau khi cô lập p257](after-impact.png)

## Đọc bản đồ

- Kéo để di chuyển. Dùng nút cộng, trừ hoặc đặt tiêu điểm lên sơ đồ rồi dùng các phím mũi tên, +, − và Home. Đổi 2D/3D để xem mặt bằng hoặc góc nghiêng. Dòng chảy bật hoặc tắt vệt chuyển động. Chế độ giảm chuyển động tắt vệt lúc mở.
- Trang Tổng quan dùng khung nền 00:00 của hồ sơ phù hợp và ghi mã nguồn dữ liệu trên sơ đồ. Khi thiếu khung phù hợp, chỉ hiển thị kết nối. Màn Tác động dùng đúng pha và mốc giờ đã chọn. WebGL 2 không khả dụng sẽ chuyển sang 2D.
- Three.js dựng ống theo tọa độ và cao độ có sẵn. Lớp SVG nhận thao tác và vẽ dòng. Hướng theo dấu lưu lượng Q của WNTR. Vận tốc trung bình bằng 4|Q|/(πD²) khi Q tính bằng m³/s và D bằng m. Tốc độ vệt sáng mang tính tương đối. Độ dày ống được phóng đại cho dễ đọc. Van đóng hoặc lưu lượng gần 0 thì không vẽ dòng chạy.
- Lúc 01:55 trên p257, nước đi từ n351 tới điểm rò với 6,145 L/s và 0,782 m/s. Phía còn lại đi từ điểm rò tới n350 với 0,220 L/s và 0,028 m/s. Lúc 02:00 có 5 nút mất cấp, lúc 04:00 còn 0. Bảo trì p123 có 0 nút mất cấp cả ba mốc. Số nút không quy đổi thành số hộ.

## Giới hạn của AI và dữ liệu

Model Logistic Regression phiên bản `3cc505c77b91` đã học trên 648 cửa sổ dữ liệu. Bộ xử lý lấy 7 đặc trưng từ 33 kênh áp lực và 3 kênh lưu lượng. Ngưỡng cảnh báo 0,90. Trong bộ kiểm tra nhỏ, model phát hiện 5/6 sự kiện và không báo nhầm trong 10 giờ 40 phút âm tính. Khi mở rộng, model phát hiện 6/12 trên ống mới và 8/19 lần phát sinh rò mới trong chuỗi mô phỏng năm 2019, với 22,17 cảnh báo ngoài cửa sổ ghép mỗi ngày. Cần kỹ sư xác minh vị trí. Xem [huấn luyện](../../tasks/lt03-handoff.md), [kiểm định mở rộng](../../tasks/lt14-handoff.md) và [bản giao](../../tasks/lt15-handoff.md).

L-Town là mạng diễn tập, các van cô lập là giả định. Không có luồng cảm biến hiện trường hay điều khiển van thật. Quyền, API, mô hình và quy tắc thủy lực được giữ nguyên.

## Kiểm chứng

- `npm --prefix frontend test` đạt 29/29. `npm --prefix frontend run build` thành công. Vite cảnh báo gói báo cáo PDF lớn. Three.js tải riêng khi mở bản đồ 3D.
- [Kiểm tra luồng L-Town](../../scripts/check_ltown.cjs) với Playwright tại cổng 5181/8011. Đã thử phát, tạm dừng, tiếp tục, tải lại, cảnh báo, xác minh, nhu cầu tăng, trạng thái bình thường, van kẹt, mất API rồi thử lại, công cụ cũ, giao diện song ngữ và 11 ảnh trong bản trình diễn ngoại tuyến. Kiểm tra trực tiếp số liệu hai phía điểm rò, cả ba mốc thời gian và trạng thái ở từng pha đã chọn.
- [Kiểm tra bàn giao](../../scripts/check_delivery.cjs) trên bản phục hồi riêng tại cổng 5192/8022, cùng máy. Hai ca chốt thành công với 17 và 13 phiên bản. Đã kiểm tra quyền của bốn vai trò, phản hồi 401/403, nhật ký, phiếu công tác, thông báo và xuất tệp. [Kiểm tra tệp](../../scripts/verify_delivery.py) xác nhận mỗi ca có PDF 2 trang, CSV 57.086 dòng dữ liệu và JSON khớp lịch sử.
- Đã thử trên Chromium bản Docker 5191/8021. Kéo bản đồ, thu phóng bằng bàn phím, chọn p256 từ bản đồ phiếu p257, kiểm tra vệt sáng đổi vị trí, đối chiếu số đọc với API. Không có lỗi trang hay yêu cầu lỗi ngoài dự kiến trong các luồng đạt. Các thử nghiệm lỗi chủ động gồm mã sai, 503 và ngắt API.
- Thử thêm tìm kiếm, lọc, hủy rời phiếu, giờ mở sai, nút quay lại, đang tải, rỗng, thử lại, thiếu WebGL 2 và giảm chuyển động. Không tràn ngang trang ở 320, 390, 768, 1024 và 1366 px trên Tổng quan, Cảnh báo, Phiếu, Hồ sơ và Tác động. Đã kiểm tra lại sau khi sửa nhãn điều khiển trùng và giữ ống khi đổi chế độ.
- axe-core không ghi nhận vi phạm tự động theo nhóm WCAG 2.0/2.1 A và AA trên đăng nhập, tổng quan, cảnh báo, phiếu, hồ sơ và tác động ở trạng thái đã thử. Chưa kiểm tra bằng trình đọc màn hình, thiết bị di động thật, Safari hay Firefox.
