# Kế hoạch triển khai AquaTwin-X · Xử lý các điểm yếu vận hành

16/12/2026 · [PRD](prd-aquatwin-x-van-hanh.md) · [Báo cáo phản biện](../docs/ca-truc/phan-bien-he-thong-2026-12-16.html) · [Kế hoạch pilot đến PL14](implementation-plan-aquatwin-x-pilot.md)

**Tiến độ · 22/24 phiên đã nghiệm thu.** Mỗi mã VH là một phiên Codex có thể bàn giao. Bắt đầu bằng VH01. Đánh dấu hoàn thành khi có kết quả và tệp bằng chứng. VH19 có thể kết thúc bằng quyết định giữ tắt. VH23–24 cần người thật hoặc dữ liệu của đơn vị, giữ chờ nếu thiếu.

| Mốc | Điều nhóm phải trình diễn hoặc chứng minh |
|---|---|
| VH01–10 · Hai ca trọn vẹn | Bảo trì p123 và tin nghi rò chưa biết ống đi từ đầu đến cuối, có thử chọn nhầm, mất người nhận và đo bất thường. Thử trên bản riêng. |
| VH11–17 · Ngoại lệ thực tế | Chuyển tin khẩn, đổi lịch, xung đột, dữ liệu địa bàn, sáu số đo ngoại tuyến và đối chiếu hồ sơ sau chốt. |
| VH18–22 · Kiểm chứng kỹ thuật | Đánh giá AI, thử vùng trên dữ liệu tách biệt, đo tải, khôi phục và chạy hồi quy. Bản ứng dụng chính chạy được khi gợi ý vùng tắt. |
| VH23–24 · Quyết định áp dụng | Biên bản người mới và ba vai. Chỉ chuẩn bị thử song song một vùng khi đủ dữ liệu, người chịu trách nhiệm và điều kiện phục hồi. |

## 1. Điểm bắt đầu và quy ước

- Bản audit ở worktree `aquatwin-x-main`, nhánh `codex/ltown-end-to-end`, mốc `6d43113`. Xác định lại bằng `git worktree list` và `git status --short --branch`. Bản EC2 được ghi nhận ở PL14 là `770dd28`. Xem [biên bản kỹ thuật](../docs/ca-truc/kiem-chung-pl14.md).
- Trong kế hoạch, tên tệp Python nghiệp vụ nằm ở [backend/app/services](../backend/app/services), API ở [api/operations.py](../backend/app/api/operations.py), hợp đồng nhập ở [schemas/operations.py](../backend/app/schemas/operations.py), giao diện ở [frontend/src/operations](../frontend/src/operations), đăng nhập cá nhân tại [deploy/pilot](../deploy/pilot), thủy lực và AI tại [simulation/ltown](../simulation/ltown).
- Mỗi phiên đọc FR cùng số US trong PRD và các phát hiện được giao. Thử trường hợp lỗi trước khi sửa. Kiểm tra qua màn hình và API thật cho luồng thay đổi. Giữ tương thích dữ liệu trước PL14. Chỉ làm việc với dữ liệu ghi ở bản sao mới. Lưu kết quả theo mục 6. Chạy tuần tự theo số là đủ. Khi một nhánh chờ dữ liệu, chuyển sang phiên đã đủ phụ thuộc.
- Mỗi thay đổi quyền phải kiểm cả lớp đăng nhập pilot, bản cục bộ và API trực tiếp. Tài khoản quyền hỗn hợp cho demo một người không đủ để kết luận phân quyền. Dùng WNTR thật cho hai ca chuẩn, cấm dựng khung thủy lực thay thế khi lỗi.

## 2. Thiết kế kỹ thuật cần thống nhất từ đầu

Tên bảng và đường dẫn mới dưới đây là đề xuất triển khai. Kiểm tra lại trước khi tạo để tận dụng cấu trúc đã có.

