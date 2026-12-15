# AquaTwin-X · Giải thích một ca cấp nước ngay trên màn hình thao tác

**PRD đề xuất · 15/12/2026 · Nền L-Town e173305**

Người dùng chính là kỹ sư, trưởng ca và đội hiện trường. Giảng viên hoặc người mới theo dõi cùng một ca qua chế độ **Giải thích từng bước**. Docker cục bộ là môi trường trình bày. [Kế hoạch theo phiên Codex](implementation-plan-aquatwin-x-minh-hoa.md)

## 1. Điều người xem cần hiểu

Đội kỹ thuật muốn dừng một ống trong hai giờ. Họ cần biết nước còn đi đến đâu, có đường nào đưa nước trở lại chỗ đang sửa, và sau khi mở lại thì ai xác nhận nước đã về. Một sơ đồ hàng trăm nút và tỷ lệ toàn mạng khiến người mới khó trả lời ba câu đó.

Ở mỗi thao tác, giữ nguyên vùng bản đồ, cho thấy **vừa thay đổi gì → nơi nào bị ảnh hưởng → ai cần làm gì tiếp**. Mở đầu bằng ca bảo trì dễ hiểu. Sau đó dùng ca rò để giải thích cách một cảnh báo trở thành công việc và cách đội hiện trường kết thúc ca.

### Câu mở đầu khi báo cáo

> Đây là điểm dùng nước n159. Trong hai giờ sửa ống bên cạnh, điểm này có còn nước không? Mình sẽ thử hai cách trên cùng một mạng. Mọi người để ý xem nước có đến được vòi mà vẫn tách được đoạn ống cần sửa khỏi nguồn không nhé.

![Ba cấu hình của p123 và tác động lên n159](../docs/ca-truc/minh-hoa-p123.svg)

[Sơ đồ có chuyển động nhẹ, mở riêng để trình chiếu](../docs/ca-truc/minh-hoa-p123.svg) · [Bằng chứng so sánh LT10](lt10-handoff.md) · [Bộ kiểm tra giao diện](../scripts/check_shift.cjs)

### Tình huống dẫn dắt trong 90 giây

| Mốc thuyết trình | Thao tác thật trong app | Minh họa và lời giải thích |
|---|---|---|
| 0–15 giây | Mở ca mẫu p123 đã tính, chọn n159, mốc 01:55 | Thu gọn mạng về ba nhánh. Đặt biểu tượng vòi tại n159. Trong ca này hai van dự phòng p84 và p570 ban đầu đóng. |
| 15–30 giây | Xem A lúc 02:00 | Một van phía n155 đóng. Đoạn sửa tách khỏi nguồn. Vòi ở n159 ngừng chảy. Dải thời gian đánh dấu mất nước 02:00–04:00. |
| 30–45 giây | Mở “Vì sao bị loại?” cho cấu hình chỉ mở thêm p84 | Vẽ nét đứt n162 → p84 → n159 → p123. Nước có đường quay vào đoạn sửa. Dừng ở bước kiểm tra kết nối, không gán số liệu WNTR cho cấu hình bị loại. |
| 45–70 giây | So sánh A và B tại cùng giờ | B đóng hai đầu p123 và mở p84. Cùng một điểm n159, gián đoạn dự báo giảm từ 120 xuống 0 phút, số thao tác ban đầu tăng từ 1 lên 3. |
| 70–90 giây | Hỏi “Vì sao thêm hai thao tác?” rồi nhấn nguồn trong câu trả lời | Mở đúng n159 ở hai phương án. Kỹ sư quyết định có dùng phương án và trình duyệt. |

Các hàng là **những cấu hình mô phỏng độc lập**. Tạo ca mẫu với `V_p84_START` và `V_p570_START` ở trạng thái dự phòng đóng. Mạng mặc định có cả hai tuyến mở và cho kết quả khác. B dùng `V_p84_START` vì đường cấp ngược đã có bằng chứng. Một phương án đồng hạng dùng `V_p570_START` như trong video trước. Chọn theo danh sách thao tác, không dựa trên số thứ tự. Tên A/B chỉ dùng trong giao diện so sánh. [Cách chấm điểm](../simulation/ltown/options.py)

