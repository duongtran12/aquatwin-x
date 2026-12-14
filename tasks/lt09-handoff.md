# LT09 · Bản diễn tập L-Town

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

## Chạy trên máy báo cáo

Từ worktree `aquatwin-x-main`, mở Docker Desktop và PowerShell với Node 22+ rồi chạy

```powershell
./scripts/start-ltown.ps1
```

Mở [Tổng quan](http://127.0.0.1:5181/). API chạy ở 127.0.0.1:8011, công cụ cũ ở [Công cụ](http://127.0.0.1:5181/?tools). Giữ terminal Vite mở. Lần đầu script có thể phải build image, cài phụ thuộc, nhập mạng, sinh dữ liệu và train. Đã khởi động lại API bằng script trên máy này và đọc lại ca đã lưu. Để dừng, nhấn Ctrl+C ở terminal web, chạy `docker stop aquatwin-ltown-api`. Lần tới chạy lại script. Không xóa data. Mã ca đã lưu phụ thuộc database tại máy chạy.

[11 màn hình mở ngoại tuyến](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-offline.html) · [Video 76,72 giây](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-demo.webm) · [Số liệu kiểm chứng](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-evidence.json) · [Mô hình và kiểm định](lt03-handoff.md). Khi chuyển máy, mở tệp HTML trong gói bằng chứng để xem bản tĩnh. Tính lại cần ứng dụng và WNTR.

## Trình diễn

1. **Rò rỉ**. Cảnh báo → Ca diễn tập → tốc độ 4× → Phát tín hiệu. Mỗi bước là 5 phút mô phỏng. Quan sát n1 hoặc đổi sang kênh lưu lượng. Sau 30 phút tích lũy dữ liệu, model bắt đầu chấm điểm. Lúc 01:00 model vượt ngưỡng 0,90. Đây là điểm nghi rò, không phải độ chắc chắn về vị trí.
2. Kỹ sư nhận thông tin diễn tập “rò trên tuyến nối n350 với n351”. Điền **p257**, tên và ghi chú. Xác minh và lập phiếu. Kiểm tra giả định rò từ 01:00, vị trí 50%, diện tích 0,00035 m². Giữ lịch 02:00–04:00. Chọn Xác định van cô lập → Chạy mô phỏng WNTR. Chỉ cần V_p257_END vì phía n350 là nhánh cụt. Mô hình xét cả đường cấp từ nguồn trước khi bỏ van thừa.
3. Xem **01:55 → 02:00 → 04:00**, chọn n1 và n350. Ở 02:00, n1, n347, n348, n349 và n350 mất cấp trong 120 phút. Đến 04:00 cả năm nút được cấp lại. 742/747 nút tiêu thụ vẫn đủ trong lúc sửa. 35 nút chỉ đo tách khỏi mẫu số. Chuyển giữa Bình thường, Không cô lập và Theo lịch van. Tổng thất thoát 64,04 → 21,30 m³ khi cùng giả định sửa xong lúc 04:00. Quyết định mô phỏng là chuẩn bị thông báo nhánh n350, không suy ra số hộ.
4. **Bảo trì**. Tổng quan → Lên lịch bảo trì → chọn **p123** trên sơ đồ hoặc nhập mã. Thử lưu 02:05–04:05, tải lại rồi đổi về 02:00–04:00. Xác định van cô lập → Chạy mô phỏng WNTR. Hai đầu đều cần đóng, mạng còn đường cấp. Tất cả 747 nút có nhu cầu duy trì đủ nước trong ca này. Không có trường khai rò hay yêu cầu cảnh báo.
5. **Đối chứng**. Trong Cảnh báo, lần lượt phát Bình thường và Nhu cầu tăng. Cả hai lượt có 24 mốc, không có cảnh báo. Trong phiếu bảo trì p257, đánh dấu kẹt mở V_p257_END. Đề xuất chuyển sang V_p258_START, thêm n351 vào vùng mất kết nối theo BFS. Mức cấp phải xem sau khi chạy mô phỏng.

| Hồ sơ đã lưu sau khi chạy qua giao diện | Độ trễ giao diện từ khi bấm đến bản đồ | Tính thủy lực và tổng hợp | Dữ liệu |
| --- | ---: | ---: | --- |
| [SC-8AF5B7 · p257](http://127.0.0.1:5181/?case=8af5b75224d745d68fb5d6a6b438df09) | 24,24 s | 22,05 s | [Cảnh báo](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-signal.json) · [Hồ sơ và 3 mốc WNTR](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-leak.json) |
| [BT-3EABDA · p123](http://127.0.0.1:5181/?case=3eabda6f081d443bb28f9e9b92c3102f) | 13,53 s | 11,95 s | [Hồ sơ và 3 mốc WNTR](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-maintenance.json) |

## Kiểm chứng và tái lập

- [Đầu vào](lt01-handoff.md) → [31 cặp WNTR](lt02-handoff.md) → [train, so sánh và khóa](lt03-handoff.md) → [hồ sơ](lt04-handoff.md) → [cô lập](lt05-handoff.md) → [WNTR](lt06-handoff.md) → [UI](lt07-handoff.md) → [nối tín hiệu](lt08-handoff.md). Mã giao diện nằm tại [operations](../frontend/src/operations/), [router](../backend/app/api/operations.py), [replay](../backend/app/services/replay.py) và [mô phỏng](../simulation/ltown/impact.py).
- Hai ca cùng hash INP, cấu hình, cảm biến và danh mục van. Real WNTR 1.5.0, PDD 15 m giả định, bước 300 s. Lượt rò giữ riêng được phát hiện ở mốc đầu tiên có rò, trễ 0 bước. Đã đối chiếu 24 × 36 giá trị trước cô lập, sai lệch tuyệt đối lớn nhất 2,85 × 10⁻¹⁴ trở xuống. Model 789aa2b8b6… phát hiện 5/6 vụ trong tập kiểm tra tách riêng, bỏ sót 1, báo nhầm 0 trong 10 giờ 40 phút âm tính. Quy tắc giảm áp cũng phát hiện 5/6, báo nhầm 2. F1 theo mẫu của model 0,508 thấp hơn quy tắc 0,529. Không suy rộng ra hiện trường.
- `python -m pytest -q backend/tests simulation/tests optimization/tests` trong Docker → [117 đạt, 1 cảnh báo](../data/processed/ltown/lt09-final.txt). `npm --prefix frontend test` → [29 đạt](../data/processed/ltown/ui-test.txt). `npm --prefix frontend run build` → [thành công](../data/processed/ltown/ui-build.txt). Đặt VITE_API_URL như script khởi động khi build cho cổng 8011.
- [Kịch bản Playwright](../scripts/check_ltown.cjs) chạy bằng `node scripts/check_ltown.cjs`, cần module playwright truy cập được từ Node và Chromium. Trên máy này đặt NODE_PATH trỏ tới node_modules của Playwright trong cache npm, LT_CHROME trỏ chrome.exe bản Chromium 1248. Lượt mới tạo thư mục riêng theo UTC. Kiểm tra VI/EN, tải lại giữa chừng, nháp, so tất cả nhóm trạng thái giữa JSON và UI, [điện thoại](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-p257-mobile.png), [van kẹt](../data/processed/ltown/run-2026-12-14T17-44-05-241Z/lt09-stuck.png), ngắt API rồi thử lại và mở Công cụ. Đã sửa bộ thử chặn nhầm cả JS bằng cách chỉ chặn URL API. Tắt mạng vẫn tải đủ 11 hình của bản HTML tĩnh trong khoảng 179 ms trên máy này.
- Giới hạn của bản LT09 là dữ liệu mô phỏng, van ảo, vị trí do người xác nhận, không có điều khiển thiết bị. Chưa kiểm chứng cài sạch trên máy thứ hai. LT10 nhận hai hồ sơ trên để thử so sánh khi thực sự có lựa chọn. Duyệt, lệnh công tác và xác nhận ngoài hiện trường thuộc các phiên sau.
