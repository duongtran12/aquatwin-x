# AquaTwin-X · Kế hoạch triển khai theo phiên Codex

[PRD ca trực](prd-aquatwin-x-ca-truc.md) · [Bố cục theo vai trò](aquatwin-x-ca-truc.html)

**Cập nhật 15/12/2026** · Đã triển khai CT01–13 và chuẩn bị bộ thử CT14. [Bảng kết quả, ảnh, hướng dẫn chạy và bàn giao từng phần](../docs/ca-truc/README.md). Dấu [x] ghi kết quả đã đối chiếu trong phạm vi kỹ thuật. Dấu [ ] giữ cho những tổ hợp chưa kiểm chứng đủ hoặc cần số liệu người thật. Các lượt QA dùng chung bộ kiểm tra cuối đợt. Chưa xét thí điểm.

**Cần đối chiếu thêm** · CT14 chờ ít nhất 5 người mới và một lượt phối hợp 3 người. Xem [bộ thử](../docs/ca-truc/thu-nguoi-moi.md).

**Thứ tự đề xuất**

- P0 · CT01 → CT02 → CT03 → CT04 → CT05 và CT06 → CT07 → CT08 → CT09 → CT10 → CT14 lần đầu.
- P1 · CT11 và CT12 → CT13 → CT14 đầy đủ. Chỉ xét chuyển sang thí điểm khi qua mục 11 của PRD.
- Tại mỗi bước, giữ một đường đi hoàn chỉnh về hồ sơ. Chỉ hiện nút giao nhận, gia hạn hay bàn giao mới sau khi API tương ứng đã kiểm tra quyền và lưu được bản ghi.

**Quy ước nghiệm thu chung**

Tất cả phiên có sửa mã phải chạy các kiểm thử liên quan và kiểm tra định dạng phần thay đổi. Với frontend, chạy `npm --prefix frontend test` và `npm --prefix frontend run build`. Dự án chưa khai báo script lint/typecheck riêng. Với backend, kiểm tra API, trạng thái, quyền và đọc lại dữ liệu cũ trong môi trường có đủ phụ thuộc WNTR. Dùng bản phục hồi tách biệt để thử ghi.

Mục **QA giao diện** yêu cầu kiểm tra trình duyệt bằng dev-browser nếu có hoặc Playwright đang dùng trong dự án. Tối thiểu 1366 × 768 và 390 × 844, tiếng Việt và Anh, điều hướng phím, focus, tràn ngang, quyền, trạng thái trống, lỗi và thử lại. Lưu ảnh trước/sau, console và kết quả kiểm tra. Không dùng dữ liệu giả làm bằng chứng thủy lực.

## CT01 · Đo bản gốc và khóa bộ đề

[Bàn giao CT01](ct01-handoff.md)

FR-01–03 · đầu vào d01370b · P0

Là người tổ chức diễn tập, tôi muốn có bộ đề nhất quán để đo người mới độc lập.

Phạm vi liên quan · docs/ux-ltown, check_delivery.cjs, lt10-handoff.md.

- [x] Lưu kịch bản p257, p123 chuẩn, p123 LT10 và phiên bản mạng. Tách thẻ bằng chứng xác minh khỏi dữ liệu đưa vào AI.
- [x] Ghi mẫu đo gồm vai, mốc, lần trợ giúp, thời gian thao tác và chờ. Chưa có người thử phải ghi chưa đo. Tuyệt đối không tự đặt số nền.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT02 · Nguồn việc theo quyền

[Bàn giao CT02](ct02-handoff.md)

FR-01, 02, 04 · sau CT01 · P0

Là nhân viên trực, tôi muốn nhận đủ việc tới lượt kể cả cảnh báo chưa có phiếu.

Phạm vi liên quan · access.py, services/operations.py, api/operations.py.

- [x] GET /api/work-items trả đủ việc qua phân trang. Kiểm tra hơn 5 ca, sự kiện đã xác nhận, ca chờ chốt, chưa có dữ liệu và phiếu bị trả.
- [x] Có bộ kiểm thử 4 vai, cấm ghi trái quyền, thứ tự ổn định, không lặp cảnh báo thành hai việc. Kiểm tra chéo quyền khi truy cập trực tiếp.
- [x] Kiểm tra hợp đồng API và truy vấn trên dữ liệu phục hồi.