| Phần | Tận dụng và mở rộng | Điều kiện bắt buộc |
|---|---|---|
| Tin và khảo sát | Giữ `operation_replays` là nguồn tín hiệu. Thêm tin điều tra, nguồn liên kết, các lượt khảo sát, phạm vi và kết quả từng lượt. Dùng `investigation_id` để nối tin thủ công hoặc cảnh báo với `operation_cases`. | Không ép `pipe_id` vào tin chưa rõ ống. Ràng buộc một tin có tối đa một ca sửa hiệu lực. Tôn trọng `alert_id UNIQUE` cũ. Phiếu sửa đổi trước duyệt tăng phiên bản của cùng hồ sơ. |
| Phân công | Tái sử dụng điều phối trong `shift.py`. Phân biệt đối tượng khảo sát, phiếu chính và điểm cần đo lại. Mỗi lượt có ID, người giao, người nhận, người giữ trách nhiệm, hạn, trạng thái và tham chiếu lượt thay thế. | Một lượt có hiệu lực cho mỗi đầu việc. Khi nhận hoặc thu hồi so lại lượt và phiên bản bên trong giao dịch. Việc con theo điểm không cấp toàn quyền phiếu. |
| Quyền và đồng bộ | Mở rộng `access.py`, `pilot.py`, danh bạ, danh sách API cho phép, sự kiện làm mới SSE và thăm dò dự phòng. Nhận diện từ phiên. | Máy chủ lọc cả dữ liệu và số đếm. Hộp tin hiện gắn với ca, cần hỗ trợ tin chưa lập ca. Ghi đối tượng, sự kiện và người nhận trong cùng giao dịch. Lỗi gửi thông báo cho phép thử lại. |
| Sửa, duyệt và lịch | Duy trì lịch sử `operation_events`. Phiên bản căn cứ, mạng, cấu hình và kế hoạch thuộc dấu kiểm tra phiếu. Thêm chỉ mục khung thời gian và tài sản dùng chung. | Kiểm tra lịch trong giao dịch duyệt. Chạy WNTR bên ngoài khóa ghi, kiểm tra phiên bản lần nữa trước lưu. Hủy kết quả quá hạn hoặc sai đầu vào. |
| Điểm đo và ảnh | Mỗi lần đo có ID riêng, giá trị, đơn vị, nguồn, thời gian đo, thời gian nhận, mốc diễn tập, chính sách và tham chiếu đính chính. Tái sử dụng `field_images` với sự kiện gốc và mã băm. | Đo lại là quan sát mới, sửa lỗi là phiên bản thay thế có lý do. Giữ cả hai. Không cho dữ liệu gửi trễ của bản cũ tự thay bản đang dùng. |
| Ngoại tuyến | Dùng IndexedDB cho gói việc, mục chờ và ảnh. Nâng cấp bản `field:…` đang ở localStorage theo đúng danh tính. Service worker chỉ phục vụ tài nguyên phù hợp và trang chờ. | Ghi và đọc lại thành công mới xóa bản cũ. Không đưa hồ sơ vào bộ nhớ đệm dùng chung. Phân biệt thiết bị cá nhân và máy dùng chung. |
| Hồ sơ | Tái sử dụng snapshot, kho PDF và nhật ký truy cập trong `documents.py`. Lưu quan hệ thay thế, lịch sử ai sửa, vì sao và lúc nào. | Không thay byte PDF đã phát hành. Tra QR kiểm quyền và hiện trạng thái phiên bản. Người chỉ xem việc con không truy cập ảnh riêng của cả ca. |

**Hợp đồng API cần kiểm tra.** Mở rộng nhóm `/api/alerts`, `/api/emergencies`, `/api/cases`, `/api/work-items` và `/api/me`. Đề xuất thêm `/api/investigations` cho tin thủ công và các lượt khảo sát. Nếu thêm nhóm mới phải cập nhật danh sách cho phép ở pilot và kiểm soát vai ở FastAPI. Cả đường xác minh cũ và tạo ca rò trực tiếp phải qua một quy tắc bằng chứng. Với ca mẫu chỉ đọc, dùng bản thực hành riêng khi muốn thử.
**Ghi đồng thời.** Mỗi lệnh gửi `event_id` hoặc `request_id` ổn định, định danh đối tượng, phiên bản mong đợi và checksum bản duyệt khi có. Xác thực quyền trước khi trả kết quả gửi lặp. Cùng mã cùng nội dung trả kết quả cũ, mã cũ nội dung khác trả xung đột. 401 hết phiên, 403 sai phạm vi, 409 phiên bản hoặc trạng thái, 422 lỗi trường, 429 bận có thời gian thử lại, 503 thiếu dịch vụ. Giao diện giữ nội dung, giải thích lỗi và đưa hành động hợp lệ. Phản hồi lỗi không tiết lộ hồ sơ ngoài quyền.

## 3. Các phiên triển khai

### Mốc 1 · Hai ca hoàn chỉnh trên L-Town

- [x] [Bàn giao](vh01-handoff.md) **VH01 · Tái hiện và đóng băng dữ liệu kiểm thử** — Khởi đầu. Bao phủ cả 19 phát hiện.

  Tạo bản thử với hai kỹ sư, một trưởng ca, hai nhân viên và người xem. Chuẩn bị dữ liệu trước nâng cấp, p123 hai cấu hình, p257 giấu đáp án, thẻ gợi ý tách khỏi giao diện. Chụp số lượng bản ghi, mã băm PDF và trạng thái tài khoản. Mở rộng các ca liên quan trong `backend/tests`, `simulation/tests` và kịch bản pilot.

  **Đạt** khi lưu bằng chứng kiểm tra từng tình huống gồm p123 nhập nhầm, tổ 03 bị 403, bàn giao kẹt, 170 m vẫn chốt, một bản nháp ngoại tuyến, tin khẩn lộ chi tiết, lịch trùng. Phân biệt lỗi đã tái hiện, lỗi đã sửa có bài thử chứng minh và rủi ro suy từ mã. Giữ bài cũ chạy được. Bàn giao tập dữ liệu thử tái tạo được và mã kiểm tra cho VH02.

- [x] [Bàn giao](vh02-handoff.md) **VH02 · Phạm vi truy cập và lịch sử dùng chung** — Sau VH01 · FR06, FR07, FR08, FR09.

  Sửa `access.py`, `operations.py`, `shift.py`, `evidence.py` và `deploy/pilot/pilot.py`. Tạo migration bổ sung, chạy lặp an toàn, giới hạn tin khẩn ngay. Thêm chủ việc và phạm vi cho danh sách, thông báo và liên kết sâu. Đưa tên tự do cũ chưa khớp vào hàng đối chiếu, giữ nguyên nội dung lịch sử.

  **Đạt** khi chạy migration hai lần không lặp dữ liệu, người ngoài phạm vi không đọc được ghi chú qua danh sách, API, trợ lý, QR hoặc tệp. Vô hiệu tài khoản có hiệu lực cả khi làm mới. Đã thử quay lui trên bản sao.

