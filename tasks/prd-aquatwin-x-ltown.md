# AquaTwin-X | Hai cách bắt đầu, một hồ sơ xử lý trên L-Town

Định hướng sản phẩm ngày 15/12/2026 · [Kế hoạch thực hiện theo phiên Codex](implementation-plan-aquatwin-x-ltown.md)

## Người dùng cần quyết định gì?

Kỹ sư trực ca cần biết dấu hiệu nào đáng kiểm tra. Khi đã biết đoạn ống cần dừng, kỹ sư cần biết van nào có thể cô lập đoạn đó, nơi nào thiếu nước và trong bao lâu. Trưởng ca cần căn cứ duyệt phương án. Đội hiện trường cần phiếu việc và điểm cần kiểm tra khi tái cấp.

**Đích của bản demo** là mở một hồ sơ, từ cảnh báo đến xác nhận tái cấp, trên đúng một phiên bản mạng L-Town. Người xem có thể chỉ trên bản đồ đoạn sửa, đường nước còn hoạt động và nơi chịu ảnh hưởng. Mọi số liệu trong ca đều truy được về lượt tính hoặc bản ghi do người dùng nhập.

## Hai lối vào

```mermaid
flowchart TD
    A[Phát lại áp lực và lưu lượng] --> B{Cảnh báo nghi rò}
    B --> C[Kỹ sư kiểm tra]
    C -->|Báo nhầm| D[Đóng cảnh báo và ghi lý do]
    C -->|Chưa rõ| E[Tiếp tục theo dõi]
    C -->|Đã xác minh| F[Ghi mã ống và thời gian xử lý]
    G[Bảo trì theo lịch] --> F
    F --> H[Tìm van và kiểm tra cô lập]
    H -->|Chưa cô lập được| I[Hiện đường nước còn vào và yêu cầu xem lại]
    I -->|Cập nhật danh mục hoặc phạm vi| H
    H -->|Hợp lệ| J[Mô phỏng WNTR trước, trong và sau khi dừng]
    J --> K[Xem ảnh hưởng và chọn phương án]
    K --> L[Duyệt, lập phiếu và chuẩn bị thông báo]
    L --> M[Ghi nhận hiện trường, xác nhận tái cấp và chốt ca]
```

Một cảnh báo có thể dẫn tới một hồ sơ công việc sau khi xác minh. Một ca bảo trì tạo hồ sơ trực tiếp. Mã ca, mạng, phiên bản danh mục van, đoạn ống và trục thời gian được giữ xuyên suốt. Phân biệt người xác nhận, thời gian phát hiện, thời gian cô lập, thời gian sửa xong và thời gian cấp lại.

## Màn hình và hành động

Giữ bố cục các mockup đã chọn. [Xem bốn màn hình gốc](../docs/mockups/bao-tri-cap-nuoc/aquatwin-x-quy-trinh-bao-tri.png). Các con số, tên cụm, mã P3, van và phương án trong ảnh chỉ để minh họa bố cục. Dữ liệu hiển thị phải lấy từ ca đang mở.

