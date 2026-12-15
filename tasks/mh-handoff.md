# MH01–MH16 · Bàn giao bản diễn tập L-Town

Bản ứng dụng `f75a68f`, Docker Desktop cục bộ, 15/12/2026. [Kịch bản trình chiếu](../docs/ca-truc/minh-hoa.md) · [Phiếu in MH16](../docs/ca-truc/phieu-mh16.pdf) · [Kế hoạch](implementation-plan-aquatwin-x-minh-hoa.md). Số liệu bên dưới thuộc mạng mô phỏng. Thư mục bằng chứng nội bộ `output/playwright/minh-hoa/` không đưa lên Git.

| Phiên | Đã triển khai và kiểm tra | Bằng chứng cục bộ hoặc mã tái hiện |
|---|---|---|
| MH01 | `simulation/ltown/examples.py` dựng ba mẫu tách khỏi hồ sơ làm việc, chạy lại giữ nguyên mã. WNTR 1.5.0, chế độ real. | `MH01/examples.jsonl`, `MH01/repeat.jsonl`, `MH16/release.log` |
| MH02 | Hàm dùng chung `hydraulicView.js`, dấu dòng hai nửa, ngừng dòng, thiếu giá trị, đổi khung. | `hydraulicView.test.js`, `MH16/night-checks.json` |
| MH03 | `Guide.jsx` và `WaterScene.jsx`, cảnh 2D theo mốc, sơ đồ toàn mạng, tạm dừng, VI/EN, điện thoại. | `MH16/release/start.png` và `mobile-en.png` |
| MH04 | Ghim cặp theo mã, đồng bộ giờ và mô hình, kiểm tra ba cấu hình p123, thử thêm p570. Lựa chọn ghi chính thức qua API choice. | `MH16/release/compare.png`, `reject.png`, `MH16/shift-checks.json` |
| MH05 | Cảnh báo, xác minh, giao phiếu, dự báo, đo và chốt theo nhật ký. | `MH16/release/alarm.png`, `dispatch.png`, `low.png` |
| MH06 | `Cutaway.jsx`, van, nhà, vòi, rò, mũi tên và camera. Mất WebGL tự về 2D. | `MH16/release/model.png`, `leak-3d.png`, `MH16/walkthrough/fallback.png` |
| MH07 | Hỏi đáp cục bộ. 16 câu có dữ kiện, 4 câu kiểm tra giới hạn đều qua các điều kiện tự động. | `scripts/check_explanations.py`, `MH16/release/explanations.json` |
| MH08 | Gemini chỉ xếp thứ tự mã căn cứ cho chủ đề đã lọc, máy chủ dựng lời giải và số. Một câu so sánh đã trả về cost và route qua dịch vụ thật trên bản phát hành. Lỗi 401/403/429, timeout, mã bịa, JSON sai dùng giả lập. | `MH16/release/gemini.json`, `backend/tests/test_rehearsal_features.py` |
| MH09 | `insights.py` lọc theo ngày UTC+7, nguồn, mạng, trạng thái, loại và mã ống. Chỉ tính phiếu có hiệu lực. | Kiểm thử thay phiếu, đo lại, đổi ngày, thiếu số liệu |
| MH10 | `Insights.jsx`, biểu đồ và truy ngược. p257 đạt 5/6 lần đầu, 600 phút-nút, n350 đo lại. | `MH16/walkthrough/summary.png`, `summary.csv` và `summary.pdf` |
| MH11 | `evidence.py` lưu ảnh đã lọc trong SQLite. Khôi phục bản sao vào đường dẫn riêng và đối chiếu SHA-256 ảnh. | `MH16/media/proof.json`, `MH16/restore.txt` |
| MH12 | Hộp tin theo vai, phân biệt đọc tin và nhận việc, kiểm tra ảnh và quyền viewer. | `MH16/media/inbox.png`, `field.png`, `scripts/check_field_media.cjs` |
| MH13 | Giữ tắt theo yêu cầu. CLI mặc định trả UnrecognizedClientException. Không xác nhận tài khoản hay định mức. | Cả hai cờ dịch vụ trên API bản phát hành đều false. |
| MH14 | S3 mô phỏng kiểm tra giới hạn dung lượng, số lần gọi, thử lại cùng khóa và mã băm. | `test_private_mock_restore_after_timeout_and_quota`. Chưa kiểm chứng bucket, vòng đời, chặn truy cập Internet hoặc hóa đơn thật. |
| MH15 | SNS mô phỏng kiểm tra biên nhận, phân vai, tránh lặp sau timeout. Không tạo tài nguyên, không gửi email. | `test_sns_receipt_never_marks_task_read`, `test_sns_no_republish_after_unknown_result` |
| MH16 | Chạy trình duyệt máy tính, điện thoại, kiểm tra vai, dự phòng 2D, PDF, ghi hình. **Chờ thử người thật và máy chiếu thực tế.** | `MH16/walkthrough/performance.json`, `movie/AquaTwin-X-MH-1.6x.mp4` |

## Đối chiếu bản Docker cục bộ

Mã dưới đây thuộc bản cài 5191. Cài mới sinh mã mới. Chọn theo request_id và danh sách nhánh mở, không theo thứ tự đồng hạng.