- [x] [Bàn giao](vh03-handoff.md) **VH03 · Nhận tin chưa biết vị trí** — Sau VH02 · FR01, FR20.

  Đổi `Replay.jsx`, `WorkQueue.jsx`, `WorkCase.jsx`, `replay.py` và API. Mặc định chưa kết luận, ẩn đáp án ở chế độ thử mù. Thêm tin thủ công, liên kết nguồn, kiểm tra tin trùng, giao điều phối, hẹn lại, báo nhầm và mở lại có lý do.

  **Đạt** khi có thể tiếp nhận cả lúc model lỗi, tắt phát lại hoặc thiếu địa bàn. Kiểm tra việc quá hạn chuyển đến trưởng ca khi chưa có địa bàn, vẫn giữ người phụ trách và lý do hẹn lại. Kiểm tra sau tải lại, đổi vai và gửi lặp. Chưa có mã ống vẫn xử lý được.

- [x] [Bàn giao](vh04-handoff.md) **VH04 · Giao và trả khảo sát** — Sau VH03 · FR02, FR03, FR07.

  Dùng `NetworkDiagram.jsx`, `Lookup.jsx`, `Coordination.jsx` và `Inbox.jsx`. Gắn mốc n350 hoặc vùng lựa chọn có căn cứ. Danh sách đoạn và sơ đồ cập nhật qua lại. Giao khảo sát, tiếp nhận, ghi phần đã xem, chưa xem, ảnh, lý do và yêu cầu bổ sung. Phân biệt vùng khảo sát và dự báo mất cấp.

  **Đạt** khi lượt đầu chưa tìm thấy, lượt sau có thêm căn cứ, người phụ trách đổi và cả hai lịch sử còn đủ. Không lộ p257 trong trường mặc định, API đáp án hoặc trợ lý. Tin chưa có mốc được giao người thu thập thông tin thay vì gán một vùng tùy ý.

- [x] [Bàn giao](vh05-handoff.md) **VH05 · Xác minh, chuyển thành ca và sửa nhầm tuyến** — Sau VH04 · FR04, FR05.

  Dùng chung xác nhận cho `Replay.jsx`, `Ticket.jsx` và các đường ghi backend. Bổ sung nguồn bằng chứng, xem hai đầu tuyến, nguồn tham số rò, xác nhận giả định và đính chính trước duyệt. Cập nhật quy tắc khóa ống hiện hữu. Sau duyệt giữ chặn đổi trực tiếp, xử lý đầy đủ ở VH12.

  **Đạt** khi ghi “?” bị từ chối, đổi p123 sang p257 có lịch sử và xóa hiệu lực kết quả cũ. Hai trình duyệt gửi xác nhận đồng thời chỉ tạo một ca. Thử lại được khi WNTR lỗi mà không mất việc khảo sát.

- [x] [Bàn giao](vh06-handoff.md) **VH06 · Thu hồi và chuyển người khi mất liên lạc** — Sau VH02, VH04 · FR07, FR08.

  Sửa `shift.py`, `Coordination.jsx`, `WorkCase.jsx`, hàng đợi và hộp tin. Hành động khác nhau cho đổi người trước nhận, bàn giao khi đang làm và thu hồi lượt chờ. Tự điền việc đã ghi từ nhật ký. Trưởng ca phải thấy người cũ, hạn, việc dở và nhập lý do.

  **Đạt** khi tổ 02 chuyển cho 03 vắng mặt, trưởng ca rút và giao lại được. Thử đồng thời nhận và thu hồi, người cũ phản hồi chậm, tài khoản bị khóa, bằng chứng chưa gửi. Một bên thắng, một chủ hiện hành, phiếu cũ hiện rõ trạng thái.

- [x] [Bàn giao](vh07-handoff.md) **VH07 · Giá trị đo đáng ngờ và giờ đo** — Sau VH02 · FR10.

  Sửa `field.py`, `Field.jsx`, `time.js` và quy tắc tính tiến độ. Lưu đơn vị, dải hợp lý, ngưỡng cấp, thời gian thực hiện và đồng bộ. Có kiểm tra bất thường, đo lại, sửa số gõ sai có căn cứ.

  **Đạt** khi xử lý đúng 12, 15, 17, 170 m theo bộ quy tắc thử, thiếu cấp dù áp cao, hai người cùng giờ, nhập giờ qua ngày và gửi chậm. Số 170 m bị giữ để xác minh. Người dùng xem được cả lịch sử và giá trị đang được tính.

- [x] [Bàn giao](vh08-handoff.md) **VH08 · Giao xử lý điểm chưa đạt** — Sau VH06, VH07 · FR09.

  Thay `owner` tự do bằng việc có ID người phụ trách, hạn, hành động nhận và quyền giới hạn. Cập nhật `progress`, `stage`, `visible` và cách chọn người nhận tin. Dùng quy tắc chuyển người của VH06.

  **Đạt** khi giao n347 cho tổ 03 có tin, xem được riêng nhiệm vụ, nhận, đo lại và trả kết quả. Tổ 02 thấy kết quả. Thử tên không tồn tại, hai điểm hai người, giao hết hạn và gửi trùng. Một lần đo không đóng nhầm điểm khác.