### Ca rò đi đến lúc chốt

1. **Cảnh báo.** Phát lại dữ liệu L-Town, 33 điểm áp lực và 3 điểm lưu lượng, 5 phút một mẫu. Mô hình hồi quy logistic đánh dấu nghi rò. Hiển thị đoạn tín hiệu thay đổi và thời điểm vượt ngưỡng. Mã ống chờ xác minh.
2. **Xác minh.** Kỹ sư nhập p257 và căn cứ diễn tập. Từ đây dùng chung bước xác định van, dự báo và trình duyệt với bảo trì. Đội vận hành mở được sơ đồ nhánh cụt để hiểu vì sao ca này chỉ cần một van theo mô hình.
3. **Dự báo.** Tại 01:55 có 747 nút đủ nước. Lúc 02:00 còn 742 nút đủ, 5 nút mất cấp trong 120 phút. Phóng vào n1 và n347–n350. Đếm riêng 35 nút theo dõi. Lúc 04:00 dự báo 747 nút đủ nước trở lại. Một nút có thể đại diện nhiều nơi dùng nước. Chưa có ánh xạ hộ dân.
4. **Bàn giao.** Trưởng ca duyệt phiên bản, xem nháp thông báo, giao phiếu. Đội hiện trường xác nhận nhận việc, ghi thao tác, sửa xong và khôi phục. Danh sách đo gồm 5 điểm ảnh hưởng và n351 ở đầu còn lại.
5. **Đối chiếu.** 04:02 n350 có nước, áp lực 12 m cột nước, dưới ngưỡng diễn tập 15 m. Giao người kiểm tra lại, lưu ảnh nếu có. 04:05 nhập 17 m. Giữ cả hai lần đo. Khi đủ 6 điểm đạt và các điều kiện hiện có đều thỏa, trưởng ca chốt và xuất hồ sơ. [Kịch bản và dữ liệu nhập](../docs/ca-truc/kich-ban-demo.md)

Hai ca có thể mở lại từ hồ sơ ở chế độ chỉ xem. Giờ trên bản đồ là giờ diễn tập, khác thời gian người thuyết trình và thời điểm hệ thống ghi nhận. Mọi kết quả có nhãn nguồn **Dữ liệu phát lại**, **Dự báo WNTR**, **Ghi nhận diễn tập** hoặc **Minh họa**.

## 2. Mục tiêu và thứ tự giao sản phẩm

| Ưu tiên | Kết quả người dùng | Điều kiện đánh giá đề xuất |
|---|---|---|
| P0 · Buổi báo cáo | Người mới tự giải thích lựa chọn A/B và lý do đo lại | Ít nhất 4/5 người trả lời đúng 3/4 câu sau khi xem, không trợ giúp. Ghi riêng từng câu. |
| P0 · Độ tin cậy | Tắt Internet vẫn mở ca mẫu, so sánh, đọc căn cứ và hoàn tất ca cục bộ | Hai ca chạy trên Docker, 2D dùng được khi tắt WebGL. Kiểm tra cả khi không có khóa Gemini. |
| P1 · Giải thích có dẫn chứng | Hỏi ngay tại điểm đang chọn, kiểm tra lại từng con số | 20 câu kiểm thử, mọi số và liên kết hiện ra đều khớp dữ liệu. Ít nhất 14/16 câu có dữ liệu được trả lời đúng ý, 4/4 câu thiếu dữ liệu nêu đúng giới hạn. |
| P1 · Giá trị sau ca | Tìm ca cần đo lại, xem ảnh và việc đang chờ | Truy từ chỉ số tới đủ ca nguồn. Không đếm lặp khi tải lại, gửi lại hay cập nhật phiên bản. |
| P2 · Mở rộng | Lưu bản sao ảnh và gửi tin nội bộ qua AWS khi đủ điều kiện | Mỗi dịch vụ bật độc lập, có bằng chứng hạn mức, thử lỗi và cách tắt. |