## CT03 · Màn Việc trong ca

[Bàn giao CT03](ct03-handoff.md)

FR-01–03 · sau CT02 · P0

Là người mới, tôi muốn mở đúng việc ngay khi đăng nhập để khỏi dò trên toàn mạng.

Phạm vi liên quan · OperationsApp, Overview, Archive.

- [x] Trang đầu ưu tiên nhiệm vụ đã lọc theo quyền. Thử Hôm nay hoặc mốc diễn tập, tìm p257, lọc việc bị trả, mở rồi quay lại giữ đúng dòng.
- [x] Khi thiếu ngày thật, không xếp quá hạn theo đồng hồ máy. Hiện chính xác trạng thái trống, đang tải, lỗi và thử lại. Bản đồ vẫn mở riêng.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT04 · Một hồ sơ theo bước

[Bàn giao CT04](ct04-handoff.md)

FR-03, 06 · sau CT03 · P0

Là người nhận việc, tôi muốn mở thẳng đúng bước để biết cần làm gì tiếp theo.

Phạm vi liên quan · OperationsApp, NextStep, Access.

- [x] Bấm liên kết ca, tải lại, Back và Forward đúng bước. Trạng thái thay đổi xong hiện việc vừa làm và người cần làm tiếp. Không ép cuộn qua các phần của vai khác.
- [x] Người xem không có nút ghi. Hướng dẫn diễn tập mở bằng phiên vai phù hợp. Sửa dở có cảnh báo khi rời, không đổi quyền bằng URL.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT05 · Tiếp nhận rò và xác minh

[Bàn giao CT05](ct05-handoff.md)

FR-04, 05 · sau CT04 · P0

Là kỹ sư, tôi muốn phân biệt dấu hiệu nghi rò và thông tin đã kiểm chứng để không lập nhầm phiếu.

Phạm vi liên quan · Replay, services/operations.py, schemas/operations.py.

- [x] Tách điều khiển phát lại khỏi việc kiểm tra. Bắt đầu, tạm dừng, tiếp tục và tải lại đúng mốc. Khi chưa xác minh không điền mã ống từ nhãn thật.
- [x] Thử báo nhầm, hẹn xem lại có thời hạn, xác nhận p257, gửi lặp, rò đã xác minh thủ công và thiếu mẫu. Chỉ nhánh xác nhận sinh một phiếu.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT06 · Lập lịch và xem cô lập

[Bàn giao CT06](ct06-handoff.md)

FR-05–07 · sau CT04 · P0

Là kỹ sư bảo trì, tôi muốn chọn tuyến và hiểu vì sao cần các van đề xuất để đánh giá phạm vi sửa.

Phạm vi liên quan · Ticket, Lookup, NetworkDiagram, isolation API.

- [x] Chọn p123 từ bản đồ hoặc bàn phím cho cùng dữ liệu. Bảo trì không hỏi tham số rò. Nhập giờ sai có lý do ngay cạnh trường. Ca rò liên kết giữ đúng mã đã xác minh.
- [x] Thử p123 hai biên, p257 một biên, kẹt V_p257_END và cấu hình còn cấp ngược ở LT10. Chỉ ca khả thi đi tiếp. Hiện đường còn vào khi bị chặn.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT07 · Đọc tác động và so sánh

[Bàn giao CT07](ct07-handoff.md)

FR-08–10 · sau CT05, CT06 · P0

Là kỹ sư, tôi muốn hiểu điểm nào bị ảnh hưởng và đánh đổi gì trước khi chọn phương án.

Phạm vi liên quan · Impact, Comparison, NetworkDiagram, options.py.

- [x] Kiểm mốc 01:55, 02:00, 04:00. p257 lần lượt 0, 5, 0 nút mất cấp. p123 chuẩn 0, 0, 0. Khớp hướng, vận tốc và trạng thái với API. Không đếm nút chỉ đo thành khách hàng.
- [x] LT10 thể hiện n159 và 120 phút. Bấm xem trước không phát POST choice. Chọn mới ghi. Kiểm tra phương án bị loại, GA giới hạn, lỗi 429 và khung bị thiếu.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT08 · Duyệt và khóa phiếu

