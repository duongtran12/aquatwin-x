# AquaTwin-X · Kết quả khắc phục các điểm yếu vận hành

Ngày 16/12/2026 · Nhánh `codex/ltown-end-to-end` · Mã ứng dụng thử `5c35b0e`

**22/24 phiên đạt kỹ thuật. Hai phiên cuối đã có bộ thử và đang chờ xác minh.** Có thể dùng ứng dụng để diễn tập trên L-Town. Chưa có cơ sở giao điều hành mạng thực hoặc để AI tự chọn khu vực đi tìm rò. Toàn bộ đợt này chạy trên máy cá nhân bằng bản sao cách ly. Không phát hành EC2, không thay đổi MajorMatch, không dùng dịch vụ tính phí, không đẩy mã từ đợt này lên GitHub.

[Hướng dẫn sử dụng theo vai](huong-dan-vh22.md) · [Kế hoạch và 24 bàn giao](../../tasks/implementation-plan-aquatwin-x-van-hanh.md) · [PRD](../../tasks/prd-aquatwin-x-van-hanh.md)

## Hai ca đã chạy đến chốt

| Ca | Quyết định được kiểm tra | Kết quả diễn tập |
|---|---|---|
| Bảo trì p123 | Kiểm trạng thái đầu mạng và đường còn cấp trước khi chọn cách cô lập | Khi mạng mở sẵn, 2 thao tác và 0 phút-nút. Với p84, p570 đóng sẵn, n159 dự báo mất cấp 120 phút. Phương án thay thế hợp lệ đưa n159 về 0 phút, tăng từ 1 lên 3 thao tác. Đã sửa lỗi màn hình khi xem trước phương án. |
| Nghi rò chưa biết ống | Người trực tiếp nhận tín hiệu toàn mạng, bổ sung phản ánh ở n350, giao hai lượt khảo sát rồi xác minh p257 | Dự báo mất cấp 5 nút trong 120 phút mỗi nút, tổng 600 phút-nút. Sau phục hồi, 5/6 điểm đạt lần đầu. n350 từ 12 m lúc 04:02 lên 17 m lúc 04:05. Ca có ảnh minh họa, xác nhận gửi đủ, chốt và phụ lục. |

Các phép đo sau sửa là đầu vào của kịch bản. Chưa có dữ liệu hộ dân thật, không suy ra số người mất nước. Việc tìm vị trí rò vẫn cần tin có căn cứ và xác minh. Trong bài kiểm tra, vị trí do kịch bản của người tổ chức cung cấp qua từng lượt.

## Kết quả có thể kiểm tra

| Hạng mục | Kết quả và giới hạn | Bằng chứng |
|---|---|---|
| Giao nhận | Phân đội, giao đích danh, giữ người chịu trách nhiệm, thu hồi, trả đo lại theo điểm và lịch sử thay đổi. Chặn duyệt trùng lịch, kiểm soát hoãn và đính chính. | [VH06](../../tasks/vh06-handoff.md), [VH08](../../tasks/vh08-handoff.md), [VH11](../../tasks/vh11-handoff.md), [VH12](../../tasks/vh12-handoff.md), [VH14](../../tasks/vh14-handoff.md) |
| PWA | 6 bản đo sống qua lần mất mạng và mở lại. Mất phản hồi sau lưu và ảnh gửi muộn vẫn chỉ ghi một lần. 5 mục đồng bộ, 1 xung đột cần đối chiếu. Kiểm cả tab khác và khảo sát kèm ảnh. Kho ngoại tuyến dùng tiếng Việt. | [VH15](../../tasks/vh15-handoff.md), [VH16](../../tasks/vh16-handoff.md), [VH22](../../tasks/vh22-handoff.md) |
| Dự báo và hồ sơ | Tách phiên bản, dự báo và quan sát, giữ số gốc. Tra QR 5 loại tài liệu, kiểm byte PDF, quyền, CSV, XLSX, JSON và trợ lý cục bộ. | [VH17](../../tasks/vh17-handoff.md) |
| Cảnh báo AI | Logistic Regression nhận ra 5/6 sự kiện, 30/88 mốc dương. Không báo nhầm trong 10 giờ 40 phút âm của tập thử gốc nhưng bỏ sót 6/6 ca thử rò 40 mm². Không dùng để loại trừ rò. | [VH18](../../tasks/vh18-handoff.md) |
| Gợi ý khu vực | 16/50 ca đúng vùng, quy tắc đối chiếu 24/50. Không đạt ngưỡng 40/50. Giữ tắt, không tô vùng nghi rò tự động. | [VH19](../../tasks/vh19-handoff.md) |
| Tải và đồng bộ | 1.000 hồ sơ, 5 luồng cục bộ, thời gian p95 hàng việc giảm từ 1.056,5 xuống 354,5 ms. SSE p95 1,54 giây đến sự kiện làm mới. Chưa đo trên EC2. | [VH20](../../tasks/vh20-handoff.md) |
| Phục hồi | 67 ca, 144 sự kiện, 6 thành viên, khôi phục trên cùng máy vào thư mục mới. Thời gian khôi phục gói 2,17 giây chưa tính dựng hệ thống và kiểm quyền. | [VH21](../../tasks/vh21-handoff.md), [Quy trình](khoi-phuc-vh21.md) |
| Hồi quy | 160 kiểm thử Python, 33 kiểm thử frontend đạt. Build pilot, Edge 390 và 1440, kiểm nâng cấp dữ liệu cũ. Thử thiếu model và tắt Gemini vẫn tiếp nhận tin, lập bảo trì và trả lời bằng dữ liệu cục bộ. | [VH22](../../tasks/vh22-handoff.md) |

## Điều kiện để đi tiếp

- [VH23](../../tasks/vh23-handoff.md) cần 5 người mới, 1 lượt phối hợp 3 người, Android và iOS thật, camera, push, A4, QR và người thứ hai phục hồi trên máy khác. Kết quả tự động không được điền thay số liệu này.
- [VH24](../../tasks/vh24-handoff.md) cần đơn vị tiếp nhận, phạm vi được phép, sơ đồ hiệu chỉnh, trạng thái van đã kiểm tra, người chịu trách nhiệm và điều kiện dừng. Quan sát một ca bảo trì song song trước.
- Chưa chứng minh tiết kiệm công tìm kiếm, giảm thời gian thao tác của người mới hay giảm thất thoát thực địa. Không thể thu hồi tức thời gói đã tải khi thiết bị mất mạng. Phải đối chiếu nháp ở các thiết bị khác trước khi chốt.

Các tệp kiểm thử thô nằm trong `output/van-hanh/` trên máy này. Từng bàn giao liệt kê lệnh và tên tệp. Không đưa DB, thông tin đăng nhập hay dữ liệu thử cá nhân vào Git. Bản web tĩnh trong `VH22/aquatwin-local-pwa.zip` cần API cục bộ đúng phiên bản và không tự chạy độc lập.