- [x] [Bàn giao](vh09-handoff.md) **VH09 · Chốt ca trên chứng cứ và rút gọn thao tác** — Sau VH07, VH08 · FR07, FR10, FR13.

  Tập trung quy tắc đủ điều kiện ở máy chủ, hiển thị danh sách thiếu và nút xử lý trong `WorkCase.jsx`. Sửa `FieldPhotos.jsx`, `Field.jsx`, `Coordination.jsx` và lược đồ ghi chú. Nhận thường một nút, đo đạt bỏ ghi chú bắt buộc. Giữ lý do ở ngoại lệ.

  **Đạt** khi API và màn hình cùng chặn chốt thiếu chứng cứ, ảnh lỗi có thể thử lại, ảnh không bắt buộc không cản chốt. Mất ảnh bắt buộc phải được phát hiện dù máy khác chốt. Đo lại n350 giữ đủ lịch sử. Chạy thử sáu điểm và ghi số thao tác đúng cách đếm của PRD.
- [x] [Bàn giao](vh10-handoff.md) **VH10 · Trình diễn hai ca từ màn Việc trong ca** — Sau VH05, VH06, VH09 · FR01–05, FR07–10, FR13, FR15.

  Chỉnh `Comparison.jsx`, `Impact.jsx`, `Handover.jsx`, `Guide.jsx`, `Ticket.jsx`. Giữ một phương án vẫn trình được, nêu vì sao loại phương án cấp ngược, hiển thị chi phí thao tác so với thời gian dự báo. Dùng ba phiên cá nhân độc lập, thêm người cùng vai cho tình huống đổi người.

  **Đạt mốc 1** khi đi đủ A và B trong PRD qua giao diện, không điền sẵn đáp án hoặc dựng trước trạng thái trung gian. Chạy thêm vòng có lỗi rồi khắc phục. Ghi ảnh đã lọc, lịch sử, số thao tác và phần còn giới hạn. Đây là nghiệm thu diễn tập trực tuyến.


### Mốc 2 · Ngoại lệ và hồ sơ có thể đối chiếu

- [x] [Bàn giao](vh11-handoff.md) **VH11 · Tin khẩn từ chuyển đến có kết quả** — Sau VH02, VH03 · FR06.

  Mở rộng `operation_urgent`, giao diện tin khẩn và theo dõi. Ghi tham chiếu ngoài hệ thống, hạn phản hồi, đầu mối, sự kiện tiếp nhận, kết quả và ca liên quan. Tin cũ thiếu phản hồi hiển thị “Đã chuyển, chưa rõ kết quả”.

  **Đạt** khi mô phỏng hỏng AI và WNTR vẫn ghi được chuyển tin, không tự vào “Đã xong”. Hai người ngoài phạm vi không xem được ghi chú. Đầu mối ngoài hệ thống phải có căn cứ tiếp nhận riêng.

- [x] [Bàn giao](vh12-handoff.md) **VH12 · Hoãn, hủy và đính chính** — Sau VH05, VH06, VH09 · FR04, FR17, FR18.

  Thêm lệnh có phiên bản trong `workflow.py`, `shift.py`, `documents.py`. Phân biệt đã có sự kiện thực hiện, đã ghi nhận chưa thi công và chưa rõ tình trạng. Thêm phụ lục đính chính sau chốt có người duyệt khác người lập.

  **Đạt** khi hoãn trước làm thu hồi đúng phiếu, sau khi đã làm chuyển đối chiếu, không thể dùng lệnh cũ. Sửa sau chốt bảo toàn mã băm gốc, liên kết bản mới, mở việc xử lý nếu kết luận thay đổi.

- [x] [Bàn giao](vh13-handoff.md) **VH13 · Danh mục địa bàn và tác động** — Sau VH05, VH10 · FR14, FR15.

  Thêm nhập và xem trước danh mục theo phiên bản trên một vùng thử. Kiểm tra ID mạng, nguồn, độ mới, tài sản, trạng thái van, vùng cấp, liên kết đấu nối và điểm ưu tiên. Tích hợp `options.py`, `normal.py`, `NetworkDiagram.jsx`, `Impact.jsx` và dự thảo thông báo. Dùng bộ giả lập có nhãn khi thiếu dữ liệu đơn vị.

  **Đạt** khi điểm ưu tiên được nạp theo phiên bản, thiếu mã có danh sách đối chiếu. Dữ liệu thiếu không được tính thành 0 hộ. Một đấu nối gắn nhiều nút không bị đếm lặp. Đổi phiên bản mạng làm mất hiệu lực phương án phụ thuộc. Kết quả chỉ là mô phỏng khi van còn giả định.

- [x] [Bàn giao](vh14-handoff.md) **VH14 · Kiểm tra lịch giữa các đội** — Sau VH12, VH13 · FR16, FR17.

  Tạo chỉ mục lịch theo tài sản và cửa sổ thời gian. Tra xung đột khi lập và kiểm tra lại tại máy chủ khi duyệt, nhận, bắt đầu, gia hạn, cập nhật mạng hoặc thay lịch. Trả tóm tắt đủ để điều phối mà không lộ hồ sơ khác quyền.

  **Đạt** khi thử hai ca cùng ống, khác ống dùng chung nhánh, ca qua ngày, hai khoảng liền kề, hai lần duyệt đồng thời, ca đầu gia hạn và phiếu hủy. Kiểm tra danh sách đang giữ tài sản sau khởi động lại.

