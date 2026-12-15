# AquaTwin-X · Tài liệu thí nghiệm và các mốc trước pilot

> [Về README của bản L-Town](README.md). Phần dưới lưu hướng dẫn cũ cho các thí nghiệm, mạng demo, nhập INP, GA, nhiều điểm rò và Docker. Các cổng, ngân sách tìm kiếm và cách đăng nhập của từng cấu hình có thể khác bản pilot.

**Diễn tập L-Town · LT01–LT09** — Xem [cách khởi động và trình diễn](tasks/lt09-handoff.md). Trên Windows có Docker Desktop và Node 22+, chạy `./scripts/start-ltown.ps1` từ gốc dự án, mở [bảng vận hành](http://127.0.0.1:5181/). Mục Công cụ mở các thí nghiệm, GA, nhập mạng và lịch sử cũ. Trên bản cài sạch, chạy bước chuẩn bị L-Town trước khi dùng giao diện mới.

[![AquaTwin-X CI](https://github.com/duongtran12/aquatwin-x/actions/workflows/ci.yml/badge.svg)](https://github.com/duongtran12/aquatwin-x/actions/workflows/ci.yml)

Phiên bản sản phẩm hoàn chỉnh: **1.0.0**. Xem các mốc đã hoàn thành trong [CHANGELOG.md](CHANGELOG.md).

Tài liệu bàn giao gồm [kiến trúc](docs/architecture.md), [kịch bản demo](docs/demo_guide.md) và [checklist nghiệm thu](docs/release_checklist.md).

AquaTwin-X là hệ thống Digital Twin tích hợp thuật toán tối ưu để mô phỏng sự cố và hỗ trợ lựa chọn phương án phục hồi mạng lưới cấp nước.

## Mục tiêu sản phẩm

- Đọc và trực quan hóa mạng cấp nước từ file EPANET INP.
- Mô phỏng rò rỉ hoặc hỏng đường ống bằng WNTR.
- Phân tích áp suất, lưu lượng, mức độ phục vụ và phạm vi ảnh hưởng.
- Tìm kiếm phương án đóng hoặc mở van bằng thuật toán tối ưu.
- So sánh trạng thái bình thường, sau sự cố và sau phục hồi.

## Công nghệ

- Backend: Python, FastAPI, WNTR, NumPy, Pandas và NetworkX.
- Optimization: baseline, exhaustive search trên không gian nhỏ và Genetic Algorithm.
- Frontend: React, Vite, Cytoscape.js và Recharts.
- Data: EPANET INP, benchmark water networks và các kịch bản do simulator tạo.

## Cấu trúc dự án

```text
aquatwin-x/
├── backend/       FastAPI và lớp điều phối nghiệp vụ
├── frontend/      Dashboard React
├── simulation/    Digital Twin, mạng và kịch bản
├── optimization/  Hàm mục tiêu và thuật toán tìm kiếm
├── data/          Dữ liệu benchmark và dữ liệu đã xử lý
└── docs/          Phân tích, thiết kế và báo cáo
```

## Chạy backend

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload
```

Kiểm tra API tại `http://localhost:8000/api/health` và tài liệu Swagger tại `http://localhost:8000/docs`.

## Chạy mô phỏng đầu tiên

Từ thư mục gốc của dự án, kiểm tra metadata mạng demo.

```bash
python -m simulation.cli inspect
```

Sau khi cài WNTR, chạy mô phỏng PDD trong trạng thái bình thường.

```bash
python -m simulation.cli baseline
```

Kết quả JSON được tạo tại `simulation/outputs/baseline.json`.

Kiểm tra phương án đóng van và chạy phục hồi thủ công.

```bash
python -m simulation.cli topology
python -m simulation.cli recovery
```

Kết quả phục hồi được tạo tại `simulation/outputs/recovery.json`.

Tìm phương án tốt nhất bằng cách đánh giá toàn bộ tổ hợp có tối đa hai thao tác.

```bash
python -m optimization.cli exhaustive
```

Kết quả xếp hạng được tạo tại `optimization/outputs/exhaustive.json`.

Chạy Genetic Algorithm và so sánh với exhaustive search.

```bash
python -m optimization.cli ga
python -m optimization.cli compare
```

Trên web, chạy **mô phỏng sự cố** rồi chọn **Tìm phương án tối ưu** ở bước 4. Bước 5 hiển thị tối đa năm phương án hợp lệ, đối chiếu với cô lập cơ bản bằng hai van và giải thích điểm xếp hạng. Mỗi dòng ghi số van, lúc đóng/mở, nước mất, áp suất thấp nhất, mức phục vụ và các nút bị ảnh hưởng. GA giới hạn 120 lượt mô phỏng ứng viên duy nhất; nếu chạm giới hạn, web đánh dấu rõ rằng kết quả chưa chắc là tối ưu toàn cục. Xem chi tiết công thức điểm và ràng buộc tại [optimization/README.md](optimization/README.md).

## Chạy frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173`.

### Kịch bản nhiều điểm rò (M5.1)

Trong bước **Tạo sự cố**, có thể thêm, sửa hoặc xóa tối đa năm điểm rò. Mỗi điểm có mã, ống, vị trí theo phần trăm chiều dài ống, diện tích lỗ, thời điểm bắt đầu và thời điểm sửa xong. Các điểm có thể nằm trên cùng ống hoặc trên các ống khác nhau. API nhận danh sách `leaks`; file kịch bản cũ với `pipe_id`, `leak_area`, `start_time`, `end_time` vẫn đọc được.

```json
{
  "leaks": [
    {"leak_id": "L1", "pipe_id": "P3", "position_percent": 25, "area": 0.0002, "start_time": 7200, "repair_time": 43200},
    {"leak_id": "L2", "pipe_id": "P4", "position_percent": 70, "area": 0.0003, "start_time": 10800, "repair_time": 46800}
  ],
  "duration_seconds": 86400,
  "time_step_seconds": 3600,
  "detection_time": 10800,
  "closure_time": 14400
}
```

### Mô phỏng thủy lực đa rò (M5.2)

Ở chế độ `real`, màn hình **Xem tác động** mô phỏng tối đa năm điểm rò trong cùng một mạng WNTR. Với nhiều lỗ trên cùng ống, hệ thống tách ống tuần tự theo vị trí trên ống gốc; mỗi nút rò bên trong ống có ID ổn định theo `leak_id`. Vị trí 0% hoặc 100% dùng nút đầu hoặc cuối ống có sẵn. Hai lỗ cùng một nút đầu/cuối hiện được báo lỗi rõ ràng.

Kết quả API có `leak_node_ids`, `leak_points`, danh sách `time_steps[].leaks` và `summary.leaks`. Mỗi bước trả lưu lượng (m³/s), thể tích thất thoát trong khoảng từ bước hiện tại đến bước kế tiếp (m³), và thể tích cộng dồn **đến đầu bước hiện tại** cho từng lỗ và toàn mạng. Bước cuối có khoảng thời gian bằng 0 và số cộng dồn bằng tổng cả kịch bản. Thanh thời gian và bảng dưới bản đồ cho phép xem các giá trị này. Các mốc phát hiện và đóng van vẫn chung cho toàn kịch bản. Chế độ `demo` chỉ hỗ trợ một lỗ nằm từ 5% đến 95%.

### Bản đồ và diễn biến từng điểm rò (M5.3)

Trước khi chạy, bản đồ xem trước các dấu rò theo ống và vị trí đã nhập. Sau khi chạy, bản đồ dùng nút rò thực từ WNTR; màu dấu thể hiện chưa rò, đang rò chưa phát hiện, đang rò đã phát hiện, hoặc đã sửa tại thời điểm đang xem. Bấm dấu rò hoặc hàng tương ứng trên timeline để xem ống, vị trí, thời điểm, lưu lượng, thể tích mất trong bước, thể tích cộng dồn và tổng cả kịch bản. Timeline dùng thời điểm bắt đầu và sửa riêng của mỗi lỗ. Mốc phát hiện là **mốc chung của kịch bản**: lỗ bắt đầu sau mốc này không tự động được coi là đã phát hiện, vì chưa có dữ liệu phát hiện riêng cho từng lỗ.

### Phục hồi và GA đa sự cố (M5.4)

Ở chế độ WNTR `real`, phục hồi thủ công, tìm kiếm vét cạn và GA đều nhận kịch bản nhiều điểm rò. Van cuối mỗi ống sự cố được ánh xạ vào đoạn cuối thực sau khi tách ống nhiều lần. Van đóng tại mốc chung `closure_time`; van của ống có rò mở lại sau điểm rò được sửa cuối cùng trên **ống đó**. Baseline cô lập lấy hai van đầu/cuối của mỗi ống sự cố khác nhau, nên nhiều lỗ trên cùng một ống không nhân đôi thao tác. Nếu baseline vượt `max_actions`, nó vẫn được mô phỏng riêng để so sánh.

Điểm GA sử dụng tổng thất thoát của tất cả lỗ, mức phục vụ thấp nhất, số nút thiếu áp cao nhất và tập nút bị ảnh hưởng trong toàn kịch bản. Kết quả có `applied_actions` với đoạn ống thực và giờ mở lại từng van; bản đồ phục hồi và bảng xếp hạng dùng thông tin này. Rò tại nút đầu/cuối là rò ở nút chung của mạng: đóng van trên một ống có thể không cô lập được nút đó; hãy kiểm tra lưu lượng và áp suất trong kết quả trước khi dùng phương án.

### Kiểm chứng tích hợp đa sự cố (M5.5)

Chạy bộ kiểm chứng bằng WNTR real sau khi build backend:

```powershell
docker compose build backend
docker compose run --rm --no-deps backend python -m experiments.verify_multi_leak
docker compose run --rm --no-deps backend python -m pytest -q
```

Bộ kiểm chứng chạy bốn trường hợp: một lỗ theo định dạng cũ, hai lỗ trên cùng ống, hai lỗ ở hai ống khác nhau, và ba lỗ có giờ bắt đầu/sửa khác nhau. Mỗi trường hợp chạy mô phỏng sự cố, cô lập van cơ bản và GA cố định seed 7 (4 cá thể, 1 thế hệ, tối đa 2 thao tác). Nó kiểm tra lưới thời gian, thời điểm lỗ hoạt động, cân bằng lưu lượng/thể tích từng lỗ và toàn mạng, trạng thái trước lúc đóng van, số van không trùng, giới hạn thao tác và ngoại lệ mô phỏng trong các phương án GA; in thời gian từng công đoạn ra JSON. Xem [biên bản kiểm chứng](docs/M5_5_verification.md) để đối chiếu kết quả mẫu.

WNTR trả mã lỗi hoặc thiếu bước cuối sẽ làm yêu cầu dừng với HTTP 422 và nêu giai đoạn lỗi. Chế độ `auto` không thay một mô phỏng không hội tụ bằng kết quả demo. File INP nhập vào cũng bị từ chối nếu WNTR chạy thử không hoàn chỉnh.

## Chạy sản phẩm bằng Docker

Docker là môi trường khuyến nghị trên Windows khi Application Control chặn native dependency của WNTR. Docker Compose chạy backend trong Linux với `AQUATWIN_RUNTIME_MODE=real`, đồng thời đóng gói frontend bằng Nginx.

```powershell
docker compose up --build -d
```

Lệnh này build và khởi động cả backend FastAPI/WNTR lẫn frontend Nginx. Kiểm tra trạng thái:

```powershell
docker compose ps
```

Sau khi hai service healthy:

- Dashboard: `http://localhost:5173`
- FastAPI: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`

Kiểm tra backend đang thực sự dùng WNTR:

```powershell
Invoke-RestMethod http://localhost:8000/api/health/runtime
Invoke-RestMethod http://localhost:8000/api/networks/aquatwin_demo
```

Trường `runtime.effective_mode` phải là `real`, `wntr_available` phải là `true` và `synthetic_data` phải là `false` trước khi chạy thực nghiệm cho báo cáo. Chế độ `demo` chỉ tạo dữ liệu tổng hợp để trình diễn giao diện.

Trong **Scenario builder**, nhập tổng thời lượng và bước thời gian, rồi đặt các mốc theo thứ tự: bắt đầu rò ≤ phát hiện ≤ đóng van < sửa xong ≤ kết thúc mô phỏng. Các mốc phải trùng lưới bước thời gian. Kết quả hiển thị mức phục vụ thấp nhất và thể tích thất thoát ở từng giai đoạn; thể tích được cộng từ lưu lượng tại đầu mỗi khoảng thời gian. Van trong phương án phục hồi chỉ đổi trạng thái tại giờ đóng van và được trả về trạng thái ban đầu khi sửa xong. Trước khi đóng van, phương án phục hồi phải có cùng trạng thái thủy lực với sự cố chưa can thiệp.

Bản đồ hiển thị topology từ file INP và, sau khi chạy mô phỏng, dùng dữ liệu WNTR tại mốc đang chọn. Thanh thời gian cho phép xem từng bước hoặc phát liên tiếp; chuyển **Sự cố / Phục hồi** sau khi đánh giá phương án thủ công hoặc phương án tối ưu. Mũi tên dùng dấu của lưu lượng (m³/s), độ dày ống dùng độ lớn lưu lượng; nút đổi màu khi áp suất dưới mức yêu cầu của mạng hoặc giảm ít nhất 2 m so với nền. Bấm ống/nút/van/điểm rò để xem áp suất (m), lưu lượng (m³/s), vận tốc (m/s), kích thước ống và trạng thái van. Ký hiệu van ở các đầu ống là vị trí van từ registry (có thể là van ảo), không phải xác nhận có van/cảm biến thật ngoài hiện trường. Chọn **Tiếng Việt / English** ở đầu trang; lựa chọn được lưu trong trình duyệt. Các bản báo cáo tải xuống và thông báo lỗi gốc từ backend vẫn dùng ngôn ngữ do backend tạo.

Giao diện thao tác hằng ngày đi theo 5 bước: **Chọn mạng → Tạo sự cố → Xem tác động → Thử phục hồi → So sánh**. Sau khi chạy mô phỏng sự cố, trang cuộn tới bản đồ tác động; sau khi đánh giá phục hồi, trang cuộn tới phần so sánh. Mục **Nghiên cứu & lịch sử** ở thanh bên chứa Analytics, Batch Experiment và các lượt chạy đã lưu, tách khỏi luồng thao tác hằng ngày.

Khi nhập file `.inp` (tối đa 5 MB), backend kiểm tra các mục EPANET, đơn vị lưu lượng, nguồn nước, ID phần tử, kết nối từ nguồn tới các nút tiêu thụ, tọa độ và cấu hình thời gian (1 giờ–7 ngày, tối đa 288 bước). Sau đó WNTR đọc file và chạy thử mô phỏng thủy lực; file chỉ được lưu nếu chạy thành công. Thiếu tọa độ là cảnh báo: bản đồ sẽ tự dàn nút. Bước **Chọn mạng** hiển thị báo cáo kiểm tra và các kích thước/lưu lượng trên bản đồ dùng đơn vị SI. Mạng nhập từ phiên bản cũ không có báo cáo; hãy nhập lại nếu cần xác nhận.

Mạng `.inp` mới tự sinh các **vị trí van ảo** ở hai đầu mỗi ống. Để thay bằng registry van khảo sát, mở **Định dạng JSON danh sách van** ở bước **Chọn mạng**, tải mẫu, điền `network`, `valve_id`, `link_id` và `endpoint` (`start` hoặc `end`), rồi chọn **Nhập van JSON**. Backend kiểm tra ID van duy nhất, ống tồn tại và không trùng vị trí. Nhãn “đã khảo sát” chỉ có nghĩa là registry do người dùng cung cấp; cần đối chiếu với hồ sơ hiện trường trước khi vận hành.

API nhận `duration_seconds`, `time_step_seconds`, `detection_time`, `closure_time`, `repair_time` trong `scenario` (đơn vị giây). `end_time` cũ vẫn được hỗ trợ như tên của thời điểm sửa xong; nếu gửi cả hai thì giá trị phải bằng nhau. Mặc định khi thiếu các trường mới: thời lượng và bước theo file INP ở chế độ real, phát hiện và đóng van ngay lúc rò, sửa xong tại `end_time`. Chế độ demo mặc định dùng 24 giờ và bước 1 giờ. Lưới tối đa 288 khoảng để tránh một yêu cầu quá lớn.

Backend tự tạo cơ sở dữ liệu SQLite tại `data/aquatwin_history.db` khi khởi động. File này cùng các mạng đã import nằm trong `data/` và vẫn còn sau `docker compose down`.

Kiểm tra backend trong container:

```powershell
docker compose exec -T backend python -m pytest -q
```

Kiểm tra frontend bằng Node.js từ thư mục `frontend`:

```powershell
cd frontend
npm ci
npm test
npm run build
cd ..
```

Sau khi sửa source, chạy lại `docker compose up --build -d` để image nhận code mới. Xem log bằng `docker compose logs -f backend` hoặc `docker compose logs -f frontend`; nhấn Ctrl+C chỉ thoát chế độ xem log.

Dừng sản phẩm:

```powershell
docker compose down
```

## Quy ước nhánh

- `main`: phiên bản đã tích hợp và chạy ổn định.
- `simulation`: mô phỏng WNTR và xử lý kịch bản.
- `optimization`: hàm mục tiêu và thuật toán tối ưu.
- `frontend`: dashboard và trực quan hóa mạng.
