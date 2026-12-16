# VH23 · Chờ người dùng, thiết bị và người phục hồi thứ hai

Đầu vào `5c35b0e` · CT14, MH16, FR23, T13, T15. Đã chuẩn bị tài liệu. Chưa có số liệu người thật, không đánh dấu đạt. Không cấp quyền hoặc gửi mời tự động.

## Chuẩn bị thử mù

- Dựng một bản thử riêng cho từng người, có dữ liệu nền như nhau, không chứa lịch sử đáp án. Bật `AQUATWIN_BLIND=1`. Chia vai bằng tài khoản QA riêng. Không mở phiếu mẫu, file kết quả, hướng dẫn chi tiết, trang tài liệu hay mã nguồn cho người thử. Người điều phối giữ [thẻ dữ kiện](../scripts/vh/cards.md). Chỉ đưa từng phần khi người thử đến đúng bước.
- N01, N03, N05 thử A rồi B. N02, N04 làm ngược lại. Ghi riêng lần đầu và lượt thử lại sau sửa. Mỗi người có một vai thao tác tại một thời điểm. Người điều phối chỉ thực hiện việc ở vai khác theo yêu cầu, không chỉ nút. Nếu người thử cần gợi ý, ghi lại cả lần chưa hoàn thành.
- Dùng [phiếu CT14](../docs/ca-truc/phieu-quan-sat.html) và [phiếu MH16](../docs/ca-truc/phieu-mh16.pdf) riêng. Chỉ phát trang câu hỏi sau khi xong hai ca. Chấm 0 hoặc 1. Một hành động là bấm, chọn hoặc nhập một giá trị. Tách chờ tính toán, nhờ hỗ trợ và thời gian chủ động. Đếm thời gian nhận diện từ lúc màn hình sẵn sàng đến khi chỉ đúng ai và cần làm gì. Ghi điểm vướng đầu tiên và lúc phải gọi ngoài hệ thống.
- Sao chép [mẫu hai ca](../docs/ca-truc/vh23-quan-sat.csv) và [mẫu giải thích](../docs/ca-truc/vh23-giai-thich.csv) vào cùng thư mục ngoài Git. Số giây là số nguyên. Các cột hoàn thành, nhận diện và câu trả lời dùng 0/1. Thiếu quan sát để trống, không thay bằng 0. Chạy `python scripts/vh/participants.py <thư-mục>`. Chỉ ghi mã ẩn danh. Không điền thông tin tài khoản hoặc định danh cá nhân.

## Biên bản nhóm và thiết bị

| Phép thử riêng | Căn cứ cần giữ | Trạng thái |
|---|---|---|
| Một lượt đồng thời 3 người | Kỹ sư, trưởng ca, hiện trường. Bàn giao, đo lại, người giữ việc và người chốt. So trạng thái trên cả ba máy. | Chờ |
| Android và iOS qua HTTPS được phép | Phiên bản, cài PWA, camera, khởi động lại khi mất mạng, gửi bù 6 mục, nháp khi đổi người, nhận push lúc đóng app. | Chờ |
| A4 và QR in thật | Đúng bản, bản thay thế, tài khoản khác bị từ chối. | Chờ |
| Người vận hành thứ hai | Làm theo [quy trình phục hồi](../docs/ca-truc/khoi-phuc-vh21.md) trên máy khác, không nhờ người phát triển thao tác. Ghi thời gian, dữ liệu mất và lỗi. | Chờ |

CT14 cần ít nhất 4/5 hoàn thành độc lập cả hai ca và xác định đúng người, bước trong 15 giây. MH16 cần ít nhất 4/5 tự trả lời đúng tối thiểu 3/4. Thiếu số nền cùng phần việc thì không kết luận giảm 20%. Không tổ chức thử gợi ý vùng vì VH19 chưa đạt. Khi có kết quả ghi ngày, bản ứng dụng, mã lỗi, kết quả thử lại và quyết định. Nếu không đạt, quay lại phiên liên quan. VH24 chưa được mở quan sát thật.

Kiểm thử công cụ chấm trên dữ liệu tạm trong bộ nhớ và thư mục tự dọn. Mẫu trống bị từ chối, ranh giới 15/16 giây phân loại đúng, không ghi kết quả giả vào mẫu. Không đổi schema hoặc bản ứng dụng. Khi lùi, giữ biên bản thật tách khỏi kho mã.