| Ca | Mã ca | Mã phương án |
|---|---|---|
| p123 mở sẵn | `36aaa6c60ea44d1e855d4211368f4efd` | `6d46844b21b548b9be2c41261a43db25` |
| p123 dự phòng | `62a733e87df14d5286ab6deb803baafc` | A `53a93dfac78542c49412778cd621d404`, B p84 `50b5950e0e6241f5aeab9f403970c981`, p570 `873d23b908a94d919507b3a60a29dce0` |
| p257 | `90f2ab19c6ad408c8d578f22810c0047` | `9a8b8e7e54d54cfc983d7262d8c01a93` |

## Kiểm chứng

- 129 kiểm thử Python qua Docker và 33 kiểm thử Node đạt. Cảnh báo thư viện TestClient và gói PDF tải theo nhu cầu khoảng 2,19 MB. Phần Cutaway khoảng 25 kB, three.module khoảng 495 kB trước nén. Hình SVG và hình khối Three.js tự dựng trong mã bằng thư viện sẵn có, không dùng GLB, texture hoặc tài nguyên ngoài.
- Chromium headless 1366×768 và 390×844. 30 lần đổi mốc có bộ nhớ đệm, p95 23,7 ms. 20 lần mở và đóng 3D có mẫu heap JS từ 29 đến 58 MB. 120 callback requestAnimationFrame/giây trong phép đo 2 giây. Đây là nhịp gọi trình duyệt, chưa chứng minh FPS trên máy chiếu hay giải phóng toàn bộ bộ nhớ GPU.
- Kiểm thử kỹ thuật không thay việc quan sát người mới. Điều kiện hiểu bài là 4/5 người đạt ít nhất 3/4 câu không gợi ý. Lượt ba vai CT14 chấm riêng. Chưa có kết quả. Chưa diễn tập đầy đĩa hoặc lỗi phần cứng thật.

### Chạy lại

Từ gốc dự án với phụ thuộc đã cài. Khởi tạo theo [hướng dẫn ca trực](../docs/ca-truc/README.md). Compose mặc định dựng mẫu trong setup. Muốn thay bộ mẫu, chạy lệnh examples kèm `--rebuild` trên bản thử. Kiểm tra nhật ký khởi tạo trước khi đổi image. Backup của admin chứa hồ sơ và ảnh. Khóa vai lưu riêng, mẫu đọc có thể dựng lại.

```powershell
npm --prefix frontend test
npm --prefix frontend run build
python -m pytest -q backend/tests simulation/tests
docker compose -f compose.ltown.yml exec -T api python -m simulation.ltown.examples
```

Chạy trên **bản thử cô lập** với khóa và dữ liệu riêng, Node có playwright và Chromium. Không chạy kịch bản ghi trên 5191. LT_SITE của check_guide không có dấu / cuối.

```powershell
$env:LT_SITE='http://127.0.0.1:5193'
$env:LT_API='http://127.0.0.1:8023/api'
$env:LT_KEYS='./output/playwright/minh-hoa/data/ltown-keys.json'
$env:LT_OUT='./output/playwright/minh-hoa/check'
node scripts/check_guide.cjs
$env:LT_SITE+='/'
$env:LT_API+='/'
$env:LT_OUT='./output/playwright/minh-hoa/MH16'
python -X utf8 scripts/check_explanations.py
node scripts/check_walkthrough.cjs
node scripts/check_field_media.cjs
node scripts/check_shift.cjs
node scripts/check_shift.cjs --night
node scripts/check_shift_session.cjs
```

### Dịch vụ tùy chọn

Compose gốc chạy cục bộ. Bản cài hiện tại dùng thêm `compose.gemini.yml`, gắn tệp khóa riêng chỉ đọc vào API. Chỉ gọi Gemini khi đánh dấu trong câu hỏi ca mẫu. Chỉ gửi chủ đề và dữ kiện mẫu đã lọc, tối đa 20 lượt/ngày UTC trên mỗi tiến trình, khởi động lại sẽ đặt lại bộ đếm. Cập nhật CD mặc định quay về giải thích cục bộ. Muốn bật lại trên bản đã được phép, đặt `LT_TAG` và `LT_DATA` đúng bản cài, `AQUATWIN_GEMINI_KEY_PATH` là đường dẫn tệp bên ngoài repo, rồi thêm `-f compose.gemini.yml` sau `-f compose.ltown.yml` khi dựng API. Không đưa giá trị khóa vào lệnh hay ảnh chụp.

Giữ AWS tắt. Tài khoản, vùng, ngày hết hạn, đơn vị miễn phí và mức dùng S3/SNS chưa xác minh. Kế hoạch sử dụng thật hiện là 0 lượt, 0 byte. Không suy ra miễn phí từ kết quả giả lập. Khi cần lùi phiên bản, dùng `python "$env:LOCALAPPDATA/AquaTwin-X-CD/demo_cd.py" rollback` trên máy đã cài CD. Giữ bản sao trước cập nhật và phục hồi vào thư mục mới nếu cần. Không ghi đè dữ liệu đang dùng.
