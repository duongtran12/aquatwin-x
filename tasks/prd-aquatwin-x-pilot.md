# PRD · AquaTwin-X trên điện thoại và trợ lý vận hành

Ngày 15/12/2026 · [Báo cáo hiện trạng](../docs/ca-truc/bao-cao-pilot.md) · [Kế hoạch theo phiên Codex](implementation-plan-aquatwin-x-pilot.md)

## 1. Bài toán và quyết định

Khi giảng viên hỏi “Sao mô phỏng đã có nước mà chưa cho chốt ca?”, người trình bày cần mở được ngay dự báo lúc 04:00 và kết quả 12 m tại n350 lúc 04:02. Khi trưởng ca giao việc cho Lan, chỉ đúng người được giao mới có thể nhận. Mọi người liên quan phải thấy cùng một phiên bản trên máy tính và điện thoại.

**Đề xuất sản phẩm** — một ứng dụng theo ca với trợ lý mở được từ mọi màn hình. Trợ lý trả lời câu hỏi về cách dùng, diễn giải kết quả và phân tích lịch sử có nguồn. Hệ thống nghiệp vụ chịu trách nhiệm kiểm tra điều kiện, phân quyền và lưu lịch sử. Người có trách nhiệm vẫn quyết định.

**Đã có trên bản thí điểm** — HTTPS, mã cá nhân có hạn, 4 vai, 3 ca mẫu, trang chờ mất mạng, mô hình phát hiện nghi rò, WNTR, so sánh 2D/3D, lịch sử, ảnh và hộp tin theo vai. Gemini chỉ chọn thứ tự căn cứ đã lọc cho ca mẫu khi người dùng bật. [Mã xử lý](../backend/app/services/explanation.py).

**Cần xây tiếp** — quản trị tài khoản, giao phiếu theo danh tính, cập nhật xuyên thiết bị, thông báo đẩy tới người nhận, trợ lý toàn ứng dụng, phân tích nhiều ca, giám sát dịch vụ và bộ xử lý dự phòng. Đây là yêu cầu mới, không tính vào những gì đã nghiệm thu.

## 2. Người dùng và luồng mục tiêu

| Người dùng | Công việc chính | Giới hạn |
|---|---|---|
| Quản trị viên | Mời, khóa tài khoản, quản lý đội và thiết bị | Không tự có quyền duyệt ca |
| Kỹ sư | Xác minh nghi rò hoặc lập ca bảo trì, mô phỏng, trình duyệt | Không tự duyệt phiếu |
| Trưởng ca | Xem ảnh hưởng, duyệt, giao, chuyển người và chốt | Chỉ chốt khi đủ căn cứ |
| Hiện trường | Nhận phiếu cá nhân, ghi thao tác, gửi ảnh, đo lại | Chỉ ghi phiếu đã giao và còn hiệu lực |
| Chỉ xem | Học bằng ca mẫu, xem phần được chia sẻ | Không ghi hoặc tải ảnh hiện trường |

**Bảo trì** → chọn p123 → thử A và B → hỏi về 120 phút và thao tác tăng thêm → xem nguồn → trình duyệt → giao người → người nhận kiểm tra trên điện thoại → ghi nhận và phục hồi → trưởng ca đối chiếu → chốt.

**Rò rỉ** → model phát hiện bất thường từ áp lực và lưu lượng → kỹ sư xác minh vị trí p257 hoặc loại cảnh báo → vào cùng luồng xử lý với ca bảo trì. Đến 04:02, n350 đạt 12 m so với ngưỡng diễn tập 15 m. Bắt buộc giao xử lý và đo lại. Lúc 04:05 kết quả 17 m bổ sung vào nhật ký, giữ nguyên lần đầu. Đủ 6 điểm còn cần kiểm tra các điều kiện chốt khác.

**Sau ca** → chọn khoảng ngày, mạng và nguồn → hỏi “Trong các ca đã chốt, điểm nào phải đo lại nhiều nhất?” → xem mẫu số, số hồ sơ thiếu dữ liệu và danh sách đối chiếu → mở đúng sự kiện. Một ca mẫu chỉ cho phép mô tả ca đó.

## 3. Phạm vi và tiêu chí chấp nhận

Mỗi dòng tương ứng một câu chuyện người dùng. Các chỉ tiêu bên dưới là mục tiêu kiểm thử. Với giao diện, kiểm tra trình duyệt thật bằng Playwright, cả 390×844 và 1366×768, bàn phím, VI/EN. Mọi thay đổi chạy kiểm thử liên quan và build. Đo độ trễ riêng trên Wi-Fi và mạng di động.

