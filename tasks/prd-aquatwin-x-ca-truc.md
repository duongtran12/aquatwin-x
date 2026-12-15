# AquaTwin-X · PRD vận hành theo ca trực

**Phiên bản 1.0 · 15/12/2026 · Bản diễn tập đã triển khai · [Kết quả và giới hạn](../docs/ca-truc/README.md)**
Nền sản phẩm `codex/ltown-end-to-end` tại `d01370b`. [Sơ đồ và bố cục theo vai trò](aquatwin-x-ca-truc.html) · [Kế hoạch từng phiên Codex](implementation-plan-aquatwin-x-ca-truc.md) · [Giao diện hiện có](../docs/ux-ltown/README.md)

## 1. Kết quả cần đạt

Một người lần đầu sử dụng có thể tự đi hết ca diễn tập L‑Town, từ tiếp nhận đến khi xác nhận cấp nước trở lại. Mỗi lần mở hồ sơ, người trực biết **đang xảy ra chuyện gì, ai đang giữ việc, mình cần quyết định gì, xong sẽ giao cho ai**. Bản đồ mở ở vị trí cần kiểm tra. Kết thúc ca, nhóm có hồ sơ giải thích được vì sao chọn phương án, ai đã thực hiện và bằng chứng cấp lại.

Ba quyết định đã chốt với chủ sản phẩm

1. Đo khả năng tự hoàn thành của người mới trước khi đo tốc độ của người quen.
2. Diễn tập trên một mạng L‑Town xuyên suốt. Chỉ chuyển sang thí điểm khi đạt các điều kiện mục 11.
3. Màn đầu là **Việc trong ca** theo vai trò. **Bản đồ** là công cụ tra cứu và ra quyết định, luôn mở được khi cần.

### Tình huống thực tế định hình thiết kế