- [x] [Bàn giao](vh15-handoff.md) **VH15 · Bộ việc ngoại tuyến trên PWA** — Sau VH04, VH08, VH09 · FR11.

  Nâng cấp bản nháp cũ sang kho theo danh tính và lượt giao. Lưu tối thiểu danh sách việc, phép đo, ghi chú, phạm vi khảo sát và ảnh chờ. Đặt giới hạn dung lượng, khóa khi đổi tài khoản. Hỗ trợ mở lại ứng dụng khi mất mạng trên thiết bị đã chuẩn bị. Kiểm soát phiên bản service worker và bộ nhớ đệm.

  **Đạt** khi mở lại lúc ngoại tuyến vẫn có sáu phép đo và ảnh đúng người, không lộ dữ liệu người trước, nâng cấp hai lần không mất nháp cũ. Thử thiết bị chưa chuẩn bị, hết chỗ, hết phiên và xóa có chủ ý.

- [x] [Bàn giao](vh16-handoff.md) **VH16 · Gửi lại và xử lý xung đột** — Sau VH12, VH15 · FR08, FR11, FR12, FR13.

  Xếp mục chờ theo sự kiện gốc và ảnh phụ thuộc. Máy chủ kiểm tra lại checksum, phạm vi, phiên bản của điểm và lịch sử thay đổi. Chỉ gửi tiếp tự động nếu độc lập và bản duyệt vẫn hợp lệ. Hiển thị khác biệt từng mục, người thay đổi, giờ, nguồn và phương án đối chiếu.

  **Đạt** khi sáu mục gặp một xung đột thì năm mục hợp lệ đến đúng một lần. Thử rớt phản hồi sau khi đã lưu, ảnh tới chậm, thu hồi giữa lượt và phiếu bị thay thế. Bản cũ không được ghi đè. Chặn chốt khi tổ chưa xác nhận gửi đủ.

- [x] [Bàn giao](vh17-handoff.md) **VH17 · Đối chiếu dự báo và kết quả trong báo cáo** — Sau VH10–14, VH16 · FR05, FR13, FR15, FR18, FR19.

  Cập nhật `documents.py`, `insights.py`, `assistant.py`, `explanation.py`, báo cáo cấu trúc và giao diện. Lưu nguồn, liên kết điều tra, phiên bản, lịch thực hiện và đo kiểm. Khi chỉ biết giờ xác nhận đạt thì ghi đúng ý nghĩa này. Tách dữ liệu mẫu, diễn tập và quan sát.

  **Đạt mốc 2** khi mở đúng bản qua QR, tải lại cùng byte, người sai phạm vi bị chặn, bản đính chính không nhân ca. Kiểm tra đủ phiếu đề xuất, phiếu công việc, thông báo, biên bản nghiệm thu, báo cáo kết ca, CSV, JSON, XLSX và câu trả lời có nguồn. Ca chuẩn khớp 600 phút-nút, 5/6 lần đầu. Ca thiếu địa bàn không phát sinh danh sách hộ suy đoán.


### Mốc 3 · Chứng minh giới hạn và khả năng phục hồi

- [x] [Bàn giao](vh18-handoff.md) **VH18 · Đo chất lượng phát hiện rò** — Sau VH01, VH03 · FR20.

  Rà `dataset.py`, `detector.py`, `train.py`, `validate_dataset.py` và `Replay.jsx`. Ghi phiên bản, seed, phân chia tập, nhiễu, ca lỗi, quy tắc gộp cảnh báo và mẫu số. Giữ bộ cũ để đối chiếu. Thử thêm tăng nhu cầu, kênh lỗi, rò nhỏ, giờ cao điểm.

  **Đạt** khi tái hiện hoặc giải thích sai khác với 5/6 sự kiện, 30/88 mốc và 0 so với 2 báo nhầm trên 10 giờ 40 phút bình thường. Tín hiệu thiếu không tự coi bình thường. Kết quả có thể kết luận model chưa phù hợp.

- [x] [Bàn giao](vh19-handoff.md) **VH19 · Thí nghiệm gợi ý vùng** — Sau VH04, VH13, VH18 · FR21.

  Giữ riêng thí nghiệm và mô hình đang dùng. Khóa trước bản đồ vùng, tiêu chí mục 6 PRD, tập kiểm tra và thước đo chi phí. Dùng từng kênh đo và các dấu hiệu mô phỏng WNTR để xếp vùng. So với quy tắc đơn giản và thao tác thủ công. Không dùng đáp án hoặc phát lại p257 để chỉnh kết quả.

  **Đạt phiên** khi có số liệu độc lập hoặc bằng chứng cụ thể về dữ liệu thiếu, quyết định bật thử hay giữ tắt, phép thử quay lại xác minh thủ công và giới hạn từng vùng. Có thể chuẩn bị bản tách riêng để thử với người dùng tại VH23. Nếu chưa vượt điều kiện, không đưa gợi ý lên luồng chính. VH20–24 vẫn tiếp tục khi tính năng này tắt.

- [x] [Bàn giao](vh20-handoff.md) **VH20 · Đo tải và giảm chờ** — Sau VH14, VH16, VH17 · FR22.

  Đo 100/500/1.000 hồ sơ và 1/5/10 phiên trên dữ liệu thử cùng cấu trúc. Đo riêng hàng việc, đồng bộ, tải PDF và mô phỏng cạnh tranh. Lọc quyền, sắp xếp và phân trang trước giải mã hồ sơ, bổ sung chỉ mục khi cần. Giới hạn lượt WNTR, báo bận và thời điểm thử lại.

  **Đạt** khi báo p50, p95, tỷ lệ lỗi, CPU, RAM, dung lượng, số lần 429 và cấu hình. Đối chiếu kết quả danh sách trước sau, không rò số đếm. Thử hủy và gửi lại. Nếu vượt mục tiêu, ghi nguyên nhân, cải tiến và đo lại trước khi cân nhắc PL13. Tránh tạo tải thử trên EC2 dùng chung.