| Mã | Tôi muốn | Đạt khi |
|---|---|---|
| US01 | Người được mời mở web an toàn | HTTPS hợp lệ, người lạ không xem được hồ sơ, miền MajorMatch vẫn hoạt động, có cách lùi |
| US02 | Quản trị mời đúng thành viên | Mỗi người có ID riêng, mã mời dùng một lần, hết hạn, khóa từng người và thu hồi phiên trên mọi thiết bị |
| US03 | Trưởng ca chọn người thật trong đội | Server kiểm tra thành viên, phạm vi, revision và checksum. Hai người cùng vai chỉ một người nhận được quyền thực hiện |
| US04 | Kỹ sư thấy trạng thái mới khi đội đã nhận | Cập nhật trong 5 giây tại p95 khi đang mở, tự đồng bộ sau kết nối lại, không ghi đè biểu mẫu đang sửa |
| US05 | Người được giao cài ứng dụng trên điện thoại | Android và iOS cài được theo hướng dẫn, mở đúng miền, lỗi mạng không hiển thị trạng thái đã lưu giả |
| US06 | Nhân viên nhận nhắc việc kể cả khi đóng ứng dụng | Đồng ý thông báo theo thiết bị, chạm mở đúng phiếu, từ chối quyền vẫn xem được hộp tin. Chuyển người xong không gửi thêm cho người cũ |
| US07 | Người mới hỏi “Tôi phải làm gì tiếp?” | Câu trả lời theo vai, màn hình và trạng thái, chỉ rõ đường dẫn đến nút khả dụng, giải thích vì sao nút bị khóa |
| US08 | Kỹ sư hỏi về phương án đang xem | Đối chiếu đúng hai ID đã chọn, mốc, đơn vị, nút, số thao tác và nguồn. Đổi p84 sang p570 không giữ lời giải cũ |
| US09 | Trưởng ca hỏi về kết quả lịch sử | Cùng bộ lọc có cùng giá trị với CSV/PDF, mở được hồ sơ gốc, nêu rõ dữ liệu thiếu và cỡ mẫu |
| US10 | Nhóm biết chatbot đang dùng gì | Thấy nhãn Gemini hoặc cục bộ. Lỗi quota hay timeout vẫn có câu trả lời có nguồn hoặc giới hạn cụ thể |
| US11 | Quản trị biết hệ thống còn xử lý được không | Phân biệt web, API, DB, model, WNTR, Gemini và máy hỗ trợ. Có thời điểm kiểm tra, hàng đợi và hướng xử lý |
| US12 | Kỹ sư tiếp tục khi máy cá nhân mất mạng | Chạy được khi không có worker cá nhân. Việc bị gián đoạn được thu hồi an toàn, chỉ lưu một kết quả đúng phiên bản |
| US13 | Nhóm trình diễn trên điện thoại và laptop | Một lượt ba vai thật, một người cùng vai không được giao, hai tình huống mất mạng và chuyển người, có nhật ký ẩn danh |

## 4. Yêu cầu chức năng

### Tài khoản và dữ liệu

- **FR01** · Một cơ sở dữ liệu chính trên EC2. Bản thí điểm dùng SQLite và một API. Đưa bảng thành viên vào cùng kho giao dịch nghiệp vụ khi triển khai giao việc. Bổ sung users, teams, memberships, sessions, invitations, assignments, user_inbox, subscriptions, outbox, audit_events. Tách dữ liệu mẫu, thực hành và dữ liệu vận hành. Không nhập mã cục bộ hay ảnh cá nhân vào bản công khai.
- **FR02** · Mã mời ngẫu nhiên chỉ lưu băm và dùng một lần để kích hoạt. Sau khi kích hoạt, phiên có hạn dùng cookie Secure, HttpOnly, SameSite, chống CSRF khi ghi. Chống đoán mật khẩu, giới hạn đăng nhập, nhật ký thu hồi. Nếu dùng mật khẩu, lưu bằng Argon2id. Kiểm tra quyền ở server trước mỗi thao tác, kể cả đường dẫn từ thông báo và tài liệu.
- **FR03** · Assignment có assignee_id, assigned_by, case_id, work_checksum, revision, due_at, accepted_at, trạng thái. Từ chối người ngoài đội. Đổi người cần lý do, thu hồi quyền cũ và tạo thông báo mới. Hồ sơ cũ chỉ có tên người nhận phải được đối chiếu thủ công. Không tự ghép theo tên.
- **FR04** · Ghi ca, thông báo, nhật ký và hàng chờ gửi trong một giao dịch. Một lần bấm có khóa chống lặp. Trả 409 nếu hồ sơ thay đổi và cho xem chênh lệch. Giữ tách bạch đã gửi, đã đọc, nhận việc, hoàn thành và xác nhận cuối.
- **FR05** · Dùng luồng sự kiện SSE theo người, có số thứ tự tăng. Khi mất mạng, truy vấn thay đổi theo con trỏ hoặc tải lại toàn bộ nếu quá hạn. Dự phòng bằng thăm dò có điều kiện. Tạm dừng khi tab ẩn, làm mới khi mở lại. Server là nguồn trạng thái duy nhất.