| Màn hình | Thông tin nhìn thấy đầu tiên | Hành động chính và điều kiện |
| --- | --- | --- |
| Tổng quan | Mạng đang chọn, nguồn dữ liệu, cảnh báo cần kiểm tra, ca đang xử lý, ca chờ duyệt. Lần đầu giải thích ngắn mục đích app | **Phát ca rò mẫu** hoặc **Lập lịch bảo trì**. Quay lại hồ sơ đang làm |
| Cảnh báo | Biểu đồ áp lực và lưu lượng đồng bộ, đường tham chiếu, giờ cảnh báo, điểm đo có biến động, tình trạng dữ liệu | **Ghi kết quả xác minh**. Chọn ống trên sơ đồ, nhập bằng chứng diễn tập hoặc đánh dấu báo nhầm. AI chỉ dự báo có dấu hiệu rò |
| [Lập phiếu](../docs/mockups/bao-tri-cap-nuoc/01-lap-phieu.png) | Trái là thông tin ca, lịch, van. Giữa là sơ đồ cho phép tìm ống. Phải là các van đề xuất, lý do và giả định | **Kiểm tra cô lập** rồi **Chạy mô phỏng**. Bảo trì ẩn trường lỗ rò. Đổi đầu vào đánh dấu kết quả cũ hết hiệu lực |
| [Tác động và so sánh](../docs/mockups/bao-tri-cap-nuoc/02-so-sanh.png) | Bản đồ chiếm phần lớn màn hình. Thanh thời gian ở dưới. Bên phải hiện nơi thiếu nước, mức độ, khoảng ảnh hưởng và thao tác cần làm | **Chọn phương án**. Một phương án thì xem trước và sau. Từ hai phương án khả thi mới hiện bảng so sánh. Bấm một dòng để định vị nút |
| [Duyệt và bàn giao](../docs/mockups/bao-tri-cap-nuoc/03-duyet-va-ban-giao.png) | Thao tác dự kiến, rủi ro còn lại, điểm ưu tiên, phiên bản kết quả, lý do chọn | **Duyệt diễn tập** hoặc trả lại kèm lý do. Tải phiếu việc và bản nháp thông báo. Không phát lệnh tới thiết bị hay tự gửi tin |
| [Tái cấp](../docs/mockups/bao-tri-cap-nuoc/04-xac-nhan-tai-cap.png) | Dự kiến cạnh ghi nhận hiện trường, trạng thái van, điểm đo, ghi chú, người xác nhận | **Lưu nhật ký** và **Chốt ca**. Còn điểm bắt buộc chưa kiểm tra thì giữ ca mở. Cho phép ghi nhận chưa phục hồi |
| Lịch sử | Tìm theo mã ca, đoạn ống, loại và trạng thái. Xem lại đúng phiên bản đã duyệt | **Mở lại hồ sơ** hoặc **Tải báo cáo**. Lượt mô phỏng cũ vẫn đọc được |

**Quy ước giao diện.** Sidebar xanh navy, nền sáng, một nút chính xanh dương theo bước hiện tại. Thanh tiến trình ngang từ tiếp nhận đến tái cấp. Tiếng Việt mặc định, có tiếng Anh. Giữ bản đồ và thời điểm khi chuyển tab. Trên màn hình hẹp, bảng thông tin chuyển xuống dưới bản đồ, danh sách van và nút thao tác dùng được bằng chạm. Nút mạng có nhãn và biểu tượng kèm màu. Đường đóng có dấu ×, ống mở gần như đứng nước có ký hiệu riêng, mũi tên theo dấu lưu lượng. Tọa độ mô hình dùng sơ đồ 2D, nền địa lý chỉ dùng sau khi kiểm tra hệ tọa độ.

## Yêu cầu nghiệm thu