[DAWACO đăng lịch thi công tại Ngũ Hành Sơn](https://dawaco.com.vn/ngay-30-11-2026-01-12-22026-dawaco-tam-ngung-cung-cap-nuoc-tren-dia-ban-phuong-ngu-hanh-son/) từ 21 giờ ngày 30/11 đến 3 giờ ngày 01/12/2026. Có khu vực tạm ngừng cấp, có khu vực nước yếu. Khi nhận ca lúc nửa đêm, nhân viên phải phân biệt lịch dự kiến, phạm vi chịu ảnh hưởng, giờ cập nhật gần nhất và việc còn thiếu. Đây là căn cứ để thiết kế lịch qua ngày, bản nháp thông báo và bàn giao ca. Sơ đồ, kết quả tính và điểm kiểm tra của đồ án thuộc L‑Town. Không gán địa danh Đà Nẵng cho nút L‑Town.

### Điểm vướng trên bản hiện tại

| Quan sát từ mã và ảnh | Hệ quả cần kiểm chứng với người mới | Quyết định |
|---|---|---|
| [Overview](../frontend/src/operations/Overview.jsx) trộn việc ưu tiên và hồ sơ gần đây, cắt ở 5 dòng. Bản đồ dùng khung nền 00:00 | Khó biết việc nào tới lượt, dễ đọc nhầm nền thành sự cố đang xảy ra | Tách hàng chờ và lịch sử. Không mở khung nền thay cho diễn biến của phiếu |
| [OperationsApp](../frontend/src/operations/OperationsApp.jsx) xếp so sánh, tác động, bàn giao, hiện trường, báo cáo theo chiều dọc | Người sau phải tìm đúng đoạn trong cùng trang dài | Mở hồ sơ tại nhiệm vụ hiện hành, vẫn truy cập được toàn bộ bằng chứng |
| [Comparison](../frontend/src/operations/Comparison.jsx) ghép điểm bằng dấu gạch chéo, nhấn dòng để đổi lựa chọn | Xem thử dễ trở thành thay đổi phương án | Xem trước tại chỗ, ghi lựa chọn bằng nút riêng, có đơn vị và giải thích |
| [Field](../frontend/src/operations/Field.jsx) yêu cầu phút từ 00:00, [schema](../backend/app/schemas/operations.py) giới hạn mô phỏng 24 giờ | Phải tự đổi giờ, khó giao ca qua đêm | Nhập ngày giờ địa phương, tách thời điểm mô phỏng, thời điểm thực hiện và thời điểm đồng bộ |
| [Bàn giao](../backend/app/services/workflow.py) đã khóa phiếu, [nhật ký](../backend/app/services/field.py) đã kiểm tra từng điểm. Chưa có xác nhận nhận việc riêng | Có lệnh đã duyệt vẫn chưa biết đội nào nhận | Bổ sung giao và nhận việc theo phiên bản, theo dõi đến tái cấp |

## 2. Tham khảo nghiệp vụ và giao diện 2026

| Nguồn trực tiếp | Điều áp dụng vào AquaTwin-X |
|---|---|
| [White House Utility District · quy trình gián đoạn cấp nước](https://www.esri.com/en-us/industries/water-utilities/community/modernizing-water-outage-workflows) | Nối truy vết cô lập với phạm vi ảnh hưởng và chuẩn bị thông báo. Chỉ tính khách hàng khi có liên kết điểm đấu nối đã kiểm chứng |
| [ArcGIS Field Maps · chuẩn bị và giao nhiệm vụ](https://doc.arcgis.com/en/field-maps/12.0/prepare-maps/prepare-tasks.htm) | Cùng một việc mở từ danh sách hoặc đối tượng trên bản đồ. Đội hiện trường vào đúng phiếu được giao |
| [ArcGIS Field Maps · giao diện tháng 11/2026](https://www.esri.com/arcgis-blog/products/field-maps/field-mobility/whats-new-in-arcgis-field-maps-november-2026) | Danh sách lựa chọn phụ thuộc ngữ cảnh. Khi đo kiểm chỉ chọn các điểm trong phiếu, ưu tiên điểm còn thiếu |
| [Dynamics 365 Field Service · vòng đời lệnh và lượt điều phối](https://learn.microsoft.com/en-us/dynamics365/field-service/work-order-status-booking-status) | Tách quyết định duyệt, giao đội và nhận việc. Sửa xong vẫn còn bước kiểm tra dịch vụ |
| [IBM Carbon · bảng dữ liệu](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) | Bảng gọn để quét nhiều việc, lọc ngay trên bảng. Dùng vùng chi tiết bên cạnh khi cần đọc lý do |
| [SAWACO · thông báo gián đoạn dịch vụ](https://cskh.sawaco.com.vn/ho_tro/lich_ngung_cung_cap_nuoc/noi_dung/9gjpip8zTQE%3D?branchCode=uVZuZBgqKjs%3D) | Bản nháp ghi lý do, ngày giờ, phạm vi và mức ảnh hưởng. Phân biệt nước yếu và ngừng cấp |

Đây là mẫu tham khảo. Các bước duyệt, trách nhiệm và ngưỡng dưới đây là thiết kế diễn tập của nhóm, cần đơn vị tiếp nhận xác nhận khi thí điểm.

## 3. Một hồ sơ, hai lối vào

```mermaid
flowchart TD
  A[Cảnh báo nghi rò] --> B{Kỹ sư xác minh}
  B -->|Báo nhầm| C[Lưu lý do và kết thúc cảnh báo]
  B -->|Chưa rõ| D[Hẹn kiểm tra lại]
  D --> B
  B -->|Xác nhận ống| E[Phiếu dừng ống]
  F[Bảo trì theo lịch] --> E
  G[Rò đã xác minh tại hiện trường] --> E
  E --> H{Đã chặn mọi đường cấp tới đoạn sửa?}
  H -->|Chưa| I[Xem đường còn cấp, sửa phạm vi hoặc báo thiếu dữ liệu]
  I --> E
  H -->|Đạt| J[Mô phỏng và kiểm tra các điểm ưu tiên]
  J --> K{Có phương án đủ điều kiện?}
  K -->|Chưa| L[Đổi cấu hình hợp lệ hoặc lịch bảo trì]
  L --> E
  K -->|Có| M[Chọn và trình phương án]
  M --> N{Trưởng ca xét duyệt}
  N -->|Trả kèm lý do| E
  N -->|Duyệt| O[Giao đội và chuẩn bị thông báo]
  O --> P[Đội nhận phiếu và ghi thực hiện]
  P -->|Van kẹt| Q[Dừng phiếu, bàn giao tình trạng và lập lại]
  Q --> E
  P -->|Sửa xong| R[Xác nhận khôi phục theo phiếu]
  R --> S{Tất cả điểm đo đạt?}
  S -->|Chưa| T[Giao xử lý và đo lại]
  T --> S
  S -->|Đạt| U[Trưởng ca kiểm tra và chốt]
```

**Trường hợp khẩn cấp.** Cho ghi nhận nhanh sự cố đã xác minh, nguồn tin, giờ và người tiếp nhận. Hiện đường dẫn tới quy trình khẩn của đơn vị khi đã cấu hình. Trong diễn tập, đánh dấu đã chuyển xử lý khẩn và người nhận. Mô phỏng có thể bổ sung sau. Không để màn chờ tính toán cản việc chuyển tin. Sự kiện đã xảy ra phải được ghi riêng, không tạo phê duyệt hồi tố.

## 4. Ai thấy gì khi vào ứng dụng

| Vai trò hiện có | Việc đầu tiên | Màn hình làm việc | Đầu ra |
|---|---|---|---|
| Kỹ sư | Kiểm tra nghi rò, phiếu bị trả hoặc lập lịch mới | Bằng chứng → chọn đoạn → kiểm tra cô lập → dự báo | Phương án có lý do, điểm cần theo dõi, người duyệt tiếp theo |
| Trưởng ca | Phiếu cần duyệt, ngoại lệ, ca đủ điều kiện chốt | Bản tóm tắt thay đổi, phạm vi, ràng buộc và nhật ký | Trả lại hoặc duyệt, giao đội, chốt sau khi kiểm tra |
| Hiện trường | Phiếu được giao và việc chưa đồng bộ | Điện thoại mở đúng việc kế tiếp, có nút xem vị trí | Nhận phiếu, nhật ký thực hiện, số đo và ngoại lệ |
| Chỉ xem | Tra cứu theo mã, đoạn ống, thời gian | Dòng diễn biến, phạm vi dự báo, hồ sơ đã khóa | Đọc và tải tài liệu theo quyền |

**Tập một người.** Bật chế độ hướng dẫn trong môi trường diễn tập. Sau khi hoàn thành từng vai, hiện “Đã trình. Trưởng ca cần xem 5 nút mất nước” và cách mở đúng mã ca bằng phiên đăng nhập kế tiếp. Có thể dùng các phiên trình duyệt tách biệt đã đăng nhập theo vai. Không cấp quyền bằng nút đổi vai. **Tập theo đội.** Người nhận tìm thấy việc trong hàng chờ, mở cùng mã và xác nhận nhận việc. Mọi ghi nhận gắn vai và người khai báo. Mã dùng chung theo vai chưa chứng minh danh tính cá nhân.

## 5. Ba kịch bản nghiệm thu trên một mạng

| Ca | Người dùng làm gì | Kết quả và quyết định mong đợi |
|---|---|---|
| **Rò p257** | Phát lại 33 kênh áp lực và 3 kênh lưu lượng. Khi báo nghi rò, đọc bằng chứng. Dùng thông tin xác minh từ thẻ hiện trường của bài tập để chọn p257 | Mô hình cảnh báo không điền sẵn ống. Phiếu chuẩn có V_p257_END. Lúc 01:55 chưa mất cấp, 02:00–04:00 mất cấp ở n1, n347, n348, n349, n350. Chuẩn bị thông báo cho nhóm này. Đo lại cả 5 nút và n351 trước chốt |
| **Bảo trì p123** | Chọn p123, nhập lịch 02:00–04:00. Kiểm tra hai van biên rồi dự báo | Cấu hình chuẩn có 0 nút mất nước. Cho phép trình luôn khi kiểm tra đạt. Không ép chọn nhiều phương án. Sau sửa vẫn kiểm tra n155 và n159 |
| **Bảo trì p123 có liên thông dự phòng** | Nạp riêng cấu hình [LT10](lt10-handoff.md) với V_p84_START và V_p570_START ban đầu đóng. Thử các cấu hình hợp lệ | Một thao tác làm n159 mất cấp 120 phút, phương án ba thao tác duy trì cấp. Người mới phải giải thích được đánh đổi. Nếu n159 là điểm ưu tiên, loại phương án gây thiếu nước cho điểm đó |

Các số trên là mốc hồi quy của [ca đã kiểm chứng](lt15-handoff.md), không điền cứng vào giao diện. Một nút không tương đương một hộ. Khi chưa có vùng phục vụ, dùng danh sách nút theo khoảng ảnh hưởng. Điểm đo nằm ngoài nhóm dự báo mất cấp có thể là đầu ống hoặc điểm ưu tiên. Thời điểm 04:00 đạt trên mô hình không tự xác nhận hiện trường.

## 6. Yêu cầu chức năng và điều kiện chuyển bước

P0 là điều kiện để người mới đi hết ca chuẩn. P1 hoàn thiện bàn giao, ngoại lệ và lịch sát thực tế trước khi đánh giá thí điểm. Dấu ★ chỉ thay đổi cần thêm dữ liệu hoặc kiểm tra ở máy chủ. Các yêu cầu còn lại tận dụng hành vi đã có.

| ID | Mức | Hành vi bắt buộc |
|---|---|---|
| FR-01 ★ | P0 | Việc trong ca gồm **Đến lượt tôi**, **Đang chờ**, **Đã xong**. Truy vấn cả cảnh báo chưa thành phiếu. Ưu tiên việc bị chặn cần xử lý, việc quá hẹn, sau đó theo thời điểm giao cũ nhất. Hiển thị lý do xếp trước. Không tự gắn mức khẩn theo điểm AI |
| FR-02 | P0 | Mỗi hàng có mã, loại việc, ống nếu đã biết, hành động tiếp theo, vai đang giữ, mốc hẹn và tình trạng cập nhật. Tìm mã, lọc loại/việc/giờ, giữ bộ lọc và vị trí khi quay lại. Tách “Chưa có việc”, “Không khớp bộ lọc” và “Chưa tải được” |
| FR-03 | P0 | Một hồ sơ mở đúng công đoạn theo quyền. Đầu trang giữ mã ca, ống, chế độ diễn tập và hành động chính. Hoàn thành phải thấy kết quả, trạng thái mới, người nhận tiếp theo và đường quay về danh sách. Lưu nháp và mở lại đúng bước |
| FR-04 ★ | P0 | Cảnh báo hiển thị nguồn, giờ, mức thay đổi, kênh thiếu, điểm và ngưỡng ở phần chi tiết. Có ba kết luận. Báo nhầm cần lý do. Theo dõi cần người và giờ xem lại. Xác nhận cần người, ghi chú, đúng ống. Gửi lặp chỉ sinh một ca. Thiếu mẫu không suy ra bình thường |
| FR-05 | P0 | Bảo trì chỉ hỏi tuyến, lịch và lý do công việc. Rò đã xác minh nhập trực tiếp hoặc kế thừa bằng chứng. Các tham số kỹ thuật chưa đo được gắn nhãn giả định và phải xem được trước khi chạy. Không yêu cầu nhân viên tự biết tên thuật toán hay nhập tệp mạng cho từng ca |
| FR-06 | P0 | Chọn ống bằng tìm kiếm hoặc bản đồ. Hiện hai đầu nối và hình xem trước. Chạm ống khác trong màn kết quả chỉ đổi thông tin đang xem. Đổi đoạn sửa là hành động riêng, xác nhận khi làm mất hiệu lực kết quả đang dùng |
| FR-07 | P0 | Kiểm tra kết nối trước mô phỏng. Hiện van, trạng thái ban đầu, thay đổi đề xuất và lý do. Với hai biên đủ thì giữ hai biên. Có nhánh cấp ngược thì xét cả nhánh đó. Thiếu van hoặc van kẹt thì tìm biên khả dụng xa hơn và hiện phạm vi tăng thêm. Còn đường cấp thì tô đường đó, chặn trình, cho sửa dữ liệu hoặc chuyển rà soát. Không mặc định số van hay đường kính van |
| FR-08 | P0 | Mô phỏng xong, mở mốc đóng van với câu kết luận, khoảng ảnh hưởng, nút ưu tiên rồi mới tới biểu đồ. So sánh trước, trong, sau và giữa các kịch bản ở cùng thời điểm. Giữ đủ các trạng thái đủ nước, yếu, thiếu lượng, mất cấp, chỉ đo, chưa rõ. Hiện hướng, L/s và m/s khi có khung WNTR. Dành chi tiết thuật toán cho mục giải thích |
| FR-09 | P0 | Khi chỉ có một lựa chọn đạt, cho trình ngay. Khi có tác động, đưa ra thao tác phù hợp như thử cấu hình van hợp lệ, đổi lịch hoặc liên thông dự phòng đã khai báo cho bảo trì. Ca rò không có tùy chọn dời lịch để tối ưu. Khi không có phương án đạt, hiện lý do và lối sửa, không có nút duyệt vượt điều kiện |
| FR-10 | P0 | Bảng so sánh có cột mất cấp (phút-nút), thiếu áp/thiếu lượng (phút-nút), thất thoát (m³), thao tác van và điểm ưu tiên. Diễn giải bằng câu theo từng điểm. Xem trước không ghi dữ liệu. “Dùng phương án này” mới ghi lựa chọn. Giữ thứ tự [xếp hạng hiện có](../simulation/ltown/options.py). Khi tìm giới hạn số lượt, ghi rõ số cấu hình đã thử |
| FR-11 | P0 | Trình duyệt kèm lý do và phiên bản. Trưởng ca xem lịch, phần thay đổi, nhóm ảnh hưởng, van, điểm phải đo và lý do chọn. Trả lại cần ghi việc phải sửa. Duyệt khóa đúng bản và sinh phiếu. Phiên bản cũ, cảnh báo mô phỏng, điểm ưu tiên bị ảnh hưởng hoặc cô lập chưa đạt đều chặn tại máy chủ |
| FR-12 ★ | P0 | Sau duyệt, trưởng ca chọn đội diễn tập, người nhận và mốc hẹn. Đội xác nhận đúng phiếu trước khi ghi. Có trạng thái chưa giao, chờ nhận, đã nhận và bị thay thế. Phiếu chưa ai nhận vẫn thuộc trách nhiệm trưởng ca. Không coi tải PDF là đã nhận |
| FR-13 ★ | P0 | Hiện trường đi tuần tự qua ghi thao tác theo phiếu, ghi sửa xong, ghi khôi phục về trạng thái ban đầu, kiểm tra lại. Mỗi màn chỉ hiện việc và tài sản hợp lệ. Nhập giờ dễ đọc, hiển thị tiến độ. Nút ghi luôn nói rõ đang ghi nhật ký. Không gửi lệnh điều khiển thiết bị |
| FR-14 | P0 | Mỗi điểm của phiếu phải có số đo, tình trạng có nước và người ghi. Điểm chưa đạt cần người xử lý và lần kiểm tra lại. Giữ lịch sử, dùng lần hợp lệ mới nhất. Chỉ trưởng ca được chốt khi sửa xong, khôi phục đủ và mọi điểm đều đạt ngưỡng của phiếu. Lý do khóa đi kèm đường mở đúng điểm |
| FR-15 ★ | P1 | Khi có van kẹt, dừng ghi quy trình thường. Hiện tài sản đã thay đổi, giờ, trạng thái cuối cùng và việc còn dở. Chuyển lập lại phương án, giữ bản cũ và vô hiệu hóa lượt giao cũ. Không mặc định van đã thao tác tự trở về ban đầu. Khi trạng thái nền chưa đối chiếu được, chặn duyệt lại |
| FR-16 ★ | P1 | Gia hạn ghi lý do, người, giờ mới. Giữ lịch gốc và dự báo cũ. Tạo yêu cầu rà soát phạm vi, báo trưởng ca và đánh dấu dự thảo cần cập nhật. Ngoài kỳ đã mô phỏng phải ghi “Chưa có dự báo cho khoảng gia hạn” |
| FR-17 ★ | P1 | Bản nháp thông báo từ phiếu đã duyệt tách khu nước yếu và mất cấp theo giờ. Thiếu liên kết địa chỉ thì chỉ xuất bản nội bộ theo nút. Ghi lần rà soát, kênh và người phụ trách. Không tự gửi ra ngoài. PDF, CSV, JSON, phiếu và lịch sử đều chỉ rõ dự báo, thực hiện, số đo và phiên bản |
| FR-18 ★ | P1 | Bàn giao ca trực ghi việc đã làm, việc còn lại, ngoại lệ, người nhận, giờ hẹn và xác nhận nhận. Việc chưa nhận vẫn nằm ở hàng chờ bên giao. Phân biệt bàn giao ca trực với giao phiếu ra hiện trường. Khi nhận lại, tải trạng thái mới nhất và cảnh báo dữ liệu chưa đồng bộ |
| FR-19 ★ | P1 | Ghi nhận sự cố khẩn đã chuyển xử lý ngoài ứng dụng, có nguồn và giờ. Không ép theo dõi AI, chạy mô phỏng hoặc chờ duyệt trên web trước khi chuyển tin. Bản ghi riêng chỉ phục vụ đối chiếu. Không tự chuyển sang đã duyệt hoặc đã khôi phục |

### Trạng thái nghiệp vụ và quyền

Giữ vòng đời máy chủ hiện có. Dùng nhãn thân thiện suy ra từ trạng thái và tiến độ. Tách trạng thái giao việc khỏi trạng thái kỹ thuật để giữ lịch sử đúng nghĩa.

| Dữ liệu | Nhãn và người giữ việc | Hành động hợp lệ |
|---|---|---|
| Cảnh báo chưa xác minh / monitoring | Kỹ sư · Cần kiểm tra / Hẹn xem lại | Xác minh, theo dõi, báo nhầm |
| draft / returned / blocked | Kỹ sư · Hoàn thiện phiếu / Cần sửa / Chưa cô lập | Sửa dữ liệu, kiểm tra lại, lập lại dự báo |
| isolated_plan | Kỹ sư · Đã kiểm tra kết nối | Chạy dự báo hoặc sửa phiếu |
| simulated | Kỹ sư · Xem tác động | Xem thử, chọn, trình hoặc sửa khi bị loại |
| pending | Trưởng ca · Cần quyết định | Trả lại hoặc duyệt đúng phiên bản |
| approved | Trưởng ca → đội hiện trường | Giao, nhận, bắt đầu ghi đúng bản |
| active | Hiện trường · Đang thực hiện / Còn điểm chưa đạt | Dựa vào isolate, repaired, restore, pending, stuck của tiến độ |
| active và đủ điều kiện | Trưởng ca · Chờ chốt | Đối chiếu nhật ký, số đo, chốt |
| closed | Đã chốt · Chỉ đọc | Tra cứu, xuất đúng bản |

## 7. Đặc tả giao diện

**Điều hướng chính** gồm Việc trong ca, Bản đồ, Hồ sơ. Kỹ sư có nút Tạo phiếu và hàng chờ cảnh báo. Đặt phát lại, đổi tốc độ và thiết lập kịch bản trong **Diễn tập**. Giữ Công cụ kỹ thuật đúng quyền. URL cũ của phiếu và cảnh báo vẫn mở đúng nơi.

| Màn | Thông tin phải đọc được ngay | Hành động chính theo ngữ cảnh |
|---|---|---|
| Việc trong ca | Việc ưu tiên đầu tiên, lý do, người giữ, thời hạn | Mở việc, hoặc tạo bảo trì khi trống |
| Xác minh | Giờ phát hiện, chất lượng tín hiệu, bằng chứng, kết luận còn thiếu | Ghi kết luận |
| Chuẩn bị | Đoạn, lịch, nhánh liên quan, điều kiện chưa đạt | Kiểm tra cô lập → Xem dự báo |
| Tác động | Câu kết luận, bản đồ tập trung đoạn sửa, điểm ưu tiên, mốc giờ | So sánh khi cần → Trình phương án |
| Duyệt | Việc đang xin duyệt và phạm vi ảnh hưởng trên cùng màn hình | Duyệt và khóa hoặc Trả cho kỹ sư |
| Hiện trường | Mã phiếu, phiên bản, vị trí, bước hiện tại, đồng bộ | Nhận phiếu → Ghi nhận → Đo lại |
| Chốt | Dự báo cạnh số đo thực hiện, chênh lệch, điểm chưa đạt | Mở điểm còn thiếu hoặc Chốt ca |

**Quy tắc trình bày**

- Desktop từ 1200 px dùng danh sách và vùng chi tiết. Khi xem tác động, bản đồ chiếm khoảng 60%, bảng quyết định 40%. Đánh dấu đoạn đang xử lý khác ống đang đọc. Tóm tắt và nút hành động luôn thấy ở 1366 × 768, kể cả khi cuộn chi tiết.
- Tablet 768–1199 px luân phiên danh sách và chi tiết, giữ bộ lọc. Điện thoại 320–767 px một cột, thanh hành động sát đáy có khoảng an toàn. Chọn tài sản mở bảng thông tin từ dưới. Đóng bảng trả về đúng điểm và vị trí cuộn. Bản đồ 2D mặc định trên máy nhỏ, 3D theo nhu cầu, giữ lựa chọn và mốc giờ.
- Dùng lại màu xanh đậm và xanh ngọc hiện tại, nền sáng, chữ hệ thống hỗ trợ tiếng Việt, số thẳng cột. Nội dung chính 15–16 px, khoảng cách bội số 4, vùng chạm tối thiểu 44 × 44 px. Trạng thái có chữ và ký hiệu, không phụ thuộc màu. Phím Tab, Enter, Escape, tiêu điểm rõ, giảm chuyển động, ngôn ngữ Việt mặc định và Anh tương đương.
- Mỗi công đoạn một hành động chính. Phân biệt “Thử mô phỏng”, “Trình phương án”, “Ghi đã thực hiện”. Không dùng “Đóng van” cho nút lưu nhật ký. Nếu chưa đủ điều kiện, đặt lý do và cách xử lý cạnh nút.
- Chờ mô phỏng ghi rõ ống, lịch và bước đang chờ. Không giả phần trăm. Khi lỗi giữ dữ liệu vừa nhập, ghi mốc kết quả cũ nếu còn hiển thị. Khi hai người cùng sửa, cho xem chênh lệch trước khi nhập lại. Đang chờ đồng bộ không hiển thị thành công.
- Sau khi quay lại ca, hiển thị phần thay đổi từ lần xem gần nhất. Gợi ý cho người mới có thể đóng, mở lại được. Mẫu câu “Còn 1/6 điểm chưa đạt. Mở n350 để xem lần đo gần nhất.” Cuối cùng “Đã chuyển cho trưởng ca. Bạn có thể quay về Việc trong ca.”

## 8. Dữ liệu, tích hợp và ràng buộc

**Tận dụng.** Giữ React/Vite, Three.js và 2D, FastAPI, SQLite, WNTR, bộ tìm van, bộ cảnh báo và tệp xuất hiện có. Dùng [API nghiệp vụ](../backend/app/api/operations.py), [quyết định](../backend/app/services/workflow.py), [nhật ký](../backend/app/services/field.py), [phân quyền](../backend/app/access.py). Giữ lịch sử và đường dẫn cũ. Không thay ngưỡng, mô hình hay thứ tự tối ưu trong đợt giao diện.

**Phần mới đề xuất, chưa phải API đang hoạt động**

| Thành phần | Hợp đồng tối thiểu | Ràng buộc |
|---|---|---|
| GET /api/work-items | Mã nguồn, loại, mã ca hoặc cảnh báo, nhiệm vụ, lý do, vai giữ, hạn, cập nhật, phiên bản, hành động hợp lệ, đường dẫn, con trỏ phân trang | Máy chủ quyết định quyền và thứ tự. Gộp cảnh báo đã xác nhận vào ca liên kết. Không trả toàn bộ khung mô phỏng |
| Giao và nhận việc | Mã lượt giao, ca, dấu kiểm phiếu, đội, người giao/nhận, thời điểm, trạng thái, lý do giao lại | Một lượt giao hiện hành cho mỗi phiếu. Nhận lặp an toàn. Bản cũ bị thay thế không ghi tiếp. Lưu sự kiện thay vì sửa nhật ký cũ |
| Theo dõi và bàn giao | Mốc hẹn, người phụ trách, ghi chú, phần đã làm/còn lại, bằng chứng, lần xác nhận, phiên bản thông báo | Liên kết hồ sơ nguồn và bản duyệt. Khi đổi ca trực không thay người duyệt cũ |
| Thời gian | Mốc bắt đầu diễn tập, múi giờ Asia/Ho_Chi_Minh, lịch dự kiến, giờ thực hiện, giờ máy chủ nhận, độ lệch so với gốc | Dữ liệu cũ không có ngày giữ nhãn “Giờ diễn tập”. Ngày giờ thật không được suy ra từ giờ mở trình duyệt |
| Ghi tạm trên thiết bị | Mã sự kiện, phiên bản, dấu kiểm phiếu, nội dung, thời điểm, tình trạng gửi | Tối thiểu một sự kiện chờ mỗi phiếu. Không cho ghi đè hoặc đi tiếp khi chưa gửi. Thử lại cùng mã, kiểm tra lại quyền. Xung đột giữ bản nháp để đối chiếu. Không lưu khóa đăng nhập trong nội dung |

**Ca qua đêm.** Chọn gốc diễn tập trước giờ dừng. Chẳng hạn gốc 20:00 ngày 30/11, dừng 21:00, cấp lại 03:00 ngày 01/12 tương ứng 3.600 và 25.200 giây, nằm trong kỳ 12 giờ. Phải căn đúng chuỗi nhu cầu và điều kiện đầu kỳ, kiểm tra cả đồng hồ mô phỏng, biểu đồ, nhật ký và tệp xuất. Chỉ đổi nhãn thời gian sẽ làm sai kết quả. Giữ bước 5 phút cho mô hình, giữ phút thực hiện trong nhật ký. Chặn khi không có dữ liệu phủ khoảng cần tính, thiếu mốc trước/sau, vượt kỳ hỗ trợ hoặc không đối chiếu được thời gian của cảnh báo.

**Quyền và xung đột.** Kiểm tra tại máy chủ, kể cả endpoint mới. Quy tắc ghi mặc định hiện ưu tiên engineer, nên giao việc của lead và nhận của field cần ánh xạ rõ. Giữ revision khi ghi, plan_id khi duyệt, checksum khi thực hiện và event_id khi thử lại. Trả 403 khi sai quyền, 409 khi cũ hoặc sai bước, 422 khi dữ liệu không hợp lệ. Xử lý 401 bằng đăng nhập lại và khôi phục đúng nơi khi còn quyền. Thử 429 khi bận, không gửi trùng mô phỏng. Chuyển đổi dữ liệu có sao lưu và đường quay lại. Phiếu đang mở từ bản cũ phải qua rà soát giao việc, không tự bịa lịch sử đã nhận.

## 9. User stories và nghiệm thu từng phiên

Các câu chuyện, phụ thuộc, tiêu chí đạt và lệnh kiểm tra nằm ở [phụ lục triển khai CT01–CT14](implementation-plan-aquatwin-x-ca-truc.md). Đây là một phần của PRD. Phiên bản đầu phải qua CT01–CT10 và bài thử người mới của CT14 trên hai ca chuẩn. Trước thí điểm phải qua cả nhánh ngoại lệ CT11–CT13 và chạy lại CT14 đầy đủ.

## 10. Đo khả năng tự sử dụng

Chỉ tiêu đề xuất, chưa có kết quả thử người dùng. Đo bản d01370b trước, sau đó dùng bộ đề tương đương và người mới khác nếu có thể. Tối thiểu 5 người lần đầu cho bản mới. Ghi cả số người và tỷ lệ, không suy rộng từ nhóm nhỏ.

| Chỉ tiêu | Tiêu chí chấp nhận |
|---|---|
| Hoàn thành độc lập | Ít nhất 4/5 người hoàn thành cả p257 và p123, tự chuyển đúng phiên vai, không được nhắc thao tác. Không tính thời gian người tổ chức chuẩn bị tài khoản |
| Hiểu bước kế tiếp | Ít nhất 4/5 chỉ đúng hành động và vai nhận tiếp trong 15 giây ở mỗi mốc xác minh, trình, duyệt, tái cấp |
| Hiểu kết quả | Ít nhất 4/5 nêu đúng 5 nút mất cấp, 2 giờ, 6 điểm cần đo của p257 và giải thích vì sao p123 chuẩn vẫn phải xác minh |
| Sai sót nghiêm trọng | Không có lần duyệt sai quyền, ghi nhầm phiên bản, bỏ qua điểm chưa đạt, ghi lặp khi thử lại hoặc hiểu nút đã lưu là lệnh điều khiển van. Mỗi lỗi chặn phát hành |
| Hiệu quả | Trung vị thời gian thao tác chủ động giảm ít nhất 20% so với bản gốc với phần việc tương đương. Đo thời gian chờ WNTR riêng. Không có số nền thì ghi chưa kết luận |
| Tính liên tục | Trong bài thử ba người, kỹ sư, trưởng ca và hiện trường nhận đúng hồ sơ mà không gửi mã qua chat. Sau đăng nhập lại thấy đúng việc dở |

**Kịch bản thử mù.** Đưa thẻ nhiệm vụ và thông tin hiện trường giả lập, không đưa đường dẫn từng nút. Đảo thứ tự hai ca giữa người thử. Người quan sát không can thiệp, ghi bước đầu bị kẹt, số lần quay lại, thời gian chờ và kết quả trả lời. Sau mỗi lượt hỏi “Bạn vừa quyết định gì?”, “Ai cần làm tiếp?”, “Căn cứ nào cho biết đã cấp nước trở lại?”. Thử thêm n350 chưa đạt, mất kết nối và ca chuyển người. Dùng mã người thử, không thu thông tin đăng nhập. Playwright là kiểm tra hồi quy kỹ thuật, cần thử với người mới riêng.

## 11. Ranh giới và điều kiện thí điểm

**Ngoài đợt này.** Điều khiển van hoặc SCADA, tự xác định chính xác ống rò từ điểm AI, gửi SMS thật, quy đổi hộ dân khi thiếu danh mục đấu nối, xếp lịch tối ưu nhân sự toàn công ty, thay toàn bộ mô hình, bản đồ ngoại tuyến hoàn chỉnh. Duy trì ghi tạm có giới hạn.

**Chỉ chuyển sang thí điểm quan sát ở một khu vực khi có đủ**

- [ ] Đạt mục 10, có biên bản lỗi và thử lại sau chỉnh sửa.
- [ ] Đơn vị vận hành xác nhận trách nhiệm, ngoại lệ khẩn, quy tắc khóa phiếu, danh mục điểm ưu tiên, ngưỡng cấp nước, người có quyền thông báo và quy trình dự phòng.
- [ ] Mạng được hiệu chỉnh, van và trạng thái đã đối chiếu, dữ liệu cảm biến cùng mạng có mốc giờ và đơn vị. Có liên kết vùng cấp nếu muốn thông báo theo địa chỉ.
- [ ] Tài khoản cá nhân, phân quyền theo đơn vị, nhật ký truy vết, bảo vệ dữ liệu thiết bị, sao lưu và phục hồi được thử. Khóa theo vai chỉ phục vụ diễn tập.
- [ ] Chạy song song với quy trình hiện hành, người có thẩm quyền đối chiếu sai lệch dự báo và số đo, thống nhất ngưỡng dừng thí điểm. Nếu AI chưa được kiểm định tại chỗ, tắt cảnh báo AI cho khu vực đó và giữ tiếp nhận thủ công.

**Câu hỏi cho đơn vị thí điểm.** Ai có quyền chỉ định và nhận lại đội khi đổi ca? Trường hợp nào cần cập nhật thông báo ngay? Điểm nào bắt buộc đo ngoài hai đầu ống? Sai lệch nào phải yêu cầu mô phỏng lại? Các câu hỏi này không cản xây bản diễn tập.