### PWA và thông báo

- **FR06** · Thanh dưới trên điện thoại gồm Việc của tôi, Ca, Hộp tin và Trợ lý. Tại bước quyết định mới mở bản đồ. Hiển thị người chịu trách nhiệm, việc tiếp theo, dữ liệu mới nhất và trạng thái đồng bộ. Hỗ trợ màn nhỏ và chế độ giảm chuyển động.
- **FR07** · Chỉ yêu cầu Web Push sau khi người dùng bấm Bật thông báo. Gắn đăng ký với user và thiết bị, vô hiệu khi đăng xuất hoặc endpoint hết hạn. Thông báo tối thiểu, không hiện ảnh hay thông tin nhạy cảm trên màn hình khóa. Bấm vào phải kiểm tra lại quyền và phiếu. Không gửi email hoặc bật SNS mặc định.
- **FR08** · Khi offline, cho lưu nháp cục bộ theo phiên và mã sự kiện nếu người dùng đồng ý. Hiển thị “Chưa gửi”. Không tự duyệt, chốt hoặc xác nhận thao tác van khi mạng trở lại. Xóa nháp sau khi lưu đã xác nhận, khóa khi đổi người. Ảnh tải lại độc lập. Bản đầu chỉ có trang dự phòng và cơ chế thử lại hiện có.

### Trợ lý

- **FR09** · Nút Hỏi AquaTwin trên mọi màn hình, mở bảng bên ở desktop và toàn màn hình trên điện thoại. Ba tab **Cách dùng**, **Ca đang xem**, **Phân tích lịch sử**. Hiện rõ ngữ cảnh đang dùng, cho bỏ ngữ cảnh, xóa hội thoại khi đổi người hoặc thay quyền. Câu “Còn cách B thì sao?” chỉ theo ngữ cảnh đã xác thực.
- **FR10** · Kho hướng dẫn có mã bài, phiên bản UI, vai, điều kiện hiển thị và liên kết nội bộ. Ví dụ “Sao không thấy nút nhận phiếu?” phải kiểm tra đúng vai, người được giao, bản phiếu và trạng thái đã nhận trước khi hướng dẫn.
- **FR11** · API hỏi đáp chỉ đọc. Máy chủ nhận câu hỏi, ngữ cảnh và ngôn ngữ, xác minh quyền và phiên bản, phân loại ý định rồi gọi các hàm được phép như guide_lookup, case_facts, compare_plans, reading_history, history_summary. Không cho model nhận SQL, chọn URL tùy ý hoặc ghi dữ liệu.
- **FR12** · Tính số bằng backend. Chỉ gửi chủ đề và dữ kiện công khai tối thiểu đã lọc sang Gemini khi được bật. Dữ liệu nội bộ ở lại máy chủ cho tới khi có quyết định mới. Không gửi ảnh, tên, ghi chú, địa chỉ, token hay lịch sử thô. Model đề xuất ý giải thích và mã căn cứ, máy chủ xác minh từng ý, chèn số và tạo liên kết. Không đủ nguồn thì trả lời theo mẫu hoặc xin rõ phạm vi. Chống chỉ dẫn giả trong dữ liệu truy xuất.
- **FR13** · Mỗi đáp án gồm kết luận ngắn, lý do, chứng cứ, mốc, giới hạn và thao tác tiếp theo nếu có quyền. “Bao nhiêu hộ mất nước?” phải nêu thiếu bảng ghép hộ. “Cảnh báo ở đâu?” không được suy vị trí từ điểm mô hình. Ở 04:02 không tiết lộ 17 m tương lai.
- **FR14** · Tổng hợp trên phiếu cuối hiệu lực, múi giờ UTC+7. Phân biệt dự báo, số đo và nhãn diễn tập. 600 phút-nút = 5 điểm × 120 phút. Không diễn giải thành 600 phút sửa hoặc 600 hộ. Hỗ trợ đếm ca, điểm đo lại, số ca quá hạn và chênh lệch dự báo với ghi nhận có cùng nút và mốc phù hợp. Không suy nguyên nhân hoặc xu hướng từ một ca.
- **FR15** · Hạn mức Gemini theo ngày, người và toàn dự án lưu bền qua restart. Một yêu cầu cho mỗi lượt, timeout và dừng gọi khi 429. Trả lời cục bộ khi mất mạng. Không tự chuyển sang gói trả phí.

