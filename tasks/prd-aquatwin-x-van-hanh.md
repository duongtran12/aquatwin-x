# PRD · AquaTwin-X từ cảnh báo đến xác nhận cấp lại

16/12/2026 · Đề xuất phát triển sau PL14 · [Kế hoạch từng phiên](implementation-plan-aquatwin-x-van-hanh.md) · [19 phát hiện và ảnh kiểm thử](../docs/ca-truc/phan-bien-he-thong-2026-12-16.html#p2) · [PRD pilot](prd-aquatwin-x-pilot.md)

## 1. Quyết định sản phẩm

**Người trực phải trả lời được bốn câu khi mở một việc.** Có căn cứ gì, ai chịu trách nhiệm lúc này, cần làm gì tiếp và bằng chứng nào đủ để kết thúc? Người nhận ca sau phải trả lời được ngay cả khi người làm trước mất liên lạc.

Bản hiện tại có thể mô phỏng tác động và lưu nhiều phiên bản phiếu, nhưng vẫn cho người dùng chọn sai tuyến, điền tên người không nhận được việc và nghiệm thu số đo bất thường. Với cảnh báo toàn mạng, việc tìm ra đoạn rò đang nằm ngoài ứng dụng. Đợt này ưu tiên hai kết quả người dùng đã chọn.

| Mục tiêu | Khi nào coi là đạt |
|---|---|
| Bảo trì trọn ca | Từ một ống đã biết, so các cấu hình khả thi khi có lựa chọn, giải thích người hoặc điểm chịu ảnh hưởng trong phạm vi dữ liệu, duyệt, nhận, làm, đo và chốt có căn cứ. |
| Xử lý một tin nghi rò chưa biết vị trí | Có thể mở việc khi chưa có mã ống, nhận thêm manh mối, giao khảo sát một vùng, trả kết quả tìm không thấy, thu hẹp hoặc mở rộng phạm vi rồi mới xác minh. Truy được từ cảnh báo ban đầu đến kết quả cuối. |
| Mất liên lạc | Trưởng ca có thể thu hồi lượt bàn giao chờ nhận và giao lại, có lý do, lịch sử, kiểm tra việc đã thực hiện và xử lý phản hồi muộn. |
| Khoanh vùng bằng thuật toán | Thử riêng. Chỉ xem xét bật gợi ý khi vượt tiêu chí đã chốt trước thử nghiệm. Luồng điều tra vẫn dùng được khi tính năng tắt. |

**Phạm vi và thứ tự.** Mốc đầu là hai ca diễn tập trên cùng mạng L-Town. Mốc hai xử lý ngoại lệ liên ca, mất mạng và báo cáo. Mốc ba kiểm chứng kỹ thuật và phục hồi dữ liệu. Mốc bốn thử với người dùng và xem xét quan sát song song tại một vùng thật. Các ô dưới đây là yêu cầu chưa nghiệm thu. Mốc kỹ thuật [PL14](../docs/ca-truc/bao-cao-pilot-pl14.md), [CT14](ct14-handoff.md) và [MH16](mh-handoff.md) được theo dõi riêng.

## 2. Hai ca dùng để quyết định có nên phát hành

### A. Dừng p123 theo lịch

Kỹ sư nhận yêu cầu dừng p123 từ 02:00 đến 04:00. Hiển thị trạng thái mạng, thời điểm và nguồn trước khi chọn. Thử cả mạng mở sẵn và cấu hình diễn tập có p84, p570 đóng sẵn. Hai cấu hình có điều kiện đầu khác nhau, không đặt cạnh nhau như hai phương án cùng điều kiện.

- Với mạng mở sẵn, nếu cô lập vẫn đủ cấp tại n159 thì hiển thị kết quả và lý do không cần thay đổi thêm. Một ứng viên khả thi vẫn trình được.
- Trong cấu hình có hai nhánh đóng sẵn, A tách được p123 bằng một thao tác nhưng n159 mất cấp 120 phút. Mở p84 mà nước quay về đoạn sửa thì loại và chỉ đường cấp ngược. B mở p84, tách cả hai đầu p123, tổng ba thao tác, n159 mất cấp 0 phút. Hiển thị chênh lệch ngay tại n159, tác động ngoài điểm này và điểm ưu tiên. Trưởng ca chọn và ghi lý do.
- Sau duyệt, tổ nhận đúng phiên bản, ghi việc thực hiện, kết quả kiểm tra và mốc xác nhận cấp lại. Chỉ phương án được thực hiện mới có số đo đối chiếu. Chênh lệch 120 phút là ước tính giữa hai lần mô phỏng. [Ca đối chiếu](../README.md)

### B. Cảnh báo chưa biết ống

Người thử chỉ thấy chuỗi áp lực, lưu lượng và cảnh báo chung. Ẩn đáp án trong tiêu đề, URL, dữ liệu API cho người thử, gợi ý điền, thứ tự ứng viên, bản đồ, PDF và trợ lý. Giảng viên hoặc người hướng dẫn giữ thẻ dữ kiện riêng. Các bước sau là tình huống giả lập, không gán địa chỉ thật cho L-Town.

1. Khi chưa có địa bàn, kỹ sư nhận việc “Bổ sung vị trí”, đặt mốc kiểm tra lại. Cho phép ghi nguồn độc lập, ví dụ tin báo có vị trí. Không yêu cầu tổ đi tìm trên toàn mạng.
2. Thẻ thứ hai cung cấp mốc gần n350. Kỹ sư đối chiếu sơ đồ, khoanh một phạm vi có nhiều ứng viên, ví dụ p256, p257 và p258, ghi căn cứ và giao một người. Đây là phạm vi do con người chọn trong bài tập. [Các đoạn liên tiếp trong sơ đồ](../simulation/ltown/L-TOWN.inp#L1056)
3. Lượt một kiểm tra một phần phạm vi, trả “Chưa tìm thấy”. Lưu phần đã kiểm tra, phần còn lại và đầu mối kế tiếp. Tin vẫn mở. Lượt hai nhận bằng chứng hiện trường giả lập về đoạn nối n350–n351. Kỹ sư đối chiếu và xác nhận p257. Có nhánh kết thúc có lý do nếu xác định báo nhầm.
4. Tạo một ca sửa có liên kết. Kỹ sư rà giả định rò, lịch dừng và ảnh hưởng trước trình. Ca p257 chuẩn dự báo 5 nút mất nước trong 2 giờ, tương ứng 600 phút-nút. Kiểm tra 6 điểm. Lúc 04:02 n350 đo 12 m dưới ngưỡng **diễn tập** 15 m. Giao xử lý, ghi lại 17 m lúc 04:05. Giữ cả hai lần. Phân biệt giờ dự báo cấp lại 04:00 với giờ xác nhận đạt 04:05.
5. Thử lại có chủ ý chọn sai ống, bàn giao cho người vắng mặt, nhập 170 thay vì 17 và mất kết nối. Mỗi lỗi phải có hành động khắc phục đúng vai ngay trên việc đang mở.

### Luồng chung

```mermaid
flowchart TD
  A[Cảnh báo hoặc tin báo] --> B{Đã đủ căn cứ vị trí?}
  B -->|Chưa có địa bàn| C[Bổ sung thông tin và hẹn lại]
  C --> B
  B -->|Biết khu| D[Giao khảo sát và ghi vùng đã kiểm tra]
  D --> E{Kết quả}
  E -->|Chưa thấy hoặc cần thêm| C
  E -->|Báo nhầm có căn cứ| F[Đóng tin và lưu lý do]
  E -->|Có bằng chứng| G[Kỹ sư xác minh ống]
  B -->|Đã có bằng chứng về ống| G
  G --> H[Chuẩn bị phương án]
  I[Bảo trì đã biết tuyến] --> H
  H --> J[Mô phỏng và rà xung đột]
  J --> K{Trưởng ca duyệt?}
  K -->|Trả lại| H
  K -->|Duyệt| L[Giao đích danh và nhận việc]
  L --> M[Ghi công việc và kiểm tra cấp lại]
  M --> N{Đủ căn cứ từng điểm?}
  N -->|Thiếu| O[Giao xử lý hoặc bổ sung bằng chứng]
  O --> M
  N -->|Đủ| P[Trưởng ca nghiệm thu và chốt]
```

**Tin khẩn** đi theo quy trình khẩn của đơn vị ngay khi phát hiện. Ứng dụng ghi nhận việc đã chuyển, chờ đầu mối xác nhận, theo dõi và liên kết hồ sơ sau đó. Trạng thái WNTR, AI và phê duyệt trên web không cản bước chuyển tin.

## 3. Ai được làm gì

| Vai | Trách nhiệm và quyền | Giới hạn |
|---|---|---|
| Kỹ sư | Nhận tin, xin thêm thông tin, chọn vùng và giao khảo sát trong đội, xác minh hoặc đính chính trước duyệt, chạy mô phỏng và trình | Không tự duyệt. Xác nhận cần nguồn, người và thời điểm. |
| Trưởng ca | Kiểm tra phạm vi, duyệt hoặc trả, giao công việc sửa, thu hồi bàn giao, điều phối ngoại lệ, chốt hoặc trả đo lại | Chỉ trong phạm vi quản lý. Không sửa đè số đo, bỏ qua chứng cứ bắt buộc hay nhận thay người khác. |
| Hiện trường | Xem phần được giao, nhận, ghi khảo sát, sự kiện, ảnh, đo kiểm và bàn giao | Quyền theo lượt giao còn hiệu lực. Người chỉ được giao một điểm chỉ đọc ngữ cảnh cần cho điểm đó. |
| Người xem | Theo dõi mẫu và dữ liệu được chia sẻ | Không ghi hoặc xem chi tiết tin khẩn, ảnh riêng tư mặc định. |
| Quản trị | Tài khoản, đội, phạm vi, thiết bị, cấu hình và khôi phục | Quyền quản trị không mặc nhiên cho phép duyệt ca hay đọc toàn bộ bằng chứng. |

**Một người chịu trách nhiệm cho mỗi đầu việc.** Tổ chức, đội, vai và người là các trường khác nhau. Nếu cơ chế điều phối hiện tại chưa có người trực mặc định, tin chưa nhận hiển thị rõ “Chờ phân công” ở hàng điều phối có hạn và đầu mối giám sát. Khi tách công việc theo điểm, chủ ca sửa vẫn chịu trách nhiệm chung. Không nhân bản phiếu sửa cho từng điểm.

| Đối tượng | Trạng thái và điều kiện chuyển |
|---|---|
| Tin nghi rò | Mới → đang xác minh ↔ cần bổ sung hoặc hẹn lại → đã xác minh và liên kết ca, hoặc đóng có lý do. Tin trùng liên kết tin gốc, giữ nguồn riêng. |
| Lượt khảo sát | Đã giao → đã nhận → đã trả kết quả. Kết quả âm chỉ kết thúc lượt. Cần quyết định riêng để đóng tin. |
| Phiếu sửa | Nháp → chờ duyệt → đã duyệt → đang thực hiện → chờ nghiệm thu → đã chốt. Có trả duyệt, tạm giữ, hoãn, hủy và lập lại theo điều kiện. Giao diện suy ra giai đoạn từ dữ liệu hiện có nếu đủ. |
| Bàn giao | Chờ nhận → đã nhận, từ chối, thu hồi hoặc thay thế. Quá hạn là cờ nhắc. Sau chấp nhận, chuyển người thông qua lượt mới. |
| Đo kiểm | Chưa đo → đạt, thiếu cấp hoặc cần xác minh số đo → bổ sung hoặc đo lại. Chỉ bản hợp lệ mới nhất của đúng điểm và phiên bản quyết định tình trạng. |
| Tin khẩn | Đã chuyển → đã xác nhận tiếp nhận → đang theo dõi → có kết quả hoặc liên kết xử lý → kết thúc có căn cứ. Truy vết riêng trạng thái ca sửa. |

## 4. Câu chuyện người dùng và yêu cầu chức năng

Mỗi hàng có một câu chuyện, một yêu cầu bắt buộc và một phép thử chấp nhận. Tiêu chí chung ở mục 5 áp dụng cho mọi hàng. Liên kết số phát hiện, phiên thực hiện và bằng chứng nằm trong [bảng truy vết](implementation-plan-aquatwin-x-van-hanh.md#truy-vet).

### Tiếp nhận và xác minh

| Câu chuyện | Yêu cầu | Nghiệm thu |
|---|---|---|
| US01 · Kỹ sư cần giữ một tin khi chưa biết ống để khỏi bỏ sót ca | FR01 · Tạo tin từ phát lại, khách hàng hoặc tuần tra. Mặc định “Chưa kết luận”. Lưu nguồn, giờ, người trực, manh mối, hạn, liên kết tin liên quan. Có thể nhận tin thủ công khi model lỗi. | [ ] Thiếu mã ống vẫn lưu và tìm lại được. Thiếu vùng chỉ cho bổ sung, theo dõi hoặc đóng có căn cứ. Hẹn quá hạn hiện đúng người. Gửi lại cùng yêu cầu tạo đúng một tin. |
| US02 · Kỹ sư cần biết giao ai đi kiểm tra ở đâu | FR02 · Chọn phạm vi trên bản đồ hoặc danh sách có tìm kiếm, lưu nguồn, mốc địa bàn, các đoạn liên quan, người, hạn, việc cần trả lời. Phiên bản phạm vi gắn với từng lượt. | [ ] Ba đoạn lân cận cùng xuất hiện. Không tự chọn đoạn rò. Người nhận xem được ranh giới, căn cứ và phần đã kiểm tra trên điện thoại. |
| US03 · Nhân viên cần báo đã kiểm tra tới đâu dù chưa tìm thấy | FR03 · Trả “Chưa tìm thấy”, “Cần thêm thông tin” hoặc “Có dấu hiệu tại đoạn ống”. Ghi phần đã khảo sát, mốc, nhận xét, bằng chứng và người trả. Kỹ sư ra quyết định cuối. | [ ] Chưa tìm thấy thì giữ tin mở, cho giao lượt tiếp theo và xem lịch sử. Báo nhầm cần lý do, có đường mở lại bởi người có quyền khi có tin mới. |
| US04 · Kỹ sư cần xác nhận đúng tuyến và sửa được nhầm lẫn | FR04 · Xem mã, hai đầu, vùng và bằng chứng trước xác nhận. Yêu cầu nguồn xác minh có cấu trúc, thời điểm, người cung cấp và tham chiếu tới lượt khảo sát hoặc biên nhận ngoài app. Đưa tin đã xác minh trực tiếp qua cùng quy tắc. | [ ] Chỉ nhập p123 và “?” bị chặn tại UI lẫn API. Kèm đủ nguồn mà vẫn nhầm thì sửa p123 thành p257 có lý do, giữ liên kết, không nhân hai ca hiệu lực. |
| US05 · Trưởng ca cần biết các con số nào do người lập giả định | FR05 · Gắn nguồn từng thông số rò, đơn vị, giờ và phiên bản mạng. Cho “Chưa biết” ở bước tiếp nhận. Khi cần tính, người lập chọn giả định và xác nhận phạm vi áp dụng. | [ ] Thay ống không tự mang thông số đo của ống cũ sang. Dữ liệu 50%, 0,00035 m² và 01:00 của bài mẫu có nhãn xuyên suốt màn hình, trợ lý và tài liệu. Chặn trình khi thiếu dữ liệu bắt buộc hoặc chưa rà giả định. |
| US06 · Điều phối cần biết đầu mối khẩn đã tiếp nhận chưa | FR06 · Lưu nguồn, giờ, người chuyển, nơi nhận, mã ngoài hoặc căn cứ chuyển, mốc hẹn, xác nhận tiếp nhận và kết quả. Đầu mối ngoài đơn vị không cần tài khoản. Phân quyền chi tiết theo địa bàn và nhiệm vụ. | [ ] “Đã chuyển” vẫn chờ phản hồi. Tổ ngoài phạm vi không đọc được vị trí, ghi chú, ảnh, xuất file hay thông tin qua tìm kiếm và trợ lý. Hệ thống ghi rõ khi tin chỉ được ghi nhận nội bộ. |

### Giao việc và ghi nhận

| Câu chuyện | Yêu cầu | Nghiệm thu |
|---|---|---|
| US07 · Người trực cần phân biệt nhận việc, đổi người và bàn giao | FR07 · Hiện một hành động chính theo trạng thái. Chọn từ danh bạ còn hiệu lực. Nhận thường một lần nhấn, tên và giờ tự ghi. Có từ chối kèm lý do và hạn xử lý. | [ ] Sau khi giao, bên giao thấy “Đang chờ”, bên nhận thấy “Đến lượt tôi”. Mở tin không đổi trách nhiệm. Người thứ ba không nhận hộ. |
| US08 · Trưởng ca cần gỡ việc mắc kẹt khi mất liên lạc | FR08 · Cho thu hồi lượt chờ và giao lại sau khi kiểm tra tiến độ, ghi lý do, giữ nhật ký và nhắc các bên. Khi đã nhận mà mất liên lạc, chuyển việc qua trạng thái tạm giữ, đối chiếu việc đang dở và chứng cứ chưa gửi. | [ ] Tổ 03 không phản hồi, trưởng ca giao lại được. Hai lệnh nhận và thu hồi chạy đồng thời chỉ một lệnh thành công. Lệnh muộn bị từ chối, có đường tải phiên bản mới. |
| US09 · Tổ đo cần giao đúng người xử lý một điểm thiếu áp | FR09 · Mặc định tổ đang thực hiện giữ việc. Tạo việc con gắn điểm, lần đo, người nhận, hạn và trạng thái. Người mới chỉ được quyền cần thiết. Chủ cũ giữ trách nhiệm đến khi có người nhận. | [ ] n347 = 12 m, chọn tổ 03 thì tổ 03 nhận tin, mở đúng việc, nhận và đo lại được. Người ngoài danh bạ bị chặn. Đội cũ thấy kết quả. Chốt vẫn bị chặn khi còn việc chưa giải quyết. |
| US10 · Nhân viên muốn ghi nhanh nhưng phát hiện được số gõ sai | FR10 · Hiện đơn vị và ngưỡng theo điểm. Tách giờ đo, giờ đồng bộ và giờ mô phỏng. Tách ngưỡng đủ cấp với dải đo hợp lý theo thiết bị. Số bất thường hoặc giờ đáng ngờ phải được xác minh. | [ ] Với cấu hình thử ở mục 5, 170 m chưa được tính đạt. Sửa thành 17 m có liên kết lần trước. Hai đội đo đồng thời được giữ cùng giờ nếu có căn cứ. Một máy đo lặp giờ có nhắc đối chiếu. |
| US11 · Nhân viên cần ghi sáu điểm khi mất mạng | FR11 · Tải trước gói việc được phép và danh sách điểm. Cho ghi nhiều số đo, ghi chú, kết quả khảo sát và ảnh chờ trên thiết bị đã chuẩn bị. Hiện đầy đủ giá trị và trạng thái từng mục. | [ ] Tắt mạng, ghi sáu điểm, mở lại trên cùng thiết bị vẫn thấy đủ. Báo rõ nếu chưa tải việc, hết dung lượng hoặc gói hết hạn. Chặn duyệt, đổi chủ và chốt ngoại tuyến. |
| US12 · Đội cần gửi lại từng mục mà không mất hoặc ghi lặp dữ liệu | FR12 · Có mã riêng cho từng ghi nhận, xác nhận máy chủ, gửi theo thứ tự phụ thuộc. Phân biệt dữ liệu cũ, xung đột và thu hồi quyền. Có so sánh và xử lý thủ công. | [ ] Một điểm bị chỉnh từ máy khác, năm điểm độc lập gửi đúng một lần, điểm trùng phải đối chiếu. Nếu lệnh bị thay thế, toàn bộ mục thuộc lệnh cũ cần đối chiếu. Ngắt sau khi máy chủ đã lưu rồi gửi lại không sinh bản thứ hai. |
| US13 · Trưởng ca muốn biết đã đủ căn cứ chốt chưa | FR13 · Liệt kê các lý do chặn theo điểm, hành động xử lý và người phụ trách. Kiểm tra ảnh bắt buộc theo loại việc, trạng thái tải, xác nhận kết thúc của từng tổ và các ngoại lệ. | [ ] Bài n350 giữ 12 và 17 m. Chặn nếu ảnh bắt buộc còn chờ hoặc tổ chưa báo hoàn tất. Cho chốt ca thường đủ dữ liệu khi chính sách không yêu cầu ảnh. Yêu cầu đo lại mở đúng điểm và báo người nhận. |

### Phương án và vòng đời hồ sơ

| Câu chuyện | Yêu cầu | Nghiệm thu |
|---|---|---|
| US14 · Kỹ sư cần biết phương án dựa trên tài sản nào | FR14 · Có danh mục theo phiên bản của một vùng, nguồn, lần đối chiếu, trạng thái van, độ tin cậy, điểm ưu tiên, khu vực và người xác nhận. Khi tải mạng, kiểm tra mã lạ, trùng và thông tin thiếu. | [ ] Đổi trạng thái van hoặc phiên bản mạng làm phương án cũ cần rà lại. Van giả định hoặc trạng thái chưa xác minh được phép diễn tập và bị chặn khi xét dùng thực địa. |
| US15 · Trưởng ca cần biết ai có thể bị ảnh hưởng và cái giá của từng lựa chọn | FR15 · So cùng đầu vào, hiện thời lượng từng nhóm mất cấp, yếu hoặc thiếu, ưu tiên, nước thất thoát, số thao tác, lý do loại. Ghi số ứng viên đã thử và giới hạn tìm kiếm. | [ ] Tái hiện đúng hai cấu hình p123. Danh mục có điểm ưu tiên tự gắn theo mạng. Thiếu liên kết thì hiển thị số nút chưa đối chiếu. Đếm đấu nối đã kiểm chứng theo ID duy nhất, không suy ra số người. |
| US16 · Điều phối cần ngăn hai đội dùng chung một tuyến dự phòng | FR16 · Kiểm tra lịch theo mạng, múi giờ, tuyến, van, đường cấp thay thế, vùng có thể bị ảnh hưởng và nguồn lực đã đặt. Cảnh báo ở nháp, kiểm tra lại khi duyệt, nhận, bắt đầu, gia hạn hoặc đổi lịch. | [ ] Hai nháp khác mã trùng lịch có cảnh báo và đường mở bản liên quan theo quyền. Hai lần duyệt xung đột đồng thời tối đa một lịch có hiệu lực. Ca qua nửa đêm được kiểm tra đúng ngày. |
| US17 · Trưởng ca cần hoãn, hủy hoặc sửa lịch có kiểm soát | FR17 · Có lý do, căn cứ, lịch mới nếu có. Xác nhận tình trạng thi công, vô hiệu lệnh cũ, cập nhật lịch và thông báo người liên quan. Sau khi đã thao tác chuyển sang đối chiếu, lập lại và duyệt lại. | [ ] Hoãn trước thi công giải phóng lịch đúng thời điểm, QR cũ còn tra cứu nhưng hiển thị hết hiệu lực. Nếu đã thao tác hay chưa biết trạng thái, không hủy trực tiếp hoặc tự giải phóng tài sản. |
| US18 · Người nghiệm thu cần sửa sai sau chốt mà vẫn truy nguyên được | FR18 · Đề nghị đính chính có căn cứ, người duyệt độc lập, phiên bản thay thế và liên kết hai chiều. Nếu thay đổi kết luận cấp lại, mở việc kiểm tra liên kết và đánh dấu kết quả cần xem lại. | [ ] PDF gốc giữ cùng SHA-256. Tra qua QR thấy lịch sử theo quyền. Bản tổng hợp chỉ tính một ca, nhận biết số đo bị đính chính và việc phải kiểm tra lại. |
| US19 · Người tiếp ca cần hiểu độ lệch giữa dự báo và thực hiện | FR19 · Phân biệt giờ dự báo, giờ ghi nhận, giờ xác nhận đạt, ngày cập nhật và ngày chốt. Nêu mẫu số, điểm chưa đo, lần đo lại, phạm vi thiếu dữ liệu và nguồn. | [ ] p257 hiện 600 phút-nút dự báo, 5/6 đạt lần đầu, n350 đạt lúc 04:05. PDF, XLSX, CSV, JSON, giao diện và câu trả lời có cùng nguồn, quyền và phiên bản. |

### Kiểm chứng và duy trì

| Câu chuyện | Yêu cầu | Nghiệm thu |
|---|---|---|
| US20 · Kỹ sư muốn biết có thể tin tín hiệu đến đâu | FR20 · Công bố đánh giá theo sự kiện và theo mẫu, khoảng quan sát, độ trễ, báo nhầm, bỏ sót, chất lượng tín hiệu, dữ liệu và phiên bản. Khi tín hiệu thiếu, trạng thái là chưa đủ dữ liệu. | [ ] Phân biệt 5/6 sự kiện với 30/88 mốc dương được phát hiện trong lần thử cũ. Điểm giảm không tự đóng tin. Tắt model vẫn nhận tin và bảo trì được. |
| US21 · Người điều phối muốn thử gợi ý vùng có kiểm chứng | FR21 · Đánh giá ngoại tuyến theo mục 6. Chỉ gợi ý khi có đủ bằng chứng và tính năng được bật riêng cho mạng đã kiểm chứng. Hiển thị vùng, lý do và vùng còn bỏ ngỏ. | [ ] Chưa đủ điều kiện thì không tự tô vùng, không thay người nhận hoặc kết luận. Tắt gợi ý vẫn hoàn thành ca B. Mỗi đề xuất bị sửa đều lưu lý do. |
| US22 · Người trực cần biết trạng thái khi nhiều người cùng tính | FR22 · Danh sách lọc theo quyền trước phân trang. Hiện đang tính, bận, thử lại hoặc đã có kết quả. Gộp yêu cầu trùng và loại kết quả cũ. | [ ] Có số đo tải 1×, 5×, 10×. Gửi cùng yêu cầu hai lần chỉ tạo một kết quả hiệu lực. Khi bận vẫn chuyển tin khẩn được. |
| US23 · Người vận hành dự phòng cần khôi phục dịch vụ độc lập | FR23 · Lưu bản sao nhất quán của dữ liệu nghiệp vụ, danh tính, cấu hình, mô hình và phiên bản ứng dụng. Có hướng dẫn phục hồi, điều kiện dừng và người thay thế. | [ ] Người thứ hai khôi phục tách biệt, mở đúng hồ sơ, kiểm quyền, kiểm ảnh và PDF, ghi thời gian cùng mốc dữ liệu mất tối đa. Bản sao lỗi bị từ chối. |

## 5. Quy tắc dùng chung và trải nghiệm

### Điều kiện quyết định

- **Chưa xác định được nơi kiểm tra.** Lần đầu thiếu địa bàn thì lưu tin, người phụ trách, nguồn cần hỏi và hạn phản hồi. Đến hạn vẫn chưa có căn cứ thì đưa vào danh sách trưởng ca cần quyết định. Chỉ hẹn lại khi ghi rõ manh mối cần kiểm tra và người theo dõi. Không tự báo nhầm, không giao cả mạng và không tạo ca sửa để xóa việc quá hạn.
- **Đổi vị trí.** Trước duyệt, kỹ sư đính chính ngay trên hồ sơ, ghi lý do, thu hồi yêu cầu duyệt cũ, hủy hiệu lực mô phỏng phụ thuộc và tạo phiên bản tiếp theo. Sau duyệt, trưởng ca tạm giữ, xác nhận tình trạng tại chỗ rồi mới quyết định đổi lịch hoặc lập lại. Sau chốt áp dụng FR18. Hồ sơ cũ thiếu căn cứ vào danh sách rà soát, không tự sinh bằng chứng.
- **Thời gian và số đo.** Thời gian thực lưu kèm múi giờ, hiển thị UTC+7, mốc diễn tập có ngày tương đối riêng. Mặc định giờ đo theo lúc ghi hoặc đồng hồ diễn tập, cho nhập giờ thực hiện trước đó có căn cứ. Kiểm tra thứ tự nghiệp vụ kể cả gửi muộn. Bộ kiểm thử đặt ngưỡng đủ cấp 15 m và giới hạn cần xác minh trên 100 m **chỉ cho điểm thử**. Cần cả xác nhận có nước, giá trị đạt, thiết bị và dữ liệu hợp lệ. 170 m bị giữ để đo lại hoặc rà căn cứ theo chính sách được duyệt. Ngưỡng thực tế do đơn vị cung cấp theo điểm, loại thiết bị và phiên bản. Thiếu cấu hình thì chưa được dùng để nghiệm thu thật.
- **Chốt ca.** Máy chủ đọc lại bản duyệt, quyền người chốt, lượt nhận, trạng thái khôi phục, tất cả điểm bắt buộc, giá trị cần xác minh, lần trả đo lại, việc con, bàn giao, gia hạn, rà soát thông báo và chứng cứ trong cùng giao dịch. Mỗi tổ đang giữ việc phải xác nhận trực tuyến đã gửi đủ. Máy chủ không thể biết mọi bản nháp trên thiết bị mất mạng. Khi mất thiết bị, trưởng ca lập biên bản đối chiếu và yêu cầu thu thập lại bằng chứng thiếu. Báo hoàn tất của tổ gắn vào lần lưu cuối nếu đủ, không mặc nhiên suy từ số ô đã nhập.
- **Lịch.** Dùng khoảng [bắt đầu, kết thúc), cộng khoảng chuẩn bị do đơn vị cấu hình nếu có. Chặn trùng tài sản và điều kiện cấp vòng bị phá vỡ. Cùng vùng nhưng chưa rõ phụ thuộc thì yêu cầu đánh giá trước duyệt. Gia hạn khi đã thi công phải ghi nhận được thực tế, báo cho ca xung đột và tạm giữ ca chưa bắt đầu. Không xóa sự kiện đã xảy ra.
- **Phạm vi dữ liệu.** Tách diễn tập khỏi quan sát thực tế. Chỉ dùng danh tính cá nhân trong thử quyền. Bộ mã dùng chung ở Compose phục vụ diễn tập. Tin thiếu vùng mặc định chỉ người lập và điều phối có thẩm quyền được xem. Mọi đường đọc lại, kể cả QR, ảnh, tìm kiếm, thống kê, trợ lý và xuất file, dùng quyền hiện tại. Tin thông báo chỉ mang nội dung tối thiểu. Hồ sơ nội bộ xử lý cục bộ.
- **Dữ liệu ngoại tuyến.** Chỉ chuẩn bị trên thiết bị được phép. Phân vùng dữ liệu theo người, tổ chức, mạng, phiếu và lượt giao. Gói có hạn, hiển thị lần đồng bộ cuối. Khóa dữ liệu khi hết hạn hoặc đăng xuất, yêu cầu đăng nhập lại đúng người trước đồng bộ. Cảnh báo trước khi bỏ bản chưa gửi. Dữ liệu bị thu hồi quyền đi vào quy trình đối chiếu có kiểm soát. Nêu rõ giới hạn thu hồi tức thời khi mất kết nối.

### Các màn hình cần thay đổi

| Điểm mở | Thông tin ưu tiên | Hành động chính |
|---|---|---|
| Việc trong ca | Mã, vùng hoặc “Chưa rõ địa bàn”, ai giữ việc, mốc hẹn, lý do bị chặn, lần đồng bộ | Mở đúng việc. Tách “Tôi cần làm”, “Tôi đang chờ” và “Đã kết thúc”. |
| Cảnh báo và bản đồ | Nguồn, độ mới, số đo thực có, phạm vi đã kiểm tra, dữ kiện còn thiếu. Phân biệt vùng cần khảo sát với vùng mất cấp do mô phỏng bằng nhãn và ký hiệu. | Bổ sung vị trí, giao khảo sát, yêu cầu kiểm tra lại hoặc xác minh khi có căn cứ. |
| Phương án | Trước và sau, nguồn dữ liệu, điểm bị ảnh hưởng lâu nhất, ưu tiên, xung đột, chênh lệch và lý do loại | Trình phương án hoặc đổi đầu vào. Cho xem cách tính khi cần. |
| PWA hiện trường | Mã tài sản, hai đầu tuyến, bản duyệt, việc kế, điểm còn thiếu, trạng thái đồng bộ từng mục | Nhận việc, ghi nhanh, thấy giá trị trước khi gửi, tự chuyển sang điểm còn thiếu. Đặt “Báo ngoại lệ” trong tầm nhìn. |
| Nghiệm thu và hồ sơ | Từng lý do chặn kèm nút mở đúng điểm, người đang giữ việc và lần đo mới nhất | Trả đo lại, bổ sung, chốt hoặc đính chính. PDF là kết quả từ hồ sơ. |

**Tiêu chí chung cho tất cả câu chuyện.** Mọi thay đổi phải vượt kiểm thử phạm vi, kiểm tra kiểu và lint nếu dự án có cấu hình, cùng bản build liên quan. Với mỗi giao diện, kiểm tra trong trình duyệt bằng Playwright trên 390×844 và 1440×900, tiếng Việt mặc định và tiếng Anh, thao tác bàn phím, lỗi ngay cạnh trường, trạng thái trống, chậm và mất mạng. Không dựa riêng vào màu, không làm mất dữ liệu đang nhập khi có thông báo làm mới. Các lần ghi lại cùng yêu cầu trả cùng kết quả khi còn quyền. Từ chối sửa cũ kèm cách xử lý.

## 6. Đo kết quả và quyết định bật tính năng

| Chỉ số | Đường cơ sở | Điều kiện đề xuất |
|---|---|---|
| Công nhập thường | Nhận việc 2 hành động. 6 điểm đạt khoảng 24 hành động, ngoại suy từ 1 điểm | Nhận một nút. Tối đa 18 hành động cho 6 điểm đạt khi giữ giờ gợi ý, ngoài xác nhận gửi đủ nếu tách riêng. Đo thực tế cả sáu, tách bước sửa giờ, ảnh và ngoại lệ. |
| Bàn giao và dữ liệu | Đã tái hiện sai người, chờ vô hạn, nhập 170 m vẫn chốt, nháp thứ hai bị chặn | Không chốt sai, không ghi trùng, không mất số đo, không đọc sai phạm vi trong bộ thử. Mọi việc bị chặn có người hoặc hàng điều phối chịu trách nhiệm. |
| Người mới và ba vai | CT14, MH16 còn chờ | Ít nhất 4/5 người mới hoàn thành cả A và B độc lập, chỉ đúng người và bước kế tiếp trong 15 giây theo mốc CT14. Một lượt ba người qua bàn giao và đo lại. Giữ bài giải thích MH16, ≥4/5 trả lời đúng ≥3/4 câu. Mục tiêu giảm 20% trung vị thao tác chủ động phần tương đương. Thiếu số nền thì chưa kết luận. |
| Đồng bộ và tải | Hàng việc SQLite trong RAM 100/500/1.000 hồ sơ khoảng 5,2/25,0/46,9 ms trong báo cáo | Ghi riêng p95 (mốc mà 95% lượt không vượt quá) từ lúc ghi đến lúc máy khác thấy thay đổi, mục tiêu ≤5 giây khi trực tuyến. Mục tiêu tạm cho danh sách 10 việc p95 ≤1 giây tại 1.000 hồ sơ với 5 phiên trên môi trường tương đương. Công bố cả lỗi và tải máy. |
| Khôi phục | Có kiểm tra bản sao, chưa diễn tập mất máy | Đo thời gian khôi phục và khoảng dữ liệu mất được. Chỉ qua mốc vận hành khi có ngưỡng do đơn vị duyệt và kết quả đạt. |

### Đánh giá riêng việc phát hiện và khoanh vùng rò

**Phát hiện.** Giữ mô hình Logistic Regression làm mốc. Đối chiếu quy tắc đơn giản trên cùng chuỗi, cùng cách gộp cảnh báo. Báo số sự kiện phát hiện, bỏ sót, báo nhầm trên tổng giờ bình thường, độ trễ và tỷ lệ theo mốc. Tách tăng nhu cầu, mất kênh, rò nhỏ và thay đổi chế độ. Số liệu 5/6 sự kiện và 30/88 mốc thuộc lần thử mô phỏng được ghi trong báo cáo, không dùng làm ngưỡng phát hành.

**Khoanh vùng.** Thử giả thuyết giữ biến động riêng từng cảm biến, đối chiếu với trạng thái bình thường và các kịch bản WNTR, xếp hạng vùng có kiểu biến động tương tự. Định nghĩa vùng theo sơ đồ trước khi nhìn kết quả. Cùng ngân sách chiều dài ống cần tìm, so với quy tắc vùng gần điểm giảm áp lớn nhất và cách chọn thủ công có cùng dữ kiện. Không đưa mã ống thật, nhãn, dữ kiện thu thập sau thời điểm gợi ý hay chuỗi bình thường ghép cặp chỉ có trong bài thử vào đầu vào dự đoán.

**Cách đo công khảo sát.** Chia các ca chưa lộ đáp án có độ khó tương đương cho hai nhóm, đổi lượt có và không có gợi ý. Mỗi người chỉ thấy mỗi ca một lần. Ghi thời gian chọn phạm vi, chiều dài ống đã rà đến khi xác định đúng, số lượt và số ca chưa tìm thấy khi hết ngân sách. Giữ cả ca thất bại trong bảng kết quả. Chỉ công nhận tiết kiệm khi trung vị chiều dài phải rà giảm ở cùng giới hạn tìm kiếm, tỷ lệ tìm đúng không giảm và thời gian lựa chọn không tăng. Kết luận trên sơ đồ chỉ phản ánh công rà soát mô phỏng.

**Điều kiện thử bật trên L-Town, đề xuất để đăng ký trước khi chấm.** Tập thử mới tối thiểu 50 sự kiện độc lập, ít nhất 5 vùng có đại diện, tách theo ống và nhóm nhu cầu, giữ p257 làm ca minh họa. Tối đa hai vùng, tổng chiều dài ≤30% mạng cho mỗi lần đưa gợi ý. Tỷ lệ có ống thật trong phạm vi đề xuất ≥80% trên toàn bộ sự kiện thử và cao hơn quy tắc đối chiếu ít nhất 10 điểm phần trăm ở cùng ngân sách. Tính cả lượt không gợi ý hoặc không phát hiện là chưa tìm được. Báo thêm kết quả riêng sau cảnh báo, tỷ lệ từ chối, số liệu từng vùng, chi phí tính và khoảng bất định. Nếu thiếu dữ liệu, sai vùng có hệ thống, không hơn quy tắc hoặc không chứng minh được tiết kiệm công tìm kiếm so với thủ công, giữ tắt. Việc bật tại địa bàn thật đòi hỏi kiểm định riêng và chấp thuận của đơn vị.

## 7. Phạm vi loại trừ và quyết định cần đơn vị tiếp nhận

Ngoài phạm vi đợt này gồm điều khiển thiết bị thật, phát tự động thông báo cư dân, hứa xác định chính xác ống rò bằng AI, tự phê duyệt, thêm dịch vụ trả phí, mở rộng 3D hoặc chatbot vì mục đích trình diễn. Vẫn cập nhật lời giải thích và tài liệu theo các trạng thái mới. Địa chỉ, áp lực hợp lệ, hạn phản hồi và danh sách cơ sở ưu tiên dùng dữ liệu diễn tập có nhãn tới khi có hồ sơ thật.

| Đầu mối | Cần quyết định trước thí điểm | Khi còn thiếu |
|---|---|---|
| Trưởng vận hành | Địa bàn, người chịu trách nhiệm, hạn tiếp nhận, quyền với tin khẩn, cách bàn giao khi mất liên lạc | Chỉ diễn tập, ghi rõ chính sách thử. |
| Đội tài sản và kỹ sư | Sơ đồ đã kiểm tra, trạng thái, điểm ưu tiên, liên kết vùng, thời hạn hợp lệ, thiết bị và tiêu chí đo lại | Chặn sử dụng như lệnh thật. Hiển thị thiếu căn cứ. |
| Hiện trường | Tình huống phải có ảnh, thiết bị cho phép lưu, thời gian mất sóng và quy tắc báo hoàn tất | Gói ngoại tuyến chỉ chứa dữ liệu thử. |
| Phụ trách dữ liệu và quản trị | Thời hạn giữ, nơi sao lưu độc lập, mức mất dữ liệu và thời gian phục hồi, người thay thế | Chưa qua nghiệm thu vận hành. |
| Phụ trách đánh giá | Mức báo nhầm, bỏ sót, độ trễ và công khảo sát chấp nhận được | AI tắt ở địa bàn mới. Dùng tin báo và xác minh thủ công. |

**Định nghĩa hoàn thành.** Báo cáo riêng mức hoàn thành chức năng, thử nghiệm có người thật, kết quả thuật toán và điều kiện quan sát ngoài thực địa. Một tính năng thử nghiệm được phép kết thúc với kết luận “giữ tắt” có bằng chứng. Chưa có dữ liệu hoặc người thử thì ghi chờ xác minh. [Điều kiện thí điểm đã thống nhất](prd-aquatwin-x-ca-truc.md#11-ranh-giới-và-điều-kiện-thí-điểm)
