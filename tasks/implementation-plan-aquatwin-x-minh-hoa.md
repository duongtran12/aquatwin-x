# Kế hoạch theo phiên Codex · AquaTwin-X

**Cập nhật 15/12/2026** · [Bảng thực hiện và giới hạn từng phiên](mh-handoff.md) · [Trình chiếu](../docs/ca-truc/minh-hoa.md) · [Phiếu thử](../docs/ca-truc/phieu-mh16.pdf). Các ô dưới ghi nhận phạm vi đã triển khai. MH13 giữ AWS tắt. MH14–15 chỉ kiểm thử mô phỏng theo quyết định của nhóm. MH16 đã có kiểm thử kỹ thuật và phiếu chờ người thật.

**Đầu vào** · [PRD](prd-aquatwin-x-minh-hoa.md) · [Minh họa p123](../docs/ca-truc/minh-hoa-p123.svg) · [Kịch bản hiện tại](../docs/ca-truc/kich-ban-demo.md) · [Hướng dẫn môi trường](../docs/ca-truc/README.md)

**Điểm xuất phát** · Worktree `aquatwin-x-main`, nhánh `codex/ltown-end-to-end`, mốc tham chiếu `e173305`. Thư mục `aquatwin-x` có nhánh cũ và khóa cục bộ. Kiểm tra lại HEAD và thay đổi hiện có trước khi viết mã. Mỗi phiên dưới đây tương ứng US cùng số trong PRD. Kết quả chi tiết nằm trong bản bàn giao.

## Chọn phạm vi cho buổi bảo vệ

| Mốc | Phiên cần có | Người xem làm được gì |
|---|---|---|
| Bản trình bày cốt lõi | MH01 → MH02 → MH03 → MH04 → MH05 → MH07 → kiểm tra kỹ thuật MH16 | Xem ngay p123, thử hai phương án, hiểu cấp ngược, xem n350 đo lại và hỏi ba câu có bằng chứng ngay cả khi mất Internet. |
| Bản có 3D và Gemini | MH06 sau MH03, MH08 sau MH07 | Xem cắt lớp đúng đoạn đang chọn và đặt câu hỏi tự do. Dùng lớp 3D hiện có khi chưa có tài nguyên mới. |
| Bản dùng sau ca | MH09 → MH10, MH11, MH12 | Truy nguyên chỉ số, đính ảnh vào nhật ký và nhắc đúng vai. |
| Tích hợp có điều kiện | MH13 → MH14 hoặc MH15 | Lưu bản sao ảnh hoặc nhận email thử khi dịch vụ tương ứng đủ điều kiện. |
| Bản nghiệm thu | MH16 chạy lại theo các phần đã bật | Có số liệu hiệu năng, kiểm thử quyền, cách khôi phục, kết quả người dùng hoặc mục chờ xác minh. |

Đến mốc báo cáo, chốt bản đã qua kiểm tra kỹ thuật gần nhất. Chỉ chạy các tính năng thực sự bật. Ưu tiên p123 và n350 nếu thời lượng ngắn. Không dùng lượt thử có chỉ dẫn làm kết quả thử mù CT14.

## Hợp đồng chung

- Giao diện chính nằm trong `frontend/src/operations`. Tái sử dụng `OperationsApp`, `WorkCase`, `Impact`, `NetworkDiagram`, `PipeScene`, `Comparison` và `Field`. Giữ tiếng Việt mặc định, tiếng Anh đồng bộ. Không tạo màn trình diễn tách khỏi dữ liệu và luồng quyền.
- FastAPI và SQLite là nguồn dữ kiện. `/api/plans/{key}/impact` trả tóm tắt khi bỏ `seconds`, hình học ở `phase=geometry&seconds=0`, khung theo từng pha và giây. Cần đối chiếu `versions`, `revision`, `plan_id`, checksum phiếu và `event_id` tùy loại dữ liệu.
- Mọi ghi mới xét phân quyền tại `backend/app/access.py` và trong dịch vụ. Xem thử không thay lựa chọn đã lưu. Kiểm thử đổi vai, cập nhật đồng thời, gửi lại, khôi phục sau gián đoạn. Dữ liệu mới phải đọc được cùng hồ sơ cũ. Có bản sao và hướng lùi trước khi chuyển cấu trúc lưu trữ.
- Chỉ thử ghi trên bản sao tách dữ liệu, cổng và khóa. Không dùng cổng 5191 để chạy kịch bản ghi. Dùng dữ liệu L-Town công khai, ảnh mẫu và bản ghi diễn tập. Không chụp màn hình lúc nhập khóa. Tắt dịch vụ ngoài khi chạy CI mặc định.
- Kết mỗi phiên lưu phạm vi, tệp đã sửa, lệnh, kết quả, đường dẫn bằng chứng đã lọc, lỗi còn mở và đầu vào phiên sau. Dùng `output/playwright/minh-hoa/MHxx/` cho bằng chứng cục bộ. Phân biệt mục đạt, chờ dữ liệu thật và bị chặn. Không đánh dấu hoàn tất nếu chỉ có ảnh thiết kế.