[Bàn giao CT08](ct08-handoff.md)

FR-11, 17 · sau CT07 · P0

Là trưởng ca, tôi muốn duyệt có căn cứ hoặc trả kèm lý do để kỹ sư biết sửa gì.

Phạm vi liên quan · Handover, workflow.py, Archive.

- [x] Thử trả lại, chỉnh sửa, mô phỏng lại và duyệt. Hiển thị phần thay đổi, xác nhận trước khóa và kiểm tra hai phiên mở đồng thời. Bản cũ bị chặn phía API.
- [x] Phiếu p257 có 6 điểm bắt buộc và dự báo 5 điểm mất cấp. Dự thảo thông báo chỉ ghi nút khi thiếu địa chỉ. Không gửi thông báo ra ngoài.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT09 · Giao đội và nhận phiếu

[Bàn giao CT09](ct09-handoff.md)

FR-12 · sau CT08 · P0

Là trưởng ca và đội hiện trường, tôi muốn xác nhận ai giữ phiếu để không bỏ sót việc sau duyệt.

Phạm vi liên quan · access.py, workflow.py, field.py, Handover, Field.

- [x] Thêm bản ghi giao nhận gắn checksum. Thử giao, nhận, nhận lặp và giao lại khi chưa thực hiện. Đội chưa nhận không ghi được nhật ký. Lượt giao bị thay thế không dùng lại.
- [x] Kiểm thử chuyển dữ liệu cũ, rollback và 403/409. Không âm thầm thay đội sau khi đã bắt đầu. Cập nhật check_delivery để đăng nhập đúng bên giao và bên nhận.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT10 · Ghi hiện trường, tái cấp và chốt

[Bàn giao CT10](ct10-handoff.md)

FR-13, 14, 17 · sau CT09 · P0

Là nhân viên hiện trường, tôi muốn ghi mỗi bước trên điện thoại để bàn giao bằng chứng cấp lại.

Phạm vi liên quan · Field, field.py, Archive, report.js, verify_delivery.py.

- [x] Tại 390 px, ghi đúng tài sản, sửa xong, xác nhận khôi phục và đo đủ điểm. Thiếu mạng giữ bản ghi, gửi lại một lần. Kiểm tra nhập HH:mm chuyển đúng phút diễn tập.
- [x] Thử n350 chưa đạt, bắt buộc người xử lý, chặn chốt, đo lại đạt, trưởng ca chốt. Kiểm tra hồ sơ khóa, lịch sử số đo và các tệp xuất. Đội hiện trường không tự chốt.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT11 · Van kẹt, khẩn cấp và lập lại

[Bàn giao CT11](ct11-handoff.md)

FR-15, 19 · sau CT10 · P1

Là đội hiện trường, tôi muốn chuyển ngoại lệ cùng tình trạng đã ghi để không tiếp tục phiếu sai.

Phạm vi liên quan · field.py, workflow.py, OperationsApp, Ticket.

- [x] Thử kẹt trước thao tác, kẹt sau một thao tác và kẹt khi khôi phục. Chặn bước thường, giữ lịch sử, chuyển lại kỹ sư, đối chiếu trạng thái đã thay đổi trước duyệt mới.
- [x] Thử ghi nhận đã chuyển xử lý khẩn khi WNTR bận. Không sinh phê duyệt giả, không tự hoàn tất. Nếu chưa mô hình hóa được trạng thái sau thao tác, chặn và nêu lý do.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT12 · Giờ qua ngày và gia hạn

[Bàn giao CT12](ct12-handoff.md)

FR-13, 16, 17 · sau CT10 · P1

Là người điều phối, tôi muốn theo dõi được ca qua đêm và phân biệt giờ mới với dự báo cũ.

Phạm vi liên quan · schemas/operations.py, impact.py, Ticket, Field, report.js.

- [x] Kiểm tra 21:00–03:00 hôm sau từ gốc 20:00. Đối chiếu chuỗi nhu cầu với lượt tính chuẩn cùng giờ. Không tự dịch chuỗi phát lại AI. Không đủ dữ liệu thì chặn và chỉ rõ khoảng thiếu.
- [x] Gia hạn cập nhật việc cho trưởng ca. Dự thảo cần rà soát lại. Kiểm tra biểu đồ, tệp xuất, giờ qua ngày, ca cũ thiếu ngày và thời gian ghi khác thời gian đồng bộ.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT13 · Bàn giao ca và thông báo