### Vận hành

- **FR16** · Trạng thái do quản trị xem. Heartbeat 15 giây khi có worker, quá 45 giây báo trễ, quá 90 giây báo mất kết nối. Thiết bị gửi ra ngoài qua HTTPS, lưu phiên bản solver, dung lượng trống, tải và thời gian nhận việc. Không mở truy cập máy cá nhân từ Internet. Kiểm tra Gemini theo lượt gần nhất hoặc nút kiểm tra có chủ ý, không gọi model theo chu kỳ.
- **FR17** · Mỗi phép tính có job_id, phiên bản dữ liệu, hạn giữ việc, lần thử, thời gian chờ, trạng thái và mã băm kết quả. Một phép tính nặng đồng thời. Worker trễ hoặc sai phiên bản không được ghi kết quả. Dự phòng bằng EC2 hoặc hồ sơ mẫu đã tính, ghi rõ thời điểm và nguồn.
- **FR18** · Theo dõi bộ nhớ, CPU credit, ổ đĩa, lưu lượng và số dư. Bản sao lưu mã hóa ngoài EC2, tách khóa và ảnh. Thử phục hồi trên dữ liệu khác trước thay đổi schema. Không dùng chung DB, cookie, chứng chỉ hoặc cấu hình mặc định của MajorMatch.

## 5. Tiêu chí phát hành và giới hạn

- 20 câu có sẵn cộng 10 câu hướng dẫn, 10 câu lịch sử và 10 tình huống sai quyền, khác phiên bản, dữ kiện thiếu hoặc tiêm lệnh. Mục tiêu tối thiểu 90% đúng ý, 100% con số và nguồn đúng, 0 lần lộ dữ liệu hoặc ghi qua chat.
- Chạy thử 5 người được mời, giữ mốc CT14 riêng. Ít nhất 4/5 người mới tự giải thích đúng 3/4 câu. Đo thời gian giao nhận, trùng thông báo và độ trễ. Kiểm tra Android Chrome và iOS Safari thực, gồm máy đã từ chối thông báo.
- P95 cập nhật màn hình dưới 5 giây với 5 người thử, không mất bản ghi hoặc cấp quyền sai. Web Push được chấp nhận và người đã đọc là hai số liệu riêng. Thử đóng tab, mất mạng, đổi ca, thu hồi vai và khôi phục.
- Chưa điều khiển van thật, không tự chẩn đoán vị trí rò, không học lại từ bài diễn tập như dữ liệu thực, không tạo thêm EC2, RDS, GPU hoặc dịch vụ trả phí. Chỉ thí điểm L-Town.
- Cần chốt sau diễn tập về người quản trị chính, danh sách thành viên thật, thời hạn giữ ảnh, quy tắc thông báo quá hạn, quyền gia hạn sau 19/12 và chính sách dữ liệu khi có đơn vị cấp nước thật. Mặc định dừng quyền thử khi hết hạn.

## 6. Mở rộng nghiệp vụ · Phiếu điện tử và thủy lực nền

Bổ sung vào phạm vi PL04–PL14, giữ nguyên các mốc PL00–03. Ưu tiên mạng có dữ liệu trước ca đầu tiên, thao tác tại chỗ và tài liệu có thể đối chiếu sau ca. Kết quả thử trên L-Town phải mang nhãn diễn tập.

### Khảo sát và quyết định