- [x] [Bàn giao](vh21-handoff.md) **VH21 · Khôi phục độc lập** — Sau VH02, VH12, VH16, VH17 · FR23.

  Kiểm tra `simulation/ltown/admin.py`. Bản backup hiện sao chép lịch sử, mạng và model. Bổ sung cách lấy mốc nhất quán cho `members.db` riêng, cấu hình, khóa cần phục hồi theo kênh bảo mật, phiên bản deploy và dữ liệu mẫu cần thiết. Tách bản sao khỏi máy phục vụ, mã hóa, kiểm tra đọc lại.

  **Đạt kỹ thuật** khi phục hồi vào thư mục mới, kiểm tra SQLite, số ca, đầu mối, ảnh, PDF, QR, quyền, việc chờ, thiết bị và phiên cần thu hồi. Thử gói thiếu hoặc hỏng. Ghi thời gian và giao dịch cuối có thể khôi phục. Nếu phục hồi cùng máy, ghi rõ giới hạn và chờ xác nhận độc lập ở VH23.

- [x] [Bàn giao](vh22-handoff.md) **VH22 · Hồi quy và bản ứng viên** — Sau VH10–21, chấp nhận kết luận giữ tắt ở VH19.

  Nếu thiếu bài thử với người dùng, giữ gợi ý tắt đến khi có kết quả ở VH23. Chạy ma trận mục 5 bằng cài sạch và nâng cấp từ bản cũ. Dùng build pilot đúng biến môi trường, WNTR thật, push giả lập và Gemini tắt cho dữ liệu nội bộ. Kiểm tra hành vi khi cả AI lẫn Gemini không khả dụng. Cập nhật hướng dẫn theo vai, giới hạn, bản ghi thay đổi và cách lùi.

  **Đạt mốc 3** khi không còn lỗi chặn, đã đối chiếu phần kỹ thuật của từng FR, bản phát hành ứng viên và dữ liệu khôi phục được. Lỗi bắt buộc trả về phiên phụ trách. Chưa có biên bản người thật thì chỉ ghi đạt kỹ thuật.


### Mốc 4 · Người dùng và thí điểm có điều kiện

- [ ] [Chờ xác minh](vh23-handoff.md) **VH23 · Thử mù và bàn giao cho người thứ hai** — Sau VH22 · CT14, MH16, FR23.

  Dùng [phiếu quan sát](../docs/ca-truc/phieu-quan-sat.html), [phiếu giải thích](../docs/ca-truc/phieu-mh16.pdf), thẻ tin giấu mã, ít nhất năm người mới và một lượt ba người phối hợp. Đảo thứ tự hai ca. Thử PWA trên Android và iOS, camera, khởi động lại khi mất mạng, push khi đóng app, in A4 và QR thật. Người vận hành thứ hai thực hiện phục hồi. Nếu VH19 đã qua kiểm thử dữ liệu, tổ chức bài so sánh có và không có gợi ý vùng theo mục 6 PRD, tách khỏi nhóm thử ca B. Ghi lại quyết định bật thử hoặc giữ tắt theo kết quả.

  **Đạt** theo mục 6 PRD. Ghi hành động đầu bị kẹt, phút thao tác, phút chờ, trường phải gõ lại, thời điểm cần gọi bên ngoài và lý do. Khi thiếu người hoặc thiết bị, chuẩn bị bộ thử và đánh dấu chờ, tách kết quả kỹ thuật khỏi kết quả người dùng.

- [ ] [Chờ xác minh](vh24-handoff.md) **VH24 · Quan sát song song một khu và quyết định tiếp tục** — Sau VH23 và khi đủ điều kiện mục 7 PRD.

  Có đơn vị, người chịu trách nhiệm, phạm vi dữ liệu được phép, mạng hiệu chỉnh, trạng thái van, quy tắc đo, thời hạn xử lý, bảo vệ thiết bị, bản sao độc lập và phương án phục hồi. Chọn ca bảo trì biết tuyến đầu tiên. Ghi quy trình hiện hành, phương án ứng dụng, quyết định của người vận hành, số đo và chênh lệch theo cùng điểm, đơn vị và mốc giờ. Dùng tin thủ công nếu AI địa phương chưa đạt.

  **Đạt** khi có biên bản đánh giá lợi ích, chi phí cập nhật mạng, đào tạo, nhập liệu, sai khác, quyết định tiếp tục/giới hạn/dừng và người duyệt. Dừng mở rộng khi nhầm tài sản, sai quyền, mất bằng chứng, không phục hồi được hoặc vượt ngưỡng dừng đơn vị đã chốt. Nếu chưa có đơn vị, giữ phạm vi L-Town.


<a id="truy-vet"></a>

## 4. Truy vết từ báo cáo phản biện

