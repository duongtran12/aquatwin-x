# AquaTwin-X

**Khi cần dừng một đoạn ống để sửa, khu nào sẽ mất nước, có cách nào giảm gián đoạn và làm sao biết nước đã trở lại?**

AquaTwin-X giúp kỹ sư dự báo tác động trước khi sửa, trưởng ca chọn phương án và đội hiện trường ghi nhận kết quả sau sửa. Mỗi ca có một hồ sơ xuyên suốt từ lúc phát hiện vấn đề đến khi nghiệm thu.

[▶ Xem video hướng dẫn 03:22](docs/demo/AquaTwin-X.mp4) · [Phụ đề tiếng Việt](docs/demo/AquaTwin-X.vi.srt) · [Mở pilot HTTPS](https://aquatwinx.vanhoang.online/) · [Chạy trên máy cá nhân](#chay-local)

[![Sơ đồ L-Town với hai tuyến dùng trong video, p123 và p257](docs/demo/ltown.png)](docs/demo/AquaTwin-X.mp4)

> **Phạm vi bản trình diễn ngày 15/12/2026** · Mạng L-Town, tín hiệu mô phỏng, van giả định và số đo nhập cho bài tập. Pilot dùng tài khoản được mời đến hết 19/12/2026 theo giờ Việt Nam. Ứng dụng hỗ trợ ra quyết định, chưa kết nối điều khiển van ngoài thực địa.

## Xem gì trong video?

Video Full HD có lời thuyết minh tiếng Việt ở tốc độ 1,6×, phụ đề và năm chương. Khi GitHub chỉ hiện thông tin tệp, chọn **Download raw file** để mở bằng trình phát trên máy.

| Mốc | Nội dung | Điều cần quan sát |
|---|---|---|
| 00:00 | Bản đồ và bảo trì p123 | Vì sao cùng một đoạn ống, kết quả thay đổi theo trạng thái các nhánh khác? |
| 00:56 | AI cảnh báo nghi rò | Mô hình đọc dữ liệu nào? Ai xác nhận mã ống? |
| 01:25 | Cô lập và mô phỏng | Vì sao p257 chỉ cần một van trong ca này? Năm nút bị ảnh hưởng ra sao? |
| 01:57 | Giao việc và đo kiểm | Cách nhận phiếu trên điện thoại, đo lại n350 và chốt ca |
| 02:40 | PDF, trợ lý và hạ tầng | Xem biên bản, hỏi lịch sử và theo dõi đường đi của dữ liệu trên EC2 |

Video được dựng từ giao diện chạy trên bản sao cục bộ của mã pilot `770dd28`. Một số bước được phát lại từ các phiên bản đã lưu của cùng ca. Tài khoản và dữ liệu trong video chỉ dùng cho diễn tập. QR xuất hiện trong video trỏ về môi trường ghi hình. Để thử QR, hãy mở PDF của một ca trên chính máy chủ bạn đang đăng nhập.

### Đọc bản đồ trong 30 giây

| Trên màn hình | Cách hiểu |
|---|---|
| **L-Town** | Mạng cấp nước dùng để diễn tập. Hai tình huống trong video cùng dùng một sơ đồ mạng. |
| **Đường `p` và điểm `n`** | `p123` là một ống. `n159` là một nút nối trên mạng. Một nút có thể đại diện cho nhu cầu của cả khu. |
| **Áp lực** (m cột nước) | Cho biết nước tại một điểm có đủ sức đẩy lên cao hay không. Đây là đơn vị đo áp lực, không biểu thị độ sâu đặt ống. |
| **Lưu lượng** (L/s) | Bao nhiêu lít nước đi qua ống mỗi giây. Mũi tên trên bản đồ cho biết hướng chảy tại thời điểm đang xem. |
| **Cô lập** | Chặn mọi đường nước từ nguồn vào đoạn cần sửa, kể cả đường vòng từ đầu bên kia. |
| **WNTR** | Bộ mô phỏng tính xem sau khi đổi trạng thái van, nước đi đâu, áp lực còn bao nhiêu và nhu cầu được đáp ứng tới đâu. |

## 1. Hai tình huống, một quy trình

```mermaid
flowchart TD
    A["Bảo trì theo lịch"] --> B["Kỹ sư chọn đoạn ống và khung giờ"]
    C["Áp lực và lưu lượng"] --> D["AI cảnh báo nghi rò"]
    D --> E{"Kỹ sư đã xác minh?"}
    E -->|Chưa| F["Theo dõi tiếp hoặc ghi nhận báo nhầm"]
    E -->|Có| B
    B --> G["Kiểm tra đường cấp và xác định van cô lập"]
    G --> H["WNTR dự báo theo từng nút và mốc giờ"]
    H --> I{"Trưởng ca duyệt?"}
    I -->|Trả lại kèm lý do| B
    I -->|Duyệt| J["Giao đích danh và nhận phiếu"]
    J --> K["Ghi nhận cô lập, sửa và hoàn trả"]
    K --> L{"Các điểm đo đã đạt?"}
    L -->|Chưa| M["Giao xử lý, ghi lý do và đo lại"]
    M --> L
    L -->|Đạt| N["Nghiệm thu, chốt hồ sơ và lưu PDF"]
```

**Cách xem nhanh nhất** · Đăng nhập, chọn **Minh họa**, sau đó chọn **Giữ nước khi sửa ống** hoặc **Từ cảnh báo đến chốt ca**. Bật **Chế độ trình chiếu** và bấm **Tiếp**. Các mẫu dùng để quan sát. Kỹ sư có thể chọn **Tạo bản thực hành** để thao tác trên bản riêng.

### Bảo trì p123 · Đóng hai đầu đã đủ chưa?

Trên sơ đồ, `p123` là đoạn ống, `n159` là điểm dùng nước cần theo dõi. Van cô lập cho phép ngắt một đường cấp. Nếu nhiều nhánh đang mở, nước có thể đi qua nhiều nhánh cùng lúc. Dòng chảy tự phân bố theo chênh lệch áp lực và đặc tính của mạng.

Mở **Minh họa → Mạng mở sẵn**. Trong cấu hình này, khi tách hai đầu p123, các nhánh còn lại giữ được nước cho n159. Kỹ sư không cần đóng thêm nhánh để ép nước đi theo một đường.

Đổi sang **Giữ nước khi sửa ống**. Vẫn là p123, nhưng p84 và p570 ban đầu đều đóng. Bấm **Cách A → Cấp ngược → So sánh A/B**.

![So sánh trên giao diện thật. A làm n159 mất nước 120 phút. B giữ cấp nước qua p84.](docs/demo/so-sanh-p123.png)

| Cấu hình diễn tập | Kết nối tới đoạn sửa | Kết quả tại n159 |
|---|---|---|
| A · Đóng phía n155 | Đã tách p123 khỏi nguồn | Mất nước 02:00–04:00, tổng cộng 120 phút |
| Thử mở thêm p84, giữ đầu phía n159 mở | Nước có thể quay lại p123 qua n159 | Loại trước khi xếp hạng |
| B · Mở p84 và tách cả hai đầu p123 | Đã tách p123, n159 còn đường cấp khác | 0 phút mất cấp, 47,6 m cột nước tại 02:00 |

**Quyết định của trưởng ca** · Với cùng lịch sửa, B cần ba thao tác thay vì một, đổi lại n159 tránh được hai giờ mất nước. Nếu mạng chỉ có một đường cấp, kết quả có thể cho thấy gián đoạn là không tránh khỏi. Khi đó người phụ trách cân nhắc đổi lịch bảo trì, rà soát điểm ưu tiên và chuẩn bị thông báo.

<details>
<summary>Xem đường vòng ở góc nhìn 3D</summary>

![Hình cắt minh họa đường cấp qua p84 với p123 đã cô lập](docs/demo/duong-vong-3d.png)

Chọn **Cách B → 3D** rồi kéo để xoay. Xanh lá là van mở, đỏ là van đóng. Hình 3D minh họa quan hệ nối ống. Hình dạng và độ sâu chôn ống cần được khảo sát riêng.

</details>

### Rò p257 · Vì sao phải kiểm tra lại sau sửa?

Trong **Từ cảnh báo đến chốt ca**, theo dõi các mốc sau. Giờ trong bảng là thời gian diễn tập, độc lập với thời gian máy chủ lưu phiếu.

| Mốc | Điều xảy ra | Quyết định tiếp theo |
|---|---|---|
| 01:00 | Điểm nghi rò vượt ngưỡng. Kỹ sư được cung cấp kết quả xác minh tuyến n350–n351. | Xác nhận p257, ghi căn cứ và lập phiếu. |
| 01:55 | 747 nút đủ nước, 35 nút chỉ theo dõi. | Đặt mốc trước cô lập làm đối chiếu. |
| 02:00 | Cô lập p257. Phía n350 là nhánh cụt trong mô hình, một van ở đầu còn lại đã tách được nguồn. | Kiểm tra 5 nút mất cấp gồm n1, n347, n348, n349 và n350. |
| 04:00 | Mô phỏng dự báo cấp lại. | Kiểm tra 6 điểm gồm 5 điểm bị ảnh hưởng và đầu ống n351. |
| 04:02 | Số đo diễn tập tại n350 là 12 m, thấp hơn mức yêu cầu 15 m. | Giữ phiếu mở, giao người xử lý và yêu cầu đo lại. |
| 04:05 | n350 đạt 17 m. Cả 6 điểm đã đạt. | Đối chiếu lịch sử và bằng chứng. |
| 04:10 | Trưởng ca ghi nhận hoàn thành. | Khóa nhật ký và tra cứu báo cáo. |

![Ứng dụng hiển thị hai lần đo tại n350 và ngưỡng 15 mét](docs/demo/do-lai-n350.png)

**600 phút-nút** là tổng thời gian mất cấp của từng nút. Trong ví dụ này, 5 nút × 120 phút = 600 phút-nút. Mỗi nút bị gián đoạn hai giờ. Muốn biết bao nhiêu hộ, trường học hay bệnh viện bị ảnh hưởng cần bảng liên kết khách hàng với nút mạng. Ngưỡng 15 m là giả định của bài tập.

## 2. Hướng dẫn theo vai trò

| Người dùng | Vào đâu | Hoàn thành khi nào |
|---|---|---|
| Kỹ sư | **Bản đồ** để xem trạng thái nền. Với ca rò, vào **Cảnh báo → Ca diễn tập → Phát tín hiệu**. Với bảo trì, chọn tuyến và giờ dừng. | Xác minh vị trí, chọn **Xác định van cô lập**, chạy **WNTR**, rà soát phương án và trình duyệt. |
| Trưởng ca | **Việc trong ca → Phương án**. Xem vùng ảnh hưởng, lý do và điểm ưu tiên. | Duyệt hoặc trả kèm lý do. Trong **Giao nhận**, chọn tài khoản, đặt hạn và ghi yêu cầu. Chỉ đổi người trực tiếp khi phiếu chưa được nhận. |
| Hiện trường | **Hộp tin → Phiếu được giao**. Kiểm tra phiên bản rồi chọn nhận phiếu. | Ghi từng thao tác, giờ, ảnh, kết quả sửa, trạng thái hoàn trả và số đo. Chọn đo lại nếu chưa đạt. |
| Trưởng ca nghiệm thu | **Hiện trường** và **Hồ sơ PDF**. | Kiểm tra điểm còn thiếu, yêu cầu đo lại hoặc chọn chốt ca và ghi lý do. |
| Người xem | **Minh họa**, **Bản đồ** và hồ sơ được phép xem. | Theo dõi kết quả và mở bản thông báo được phép. |
| Quản trị pilot | **Quản trị**. | Kiểm tra dịch vụ và mô hình, tạo lời mời, cấp lại mã hoặc thu hồi phiên. |

Phiếu đi qua **Dự thảo → Chờ duyệt → Đã duyệt → Đang thực hiện → Chờ nghiệm thu → Hoàn thành**. Khi có thay đổi từ người khác, tải lại bản mới trước khi ghi tiếp. Nếu van kẹt, ghi nhận ngoại lệ và lập lại phương án. Không đánh dấu hoàn tất chỉ để chuyển bước.

### Dùng trên điện thoại

1. Mở pilot qua HTTPS. Dùng tùy chọn cài ứng dụng hoặc **Thêm vào màn hình chính**, rồi đăng nhập trong cửa sổ vừa cài.
2. Chọn dấu **? → Bật thông báo trên thiết bị**. Nếu trình duyệt từ chối quyền, xem **Hộp tin** trong ứng dụng. Mở tin và nhận việc là hai thao tác riêng.
3. Gắn ảnh vào sự kiện đã lưu. Ứng dụng nhận ảnh JPEG, PNG hoặc WebP tối đa 5 MB, tối đa ba ảnh cho mỗi sự kiện.
4. Nếu mất mạng, kiểm tra nhãn **Chờ gửi**. Gửi lại sau khi kết nối và kiểm tra máy chủ đã ghi nhận. Ảnh lỗi cần thử lại riêng. Đăng xuất trước khi giao máy cho người khác.

### Hỏi về kết quả và lấy tài liệu

- **Trợ lý** · Mở dấu **?**, chọn cách sử dụng, ca đang xem hoặc lịch sử. Thử **Lịch sử diễn tập → Ca mẫu → p257**, hỏi “Kết quả ca này thế nào?”. Đối chiếu 600 phút-nút, 5/6 điểm đạt lần đầu và n350 phải đo lại.
- **Tài liệu** · Mở **Hồ sơ PDF**, chọn loại và phiên bản. Có thể xem, tải hoặc in A4. QR mở đúng bản sau khi kiểm tra quyền. Mã SHA-256 giúp kiểm tra toàn vẹn tệp, chưa thay thế chữ ký số.
- **Phân tích** · CSV chứa chuỗi theo nút và thời gian. XLSX tóm tắt WNTR và số đo. JSON lưu cấu trúc hồ sơ phục vụ đối chiếu.

| Mã | Tài liệu phát sinh | Mục đích |
|---|---|---|
| DX | Phiếu đề xuất phương án | Ghi kết quả so sánh và lý do lựa chọn |
| CV | Phiếu công việc | Giao người, ghi checklist, thao tác và ảnh |
| TB | Thông báo gián đoạn | Dự thảo nội bộ về thời gian và nhóm nút. Chưa phát hành cho cư dân |
| NT | Biên bản nghiệm thu | Kiểm tra ngưỡng và từng lần đo |
| KC | Báo cáo kết thúc ca | Lưu kết quả cuối, ngoại lệ và bằng chứng |

## 3. Bên trong ứng dụng

### Mô hình học từ đâu?

![Luồng phát hiện nghi rò từ 36 kênh, qua 7 mốc và ngưỡng 0,90](docs/demo/canh-bao.png)

Mạng gốc [L-TOWN.inp](simulation/ltown/L-TOWN.inp) thuộc bộ bài toán BattLeDIM. [Bước chuẩn bị](simulation/ltown/prepare.py) kiểm tra mã băm và cấu hình phiên bản chạy 24 giờ. [Bộ sinh dữ liệu](simulation/ltown/dataset.py) dùng WNTR tạo cặp bình thường và có rò trên cùng điều kiện nhu cầu. Các nhóm khác nhau về vị trí, thời điểm, diện tích rò, nhu cầu và nhiễu quan sát.

- **Huấn luyện** · 18 nhóm huấn luyện, 6 nhóm chọn chính sách cảnh báo, 6 nhóm kiểm thử và 1 nhóm demo riêng cho p257. Mô hình Logistic Regression dùng 7 đặc trưng như mức giảm áp cục bộ và độ tăng lưu lượng.
- **Khi chạy** · [Bộ phát lại](backend/app/services/replay.py) đưa từng mốc vào [bộ phát hiện](simulation/ltown/detector.py). Bảy mẫu cách nhau 5 phút bao phủ 30 phút. Chỉ dùng các quan sát đã đến. Với trọng số của video, ngưỡng là 0,90. Đầu ra là cảnh báo nghi rò, mã ống do kỹ sư xác minh.
- **Đánh giá** · Bộ kiểm thử mô phỏng trong video cho kết quả dưới đây. Một sự kiện được phát hiện khi có cảnh báo hợp lệ trong sự kiện. Tỷ lệ bắt được sự kiện khác tỷ lệ phân loại đúng từng mốc.

| Phương pháp | Phát hiện / số sự kiện | Bỏ sót | Báo nhầm |
|---|---:|---:|---:|
| Quy tắc đối chiếu | 5/6 | 1 | 2 |
| Logistic Regression | 5/6 | 1 | 0 |

Trong sáu ca thử, lợi ích quan sát được là **giảm hai lần báo nhầm**. Cỡ mẫu nhỏ và toàn bộ tín hiệu thử đều mô phỏng. Xem [cách chấm](simulation/ltown/train.py) và tệp `data/processed/ltown/evaluation.json` sau khi chuẩn bị dữ liệu.

### Van, thủy lực và xếp hạng

![Ba bước kiểm tra kết nối, tính thủy lực và xếp hạng](docs/demo/quy-trinh.png)

1. **Tìm van bằng đồ thị** · [BFS](simulation/engine/isolation.py) lần theo các nhánh tới van có thể sử dụng, kiểm tra còn đường cấp ngược từ nguồn hay không và loại van thừa. Số van cần thao tác phụ thuộc kết nối, van khả dụng và các nhánh đang mở.
2. **Dự báo bằng WNTR** · [Bộ mô phỏng](simulation/ltown/impact.py) chạy với nhu cầu phụ thuộc áp lực, áp dụng trạng thái van theo lịch và tính lại mỗi 5 phút. Nút có nhu cầu có thể đủ nước, yếu áp, thiếu lưu lượng hoặc mất cấp. Nút không có nhu cầu được theo dõi riêng. Thiếu dữ liệu được ghi nhận là chưa biết.
3. **So sánh** · [Bộ tìm kiếm](simulation/ltown/options.py) thử hết nếu không gian có tối đa 8 cấu hình theo ngân sách mặc định. Với tập lớn hơn, thuật toán di truyền tìm ứng viên trong ngân sách. Mỗi ứng viên cần kiểm tra kết nối và mô phỏng. Thứ tự xếp hạng là phút-nút mất cấp, phút-nút yếu hoặc thiếu, thể tích thất thoát và số thao tác. Cảnh báo bất định hoặc ảnh hưởng điểm ưu tiên có thể loại phương án.
4. **Hiển thị** · [Bản đồ nền](backend/app/services/normal.py) dùng 289 khung từ 00:00 đến 24:00, tính cả mốc cuối. Cache phụ thuộc mô hình, phiên bản WNTR và cấu hình. Chiều dòng theo dấu lưu lượng. Khi không có kết quả hợp lệ, giao diện báo lỗi và chỉ hiện kết nối.

## 4. Hạ tầng pilot

![Web và PWA qua HTTPS đến Nginx, ứng dụng FastAPI chạy trong Docker và SQLite trên EC2](docs/demo/ha-tang.png)

| Thành phần | Trách nhiệm |
|---|---|
| [React và Vite](frontend/src/operations/OperationsApp.jsx) | Hiển thị việc theo vai, bản đồ, minh họa 2D/3D, hồ sơ và trợ lý. [Service worker](deploy/pilot/sw.js) hỗ trợ trang mất mạng và thông báo. |
| [Nginx](deploy/pilot/nginx.conf) | Nhận kết nối HTTPS, phục vụ web tĩnh và chuyển yêu cầu API đến cổng nội bộ. Cổng thực tế thay đổi theo bản phát hành. |
| [Pilot FastAPI](deploy/pilot/pilot.py) | Xác thực thành viên, cookie phiên, quyền truy cập, cập nhật SSE và đăng ký Web Push. Khi SSE gián đoạn, giao diện thăm dò lại. |
| [Docker trên EC2](deploy/pilot/launch.sh) | Giới hạn 0,60 CPU và 640 MiB cho container API. Chạy mô hình đã huấn luyện, WNTR, xử lý ảnh và dựng PDF. MajorMatch dùng container riêng. |
| SQLite và ổ đĩa máy chủ | `members.db` lưu danh tính và phiên. `aquatwin_history.db` lưu ca, sự kiện, khung mô phỏng, ảnh và PDF. `ltown-examples.db` chứa mẫu đọc riêng. |
| [Trợ lý](backend/app/services/assistant.py) | Backend truy vấn dữ liệu theo quyền. [Gemini](backend/app/services/explanation.py) tùy chọn sắp xếp các ý có căn cứ từ ca mẫu công khai khi được bật. Hồ sơ nội bộ xử lý cục bộ. |

Khi lưu phiếu, API kiểm tra quyền, phiên bản và mã kiểm tra rồi lưu sự kiện. [Dịch vụ tài liệu](backend/app/services/documents.py) dựng PDF từ phiên bản tương ứng. Các máy khác nhận tín hiệu làm mới và truy vấn lại theo quyền của từng người.

Pilot dùng chung máy EC2 `t3.small` với MajorMatch. Chưa bật máy tính cá nhân làm bộ xử lý dự phòng, S3 hay SNS thật. Dữ liệu local và EC2 độc lập. Xem [biên bản triển khai](docs/ca-truc/kiem-chung-pl14.md) để biết cách kiểm tra bản chạy, sao lưu và quay lui.

<a id="chay-local"></a>
## 5. Chạy trên máy cá nhân

Dùng Docker Desktop ở chế độ Linux containers và Docker Compose v2. Mở PowerShell tại thư mục chứa [compose.ltown.yml](compose.ltown.yml). Lần đầu cần mạng để tải các Docker image và thư viện.

```powershell
docker compose -p aquatwin-lt15 -f compose.ltown.yml build
docker compose -p aquatwin-lt15 -f compose.ltown.yml up -d --no-build --pull never
docker compose -p aquatwin-lt15 -f compose.ltown.yml ps
```

Khi khởi tạo lần đầu, dịch vụ `setup` chuẩn bị mạng, dữ liệu, mô hình và ca mẫu. Xem tiến độ bằng `docker compose -p aquatwin-lt15 -f compose.ltown.yml logs -f setup`. Khi setup thoát với mã 0 và API cùng web báo healthy, mở [web local](http://127.0.0.1:5191/) và [trạng thái WNTR](http://127.0.0.1:8021/api/health/runtime).

- **Compose local** dùng mã theo vai trong `data/ltown-keys.json` được sinh trên máy. Chọn vai `engineer`, `lead`, `field` hoặc `viewer`. Dùng các hồ sơ trình duyệt riêng để thử nhiều vai. Không đưa tệp mã vào Git hoặc video.
- **Pilot trong video** dùng tài khoản cá nhân, giao việc đích danh, PWA và thông báo thiết bị. Lớp đăng nhập pilot chạy qua `deploy/pilot/pilot.py`. Bản Compose thông thường dùng vai chung và có thể yêu cầu nhập tên.
- **Dừng local** bằng `docker compose -p aquatwin-lt15 -f compose.ltown.yml down`. Giữ thư mục dữ liệu để dùng lại. Xem [hướng dẫn chi tiết](docs/ltown-delivery.md).

## 6. Kiểm chứng và tài liệu

- [Báo cáo pilot PL14](docs/ca-truc/bao-cao-pilot-pl14.md) · [Biên bản kỹ thuật](docs/ca-truc/kiem-chung-pl14.md) · [Mã kiểm thử luồng phiếu](deploy/pilot/verify_release.py)
- [Yêu cầu sản phẩm](tasks/prd-aquatwin-x-pilot.md) · [Kế hoạch theo phiên](tasks/implementation-plan-aquatwin-x-pilot.md)
- [Thí nghiệm GA, nhập mạng và các kịch bản nhiều điểm rò](README-lab.md) · [Lịch sử thay đổi](CHANGELOG.md)

**Trước khi dùng ngoài diễn tập**, cần kiểm chứng sơ đồ và trạng thái van thực, hiệu chỉnh mô hình bằng số đo tại chỗ, liên kết nút với khách hàng và thử nghiệm với đội vận hành. Việc cài PWA, nhận thông báo nền trên thiết bị thật và nghiệm thu người dùng vẫn cần được xác nhận.