## Các phiên thực hiện

### [x] MH01 · Chuẩn bị ba ca mở lại được — FR01

**Đầu vào** · [LT10](lt10-handoff.md), [ca bảo trì](../simulation/ltown/maintenance.json), [ca rò](../simulation/ltown/leak.json), `scripts/check_shift.cjs`.

**Làm** · Tạo lệnh dựng bộ diễn tập trên cơ sở dữ liệu riêng qua API hiện hành. Ghi phiên bản mạng, bộ giải, danh sách van và cấu hình đầu. Tách xóa và tạo lại dữ liệu mẫu khỏi hồ sơ khác. Có đường mở hồ sơ chỉ xem và luồng tạo bản sao để thực hành. Lưu đủ dữ liệu để phát lại trạng thái trước khi chốt.

**Đạt khi** · Dựng hai lần vẫn chỉ có một bộ mẫu chuẩn. Mở lại không phát sinh lệnh và không gửi thông báo. Đối chiếu các kết quả ở bảng kiểm bên dưới. Bàn giao mã ca và phương án thực tế do lần dựng trả về.

### [x] MH02 · Một nguồn trạng thái cho hình và số — FR02, FR03

**Cần** · MH01.

**Làm** · Tách xử lý hai nửa ống từ `legs` trong `NetworkDiagram.jsx` thành hàm dùng chung. Chuẩn hóa mốc, trạng thái van, lưu lượng có dấu, đơn vị L/s và nhãn nút. Tách trạng thái chờ, thiếu và lỗi. Hủy hoặc bỏ qua yêu cầu cũ khi đổi giờ hoặc phương án liên tục.

**Đạt khi** · Đảo dấu dòng thì mũi tên đổi. Van đóng, dòng bằng 0 và giá trị trống hiển thị khác nhau. Với p257 nhìn thấy hai nửa khi có điểm rò. Bấm nhanh A → B → A không trộn số. Kiểm tra lịch qua ngày.

### [x] MH03 · Chế độ Giải thích và bộ hình 2D — FR02, FR03

**Cần** · MH02.

**Làm** · Thêm nút tại màn tác động. Hiện câu hỏi, sơ đồ rút gọn, đồng hồ và hộp chú giải. Dựng bộ ký hiệu SVG nguồn, van, ống, vòi, đồng hồ và điểm đo. Ánh xạ nhánh hiển thị về cạnh mạng gốc. Dùng sơ đồ p123 làm tham chiếu bố cục. Khi chưa có ánh xạ rút gọn, mở vùng thực trên toàn mạng.

**Đạt khi** · Chuyển chế độ vẫn giữ mốc và nút. Chạy được không WebGL ở 1366×768 và 390×844. Chỉ dẫn không che nút thao tác. Dừng hiệu ứng bằng bàn phím và tùy chọn giảm chuyển động.

### [x] MH04 · Chứng minh tại sao chọn phương án B — FR04

**Cần** · MH03.

**Làm** · Trong `Comparison.jsx` cho ghim hai phương án theo ID, đồng bộ camera và giờ, hiện số thao tác và thời gian thiếu nước tại n159. Chọn cấu hình bị loại để tô đường kiểm tra kết nối do backend trả về. Dùng nét đứt cho khả năng cấp ngược.

**Đạt khi** · A mất 120 phút, B có 0 phút, chênh hai thao tác. Cấu hình chỉ mở thêm p84 bị loại. Xem thử không đổi `revision`. Bấm Dùng phương án này đi qua API `choice` hiện có. Kiểm tra ca chỉ có một cách, đồng hạng, thiếu khung, đổi lịch và phiên bản cũ.