Số ở cột đầu khớp [bảng phát hiện](../docs/ca-truc/phan-bien-he-thong-2026-12-16.html#p2). Mã A–M khớp [đề xuất](../docs/ca-truc/phan-bien-he-thong-2026-12-16.html#p3). Mỗi hàng phải có kết quả hồi quy trong VH22.

| STT | Đề xuất | Vấn đề | Yêu cầu | Phiên chịu trách nhiệm | Phép thử |
|---|---|---|---|---|---|
| 01 | A | Thiếu bước điều tra | FR01, FR02, FR03 | VH03, VH04 | T02 |
| 02 | B | Nhầm ống, bị khóa | FR04 | VH05, VH12 | T03 |
| 03 | B | Giả định thành dữ kiện | FR05 | VH05, VH17 | T03 |
| 04 | C | Có tên nhưng không có việc | FR09 | VH08 | T04 |
| 05 | D | Kẹt chuyển người | FR07, FR08 | VH06 | T05 |
| 06 | E | Số đo và giờ sai vẫn đạt | FR10, FR13 | VH07, VH09 | T06 |
| 07 | F | Mất mạng, ghi đè | FR11, FR12 | VH15, VH16 | T07 |
| 08 | G | Chuyển tin thành đã xong | FR06 | VH11 | T08 |
| 09 | G | Lộ chi tiết tin ngoài phạm vi | FR06 | VH02, VH11 | T08 |
| 10 | H | Lịch dùng chung tài sản | FR16 | VH14 | T09 |
| 11 | H | Thiếu hoãn, hủy, đính chính | FR17, FR18 | VH12, VH17 | T10 |
| 12 | I | Quy đổi sai ảnh hưởng | FR15, FR19 | VH10, VH13, VH17 | T01, T11 |
| 13 | I | Dữ liệu mạng chưa đối chiếu | FR14 | VH13, VH24 | T11 |
| 14 | A, K | Diễn giải quá mức AI | FR20, FR21 | VH18, VH19 | T12 |
| 15 | J | Gõ lặp trước mỗi lần lưu | FR07, FR10 | VH09, VH23 | T13 |
| 16 | J | Nhầm giao việc và chuyển ca | FR07, FR08 | VH06, VH23 | T05, T13 |
| 17 | E | Ảnh chưa đến vẫn chốt | FR13 | VH09, VH16 | T06, T07 |
| 18 | L | Hàng việc và mô phỏng khi tải tăng | FR22 | VH20 | T14 |
| 19 | M | Khó khôi phục khi mất máy | FR23 | VH21, VH23 | T15 |

## 5. Ma trận kiểm thử bắt buộc

| Mã | Kích thích | Bằng chứng đạt cần lưu |
|---|---|---|
| T01 | p123 với hai cấu hình riêng (mạng mở sẵn hoặc p84 và p570 đóng sẵn), thử cấp ngược | Sơ đồ từng cấu hình, lý do loại, n159 120 → 0 phút trong cấu hình thứ hai, 1 → 3 thao tác, đúng đơn vị và đủ bước đến chốt. |
| T02 | Phát cảnh báo giấu đáp án p257, thử lại bằng tin thủ công khi tắt AI, tin trùng, hẹn quá hạn, lượt đầu chưa thấy rồi xác minh | Thấy việc trước khi có ống, hai lượt cùng tin, một ca sửa, không lộ đáp án, lịch sử người chịu trách nhiệm. |
| T03 | Ghi “?”, nhầm mã, sửa khi nháp, sau duyệt và sau chốt | Sự kiện, phiên bản, nguồn giả định, kết quả cũ bị vô hiệu, liên kết bản thay thế. |
| T04 | n347 thấp, hai nhân viên khác nhau và tên không có trong danh bạ | Hộp tin, quyền đọc/ghi đúng điểm, từ chối người ngoài, chủ cũ theo dõi đến khi nhận. |
| T05 | Nhận đồng thời thu hồi, người vắng mặt, nhấn liên kết cũ | Một lượt hiệu lực, một người giữ việc, lý do, thời gian và kết quả của hai yêu cầu. |
| T06 | 12 → 17, nhập 170, cùng phút, ảnh bắt buộc còn chờ, gửi lại ảnh | Chặn đúng lý do trên máy chủ, ảnh không trùng, giữ lịch sử, phiên bản chốt hợp lệ. |
| T07 | Tắt mạng, 6 điểm, đóng mở lại, 1 bản xung đột, đổi tài khoản | Đếm đầu cuối, 5 đã nhận và 1 cần xử lý, không mất bản, phiên khác không đọc được. |
| T08 | Ghi tin khẩn ngoài hệ thống, chuyển chưa có xác nhận, sai phạm vi | Trạng thái, hạn, kết quả kiểm tra quyền trên tìm kiếm, chi tiết, sự kiện, thông báo và đầu ra. |
| T09 | Hai lịch qua ngày cùng tài sản, cùng giờ duyệt, gia hạn, hủy | Dòng thời gian, tài sản trùng, lý do giữ ca và kết quả sau điều chỉnh. |
| T10 | Hoãn trước thi công, đang làm, đính chính sau chốt | Nhật ký, SHA-256 trước sau, đường tra QR cũ, PDF thay thế và báo cáo chỉ tính một lần. |
| T11 | Mạng thiếu van đã xác minh, thiếu địa bàn, trùng đấu nối | Nhãn nguồn, danh sách thiếu, kết quả điểm ưu tiên, số đấu nối đã loại trùng và dữ liệu chưa biết. |
| T12 | Cùng tập thử cho AI và quy tắc, ẩn đáp án khi gợi ý | Cấu hình cố định, mẫu số, độ trễ, sai vùng, tỷ lệ từ chối, công tìm kiếm, lý do bật thử hoặc giữ tắt. |
| T13 | 5 người mới, 3 vai phối hợp, 2 loại thiết bị | Phiếu ẩn danh cho CT14, MH16 riêng, thời gian, số hành động, lỗi và kết quả thử lại. |
| T14 | Dữ liệu tăng 5–10 lần, WNTR bận, cơ chế tự làm mới | Bảng tải, p95, RAM và lỗi, danh sách quyền không sai, máy chủ nhận tin khẩn. |
| T15 | Phục hồi tách biệt, bản sao thiếu, người thứ hai thực hiện | Bản kê, thời gian, mốc cuối, kết quả kiểm quyền, tài liệu, dữ liệu và người xác nhận. |

T13, phần xác nhận người thứ hai ở T15 và phần so công khảo sát thật của T12 có thể còn chờ ở VH22. Ghi rõ mục nào chưa đạt. Không dùng dữ liệu Playwright để thay tiêu chí người thật.

## 6. Cách chạy và bàn giao cho phiên sau

Trong bản thử riêng từ gốc repo, dùng Python 3.12 đã cài phụ thuộc và frontend có thư viện phù hợp. Chạy nhóm liên quan trước, sau đó chạy đủ khi kết thúc mỗi mốc. Lệnh dưới dùng môi trường Windows của dự án.

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend/tests/test_operations.py backend/tests/test_shift.py backend/tests/test_rehearsal_features.py
.\.venv\Scripts\python.exe -m pytest -q simulation/tests/test_ltown_detector.py simulation/tests/test_ltown_impact.py
.\.venv\Scripts\python.exe -m pytest -q backend/tests simulation/tests
npm --prefix frontend test
npm --prefix frontend run build
```

- **Kiểm thử pilot.** Làm theo [biên bản PL14](../docs/ca-truc/kiem-chung-pl14.md) cho build có cờ pilot, `verify_release.py` và `check_sync.cjs` trên bản sao dùng một lần. Cập nhật các kịch bản cũ nếu thiếu dữ kiện xác minh mới. Không bỏ kiểm tra quyền để giữ bài cũ xanh. Thêm bài hồi quy đúng lỗi mà bộ hiện hành chưa phát hiện.
- **Trình duyệt.** Thử giao diện thực và bàn phím, 390×844, 1440×900, VI/EN. Đo hành động từ màn hình đã nêu, mỗi lần nhập/chọn hoặc bấm nút tính một hành động, không đếm từng ký tự. Ghi riêng chờ máy, cuộn, thao tác trợ giúp và lỗi. Thử phản hồi chậm 2 giây, rớt sau ghi, hai tài khoản và hai tab. Dùng thiết bị thật tại VH23.
- **AI.** Chỉ trong bản thử có dữ liệu, chạy `python -m simulation.ltown.validate_dataset` và `python -m simulation.ltown.train evaluate` bằng Python của dự án. Lệnh đánh giá tạo lại báo cáo nên giữ bản cũ để đối chiếu. Dữ liệu mới, trọng số và kết quả thí nghiệm lưu tách khỏi mô hình pilot.
- **Mỗi phiên.** Ghi `tasks/vhNN-handoff.md` khi thực hiện. Lưu mã phiên bản đầu vào, FR và T đã kiểm, tệp sửa, lựa chọn kỹ thuật, thay đổi schema, cách lùi, lệnh đã chạy, số liệu trước/sau, đường dẫn bằng chứng, giới hạn, việc còn chờ và đầu vào cho phiên kế. Tệp thô để trong `output/van-hanh/VHNN/`, chỉ đưa ảnh và số liệu đã lọc vào Git. Không đưa DB vận hành, thông tin cá nhân, khóa hay mã mời vào commit. Cập nhật đúng ô và liên kết bàn giao ngay cạnh phiên sau khi đạt.
- **Phát hành.** Đây là kế hoạch. Bản ứng viên local và quyết định phát hành lên EC2 là hai mốc riêng. Khi phát hành kiểm tra lại thời hạn pilot đến hết 19/12/2026, tài khoản và hạn mức miễn phí tại thời điểm thực hiện. Không tự gia hạn, không bật dịch vụ trả phí hoặc chuyển việc sang laptop nếu chưa có căn cứ. Giữ MajorMatch trên máy chung. Sao lưu nhất quán, kiểm bản thử, thư mục phát hành và cổng riêng, kiểm cấu hình Nginx và hai website trước/sau khi chuyển. Sai quyền, lỗi dữ liệu hay ảnh hưởng MajorMatch thì dừng và lùi ứng dụng. Nếu schema không tương thích, giữ bản mới cùng các ghi nhận phát sinh, khôi phục tách biệt và đối chiếu trước khi chuyển. Không chép đè dữ liệu đang hoạt động.

## 7. Prompt bắt đầu

> Đọc tasks/prd-aquatwin-x-van-hanh.md, tasks/implementation-plan-aquatwin-x-van-hanh.md và docs/ca-truc/phan-bien-he-thong-2026-12-16.html. Bắt đầu VH01 hoặc phiên chưa xong đầu tiên đã đủ phụ thuộc. Thực hiện đúng phạm vi phiên trên bản thử cách ly, tái hiện lỗi trước khi sửa, kiểm tra qua luồng người dùng và API. Ghi kết quả theo mục 6, cập nhật checklist, commit riêng phần đã kiểm chứng và nêu đầu vào phiên sau. Nếu thiếu người thật, thiết bị hoặc dữ liệu đơn vị, giữ mục tương ứng chờ xác minh và tiếp tục phần độc lập. Giữ gợi ý vùng tắt khi chưa đạt điều kiện thử.
