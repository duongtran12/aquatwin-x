# Kế hoạch triển khai AquaTwin-X trên L-Town theo phiên Codex

Ngày chốt phạm vi 15/12/2026 · [Đặc tả sản phẩm, luồng và mockup](prd-aquatwin-x-ltown.md) · [Quy trình giao việc](#giao-việc-cho-codex)

**Đầu ra** là một ứng dụng có hai lối vào và một hồ sơ xuyên suốt. Model cảnh báo nghi rò từ số đo. Kỹ sư xác minh ống hoặc chọn trực tiếp tuyến bảo trì. Hệ thống tìm van, kiểm tra cô lập, chạy WNTR, hiển thị ảnh hưởng, hỗ trợ duyệt, bàn giao và xác nhận tái cấp. Mạng dùng từ đầu đến cuối là L-Town.

## Thứ tự làm và mốc bàn giao

Mỗi mã LT là một phiên Codex. Các phiên dưới đây là công việc cần triển khai. Chỉ đánh dấu xong khi có bằng chứng. Mốc mong muốn là chốt bản trình diễn trước 17/12, báo cáo 18/12. Khối lượng còn lại lớn so với thời gian, nên ưu tiên một ca thực sự chạy được, lưu kết quả đã kiểm chứng để phát lại và tách rõ phần còn thiếu khi báo cáo.

| Mốc | Phiên | Tiêu chí bàn giao |
| --- | --- | --- |
| Dữ liệu thống nhất | LT01 | Một bản mạng, danh mục van, cảm biến và định nghĩa ca dùng chung |
| Bản demo liên thông | LT02–LT09 | Phát ca giữ riêng → suy luận thật → xác minh → cô lập → bản đồ WNTR → lưu, mở lại. Ca bảo trì vào thẳng cùng luồng và không cần điểm rò |
| Sản phẩm đủ quy trình | LT10–LT13 | So sánh phương án, duyệt, tải phiếu, ghi nhận hiện trường, xác nhận tái cấp và báo cáo |
| Bản bàn giao đầy đủ | LT14–LT15 | Đánh giá AI, kiểm thử, phân quyền, tái lập với clone sạch và Docker riêng trên cùng máy và gói chạy thí điểm |

**Tổ chức nhóm sau LT01.** Người làm model nhận LT02 → LT03. Người làm ứng dụng nhận LT04 → LT05 → LT06. LT07 dựng giao diện từ hợp đồng LT01 và LT04, có thể làm song song với model. Đến LT08 ghép các phần. LT09 là phiên bắt buộc trước báo cáo. Một người làm lần lượt theo số phiên. Ưu tiên hoàn thành ca p257 trước khi mở rộng giao diện.

**Giảm phạm vi khi sát hạn.** Giữ cùng L-Town, một ca rò, một ca bảo trì, một bộ van đã kiểm tra mỗi ca, một bản đồ và hồ sơ có thể mở lại. Hoãn tìm kiếm nhiều phương án, PDF, phân quyền và tích hợp bên ngoài. Có thể phát lại kết quả WNTR đã lưu với nhãn rõ ràng. Nếu model bỏ sót, trình bày đúng kết quả và tạo ca từ xác minh thủ công. Chưa chạy được model thì ghi thiếu bước AI, không thay bằng cảnh báo gắn sẵn.

## Cơ sở kỹ thuật đã kiểm tra

- **Nền triển khai** là worktree `aquatwin-x-main`, nhánh `main` tại `50a5596`. Trước LT01 kiểm tra lại HEAD và thay đổi cục bộ. Tạo nhánh `codex/ltown-end-to-end` từ nền đã xác nhận. Worktree `aquatwin-x` có công việc S01–S06 chưa commit. Đọc lại timeline, hồ sơ, bản đồ và script kiểm chứng ở đó trước khi chọn phần tái sử dụng. Giữ API đa rò, i18n và lịch sử trên main.
- **Stack** dùng React, Vite, Cytoscape, Recharts, FastAPI, SQLite, WNTR và Docker Compose. Tận dụng [App](../frontend/src/App.jsx), [NetworkViewer](../frontend/src/components/NetworkViewer.jsx), [NetworkMap](../frontend/src/components/NetworkMap.jsx), [PlanComparison](../frontend/src/components/PlanComparison.jsx), [history](../backend/app/services/history.py) và [reporting](../backend/app/services/reporting.py).
- **Có sẵn** nhập INP và JSON van, mạng nền, ca rò, thao tác có thời điểm và khôi phục, so sánh, lưu lượt chạy. Lần kiểm tra trước cho thấy L-Town 24 giờ nhập được, ca hai điểm rò chạy API thành công. [Hợp đồng request](../backend/app/schemas/requests.py) hiện yêu cầu dữ liệu rò. Ca bảo trì gửi danh sách rỗng từng trả 422. [GA hiện tại](../optimization/ga_runner.py) chỉ sinh lệnh đóng.
- **Khoảng trống** gồm model huấn luyện, đọc số đo, xác minh thủ công, ca bảo trì độc lập, kiểm tra cô lập đến từng đầu ống, hồ sơ nghiệp vụ và bản đồ phục vụ theo thời gian. [BFS hiện tại](../simulation/engine/topology.py) bỏ toàn bộ cạnh khi một van đóng. [Phương án cơ bản](../optimization/baseline.py) cần đủ hai van đầu ống. Cả hai cần mở rộng để xử lý đúng mạng vòng và van thiếu.
- **Dữ liệu cục bộ** ở `data/processed/open-data-audit/` trong worktree main. Đọc `README.md`, `DANH-GIA-PHU-HOP.md`, `ltown-csv-check.json`, `suitability-summary.json` và `SHA256SUMS.txt`. Thư mục này bị Git bỏ qua. Cần script chuẩn bị dữ liệu và lưu nguồn, hash, giấy phép, cách tạo bản 24 giờ để nhóm khác tái lập. Bốn ảnh tham chiếu trong `docs/mockups/bao-tri-cap-nuoc/` hiện là tệp cục bộ, cần kèm khi chuyển tài liệu cho nhóm.
- **Giá trị đo** gồm 33 kênh áp lực, 3 kênh lưu lượng và 23 cột lưu lượng rò theo mã ống. CSV dùng dấu chấm phẩy, thập phân dấu phẩy, bước 5 phút, 105.120 mốc khớp. Mỗi mốc có 4–16 ống rò dương. Nhãn “bất kỳ ống nào rò” luôn bằng 1. Lấy các kênh và mã thiết bị làm chuẩn, tạo bộ ca có đối chứng trên cùng INP cho bài toán nhị phân. Phân biệt dữ liệu benchmark gốc, dữ liệu mới chạy WNTR và kết quả model.
- **Hai ứng viên demo** từ kiểm tra đồ thị vô hướng tĩnh, tính nguồn gồm hồ và bể. Bỏ `p257` giữa `n350` và `n351` làm mất kết nối nguồn tại `n1, n347, n348, n349, n350`. Bỏ `p123` giữa `n155` và `n159` còn đường nối tới toàn bộ nút. Đây là kỳ vọng kiểm thử cấu trúc. Cần kiểm tra riêng nhu cầu, van, chiều dòng và kết quả động. Docker chưa hoạt động tại thời điểm lập kế hoạch.

## Hợp đồng nối hai nhánh

| Đối tượng | Trường tối thiểu và quy tắc |
| --- | --- |
| Mạng | `network_id, inp_hash, valve_version, sensor_version, simulation_config_hash`. Từ chối trộn phiên bản hoặc gán điểm đo khác mạng |
| Số đo | `event_time, sensor_id, value, unit, quality, source`. Thời gian mô phỏng tách khỏi thời gian thao tác trên web. Nội bộ thống nhất mét cột nước, m³/s và giây. Đổi sang L/s ở lớp hiển thị |
| Cảnh báo | `alert_id, network_id, detected_at, score, threshold, model_version, evidence_window, status`. Không lộ mã ống đáp án, nhãn, thời điểm bắt đầu rò thật của kịch bản trong payload trước xác minh |
| Hồ sơ | `case_id, type, alert_id?, network_id, pipe_ids, verified_by, verified_at, planned_start, planned_end, state, revision`. Loại `leak` hoặc `maintenance`. Mã ống xác minh là điểm nối. Một cảnh báo mở tối đa một hồ sơ |
| Phương án | `plan_id, case_revision, actions[], isolation_check, assumptions, run_id, status`. Mỗi thao tác có mã van, đầu ống, trạng thái trước và sau, thời điểm dự kiến, lý do. Thay đầu vào tạo phiên bản mới và yêu cầu tính lại |
| Kết quả | `run_id, runtime, model_versions, timestamps, node_results, link_results, impact_intervals, warnings`. Lưu đầy đủ kết quả theo phiên bản, trả tóm tắt và dữ liệu theo mốc cho bản đồ |
| Bàn giao | `approval, work_order, notice_draft, actual_events, restoration_checks, closed_by`. Lưu lịch sử có người, thời điểm, lý do, bản kế hoạch đã duyệt |

**API đề xuất.** Dùng lại `/api/networks`, `/api/simulations/baseline`, `/api/simulations/failure`, `/api/simulations/what-if`, `/api/history` và `/api/health/runtime`. Bổ sung `POST /api/replays`, `GET /api/replays/{id}/frames`, `POST /api/alerts/{id}/verification`, `POST /api/cases`, `GET /api/cases/{id}`, `POST /api/cases/{id}/isolation`, `POST /api/cases/{id}/plans`, `GET /api/plans/{id}/impact` và thao tác duyệt, bàn giao, chốt ca. Điều phối qua lớp dịch vụ dùng chung. Tránh sao chép bộ giải vào router.

**Trạng thái.** Cảnh báo đi từ mới đến đang xác minh, kết thúc bằng báo nhầm hoặc đã xác minh. Hồ sơ đi từ nháp → đã xác định tuyến → có phương án → đã mô phỏng → chờ duyệt → đã duyệt → đang xử lý → kiểm tra tái cấp → đã đóng. Lỗi hội tụ, thiếu dữ liệu và chưa cô lập được là các tình trạng cần xử lý có lý do và nút quay lại. Mốc demo cho phép lưu hồ sơ tại bước đã mô phỏng và xem lại dự báo tái cấp.

## Các phiên Codex

### LT01 · Chuẩn bị L-Town và khóa dữ liệu đầu vào

**Phụ thuộc** — bắt đầu tại main. **FR-01, FR-10.**

- [x] Kiểm tra Docker và runtime. Nhập `L-TOWN-24H.inp` qua API. Bản gốc 168 giờ vượt giới hạn 288 khoảng. Dùng bản 24 giờ có bước 300 giây, kỳ vọng 289 mốc kể cả hai đầu. Khi chạy lại dùng hash để nhận diện bản đã có.
- [x] Viết lệnh chuẩn bị dữ liệu, kiểm mã cảm biến, đơn vị, bước thời gian, nguồn gốc. INP khai báo CMH, WNTR xuất SI. Không suy diễn đơn vị CSV từ INP. Giữ cấu hình van giả định riêng với PRV điều áp có sẵn.
- [x] Khóa ca rò `p257` và bảo trì `p123` cùng sơ đồ. Quy ước diễn tập ban đầu cho ca rò là 6 giờ, 5 phút/mốc, rò từ phút 60, dự kiến cô lập phút 120, sửa xong phút 240. Giữ mốc phát hiện do model trả về độc lập với giờ rò. Ghi rõ diện tích và vị trí lỗ là giả định. Chốt định nghĩa nút tiêu thụ và ngưỡng áp lực từ cấu hình đã kiểm tra.
- [x] **Bàn giao** manifest có hash và phiên bản, 2 tệp mô tả ca, hợp đồng API mẫu, kết quả nền và hướng dẫn chạy từ bản clone sạch. Chạy lại không sinh bản sao.

[Bàn giao LT01](lt01-handoff.md)

### LT02 · Tạo dữ liệu huấn luyện có đối chứng

**Phụ thuộc** — LT01. **FR-02, FR-10.**

- [x] Tạo script ngoại tuyến dùng lại [simulator](../simulation/engine/simulator.py), chạy WNTR với nhu cầu phụ thuộc áp lực. Từng nhóm có ca bình thường và ca rò cùng cấu hình nguồn, giờ và nhu cầu. Thu số đo theo mã 33 nút và 3 liên kết, giữ dấu lưu lượng. Lưu nhãn và thông số thật tách khỏi đầu vào.
- [x] Chạy thử một nhóm nhỏ, đo thời gian và dung lượng rồi mới chạy hàng loạt. Mục tiêu thử nghiệm ban đầu là 30 cặp kịch bản thuộc nhiều vị trí, giờ, mức rò và mức dùng nước. Bổ sung ca nhu cầu tăng mà không rò để đo báo nhầm. Lưu seed, lỗi hội tụ và tỷ lệ loại. Mở rộng theo kết quả đánh giá.
- [x] Khóa `p257` và toàn bộ lượt phát demo trước khi tạo tập train. Chia train, validation, test theo nhóm kịch bản, đoạn ống và cấu hình nhu cầu. Giữ ca đối chứng và các cửa sổ chồng nhau trong cùng nhóm. Không đưa bản sao lượt nền sang tập khác.
- [x] **Bàn giao** bộ dữ liệu, danh sách phân tập, thống kê hai lớp, kiểm thử không trùng nhóm, mô tả nhiễu và số mẫu bị thiếu. Test có ca bình thường, rò và thay đổi nhu cầu. Không đưa giai đoạn sửa hoặc đóng van vào nhãn phát hiện ban đầu.

[Bàn giao LT02](lt02-handoff.md)

### LT03 · Train, đánh giá và lưu model

**Phụ thuộc** — LT02. **FR-02, FR-10.**

- [x] Tạo đặc trưng chỉ dùng số đo đã đến, gồm biến động áp lực, biến động lưu lượng, độ lệch so với nền tham chiếu và xu hướng 15–30 phút. Tính nền theo thời điểm từ tập train hoặc dữ liệu lịch sử có trước. Loại mã ca, mã ống bị rò, nhãn và số đo tương lai.
- [x] So quy tắc giảm áp kéo dài với pipeline chuẩn hóa và Logistic Regression. Fit tiền xử lý trên train, chọn ngưỡng và số mốc liên tiếp trên validation, gom cảnh báo lặp thành sự kiện. Thiếu kênh bắt buộc hoặc chưa đủ cửa sổ thì báo thiếu dữ liệu.
- [x] Đóng băng cấu hình trước khi chạy test. Báo số vụ bắt đúng, bỏ sót, báo nhầm trên ngày mô phỏng bình thường, độ trễ, precision, recall, F1 và ma trận nhầm lẫn. Định nghĩa một lần phát hiện đúng là cảnh báo đầu tiên trong cửa sổ từ lúc rò đến trước cô lập. Tránh tính các mẫu 5 phút như các vụ độc lập.
- [x] **Bàn giao** lệnh train và evaluate, bộ biến đổi, model, thứ tự kênh, hash, ngưỡng và báo cáo so sánh. Kiểm tra nạp lại cho cùng đầu ra. Chỉ kết luận model có lợi khi phát hiện nhiều vụ hơn ở mức báo nhầm tương đương hoặc giảm báo nhầm ở mức phát hiện tương đương. Cả hai yếu thì ghi rõ giới hạn và giữ lối xác minh thủ công.

[Bàn giao LT03](lt03-handoff.md)

### LT04 · Hồ sơ chung và bảo trì độc lập

**Phụ thuộc** — LT01. **FR-03, FR-04, FR-09.**

- [x] Mở rộng [schema](../backend/app/schemas/requests.py) theo loại ca, phân biệt ca rò cần tham số rò và bảo trì cần tuyến cùng khoảng dừng. Bảo trì cho phép `leaks: []`, không tạo điểm rò giả. Giữ tương thích payload ca đơn, đa rò và lịch sử cũ.
- [x] Bổ sung hồ sơ, lịch sử chuyển trạng thái và liên kết tới `run_history` trong SQLite. Dùng giao dịch khi xác minh cảnh báo và tạo ca. Kiểm tra phiên bản khi lưu, tránh nhân đôi khi bấm lại hoặc tải lại trang.
- [x] **Bàn giao** API tạo và đọc lại ca bảo trì, ca rò xác nhận thủ công, xác minh báo nhầm, lỗi sai mạng, sai thời gian, xác nhận lặp và sửa đồng thời. Kiểm thử migration với DB đã có dữ liệu.

[Bàn giao LT04](lt04-handoff.md)

### LT05 · Tìm van và chứng minh cô lập

**Phụ thuộc** — LT04. **FR-05.**

- [x] Mở rộng [topology](../simulation/engine/topology.py) và [valves](../simulation/engine/valves.py). Biểu diễn phần trong đoạn sửa tách khỏi hai đầu kết nối, đặt van tại đúng đầu. Nhánh nối giữa đoạn phải có nút nối. Kiểm tra trạng thái ban đầu, van kẹt mở, van kẹt đóng, van chưa rõ, chiều qua thiết bị một chiều và các nguồn khả dụng.
- [x] Duyệt BFS từ đoạn sửa qua các kết nối chưa chặn, dừng ở van cô lập có thể dùng. Kiểm tra lại từ mọi nguồn và bể có thể cấp nước sau thao tác. Còn đường vào thì hiển thị đường đó. Không coi một van đóng ở đầu trái là đã chắn đường nước từ bên phải. Kiểm tra trạng thái theo mốc khi nguồn hoặc điều khiển thay đổi.
- [x] **Bàn giao** danh sách mã van, lý do, phạm vi cô lập, đường cấp còn sót và kết quả từng ca kiểm thử dưới đây. Chỉ cần một phương án khi mạng chỉ có một lựa chọn.

| Tình huống thử | Kết quả người dùng cần thấy |
| --- | --- |
| Ống cụt chỉ có một phía cấp | Một van khả dụng đủ cô lập khi kiểm tra lại chứng minh không còn đường vào |
| Hai đầu có đường cấp, mỗi đầu có van | Hai van đầu ống, kiểm tra riêng từng phía |
| Có nhánh nối giữa đoạn | Chỉ thêm van cho nhánh còn đưa nước vào. Nhánh chỉ tiêu thụ được tính vào vùng ảnh hưởng |
| Van thiếu hoặc kẹt mở | Duyệt xa hơn tới các van khả dụng, ghi vùng cô lập mở rộng và tính lại tác động |
| Van đã đóng hoặc chưa rõ trạng thái | Bỏ thao tác thừa. Trạng thái chưa rõ cần xác minh trước duyệt |
| Nhiều nguồn, đường vòng, đoạn sửa chồng nhau | Duyệt đủ nguồn, hợp nhất thao tác trùng, kiểm tra lại từng đoạn khi mở đường cấp vòng |
| Không cô lập được | Hiện nguyên nhân và lối quay lại cập nhật van, thử phạm vi lớn hơn hoặc dời lịch. Sự cố khẩn chuyển người phụ trách theo quy trình của đơn vị |

[Bàn giao LT05](lt05-handoff.md)

### LT06 · Chạy WNTR và tính ảnh hưởng theo mốc

**Phụ thuộc** — LT05. **FR-04, FR-06.**

- [x] Dùng [simulator](../simulation/engine/simulator.py) và [metrics](../simulation/engine/metrics.py) chung. Ca rò có nền, rò chưa can thiệp và rò có cô lập. Ca bảo trì có nền và dừng tuyến theo lịch. Giữ cùng nhu cầu, nguồn và mốc. Tách đoạn đúng khi có rò, giữ liên kết tới ID gốc. Khôi phục trạng thái ban đầu từng van theo thời gian.
- [x] Kiểm tra dòng rò sau cô lập, trạng thái van thật trong kết quả và mẫu sau tái cấp. Cảnh báo sai lệch với BFS, mất hội tụ hoặc thiếu mốc. Giữ thông tin đường ống, lưu lượng có dấu, nhu cầu yêu cầu theo thời điểm, lượng thực cấp, áp lực và trạng thái kết nối.
- [x] **Bàn giao** kết quả hai ca, trích xuất trước, trong, sau thao tác và bộ kiểm thử phân loại. Đối chiếu lượt WNTR thật với `effective_mode=real`, WNTR khả dụng, `synthetic_data=false`. Nhãn nguồn dữ liệu L-Town vẫn là mô phỏng. Lưu thời gian chạy và kích thước phản hồi.

**Định nghĩa dùng chung cho API, bản đồ và báo cáo**

| Điều kiện tại nút | Cách trình bày |
| --- | --- |
| Thiếu mẫu, mô phỏng lỗi hoặc trạng thái mâu thuẫn | Chưa xác định. Hiện nguyên nhân và cho chạy lại |
| Nhu cầu bằng 0 hoặc nút chỉ đo | Hiện áp lực và kết nối riêng. Loại khỏi mẫu số nút tiêu thụ |
| Có nhu cầu, lượng thực cấp gần 0 theo dung sai đã ghi | Mất nước. Hiện thêm dấu hiệu tách nguồn khi có |
| Còn nước, áp lực dưới mức yêu cầu | Nước yếu. Dùng ngưỡng của cấu hình ca, hiển thị đơn vị m cột nước |
| Áp lực đạt nhưng lượng cấp dưới nhu cầu ngoài dung sai | Thiếu lượng cấp, cần kiểm tra. Giữ riêng với mất nước |
| Đủ áp lực và đáp ứng nhu cầu trong dung sai | Đủ nước |

Tính thời lượng bằng tổng các khoảng từ mốc đầu đến mốc kế tiếp theo trạng thái đầu khoảng, không cộng thêm bước cuối. Báo cả tình trạng sẵn có và phần phát sinh so với nền. Với cụm có nhiều nút, hiện số nút theo từng trạng thái, điểm ưu tiên và khoảng bị ảnh hưởng. Chỉ tính tỷ lệ đáp ứng nhu cầu khi có mẫu số hợp lệ. Giữ `service_availability` cũ là tỷ lệ so với lượng cấp nền. Đọc riêng trạng thái van, dòng gần 0 và dữ liệu thiếu.

[Bàn giao LT06](lt06-handoff.md)

### LT07 · Giao diện vận hành theo thiết kế đã chọn

**Phụ thuộc** — hợp đồng LT01, LT04. **FR-01, FR-03, FR-04, FR-06.**

- [x] Tách màn tổng quan, cảnh báo, lập phiếu và bản đồ trong [App.jsx](../frontend/src/App.jsx). Tái sử dụng thành phần React và hệ dịch [i18n.js](../frontend/src/i18n.js). Giữ lối vào thí nghiệm, GA, nhập mạng và lịch sử ở mục công cụ. Dùng [mockup lập phiếu](../docs/mockups/bao-tri-cap-nuoc/01-lap-phieu.png) và [mockup so sánh](../docs/mockups/bao-tri-cap-nuoc/02-so-sanh.png).
- [x] Cố định mã ca, trạng thái và tiến trình ở đầu. Chọn ống từ bản đồ hoặc ô tìm kiếm. Làm nổi tuyến sửa, van liên quan, hướng nước, điểm thiếu áp, chú giải và thanh phát. Khi chọn mốc, cập nhật đồng thời bản đồ, biểu đồ và bảng. Mặc định phóng tới đoạn sửa kèm nút xem toàn mạng, ẩn nhãn trùng khi thu nhỏ.
- [x] **Bàn giao** mở ca từ cả hai lối, đổi ngôn ngữ giữ nguyên ca, thử trạng thái đang tải, rỗng, lỗi và thử lại. Kiểm tra trình duyệt tại 1366×768 và 390×844, bàn phím, độ tương phản và chụp bằng chứng. Không hardcode số liệu từ ảnh.

[Bàn giao LT07](lt07-handoff.md)

### LT08 · Phát tín hiệu, suy luận và nối vào cùng hồ sơ

**Phụ thuộc** — LT03, LT04, LT06, LT07. **FR-02, FR-03, FR-05, FR-06.**

- [x] Backend nạp model đã khóa, kiểm hash và thứ tự kênh. Dịch vụ phát lại đọc lần lượt mẫu đã đến. Lưu điểm model, ngưỡng, cửa sổ, phiên bản và giờ phát hiện. Tách đồng hồ mô phỏng khỏi tốc độ phát lại, hỗ trợ tạm dừng và chạy lại. Gom cảnh báo trùng. Sai mạng hoặc sai phiên bản thì báo lỗi rõ.
- [x] Cảnh báo → kỹ sư xác minh → chọn ống cùng mạng → nhập hoặc xác nhận giả định rò → tạo ca. Chỉ nạp dữ liệu mô tả sự cố diễn tập sau bước xác minh. Đồng bộ mốc, nhu cầu, cấu hình và tham số rò giữa lượt phát và lượt thử van. Trước khi cô lập, số đo ở hai lượt phải khớp trong dung sai đã công bố. Đổi tham số tạo phiên bản thử mới.
- [x] **Bàn giao** từ UI chạy được một lượt hoàn chỉnh. Nhánh báo nhầm đóng cảnh báo có lý do. Ca bảo trì không cần model. Model hỏng, thiếu mẫu, trễ cảnh báo hoặc WNTR lỗi đều có trạng thái rõ, giữ hồ sơ để xử lý tiếp.

[Bàn giao LT08](lt08-handoff.md)

### LT09 · Khóa bản báo cáo và diễn tập

**Phụ thuộc** — LT08. **FR-01 đến FR-06, FR-10.**

- [x] **Lượt rò** mở L-Town, phát ca giữ riêng p257, hiển thị đúng dự đoán, ghi xác minh, thử van và xem n1 cùng các nút có nhu cầu ở nhánh n350. Chọn mốc trước, trong và sau cô lập. Lưu hồ sơ, tải lại và mở đúng ca. Ghi riêng kết quả model bỏ sót nếu xảy ra.
- [x] **Lượt bảo trì** chọn p123, thử giờ dừng và giờ mở lại, kiểm tra kết nối rồi xem mức cấp WNTR. Không tạo rò giả hoặc buộc chọn giữa hai phương án giống nhau.
- [x] **Lượt đối chứng** phát ca bình thường và ca nhu cầu tăng. Thử van kẹt, mất kết nối API, đổi ngôn ngữ và tải lại giữa chừng. So sánh nhãn giao diện với JSON gốc. Kiểm tra các ca cũ đọc được.
- [x] **Bàn giao** bản chạy cố định, hướng dẫn khởi động, báo cáo AI, hồ sơ và JSON WNTR, ảnh UI, bản ghi màn hình và kịch bản trình bày. Đo thời gian phát hiện, thời gian mô phỏng, khả năng mở lại ngoại tuyến. Nêu phần chưa đạt. Khóa phiên bản đã chạy trước khi làm tiếp.

[Bàn giao LT09](lt09-handoff.md)

### LT10 · So sánh phương án khi có lựa chọn

**Phụ thuộc** — LT09. **FR-05, FR-07.**

- [x] So sánh cô lập gần nhất, vùng rộng hơn khi thiếu van, mở liên thông có sẵn và đổi lịch với bảo trì. Chỉ sinh phương án từ van có trong danh mục và khả dụng. Đường cấp vòng đang mở vẫn để mở. Mở thêm van phải kiểm tra lại đường cấp vào đoạn sửa.
- [x] Lọc theo khả năng cô lập, ràng buộc điểm ưu tiên, thời điểm, tình trạng van và hội tụ trước khi xếp hạng. So cùng khung quan sát và nhu cầu. Với đổi lịch, giữ cùng đường nhu cầu toàn ngày để phản ánh đúng giờ khác nhau. Ưu tiên thời lượng mất cấp, thiếu áp, thất thoát và số thao tác theo tiêu chí công khai.
- [x] Dùng duyệt hết cho tập nhỏ, GA khi có nhiều lựa chọn. Muốn tìm lệnh mở, mở rộng biểu diễn theo trạng thái gốc và tập thao tác cho phép. Đối chiếu với phương án cơ bản trên cùng dữ liệu, seed và ngân sách. Gọi kết quả GA là tốt nhất tìm được trong lượt chạy.
- [x] **Bàn giao** màn so sánh liên động bản đồ, một ca chỉ có một lựa chọn, một ca có đánh đổi và một ca bị loại vì làm mất cô lập. Giữ đường xem xét thủ công.

[Bàn giao LT10](lt10-handoff.md)

### LT11 · Duyệt, phiếu công việc và nháp thông báo

**Phụ thuộc** — LT10. **FR-07, FR-08.**

- [x] Theo [mẫu bàn giao](../docs/mockups/bao-tri-cap-nuoc/03-duyet-va-ban-giao.png), hiển thị các giả định, danh mục van, tác động còn lại, điểm ưu tiên và giải trình. Duyệt hoặc trả lại kèm lý do, khóa phiên bản đã duyệt. Dữ liệu giả định chỉ được duyệt diễn tập.
- [x] **Bàn giao** tải phiếu công việc, nháp thông báo theo cụm và lịch dự kiến. Kiểm tra đổi van, đổi giờ, sửa dữ liệu sau khi duyệt, bấm duyệt hai lần và duyệt từ hai tab. Không phát lệnh ngoài hiện trường.

[Bàn giao LT11](lt11-handoff.md)

### LT12 · Nhật ký hiện trường và xác nhận cấp lại

**Phụ thuộc** — LT11. **FR-08, FR-09.**

- [x] Theo [mẫu tái cấp](../docs/mockups/bao-tri-cap-nuoc/04-xac-nhan-tai-cap.png), ghi mốc dự kiến và ghi nhận thực hiện riêng. Cho phép ghi van không thao tác được, quay lại chọn phương án, lịch sửa kéo dài, kết quả kiểm tra áp lực, trạng thái cấp và lý do ngoại lệ.
- [x] **Bàn giao** xác nhận đủ mới chốt. Khi điểm ưu tiên chưa phục hồi, hiện mục tồn đọng và người xử lý. Lưu tiến độ khi mất kết nối rồi gửi lại an toàn. Thử một ca đúng lịch và một ca phát sinh.

[Bàn giao LT12](lt12-handoff.md)

### LT13 · Lịch sử và báo cáo đầu cuối

**Phụ thuộc** — LT12. **FR-09, FR-10.**

- [x] Tra cứu theo ca, giờ, nguồn, tuyến và trạng thái. Liên kết cảnh báo, xác minh, phương án, lượt chạy, người duyệt và ghi nhận. Xuất báo cáo PDF tiếng Việt, CSV theo nút và JSON tái lập. Ghi đơn vị, phương pháp, giả định và khoảng chưa có dữ liệu.
- [x] **Bàn giao** xem lại hồ sơ đã chốt sau khi thay phiên bản mạng, đối chiếu số liệu trên UI và tệp xuất. Đọc được lượt chạy lịch sử thiếu trường mới. Kiểm bản in nhiều trang và dấu tiếng Việt.

[Bàn giao LT13](lt13-handoff.md)

### LT14 · Kiểm định model và khả năng mở rộng

**Phụ thuộc** — LT09, sau đó đối chiếu LT13. **FR-02, FR-10.**

- [x] Tăng số ca độc lập, đánh giá theo kích thước rò, giờ, vị trí mới, nhiễu và mất cảm biến. Thử thêm mô hình cây khi có sai số cần xử lý, giữ cùng tập đánh giá. Dùng CSV 2019 cho thử nghiệm rò phát sinh trên nền có nhiều điểm rò, với định nghĩa nhãn riêng.
- [x] Chỉ bổ sung khoanh vùng khi có đủ ca và đánh giá được tỷ lệ vùng đúng trong danh sách gợi ý. Ước lượng lưu lượng rò là bài toán riêng đo sai số L/s. Mỗi bước giữ đường xác minh của kỹ sư.
- [x] **Bàn giao** báo cáo giới hạn sử dụng, độ trễ, tỷ lệ cảnh báo sai, tài nguyên và thời gian chạy trên L-Town. Tối ưu lấy khung theo mốc, cache theo phiên bản và giới hạn hàng đợi. Kiểm tra hai ca chạy đồng thời không lẫn kết quả.

[Bàn giao LT14](lt14-handoff.md)

### LT15 · Bàn giao và chuẩn bị thí điểm

**Phụ thuộc** — LT13, LT14. **FR-01 đến FR-10.**

- [x] Phân quyền kỹ sư, trưởng ca, đội hiện trường và chỉ xem. Kiểm tra quyền tại API, nhật ký thay đổi, sao lưu và phục hồi DB, model và các bản mạng. Đóng gói Docker, dữ liệu mẫu có ghi nguồn, quy trình cài mới và phương án quay lại bản trước.
- [x] **Bàn giao** triển khai lại từ clone sạch và chạy hai ca. Muốn chuyển sang mạng thực cần nhập đúng INP, van đã khảo sát, liên kết cảm biến, nhu cầu, vùng phục vụ và dữ liệu kiểm chứng của cùng mạng. Hiệu chỉnh và đánh giá lại trước khi thí điểm. Ghi các mục còn thiếu để phân biệt bản đồ án và mức sẵn sàng tại đơn vị.

[Bàn giao LT15](lt15-handoff.md)

## Giao việc cho Codex

Mỗi phiên dùng một chat, thay mã LT và đính kèm bàn giao của phiên phụ thuộc. Phiên có giao diện kiểm thử trình duyệt và lưu ảnh. Phiên thủy lực dùng skill `aquatwin-hydraulics` đã có ở worktree gốc. Ghi lại lệnh đã thực thi và kết quả thật. Cập nhật trạng thái trong kế hoạch sau khi kiểm tra.

```text
Thực hiện LT01 trong tasks/implementation-plan-aquatwin-x-ltown.md
tại worktree aquatwin-x-main. Đọc PRD cùng thư mục và bàn giao phụ thuộc.
Chỉ triển khai phạm vi phiên này. Giữ tương thích ca đa rò, VI/EN và lịch sử.
Chạy kiểm thử qua đường vào thật, sửa lỗi trong phạm vi, ghi bằng chứng và
đầu vào phiên sau vào tasks/lt01-handoff.md. Phân biệt mô phỏng, giả định
và kết quả đã đo. Không tự đánh dấu hoàn thành khi còn bước chưa kiểm chứng.
```

**Mẫu bàn giao** gồm mã phiên, commit nền, tệp đổi, phiên bản dữ liệu, lệnh đã chạy, kết quả mong đợi và thực tế, đường dẫn bằng chứng, lỗi còn mở, đầu vào phiên sau. Dùng `data/processed/ltown/<run_id>/` cho kết quả lớn, không ghi đè lượt cũ. Đóng gói riêng các bằng chứng cần chuyển máy vì thư mục này bị Git bỏ qua.

**Lệnh kiểm tra nền** chạy từ gốc worktree trong môi trường có đúng phụ thuộc. Lệnh khởi động dành cho máy đã bật Docker. Với kiểm thử Python, dùng môi trường phát triển theo CI có pytest và WNTR. Các lệnh train, đánh giá và phát lại sẽ được tạo ở LT02, LT03 và LT08 rồi ghi nguyên văn trong bàn giao tương ứng.

```powershell
docker compose up -d --build
Invoke-RestMethod -Uri 'http://localhost:8000/api/health/runtime'
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
```

**Điều kiện kết thúc** gồm hai ca dùng chung L-Town, đánh giá AI trên ca giữ riêng, thực thi WNTR có thời điểm, hồ sơ lưu được xuyên suốt, duyệt và bàn giao diễn tập, xác nhận tái cấp, kiểm tra trên trình duyệt và tái chạy thành công từ clone sạch với Docker độc lập trên cùng máy. Theo lựa chọn của người dùng ngày 15/12/2026, tiêu chí này thay cho kiểm thử trên máy thứ hai. Chưa kiểm chứng trên máy vật lý khác.