### [x] MH05 · Theo dõi p257 từ cảnh báo đến chốt — FR01–FR04

**Cần** · MH03 và mẫu p257 của MH01.

**Làm** · Bổ sung giải thích đúng lúc vào Replay, Ticket, Impact, màn duyệt và nhật ký. Phát lại các bản chụp theo phiên bản. Nối mỗi bước với người chịu trách nhiệm. Phân tách dự báo 04:00 và hai phép đo sau đó. Người chỉ xem được chuyển cảnh dựa vào bản ghi sẵn.

**Đạt khi** · Cảnh báo chưa xác minh không tô sẵn p257. Bản ghi trước 04:05 không lộ đáp án 17 m. 12 m có người xử lý, chưa chốt được. Đủ 6 điểm đo đạt mới xét các điều kiện chốt còn lại. Kiểm tra vai hiện trường và trưởng ca độc lập.

### [x] MH06 · Cảnh 3D cắt lớp theo lựa chọn — FR02, FR03

**Cần** · MH03. Có thể lùi sau phần giải thích cục bộ.

**Làm** · Tận dụng Three.js trong `PipeScene.jsx`. Dựng thử một cụm gồm khớp chữ T, đoạn cắt, van và vòi n159. Sau đó thêm hai nửa p257. Dùng mô hình tự tạo cho phần kỹ thuật. Chọn nhà minh họa CC0 nếu giúp định hướng. Lập danh mục quyền sử dụng theo PRD, đóng gói tài nguyên cục bộ và tải theo nhu cầu.

**Đạt khi** · 2D và 3D khớp cùng ID, thời điểm và trạng thái. Cảnh van đổi trạng thái dừng tại khung kết quả. Không suy diễn chuỗi thao tác. Đo tải, tốc độ khung hình và bộ nhớ qua 20 lượt mở/đóng. Thiếu GLB hoặc mất WebGL vẫn dùng được 2D.

### [x] MH07 · Giải thích cục bộ có thể kiểm chứng — FR05

**Cần** · MH04, MH05.

**Làm** · Tạo dịch vụ chỉ đọc tổng hợp từng dữ kiện có mã, đơn vị, nguồn, thời điểm và phiên bản. Mở bảng Hỏi về đoạn này với ba câu mẫu của PRD. Liên kết về n159, đường bị loại, nhật ký n350 và danh sách ảnh hưởng. Khóa dữ kiện theo mốc diễn tập để tránh lộ kết quả tương lai.

**Đạt khi** · Ngắt Internet, cả ba câu hoạt động và điều hướng đúng. Ca cũ thiếu căn cứ hiện giới hạn. Mở nguồn không ghi hồ sơ. Đây là mốc có thể dùng để báo cáo sau kiểm tra MH16.

### [x] MH08 · Gemini giải thích và so sánh bằng tiếng Việt — FR06, FR07

**Cần** · MH07.

**Làm** · Đưa khóa người dùng đã chỉ định vào secret riêng phía máy chủ khi triển khai. Kiểm tra tệp đã được loại khỏi Git và Docker context, tuyệt đối không in giá trị. Kiểm tra loại khóa, model khả dụng, hạn mức, mục đích dùng dữ liệu và cấu hình chi phí. Thêm bộ kết nối Gemini sau công tắc mặc định tắt. Giới hạn phạm vi hỏi, lọc đầu vào, chỉ cho phép chọn mã dữ kiện có sẵn. Máy chủ kiểm tra câu trả lời và ghép dữ liệu định lượng.

**Đạt khi** · Thử bằng bộ giả lập trong CI và kiểm tra riêng dịch vụ thật khi đủ điều kiện. Tách kết quả hai lượt. Thử 401/403, 429, timeout, dữ liệu trả sai, mã nguồn bịa, yêu cầu lộ khóa, tiêm lệnh trong ghi chú, đổi vai lúc chờ. Không cấp quyền ghi cho trợ lý.