| Mã | Người dùng và kết quả cần đạt | Cách kiểm tra |
| --- | --- | --- |
| FR-01 | Kỹ sư biết đang dùng dữ liệu nào | Nhìn được tên mạng, phiên bản, nguồn mô phỏng, giờ ca, van giả định, trạng thái bộ giải. Khi tải lỗi có thao tác thử lại |
| FR-02 | Kỹ sư nhận cảnh báo có căn cứ | Phát lại chuỗi chưa dùng để train. Điểm cảnh báo đến từ model đã lưu. Không đưa nhãn rò hoặc mã ống thật của kịch bản vào đầu vào dự đoán |
| FR-03 | Kỹ sư kiểm tra trước khi tạo ca rò | Báo nhầm hoặc chưa rõ đều có lối ra. Xác minh cần mã ống thuộc đúng mạng. Gửi lại cùng yêu cầu chỉ tạo một ca |
| FR-04 | Kỹ sư lập lịch dừng tuyến | Chọn ống và khoảng dừng, lưu nháp, chạy với danh sách rò rỗng. Không cần giả lập lỗ rò |
| FR-05 | Kỹ sư hiểu lý do đề xuất từng van | Hiện van, đầu ống, trạng thái, khả năng thao tác và đường cấp còn sót. Chưa chứng minh cô lập thì không cho duyệt |
| FR-06 | Kỹ sư biết tác động theo thời gian | Chọn nút thấy mức cấp, nhu cầu, áp lực, ngưỡng và khoảng bị ảnh hưởng. Mốc trước, trong và sau thao tác khớp kết quả WNTR |
| FR-07 | Trưởng ca chọn được phương án | Hiện khác biệt từng cụm và điểm ưu tiên. Chỉ so sánh các lượt có điều kiện tương thích. Một phương án hợp lệ vẫn hoàn tất được |
| FR-08 | Đội hiện trường nhận đúng việc | Phiếu có mã ca, mã van, trạng thái cần đạt, lịch, vùng dự kiến ảnh hưởng, điểm kiểm tra. Nháp thông báo có phạm vi, thời gian dự kiến và mức ảnh hưởng |
| FR-09 | Trưởng ca kiểm tra việc khôi phục | Dự báo và xác nhận hiện trường lưu riêng. Thiếu xác nhận thì không tự chốt ca. Tải lại trang vẫn thấy lịch sử |
| FR-10 | Nhóm bảo vệ giải thích được kết quả | Có phiên bản model, báo cáo đánh giá, tệp INP, phiên bản van, tham số, lượt WNTR, ảnh màn hình và hướng dẫn tái chạy |

## Hai ca trên cùng một sơ đồ

- **Rò ở p257**. Chọn trước cho ca diễn tập giữ riêng. Phát lại số đo từ kịch bản mô phỏng, kỹ sư xác minh p257 giữa n350 và n351. Nhánh phía n350 đi qua n349, n348, n347 tới n1. Xem đường nối nguồn và nước cấp tại các nút có nhu cầu. Nút n1 là điểm đo áp lực. Khi cô lập, kiểm tra phạm vi cần thông báo rồi đối chiếu sau tái cấp.
- **Bảo trì p123**. Chọn đoạn n155–n159 và giờ dừng. Mạng còn đường nối đến các nút khi bỏ cạnh này trên đồ thị tĩnh. Dùng WNTR kiểm tra nhánh còn lại có đủ áp lực. Nếu tất cả điểm cần xét vẫn đạt, ghi nhận kết quả đó và giữ nguyên các van khác.

Đây là hai tình huống được chọn bằng kiểm tra kết nối sơ bộ trên L-Town 24 giờ. Kết quả thủy lực và khả năng AI bắt được ca phải được đo khi triển khai. Tên cụm chỉ xuất hiện khi có bảng ánh xạ đã khai báo. Với dữ liệu hiện có, ưu tiên số nút và thời lượng. Số hộ, bệnh viện hoặc địa chỉ cần dữ liệu bổ sung có nguồn.

## Phạm vi và bằng chứng

Mốc báo cáo dùng dữ liệu diễn tập trên L-Town, thao tác van trong phần mềm, xác nhận hiện trường do người dùng nhập và ghi nhãn diễn tập. Cảnh báo AI có thể đúng, sai hoặc bỏ sót. Luôn cho phép tiếp nhận ca từ xác minh thủ công với nguồn được ghi rõ. Các ước lượng vị trí, kích thước lỗ rò và thời gian sửa dùng để mô phỏng cần được đánh dấu giả định.

Để dùng tại đơn vị cấp nước, cần sơ đồ đã hiệu chỉnh, van đã khảo sát, đúng vị trí và đơn vị cảm biến, quy trình duyệt, bản đồ khu phục vụ và thử nghiệm đối chiếu hiện trường. Nhóm chốt các điều kiện này trong phiên triển khai thí điểm.

[Nguồn L-Town / BattLeDIM, Vrachimis và cộng sự, CC BY 4.0](https://doi.org/10.5281/zenodo.4017659) · [Quy tắc nhập mạng và van](../docs/network_import.md) · [Kiểm chứng WNTR](../docs/real_runtime_validation.md)