- [Phiếu của Water Utilities Division, San Bruno](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=.PDF&FileName=Water+Utilities+Division+Work+Order+for+Huntington+Avenue-Redacted.PDF&ID=40347735) tách thời điểm nhận, bắt đầu, hoàn tất, vị trí và hạng mục sửa. Đưa mã tài sản, loại việc và nhật ký theo mốc vào phiếu.
- [DAWACO, lịch tạm ngưng](https://dawaco.com.vn/category/khach-hang/lich-tam-ngung-cap-nuoc/) trình bày thời gian, đoạn tuyến, lý do và khu vực chịu ảnh hưởng. Tách bản thông báo cho khách hàng khỏi chỉ dẫn kỹ thuật nội bộ. Khi chưa có ánh xạ địa chỉ, chặn phát hành ra ngoài.
- [IBM Maximo, trạng thái](https://www.ibm.com/docs/en/masv-and-l/maximo-manage/cd?topic=overview-work-order-statuses) và [ghi nhận thực hiện](https://www.ibm.com/docs/en/masv-and-l/maximo-manage/cd?topic=orders-reporting-actuals-work) gợi ý giới hạn hành động theo giai đoạn và đối chiếu dự kiến với thực hiện. Không sao chép mẫu hay giả danh đơn vị cấp nước.

### Câu chuyện người dùng và nghiệm thu bổ sung

| Mã | Vai và kết quả cần đạt | Kiểm chứng |
|---|---|---|
| US14 | Kỹ sư mở bản đồ ngay sau khi cài | Không có ca vẫn thấy WNTR, mốc, chiều, L/s, áp lực m. Đổi phiên bản mạng phải tính lại. Lỗi hiện lý do và chỉ còn sơ đồ |
| US15 | Trưởng ca phân biệt ảnh hưởng trong từng giai đoạn | Xem cùng điểm lúc bình thường, sự cố, cô lập, sửa và phục hồi. Chỉ chuyển trạng thái khi có dữ liệu tương ứng |
| US16 | Kỹ sư trình đề xuất có bản đồ | Xem trước PDF A4 trước khi duyệt, đối chiếu mã, revision, kết quả và van với phương án đang chọn |
| US17 | Nhân viên làm việc trên PWA | Mở đúng nhiệm vụ, không gõ lại danh tính, ghi từng bước, ảnh và số đo. Thiếu bước hoặc điểm chưa đạt chặn hoàn tất |
| US18 | Trưởng ca nghiệm thu trên dữ liệu đã ghi | Phân biệt dự báo với lần đo, trả lại có lý do, giữ cả lần đo không đạt. Hoàn thành chỉ sau khi đủ điều kiện và có người duyệt |
| US19 | Người trực chuẩn bị thông báo | Thấy rõ thời gian, phạm vi, giới hạn và nội dung cần xác minh. Không có dữ liệu hộ thì không suy số hộ |
| US20 | Người được cấp quyền tra cứu phiên bản cũ | Quét QR khi chưa đăng nhập phải xác thực, về đúng bản, cảnh báo khi có bản mới. Thu hồi quyền chặn tải lại. PDF cũ không đổi byte sau cập nhật |
| US21 | Người phân tích xuất dữ liệu | CSV, XLSX và JSON giữ đơn vị, trường trống, nguồn, mã và dấu tiếng Việt. Đối chiếu 600 phút-nút, 5/6 lần đầu với bản chốt |

### Hợp đồng tài liệu

| Mã | Tạo khi | Nội dung chính |
|---|---|---|
| DX | Mô phỏng, đổi phương án, trình duyệt | Bản đồ, đoạn sửa, lý do, kết quả so sánh, cảnh báo, thao tác dự kiến và quyết định |
| CV | Duyệt, giao việc và chuyển người | Vị trí, sơ đồ van, danh tính, mốc, checklist cô lập, sửa, phục hồi, điểm đo và ảnh tương ứng |
| TB | Xác định ảnh hưởng, đổi lịch hoặc gia hạn | Lý do, thời gian dự kiến, vùng mất hoặc yếu, phạm vi cần đối chiếu, đầu mối. Không kèm ảnh, mã khóa, tên cá nhân hay thao tác van |
| NT | Gửi nghiệm thu, trả lại, duyệt | Ngưỡng, lần đo theo thời gian, đối chiếu điểm thiếu, hình ảnh và ý kiến của người kiểm tra |
| KC | Chốt | Tóm tắt dự báo, thực hiện, ngoại lệ, số lần đo lại, ảnh và liên kết với hồ sơ trước |

- **FR19** · PDF A4 có logo AquaTwin-X, loại, mã ca và mã phiếu, phiên bản, trạng thái, ngày giờ UTC+7, người lập, duyệt và thực hiện theo phạm vi, số trang, QR. Trường chưa phát sinh ghi rõ. Không giả chữ ký hoặc tự điền kết quả. Nút xem, in và tải chung một bản. Thay mọi đường tải TXT trên giao diện.
- **FR20** · Sinh dữ liệu tài liệu trong giao dịch chuyển trạng thái. Khóa phiên bản theo loại, ca, revision, sự kiện và checksum. Lưu PDF cố định cùng SHA-256, quyền truy xuất và nhật ký. Bản thay thế không ghi đè bản cũ. Khi dựng lỗi, báo chờ hoặc thử lại dựa trên snapshot gốc. QR chỉ chứa URL cùng miền và ID tài liệu ngẫu nhiên. Không chứa mã đăng nhập, tên hoặc thông tin nhạy cảm.
- **FR21** · Dự thảo → chờ duyệt → đã duyệt → đang thực hiện → chờ nghiệm thu → hoàn thành. Phân biệt nhận việc với mở phiếu, làm xong với chốt ca. Từ chối cần lý do. Đổi người không xóa nhật ký. Trạng thái kẹt van, gia hạn, chuyển ca và lập lại phương án giữ nguyên cơ chế an toàn trước đây.
- **FR22** · Dùng tài khoản xác thực để ghi người thực hiện và thời gian máy chủ, giữ riêng giờ diễn tập. Đội hiện trường chỉ nhập số đo, ngoại lệ và ghi chú cần thiết. Mỗi bước có chỉ báo đã lưu, chưa gửi hoặc xung đột. Chụp ảnh từ điện thoại, xem trước, thử lại độc lập.
- **FR23** · Chuẩn bị nền khi khởi tạo mạng. Cache theo checksum INP, van, nhu cầu, bước giờ, cấu hình và solver. Không truy vấn ca gần nhất làm điều kiện hiển thị. Mở nhanh trên local và EC2. Kiểm tra số âm, 0, dòng ngược, đóng, null, lỗi, sai phiên bản và tải lại.
- **FR24** · Lấy áp lực, lưu lượng có dấu, trạng thái van tại cùng khung giờ WNTR. Quy đổi m³/s sang L/s ở giao diện. Hai nửa ống rò cần hai giá trị. Chỉ chuyển động khi có chiều dòng hợp lệ. Sửa chữa là mốc nghiệp vụ trong thời gian cô lập nếu mô hình không có khung riêng. Dòng chuyển động chỉ minh họa, không ngụ ý vận tốc đo tại hiện trường.
- **FR25** · CSV, JSON, XLSX phục vụ dữ liệu có cấu trúc. Không thay thế bản phê duyệt. Chặn công thức từ nội dung tự do. Kiểm thử đối chiếu chỉ tiêu, dữ liệu thiếu và phân quyền như PDF.
- **FR26** · Mỗi màn hình nêu việc tiếp theo theo vai, lỗi kèm hướng xử lý và nguồn dữ liệu. Tách hồ sơ mẫu khỏi dữ liệu ghi. Kiểm tra in 100%, tài liệu nhiều trang, phông tiếng Việt, QR từ PDF, hai tài khoản cùng vai và thiết bị hẹp.

### Rà soát luồng cũ

Overview phụ thuộc hồ sơ có plan_id nên máy mới chỉ có đường nối. Handover xuất TXT rời rạc. Field, Replay, Coordination và Handover nhập lại tên người thao tác. Hộp tin theo vai làm hai người cùng đội cùng thấy nhiệm vụ. Thay bằng dữ liệu nền độc lập, một thư viện tài liệu theo ca, nhận diện từ phiên, kiểm soát quyền theo người và hành động tiếp theo trên phiếu. Duy trì chế độ mô phỏng tách biệt với điều khiển thật.

## 7. Đối chiếu ngày 15/12/2026

[Phiên bản 770dd28 và hướng dẫn sử dụng](../docs/ca-truc/bao-cao-pilot-pl14.md) · [Bằng chứng kỹ thuật](../docs/ca-truc/kiem-chung-pl14.md). Các tiêu chí về nghiệm thu người thật, thiết bị thật và thí điểm vẫn giữ nguyên. Bản đang chạy giới hạn cho diễn tập L-Town. Thông báo gián đoạn chỉ là bản dự thảo, chưa phát hành tới hộ dân.
