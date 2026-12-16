# VH01 · Tái hiện lỗi vận hành và lưu mốc kiểm thử biệt lập

Đầu vào 3beea5a. Không sửa sản phẩm. [19 phát hiện](../docs/ca-truc/phan-bien-he-thong-2026-12-16.html#p2) và [thẻ điều phối riêng](../scripts/vh/cards.md). Tái hiện bằng API pilot thật trên loopback và Edge 390×844, 1440×900. Nhóm 01–10 được thử theo tình huống bên dưới. Nhóm 11–19 giữ căn cứ kiểm mã, số liệu và giới hạn trong báo cáo, chưa kết luận về người dùng, tải thật hay khả năng phục hồi.

- 01–03. Phát lại mặc định confirmed. Xác minh p123 với dấu hỏi được nhận, gán 50%, 0,00035 m², 01:00. Xác minh lại và đổi nháp đều HTTP 409.
- 04–05. n347 ghi 12 m với tên to-03 nhưng người đó nhận 403 và không có tin. Tên không tồn tại vẫn lưu được. Bàn giao đang chờ, cả trưởng ca và người giao thử giao lại đều 409.
- 06–07. n1 = 170 m chốt thành công cùng phút 04:00. Mất mạng sau lần ghi n347, còn 0 biểu mẫu đo, máy chủ chưa nhận, sửa từ bản cũ trả 409.
- 08–10. Người nhận tin khẩn không tồn tại vẫn vào Đã xong. Hai người ngoài phạm vi thấy chi tiết. Hai nháp p123 cùng lịch được tạo với hai mã khác nhau. Chưa chứng minh cả hai sẽ được duyệt.
- Real WNTR 1.5.0, synthetic_data=false. p123 mở sẵn 0 phút-nút, 2 thao tác. Đóng sẵn hai nhánh, 120 → 0 phút-nút với 1 → 3 thao tác. Kiểm tra đường cấp ngược đạt. p257 có 600 phút-nút, 6 điểm đo. Đây là mô phỏng.
- Mốc trước nâng cấp gồm 6 tài khoản, 6 ca, 4 lượt phát, 1 tin khẩn, 31 phiên bản, 40 tài liệu. SHA-256 hai CV là `3207f9a65312881c5e3627dc3bec6c511817870a090cd76da5720e22ea97db01` và `9be4fdaa575afd0219195bacc1a91911701b63240a4b6b75544f986f4f7e3643`. Giữ bản sao SQLite riêng cho VH02. Không đưa mã đăng nhập vào Git.

## Tái lập

Dùng mã ứng dụng 3beea5a cùng scripts/vh của phiên này, dữ liệu L-Town đã chuẩn bị, Python 3.12 venv, Playwright và Edge. Chọn thư mục chạy mới. Build frontend với VITE_INVITE_PILOT=1 và VITE_API_URL=http://127.0.0.1:8137 vào output/van-hanh/VH01/site. Chạy `python scripts/vh/sandbox.py VH01`. Ở terminal thứ hai từ output/van-hanh/VH01 chạy tuần tự. Đặt LT_CHROME trỏ Edge, NODE_PATH trỏ thư viện Playwright.

```powershell
python ../../../scripts/vh/cases.py
foreach ($mode in "field","lead","accept","alert") {node ../../../scripts/vh/ui.cjs $mode}
python ../../../scripts/vh/edgecases.py
python ../../../scripts/vh/freeze.py
Push-Location web
$env:AQUATWIN_RUNTIME_MODE="real"
python -m simulation.ltown.examples
Pop-Location
```

Hai nhóm pytest mục 6 kế hoạch chạy cùng lượt, 39 đạt, một cảnh báo Starlette. Ruff đạt. Bằng chứng cục bộ tại `output/van-hanh/VH01/` gồm baseline.log, ui.log, retry.log, edge.log, examples.log, pytest.log, baseline.json, ảnh và before-*.db. Lượt đầu mở trang giao trước khi assign.json tạo xong, chạy lại từ bước giao sau khi hoàn tất tạo ca. Script tái hiện lỗi chỉ dùng trên bản cũ. VH02 kiểm tra migration hai lần, so bản kê và mã băm.