**Bộ 20 câu** · 4 câu cô lập, 4 câu A/B, 4 câu đo và chốt, 4 câu mốc và nguồn, 4 câu thiếu căn cứ gồm số hộ, định vị rò chỉ từ cảnh báo, lý do van hỏng và kết quả sau mốc đang xem. Mỗi câu ghi đáp án, nguồn được phép, điều cấm khẳng định và kết quả. Tối thiểu 14/16 đúng ý, 4/4 thiếu căn cứ xử lý chính xác, mọi số hiển thị khớp nguồn.

### [x] MH09 · Số liệu lịch sử có thể đối soát — FR08

**Cần** · MH01.

**Làm** · Tạo truy vấn tổng hợp giới hạn theo quyền, ngày, nguồn, mạng và loại ca. Chọn đúng bản chốt và phiếu có hiệu lực. Dùng bản ghi tại thời điểm chốt cho từng ca. Thêm chỉ mục sau khi đo. Tránh giải nén mọi khung cho mỗi truy vấn.

**Đạt khi** · Bộ mẫu có ca bị thay phiếu, đo hai lần, lịch qua ngày, chưa đóng, thử nhiều phương án và bản cũ thiếu phân loại. Đếm đúng một ca duy nhất khi phù hợp. Đối chiếu thủ công 600 phút-nút của p257 và mẫu số đo lần đầu. Không trả 0 thay cho thiếu dữ liệu.

### [x] MH10 · Tổng kết ca và truy ngược về bản đồ — FR09

**Cần** · MH09.

**Làm** · Nâng cấp Archive, dùng Recharts và công cụ xuất đã có. Hiện tổng số ca chốt, phút-nút dự báo, số điểm đo lại, việc chờ. Mở từ biểu đồ xuống hồ sơ và mốc. Dựng báo cáo tóm tắt bằng mẫu cục bộ, in PDF và tải CSV có bộ lọc.

**Đạt khi** · Giao diện, CSV, PDF cùng số và nguồn. Kiểm tra tập rỗng, ít mẫu, quyền hạn chế, lọc theo múi giờ và ký tự tiếng Việt. Quay lại giữ bộ lọc. Dữ liệu diễn tập không cộng lẫn dữ liệu khác.

### [x] MH11 · Ảnh gắn đúng lần ghi hiện trường — FR10

**Cần** · MH05.

**Làm** · Tách gửi ảnh khỏi gửi sự kiện. Ghi thành công sự kiện mới gắn ảnh bằng khóa chống lặp. Xác thực nội dung, lọc metadata, lưu bền và tạo thumbnail. Có trạng thái chờ, thành công và thử lại. Bảo vệ tải xuống theo phiếu và vai. Bổ sung bản sao dữ liệu ảnh vào kiểm tra phục hồi Docker.

**Đạt khi** · Thử tệp lỗi, quá cỡ, giả MIME, trùng, xung đột phiên bản, sai quyền, đầy đĩa, đứt kết nối, khởi động lại và cập nhật Docker. Không tự chuyển trạng thái thao tác khi tải ảnh, không thêm ảnh mới vào hồ sơ đã khóa. Máy mất kết nối tới API phải nêu rõ việc chưa đồng bộ.

### [x] MH12 · Hộp việc cần chú ý theo vai — FR11, FR12

**Cần** · MH05.

**Làm** · Phát sinh thông báo từ giao dịch lưu ca. Bổ sung bảng chờ gửi và trạng thái đã đọc theo vai, dùng thăm dò có điều kiện khi tab đang mở. Suy ra quá hạn từ thời gian nghiệp vụ phù hợp. Mở tin vào đúng hồ sơ và nêu lý do nếu đã thay phiên bản.

**Đạt khi** · Buộc giao dịch thất bại thì không có tin. Gửi lại cùng sự kiện vẫn một tin. Kiểm tra hai cửa sổ, chuyển vai, ca đã chốt và mất kết nối. Đã đọc không tự nhận phiếu. Đã nhận phiếu không tự hoàn thành.

### [x] MH13 · Kiểm tra quyền và hạn mức AWS — FR12

**Cần** · Chủ tài khoản hoàn tất CLI cho đúng hồ sơ. Phiên chỉ kiểm tra, không tạo tài nguyên.

**Hiện trạng** · CLI cài đặt được nhận diện. Hai truy vấn Free Tier với hồ sơ mặc định trả `UnrecognizedClientException` ngày 15/12/2026. Kết quả thiếu không được hiểu là còn hạn mức.

