# AquaTwin-X · Bản diễn tập vận hành L-Town

**Mục tiêu** là đưa một tin chưa rõ vị trí hoặc một lịch bảo trì đến quyết định có người chịu trách nhiệm và căn cứ chốt. Mọi thao tác trong bản này chỉ ghi nhận diễn tập. Ứng dụng không điều khiển thiết bị.

## Bắt đầu từ Việc trong ca

| Người dùng | Việc cần làm | Dấu hiệu cần dừng |
|---|---|---|
| Kỹ sư | Nhập tin, chọn phạm vi kiểm tra có căn cứ hoặc chọn ống đã biết. Đọc phương án bị loại, ảnh hưởng từng điểm và lịch xung đột. Trình phương án. | Thiếu chứng cứ vị trí, sai phiên bản mạng, không có đường cô lập hợp lệ. |
| Trưởng ca | Kiểm tra nguồn, lịch và tác động, trả lại có lý do hoặc duyệt. Giao đích danh, theo dõi nhận việc, xử lý việc quá hẹn và chốt. | Tổ chưa nhận, chưa rõ tình trạng bàn giao, điểm chưa đạt, ảnh bắt buộc còn thiếu, tổ chưa xác nhận gửi đủ. |
| Nhân viên hiện trường | Nhận đúng lượt, xem phạm vi và yêu cầu. Trả kết quả khảo sát hoặc ghi việc trên phiếu đã duyệt. Đối chiếu giờ, thiết bị, ảnh và số đo. | Phiếu bị thay thế, bị giữ, gặp tình trạng khác dự kiến hoặc thấy xung đột khi đồng bộ. |
| Người xem | Mở thông báo được phép qua liên kết hoặc QR. | Không dùng một QR làm bằng chứng được phép xem hồ sơ nội bộ. |

## Hai cách khởi đầu

**Bảo trì.** Chọn lịch và ống. Kiểm tra các đường còn cấp vào đoạn dự kiến dừng. Chạy WNTR với đúng trạng thái ban đầu. So sánh thời gian mất cấp từng điểm, điểm ưu tiên, ảnh hưởng chưa xác định, số thao tác và đường cấp thay thế. Một phương án hợp lệ là đủ để trình. Không tự thêm thao tác để đẹp số. Khi kế hoạch trùng lịch, mở cảnh báo và đổi lịch trước khi trình lại.

**Nghi rò.** Từ phát lại hoặc tin báo, lưu nguồn, giờ nhận, người theo dõi, hạn và căn cứ. Điểm AI áp dụng cho toàn mạng. Chưa biết địa điểm thì bổ sung tin, chưa có căn cứ thì không tự chọn tuyến. Khi có phạm vi, giao tổ khảo sát, xem phần đã kiểm và phần còn lại. Kết quả chưa thấy cần hẹn hoặc giao tiếp. Khi có chứng cứ, kỹ sư đối chiếu đúng hai đầu tuyến, xác minh mã, phân biệt thông số giả định với thông số có căn cứ. Sau đó đi chung luồng phương án với bảo trì. Khi AI hay Gemini không dùng được, vào **Tiếp nhận nghi rò** hoặc **Lên lịch bảo trì**.

**Tin khẩn.** Chuyển theo quy trình đơn vị ngoài ứng dụng. Ghi đầu mối và hạn, xác nhận đã nhận rồi ghi kết quả riêng. Lưu tin trên web chưa có nghĩa người nhận đã nhận tin.

## Sau phê duyệt

1. Trưởng ca giao cho một tài khoản. Tổ nhận đúng phiên bản. Bàn giao ca là thay người chịu trách nhiệm. Giao đo lại chỉ cấp quyền cho điểm đó. Khi người nhận mất liên lạc, trưởng ca đối chiếu trạng thái, ghi lý do trước thu hồi, giao lại. Đang làm hoặc chưa rõ hiện trạng phải giữ việc để kiểm tra.
2. Theo dõi nhật ký thao tác, sửa chữa, phục hồi và các điểm cần kiểm. Ghi số đo theo mét cột nước, giờ và trạng thái cấp. Dưới ngưỡng hay vượt dải diễn tập phải xử lý, không coi số lớn là đạt. Sửa lỗi gõ khác với một phép đo mới. Giữ ảnh sau sửa khi phiếu yêu cầu.
3. Với điện thoại, khi còn mạng mở lượt khảo sát đã nhận hoặc bước đo sau khôi phục, chọn **Chuẩn bị**. Đặt cụm mở khóa riêng. Kiểm tra danh sách và thời gian khóa. Khi mất mạng, mở lại ứng dụng, ghi nháp từng mục. Tối đa 8 giờ hoặc đến khi hết phiên và tối đa 20 MiB mỗi kho. Khôi phục mạng, đăng nhập đúng người, mở **Gói ngoại tuyến**, gửi mục chờ. Đối chiếu từng xung đột, chỉ giữ bản chủ khi đã kiểm tra. Nếu cần đo mới, dùng phiên bản hiện hành. Không xóa dữ liệu trình duyệt hay đổi máy khi còn nháp.
4. Tổ xác nhận đã gửi đủ sau khi kiểm tất cả thiết bị. Trưởng ca mở các điều kiện chốt, trả đo lại khi cần. Đọc bản gốc và phụ lục qua QR. Sau chốt, đề nghị đính chính có chứng cứ, cần một người khác có quyền duyệt. Không sửa đè bản cũ.

**Đọc kết quả.** Phút-nút là tổng số phút mất cấp mô phỏng tại các nút, không phải số hộ. Mốc xác nhận đạt là lúc có số đo đạt, chưa biết chính xác lúc cấp nước trở lại. Tổng kết tách ca mẫu, diễn tập và hồ sơ cũ. Đối chiếu phiên bản, điểm chưa đo, giờ cập nhật và giờ chốt trước khi xuất báo cáo.

## Thay đổi và giới hạn

- Từ bản pilot cũ sang VH22, bổ sung điều tra chưa biết ống, phân quyền theo đội và lượt, lịch dùng chung, ngoại tuyến, kiểm chứng chốt, phụ lục và chỉ số thống nhất. Hồ sơ cũ chưa khớp danh tính vào hàng trưởng ca đối chiếu. Không cấp quyền từ tên gõ tay.
- Bộ phận quản trị giữ bản sao, cấu hình và khóa theo [quy trình phục hồi](khoi-phuc-vh21.md). Nếu cần lùi, dừng ghi, bảo quản riêng dữ liệu sau nâng cấp, đối chiếu việc chưa xong. Dựng lại phiên bản và bản sao tương ứng trong thư mục mới, kiểm tra quyền, phiếu và số lượng trước khi quyết định chuyển. Không ghi đè DB hiện hành.
- Dùng bản cục bộ cách ly. Không tự bật AI khoanh vùng, thông báo cư dân, Gemini cho dữ liệu nội bộ hay dịch vụ AWS. Các ngưỡng và danh mục L-Town không được dùng làm chuẩn vận hành thực địa.