**Lát cắt dùng để báo cáo trước ngày 17 nếu cần rút gọn** gồm sơ đồ p123, so sánh A/B, lý do loại, điểm đo n350 và giải thích bằng dữ liệu cục bộ. Chỉ giới thiệu tính năng đã chạy được. Đánh giá người dùng thật vẫn chờ thu thập, độc lập với nghiệm thu kỹ thuật [CT14](ct14-handoff.md).

## 3. Thiết kế khi thao tác trực tiếp

**Màn chiếu 16:9.** Thanh trên giữ mã ca, vai trò, giờ diễn tập và nút Giải thích. Bản đồ chiếm khoảng hai phần ba chiều ngang. Cột còn lại có một câu hỏi, một thay đổi chính, lý do, nút quay về bằng chứng. Dưới cùng đặt Trước khi sửa · Trong khi sửa · Mở lại · Đo kiểm. Mở chi tiết kỹ thuật theo yêu cầu. Trên điện thoại ưu tiên phiếu, thao tác ghi nhận và ảnh, thu bản đồ thành ngăn mở rộng.

- **Chế độ thông thường** giữ Việc trong ca theo vai. **Giải thích từng bước** mở trên cùng ca, giữ lựa chọn và quyền. Bấm Tiếp chỉ chuyển nội dung quan sát. Nút thay đổi hồ sơ phải ghi rõ hành động và giữ xác nhận hiện có.
- **Hai mức nhìn** gồm sơ đồ rút gọn và toàn mạng. Người xem chuyển qua lại vẫn thấy đúng nút. Đường rút gọn phải có danh sách ID gốc. Vùng ngoài khung có ký hiệu nối tiếp. Nhánh bị ẩn vẫn được tính khi xác định cô lập.
- **So sánh** dùng hai khung cùng camera, cùng tỷ lệ, cùng thời điểm. Trên màn nhỏ chuyển A/B giữ tiêu điểm. Nếu hai lịch khác nhau, nêu rõ giờ của từng bên, chỉ so sánh trong khoảng có dữ liệu chung.
- **Ngôn ngữ** dùng tiếng Việt mặc định, có tiếng Anh. Nút → điểm dùng nước khi có nhu cầu. Van → vị trí có thể đóng/mở trong diễn tập. Áp lực → sức đẩy nước tại điểm đo. Lưu lượng → lượng nước đi qua trong một giây. Giữ mã thiết bị bên cạnh tên dễ hiểu.
- **Máy chiếu** ưu tiên chữ nội dung từ 18 px tại 1366×768, kết quả chính từ 32 px. Dùng màu kèm hình và chữ. Có nút dừng, phím điều hướng, tiêu điểm rõ, hỗ trợ giảm chuyển động. [W3C về chuyển động khi tương tác](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

### Tài nguyên hình ảnh và chuyển động

| Tài nguyên | Cách tạo hoặc nguồn | Thời điểm hiển thị và quy tắc |
|---|---|---|
| Nguồn, nhánh, van, nút, vòi, đồng hồ, phiếu | Tự vẽ bộ SVG theo một tỷ lệ, có bản đơn sắc, ký hiệu mở/đóng khác hình | Lần đầu chọn đối tượng có mô tả một dòng. Biểu tượng vòi đại diện trạng thái tại nút. |
| Ống cắt lớp, khớp nối, tay van và điểm rò | Tự dựng hình học bằng Three.js, tái sử dụng vật liệu. Tách phần tay van khỏi thân | Bấm vào p123 hoặc p257 mới tải cảnh. Đặt hai đầu van theo dữ liệu. Cắt lớp ở vị trí đã xác minh hoặc khai báo. |
| Nhà, đường và mốc nhận diện | Chọn tối đa ba mẫu từ [Kenney City Kit Suburban](https://kenney.nl/assets/city-kit-suburban), CC0. Chất liệu có thể lấy từ [Poly Haven](https://polyhaven.com/license), CC0 | Chỉ là bối cảnh minh họa. Không suy số nhà, độ sâu ống, tọa độ phố hay khách hàng từ mô hình. |
| Nước đi theo nhánh, điểm thiếu nước, đường cấp ngược | SVG dùng nét và mũi tên, Three.js dùng hình học lặp. Nguồn trạng thái dùng chung | Dòng theo dấu lưu lượng, van đóng dừng chuyển động. Đường có thể cấp ngược dùng nét đứt tĩnh. Đồng hồ chỉ thay đổi khi có số đo hoặc dự báo đúng mốc. |
| Mốc xác nhận, ảnh và thẻ đo lại | Dùng biểu tượng có sẵn và ảnh thử tự chụp có quyền sử dụng | Ghi nhận thành công mới đổi dấu. Ảnh không tự chuyển trạng thái điểm đo. |

Mỗi tài nguyên ngoài phải có URL gốc, tác giả, giấy phép, ngày lấy, chỉnh sửa, dung lượng và đường dẫn cục bộ trong danh mục. Kiểm tra gói tải thực tế. Xuất GLB gọn nếu dùng mô hình ngoài, nạp bằng [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html). Mục tiêu tổng tải thêm cho một cảnh ≤ 3 MB, không tải 3D khi chỉ xem danh sách. Mục tiêu ≥ 30 khung/giây khi tương tác trên máy báo cáo, phản hồi mốc đã lưu trong 300 ms ở phân vị 95, đo tối thiểu 30 lần. Tắt hiệu ứng phụ trước khi chuyển sang 2D.

## 4. Câu chuyện người dùng và tiêu chí nghiệm thu

Mỗi dòng là một phiên có thể kiểm tra riêng. Mọi phiên có giao diện đều phải qua kiểm thử trình duyệt bằng Playwright, tiếng Việt và Anh, bàn phím, thu nhỏ và giảm chuyển động. Kiểm tra mã theo lệnh hiện có trong kế hoạch.

| Mã | Người dùng và mục đích | Tiêu chí hoàn tất |
|---|---|---|
| US01 | Người trình bày mở ca đã chuẩn bị để bắt đầu ngay | [ ] Mở được p123 mặc định, p123 dự phòng đóng và p257. Hiện nguồn, điều kiện đầu và phiên bản. |
| US02 | Kỹ sư xem trạng thái nhất quán khi chuyển mốc | [ ] Mọi ký hiệu khớp khung WNTR, bỏ phản hồi đến trễ, thiếu dữ liệu có nhãn. |
| US03 | Người mới hiểu sơ đồ qua đúng điểm đang xem | [ ] Đổi sơ đồ thu gọn ↔ toàn mạng vẫn giữ nút, van và giờ. Truy được ID gốc. |
| US04 | Người xem hiểu tại sao một cách làm bị loại | [ ] Hiện đường cấp ngược có căn cứ, A/B đồng bộ và chênh lệch 120 phút đúng. |
| US05 | Trưởng ca thấy vì sao chưa thể chốt | [ ] Bật hướng dẫn trong p257, phân biệt dự báo, 12 m và 17 m, giữ cả hai lần đo. |
| US06 | Người xem nhìn bên trong cụm ống | [ ] 3D và 2D cùng trạng thái, mất WebGL quay về 2D đúng mốc, không phát sinh lệnh. |
| US07 | Kỹ sư truy được căn cứ của câu trả lời | [ ] Có câu trả lời cục bộ cho ba câu mẫu và mở đúng nguồn. |
| US08 | Người mới hỏi Gemini bằng tiếng Việt | [ ] Đạt bộ 20 câu, từ chối căn cứ sai, xử lý hết hạn mức và phản hồi cũ. |
| US09 | Trưởng ca tổng kết một khoảng thời gian | [ ] Bộ lọc và số liệu đối chiếu được với các ca duy nhất, phân biệt lịch diễn tập và ngày ghi. |
| US10 | Người trực ca tìm lại nguyên nhân một chỉ số | [ ] Chọn chỉ số → danh sách ca → điểm đo hoặc phương án → quay lại giữ bộ lọc. |
| US11 | Đội hiện trường đính kèm bằng chứng | [ ] Ảnh gắn đúng sự kiện, thử lại không nhân đôi, từ chối sai quyền, mất mạng ngoài vẫn lưu cục bộ. |
| US12 | Trưởng ca biết việc đang chờ | [ ] Sự kiện đúng vai có liên kết về phiếu, phân biệt đã đọc, đã nhận việc, đã xử lý. |
| US13 | Quản trị viên biết dịch vụ nào có thể bật | [ ] Mỗi dịch vụ có trạng thái, bằng chứng hạn mức và công tắc tắt mặc định. |
| US14 | Đội hiện trường xem lại ảnh khi có bản sao S3 | [ ] Khớp mã băm, quyền truy cập và trạng thái đồng bộ, khôi phục thử được. |
| US15 | Người nhận được nhắc việc qua email nội bộ | [ ] Chỉ thử với hộp thư xác nhận, khi có quyền gửi. Theo dõi trạng thái riêng và tránh gửi lại vô hạn. |
| US16 | Nhóm báo cáo kiểm chứng mức độ dễ hiểu | [ ] Có bằng chứng kỹ thuật và biên bản thử người thật, ghi chờ xác minh nếu thiếu. |

## 5. Quy tắc chức năng và kỹ thuật

### FR01–FR04 · Dữ liệu và diễn tập

**FR01.** Tạo dữ liệu diễn tập tách khỏi lịch sử vận hành. Cho xem lại bản đã lưu hoặc tạo bản sao mới để thao tác. Mở lại ca không ghi sự kiện và không chạy lại WNTR nếu đã có kết quả đúng phiên bản. Dữ liệu cũ thiếu nguồn gốc phải hiện “Chưa phân loại”.

**FR02.** Dùng [Impact](../frontend/src/operations/Impact.jsx), [NetworkDiagram](../frontend/src/operations/NetworkDiagram.jsx), [PipeScene](../frontend/src/operations/PipeScene.jsx) và [Comparison](../frontend/src/operations/Comparison.jsx). Mở rộng mô hình trạng thái hiển thị chung theo `case_id, revision, plan_id, phase, time_seconds`. Lấy hình học và khung qua `GET /api/plans/{key}/impact`. Tôn trọng các pha thực có của ca. Giữ riêng đoạn `_LEAK_SEGMENT` và chiều từng nửa ống.

**FR03.** Tái sử dụng nhãn `ok, weak, short, out, monitor, unknown` từ [bộ mô phỏng](../simulation/ltown/impact.py). Lưu lượng bằng 0 khác van đóng. Thiếu dữ liệu khác mất nước. Chỉ chạy hiệu ứng khi có dòng hợp lệ. Nước yếu và thiếu lượng có ký hiệu riêng. Tốc độ hạt chỉ minh họa, không dùng để đo thời gian di chuyển. Dừng hiệu ứng nếu chuyển tab hoặc người dùng yêu cầu.

**FR04.** Kiểm tra kết nối tìm mọi lối còn cấp tới đoạn sửa. Cấu hình hợp lệ mới đánh giá mức cấp nước bằng WNTR. Hiển thị lý do loại, điểm ưu tiên và cảnh báo. Cấu hình được xếp hạng theo phút-nút mất cấp, phút-nút thiếu, thất thoát rồi số thao tác. Khi giới hạn lượt tìm, dùng “tốt nhất trong các cách đã thử”. Thao tác xem thử và dùng phương án tách biệt, luôn kiểm tra phiên bản trước khi ghi.

### FR05–FR07 · Hỏi đáp có căn cứ

**FR05.** Nút **Hỏi về đoạn này** mở cạnh bản đồ, mặc định phạm vi ca và mốc đang xem. Ba câu có thể trả lời hoàn toàn bằng dữ liệu cục bộ.

| Câu hỏi | Câu trả lời kỳ vọng | Bằng chứng mở khi bấm |
|---|---|---|
| Vì sao phải thêm hai thao tác? | Mở p84 tạo đường cấp cho n159. Đóng thêm đầu p123 phía n159 ngăn cấp ngược. Nút này tránh được 120 phút gián đoạn dự báo. | Cấu hình A/B, đường bị loại, khoảng mất cấp n159 |
| Đã dự báo nước về lúc 04:00, vì sao chưa chốt? | Lần đo 04:02 tại n350 là 12 m, yêu cầu 15 m. Cần người phụ trách và lần đo đạt. | Phiếu đang hiệu lực, nhật ký đúng thời điểm, chỉ dùng sự kiện đã xảy ra |
| Có bao nhiêu hộ mất nước? | Có 5 nút mất cấp trong ca p257. Chưa có bảng ghép nút với hộ nên chưa tính được số hộ. | Danh sách 5 nút, nguồn dữ liệu còn thiếu |

**FR06.** Đề xuất `POST /api/cases/{id}/explain` chỉ đọc. FastAPI xác minh vai và phiên bản, lấy dữ kiện từ hồ sơ được phép xem, tính chênh lệch bằng mã, gán mã nguồn. Gemini nhận câu hỏi đã lọc và tập dữ kiện tối thiểu, trả JSON gồm ý giải thích, mã dữ kiện, mã nguồn và phần thiếu. Máy chủ kiểm tra tập mã, quan hệ nguyên nhân, số, đơn vị, mốc và quyền, sau đó dựng liên kết nội bộ. Chỉ chèn số từ dữ liệu đã xác nhận. Câu ngoài phạm vi hoặc không kiểm được trả lời theo mẫu hoặc nêu thiếu căn cứ. Xóa ngữ cảnh khi đổi vai, ca hay phiên bản. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

**FR07.** Chỉ máy chủ đọc bí mật qua secret gắn chỉ đọc hoặc biến môi trường lúc chạy. Không ghi khóa vào Git, Docker image, mã frontend, log, video hay báo cáo. Chỉ thử API với dữ liệu diễn tập công khai sau khi kiểm tra loại khóa, model ổn định được cấp quyền, giá và quota. Cấm gửi ảnh, ghi chú tự do, tên, địa chỉ, mã đăng nhập và dữ liệu nội bộ nhạy cảm. Câu hỏi chứa thông tin cá nhân phải xử lý cục bộ hoặc yêu cầu sửa. Mặc định gọi theo yêu cầu, tối đa một lần mỗi lượt, timeout 8 giây, giới hạn lượt và token tại máy chủ. Khi lỗi hoặc hết quota, hiện nguồn và nhãn **Giải thích cục bộ**. Gemini không được cấp công cụ ghi, chạy SQL, phê duyệt hay điều khiển. [Quản lý khóa](https://ai.google.dev/gemini-api/docs/api-key) · [Điều khoản dữ liệu](https://ai.google.dev/gemini-api/terms) · [Bảng giá](https://ai.google.dev/gemini-api/docs/pricing)

### FR08–FR09 · Tổng kết và phân tích lịch sử

**FR08.** Mở **Hồ sơ → Tổng kết**. Lọc theo mạng, khoảng ngày ghi nhận, loại ca, mã ống, trạng thái và nguồn dữ liệu. Mặc định tách ca mẫu, ca người dùng diễn tập và ca chưa phân loại. Mỗi ca đếm một lần, lấy phương án được duyệt có hiệu lực khi chốt. Bản thử, phương án bị loại và phiếu bị thay không cộng vào kết quả đã chốt. Dùng [operation_cases, operation_events và operation_frames](../backend/app/services/operations.py). Phân biệt ca đóng trong kỳ với danh sách đang chờ ở hiện tại.

| Chỉ số | Cách tính và giới hạn diễn giải |
|---|---|
| Ca đã chốt | Số mã ca duy nhất có sự kiện chốt trong kỳ theo thời điểm hệ thống và múi giờ đã chọn. Tách bảo trì và rò xác minh. |
| Tác động dự báo | Tổng phút mất cấp theo từng nút của các phương án cuối. Ví dụ p257 là 5 × 120 = 600 phút-nút, thời gian sửa là 120 phút. Giao nhau giữa các ca được ghi là tổng theo ca. |
| Đo đạt lần đầu | Số cặp ca–điểm đạt ở lần đo đầu trên phiếu cuối chia cho số cặp đã đo. Hiển thị số còn thiếu riêng. Lưu mọi lần đo lại. |
| Sai khác với dự báo | Đối chiếu cùng nút, phiên bản, khoảng thời gian và đơn vị. Ghi hai mốc riêng nếu lệch giờ. Không tự suy thời lượng mất nước thực tế từ hai số đo rời. |
| Lợi ích phương án | Chênh lệch dự báo A/B cùng điều kiện. Hiển thị theo ca, không gọi là lượng nước hoặc tiền thực tế đã tiết kiệm. |

**FR09.** Cho xem biểu đồ xu hướng theo ngày, danh sách điểm lặp lại tình trạng đo chưa đạt và báo cáo cuối ca có nguồn. Chọn cột để xem danh sách ca, xuất CSV theo bộ lọc, PDF có ngày chốt dữ liệu và mẫu số. Lịch sử ít thì hiển thị số tuyệt đối và cỡ mẫu, không kết luận xu thế. Không có dữ liệu thì nêu rõ thiếu gì. Mọi truy vấn tổng hợp chạy cục bộ. Hỏi đáp nhiều ca là bước sau khi kiểm chứng quyền và chỉ số.

### FR10–FR12 · Ảnh, thông báo và AWS

**FR10.** Tại [nhật ký hiện trường](../frontend/src/operations/Field.jsx), chọn ảnh trước sửa, sau sửa hoặc đồng hồ đo. Ảnh là tùy chọn, gắn `case_id + checksum phiếu + event_id + asset`. Xác thực nội dung JPEG/PNG/WebP, tối đa 3 ảnh mỗi sự kiện và 5 MB mỗi tệp đầu vào, kiểm tra kích thước giải mã, xóa EXIF/GPS, sinh ảnh thu nhỏ, mã băm và nhận diện trùng. Lưu bền vững trên ổ dữ liệu Docker, quyền xem qua API theo vai. Ảnh lỗi có thể tải lại độc lập. Khởi động lại và cập nhật bản Docker phải còn liên kết ảnh. Ảnh gửi chậm sau chốt chỉ được đồng bộ bản đã liên kết trước đó.

**FR11.** Hộp thông báo theo vai gồm chờ duyệt, trả sửa, giao phiếu, chưa nhận đúng hạn, điểm chưa đạt và đủ điều kiện rà soát chốt. Định tuyến theo người chịu trách nhiệm trong [shift.py](../backend/app/services/shift.py). Cập nhật cục bộ trong 10 giây khi app mở. Chống trùng theo mã ca, phiên bản hoặc sự kiện, vai và loại tin. Tin hết hiệu lực mở phiên bản mới với lý do. Khóa hiện tại định danh vai, nên trạng thái đọc áp dụng cho vai. Tách nháp thông báo vùng ảnh hưởng khỏi hộp tin nội bộ.

**FR12.** Mọi ghi chính hoàn tất ở Docker. Trong cùng giao dịch SQLite, ghi việc đồng bộ vào bảng chờ. Tiến trình nền chỉ lấy việc đã cam kết, khóa lượt xử lý có thời hạn, thử lại hữu hạn, ghi lỗi có thể xử lý. Tách kết quả lưu cục bộ, S3 đã nhận, SNS đã nhận yêu cầu và đội đã nhận việc. Rà soát [kiểm tra quyền API](../backend/app/access.py) vì mặc định các tuyến ghi mới dành cho kỹ sư. Kiểm tra quyền đọc dữ liệu từng ca và ảnh ngay tại máy chủ, kể cả khi gọi trực tiếp.

| Dịch vụ | Lợi ích cần chứng minh | Điều kiện bật và cách lùi |
|---|---|---|
| Amazon S3 riêng tư | Phục hồi một ảnh đã đồng bộ khi mất bản sao thử trên máy | Chặn truy cập công khai, quyền tối thiểu theo prefix, mã hóa, quy tắc hết hạn ảnh thử. Tắt đồng bộ vẫn đọc bản cục bộ. [S3 Block Public Access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html) · [Giá S3](https://aws.amazon.com/s3/pricing/) |
| Amazon SNS email | Người trực ca biết có việc quan trọng khi không mở ứng dụng | Chỉ hộp thư nội bộ đã xác nhận, định tuyến đúng vai. Email dùng mã ca rút gọn và loại việc, không gửi địa chỉ localhost, khóa hoặc ảnh. Có thể nhận trùng nên mở phiếu kiểm tra trạng thái. [SNS email](https://docs.aws.amazon.com/sns/latest/dg/sns-email-notifications.html) · [Giá SNS](https://aws.amazon.com/sns/pricing/) |

**Cổng kiểm soát chi phí.** Cả hai dịch vụ tắt mặc định. Ngày 15/12/2026, AWS CLI trên hồ sơ mặc định phản hồi `UnrecognizedClientException` cho hai lệnh chỉ đọc. Chưa có căn cứ về gói, tín dụng, thời hạn hay hạn mức còn lại. Khi CLI sẵn sàng, kiểm tra đúng tài khoản và vùng, đối chiếu cả lưu trữ, số yêu cầu, tải xuống, email và chi phí liên quan với ưu đãi hiện hành. Chỉ bật khi xác minh được toàn bộ lượt thử thuộc mức miễn phí được phép. Nếu chỉ có tín dụng trả phí bù trừ, chờ chủ tài khoản chấp nhận dùng tín dụng. Dừng trước hạn, giới hạn số lượt và dung lượng tại ứng dụng, tắt khi trạng thái không rõ. Cảnh báo ngân sách có độ trễ. [AWS Free Tier](https://aws.amazon.com/free/free-tier-faqs/) · [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

## 6. Phạm vi và quyết định còn mở

- Bản này phục vụ diễn tập trên L-Town. Loại khỏi phạm vi việc điều khiển thiết bị, gửi thông báo cho cư dân, công khai app, suy ra số hộ, định vị ống bằng Gemini và dựng toàn thành phố theo địa lý thật.
- Phần trình chiếu dùng được trên máy hiện tại. Giao diện điện thoại được kiểm tra ở kích thước di động. Truy cập từ điện thoại khác cần phương án mạng riêng vì bản Docker đang giới hạn ở localhost.
- Cần xác minh loại tài khoản AWS, hạn mức theo dịch vụ, quyền gửi đến hộp thư thử, quyền sử dụng ảnh, thời hạn lưu thực tế và quyền dùng model Gemini. Mặc định dùng ảnh mẫu, lưu cục bộ và giải thích bằng bằng chứng có sẵn.
- Trước khi chuyển sang thí điểm cần kết quả thử với người mới và nhóm ba vai, bản đồ thiết bị đã xác minh, dữ liệu địa phương được phép sử dụng, tài khoản cá nhân và quy trình vận hành của đơn vị tiếp nhận.