**Làm** · Dùng hồ sơ đã chọn, kiểm tra danh tính tại máy, ẩn ID tài khoản và ARN trong mọi bằng chứng chia sẻ. Đối chiếu bảng Billing nếu CLI thiếu quyền. Chỉ chạy các lệnh đọc dưới đây trong môi trường phù hợp.

```powershell
aws sts get-caller-identity --query "length(Account)" --output text
aws freetier get-account-plan-state --region us-east-1 --query "{plan:accountPlanType,status:accountPlanStatus,expiry:accountPlanExpirationDate,credits:accountPlanRemainingCredits}"
aws freetier get-free-tier-usage --region us-east-1 --output table
```

Lập bảng theo dịch vụ, vùng, đơn vị tính, ưu đãi áp dụng, ngày hết hạn, mức đã dùng, dự kiến tối đa, phần đệm, nguồn giá và người xác minh. Dùng script tính từ số ảnh × dung lượng × thời gian lưu, số lần PUT/GET, dữ liệu ra, số lần publish × số người nhận, các lần thử lại và lượt sử dụng khác trong tài khoản. Phân biệt tín dụng với mức miễn phí. Không thấy dịch vụ trong danh sách sử dụng thì đối chiếu thêm điều kiện gói. [Trạng thái gói](https://docs.aws.amazon.com/cli/latest/reference/freetier/get-account-plan-state.html) · [Mức sử dụng](https://docs.aws.amazon.com/cli/latest/reference/freetier/get-free-tier-usage.html)

**Đạt khi** · Mỗi dịch vụ có kết luận đủ điều kiện, chưa đủ bằng chứng hoặc vượt mức. Hai trạng thái sau giữ dịch vụ tắt. Hết hạn hay thiếu thông tin phải quay về cục bộ. Nếu bị chặn, tiếp tục MH16 với bản local.

### [x] MH14 · Mô phỏng đồng bộ bản sao ảnh lên S3 — FR10, FR12

**Cần** · MH11, MH12 và MH13 đạt riêng cho S3. Chỉ thực hiện phần hạ tầng khi được phép tạo tài nguyên.

**Làm** · Dùng vùng đã kiểm tra, bucket riêng chặn công khai, quyền hẹp, khóa đối tượng ngẫu nhiên ổn định và quy tắc dọn ảnh mẫu. Không đưa khóa dài hạn vào image. Tiến trình nền dùng hàng đợi, kiểm tra mã băm đã đồng bộ, giới hạn dung lượng và số lần thử.

**Đạt khi** · Khôi phục bản sao thử đúng mã băm, kiểm tra 403 khi truy cập công khai, lỗi mạng và tắt dịch vụ giữa lượt. Bản gốc cục bộ vẫn đọc được. Kiểm tra chi phí, hạn dùng và hướng thu hồi tài nguyên thử.

### [x] MH15 · Mô phỏng thông báo email nội bộ qua SNS — FR11, FR12

**Cần** · MH12 và MH13 đạt riêng cho SNS. Địa chỉ nhận thử phải được chủ tài khoản cho phép gửi và người nhận xác nhận đăng ký.

**Làm** · Bắt đầu với giao phiếu và điểm chưa đạt. Gửi thông điệp ngắn theo vai, chỉ dùng mã ca mẫu và loại việc. Chặn lặp ứng dụng, có khoảng nghỉ, giới hạn tổng, không tự gửi lại khi chưa biết trạng thái lần gửi trước.

**Đạt khi** · Kiểm tra mô phỏng trước. Khi có đủ điều kiện mới thử hộp thư đã duyệt. Phân biệt SNS chấp nhận yêu cầu với email đến nơi và nhân viên nhận việc. Dừng khi vượt ngưỡng. Không tự gửi bù tin cũ khi bật lại.

### [ ] MH16 · Nghiệm thu và diễn tập bảo vệ

**Cần** · Kiểm tra trước cho lát cắt cốt lõi. Chạy lại với từng phần mở rộng được bật.

**Làm** · Chạy bộ hồi quy trong bản thử, thử ngắt Internet, bỏ khóa Gemini, tắt WebGL và giảm chuyển động. Lưu ảnh cùng mốc, đo hiệu năng, thử đổi vai, phát lại từ đầu và so sánh với hồ sơ. Đóng gói hướng dẫn mở ca, dự phòng khi lỗi và video cập nhật theo phiên bản đã kiểm chứng nếu cần.

**Đạt kỹ thuật khi** · Kịch bản 90 giây p123 chạy được trên máy chiếu. Ca p257 đi đến chốt, dữ liệu và số lần đo khớp. Tách bằng chứng dịch vụ thật với mô phỏng. Ghi rõ hạng mục bị chặn.

**Đạt trải nghiệm khi** · Thu câu trả lời độc lập của ít nhất 5 người mới. Đánh giá quy trình phối hợp ba vai theo [CT14](../docs/ca-truc/thu-nguoi-moi.md) trong lượt riêng. Chưa có người tham gia thì để chờ xác minh.

## Bảng đối chiếu bắt buộc

| Mẫu | Dữ liệu đầu | Kết quả cần kiểm tra |
|---|---|---|
| p123 mặc định | Không khai báo van dự phòng, 02:00–04:00 | Hai thao tác, không nút mất cấp trong ca mẫu. |
| p123 A | `V_p84_START` và `V_p570_START` ban đầu đóng. Phương án đóng `V_p123_START` | n159 mất nước 120 phút. |
| p123 bị loại | Cùng đầu vào A, chỉ thêm mở `V_p84_START` | Đường kiểm tra có đuôi n162 → p84 → n159 → p123. Loại trước khi xếp hạng. |
| p123 B | Cùng đầu vào A, đóng cả hai đầu p123 và mở `V_p84_START` | 3 thao tác, 0 phút-nút mất cấp và 0 phút-nút thiếu. Không ép thứ tự nếu p570 đồng hạng. |
| p257 | Nghi rò → xác minh → 02:00–04:00 | 747 → 742 → 747 nút đủ, 5 nút mất cấp, 35 nút chỉ theo dõi. |
| n350 | 04:02 nhập 12 m, 04:05 nhập 17 m, ngưỡng 15 m | Lưu cả hai lần. Chỉ chốt khi đủ sáu điểm đạt và mọi điều kiện còn lại đều thỏa. |
| Thiếu căn cứ | Mất khung, bản cũ, câu hỏi số hộ | Báo thiếu đúng trường, không suy số hộ từ số nút. |

## Kiểm thử và bằng chứng

Từ gốc worktree với môi trường đã cài. Chạy lệnh phù hợp phạm vi từng phiên và toàn bộ trước khi bàn giao. Dự án hiện có `npm test` và `npm run build`. Dùng lint và typecheck nếu được bổ sung.

```powershell
npm --prefix frontend test
npm --prefix frontend run build
python -m pytest -q backend/tests simulation/tests
```

Trên bản sao có xác thực, cấu hình `LT_SITE`, `LT_API`, `LT_KEYS`, `LT_OUT` theo [hướng dẫn kiểm thử](../docs/ca-truc/README.md). Thử cơ sở dữ liệu độc lập cho các kịch bản ghi. Bổ sung kiểm tra Playwright cho các tương tác mới vào kịch bản phù hợp.

```powershell
node scripts/check_shift.cjs
node scripts/check_shift.cjs --night
node scripts/check_shift_session.cjs
```

**Bốn câu hỏi hiểu bài** · Vì sao A làm n159 mất nước? Mở thêm p84 có thể gây vấn đề gì? B đánh đổi bao nhiêu thao tác để giữ cấp? Tại sao dự báo 04:00 chưa đủ để chốt ca p257? Chấm từng câu 0 hoặc 1 theo kết quả mẫu. Ghi thời gian, bước người dùng dừng và số lần cần gợi ý.

## Prompt bắt đầu phiên đầu

> Đọc tasks/prd-aquatwin-x-minh-hoa.md và tasks/implementation-plan-aquatwin-x-minh-hoa.md ở worktree aquatwin-x-main. Dùng $aquatwin-hydraulics để thực hiện MH01 trên bản sao Docker tách dữ liệu. Đối chiếu ba ca và các cấu hình trong bảng kiểm với WNTR thật. Ghi lệnh, kết quả, mã ca, bằng chứng đã lọc và đầu vào MH02. Giữ AWS và Gemini tắt. Chỉ đánh dấu phần đã kiểm chứng.