[Bàn giao CT13](ct13-handoff.md)

FR-16–18 · sau CT11, CT12 · P1

Là người tiếp ca, tôi muốn xem ngay việc dở và phần thay đổi để tiếp tục đúng trách nhiệm.

Phạm vi liên quan · Overview, Archive, workflow.py, trường dữ liệu mới.

- [x] Tạo bàn giao có ngoại lệ, việc chờ, người nhận, hạn. Trước xác nhận, bên giao còn nhìn thấy việc. Sau xác nhận, bên nhận mở đúng hồ sơ. Xử lý hai phiên nhận trùng.
- [x] Kiểm tra bản nháp thay đổi giờ, nhóm nước yếu, mất nước, thiếu dữ liệu vùng phục vụ và dấu vết ai đã rà soát. Không biến nhóm nút thành số hộ.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## CT14 · Nghiệm thu với người mới

[Bàn giao CT14](ct14-handoff.md)

FR-01–19 · chạy lần đầu sau CT10, chạy đủ sau CT13 · Nghiệm thu

Là chủ sản phẩm, tôi muốn biết người mới có tự xử lý được việc và điều kiện nào còn thiếu trước thí điểm.

Phạm vi liên quan · scripts/check_ltown.cjs, scripts/check_delivery.cjs, docs/ux-ltown.

- [ ] Chạy bộ kỹ thuật và thử mù theo mục 10 PRD. Đo riêng kết quả một người luân phiên và ba người phối hợp. Ghi lỗi, sửa điểm kẹt nghiêm trọng nhất và thử lại.
- [ ] Nộp bảng bằng chứng, ảnh từng vai, kết quả thực đo và quyết định đạt hoặc chưa đạt theo từng tiêu chí. Chưa có người thử thì để trạng thái chờ kiểm chứng.
- [x] QA giao diện theo quy ước chung, lưu bằng chứng của phiên.

## Lệnh kiểm tra cho mốc nghiệm thu

Chạy từ gốc bản L‑Town. Cần Playwright và Chromium. Hai script trình duyệt phục vụ hai kiểu môi trường. Không trỏ thử nghiệm ghi vào dữ liệu trình diễn chính.

| Môi trường | Lệnh | Bằng chứng cần giữ |
|---|---|---|
| Local diễn tập không khóa vai, mặc định 5181/8011 | `node scripts/check_ltown.cjs` | Cảnh báo, p257, p123, khung theo giờ, van kẹt, tải lại, lỗi API, ngôn ngữ và màn hẹp |
| Bản sao có khóa vai | `node scripts/check_delivery.cjs` | Đặt LT_SITE, LT_API, LT_KEYS, LT_OUT cho bản sao. Kiểm tra bốn vai và các tệp xuất |
| Thư mục vừa xuất | `python -X utf8 scripts/verify_delivery.py <LT_OUT>` | Phiên bản, kết quả, phiếu, thông báo và tệp đọc được |

Nếu có thay đổi hành vi, cập nhật kiểm thử cùng phiên và ghi nguyên nhân. Giữ kiểm tra dữ liệu, quyền và khóa phiên bản. Không hạ điều kiện đạt để khớp giao diện.

## Prompt bắt đầu một phiên

> Đọc tasks/prd-aquatwin-x-ca-truc.md và tasks/implementation-plan-aquatwin-x-ca-truc.md trên nhánh codex/ltown-end-to-end. Thực hiện CT01, chỉ trong phạm vi phiên này. Đối chiếu hiện trạng trước khi sửa. Kế thừa L-Town, WNTR, vai trò và dữ liệu hồ sơ. Kiểm tra từng tiêu chí, lưu tài liệu bàn giao tasks/ct01-handoff.md gồm thay đổi, lệnh, kết quả, đường dẫn bằng chứng, điều chưa kiểm chứng và đầu vào cho phiên kế. Chỉ đánh dấu đạt khi có bằng chứng. Không tự tạo kết quả thử người dùng.

Các phiên tiếp theo thay mã CT và tên tệp bàn giao, đọc cả kết quả phiên phụ thuộc.
