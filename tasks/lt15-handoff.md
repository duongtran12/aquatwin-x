# LT15 · Bàn giao diễn tập L-Town

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

[Hướng dẫn chạy, đổi vai trò, khôi phục và quay lui](../docs/ltown-delivery.md) · [Gói ZIP](../data/processed/ltown/AquaTwin-X-LT15/AquaTwin-X-LT15.zip) · [SHA-256](../data/processed/ltown/AquaTwin-X-LT15/AquaTwin-X-LT15.sha256)

## Môi trường và phạm vi

Bản runtime 4a4bada, từ 84f1ec7 qua 372c7a0. [Clone sạch](../data/processed/ltown/finish-84f1ec7/release-clone.txt) tại `../aquatwin-x-lt15-release-1215`, Docker Compose project aquatwin-lt15 độc lập, cùng máy vật lý theo lựa chọn của Hoàng. Không thử trên máy thứ hai. Dữ liệu riêng trong clone. [Build](../data/processed/ltown/finish-84f1ec7/release-build.txt) · [Setup và train](../data/processed/ltown/finish-84f1ec7/release-setup.txt) · [Container](../data/processed/ltown/finish-84f1ec7/release-docker.txt) · [Thư viện](../data/processed/ltown/finish-84f1ec7/packages.txt).

[Compose](../compose.ltown.yml) · [quyền API](../backend/app/access.py) · [đăng nhập](../frontend/src/operations/Access.jsx) · [setup và backup](../simulation/ltown/admin.py). Chỉ phân quyền bản Compose. Kỹ sư lập, mô phỏng và trình. Trưởng ca trả, duyệt hoặc chốt. Hiện trường cập nhật và báo cần lập lại. Chỉ xem đọc và xuất. Nhật ký lưu vai trò, chưa xác thực danh tính từng cá nhân. Khóa cục bộ ở `data/ltown-keys.json` của clone, không đóng gói.

## Kết quả

- [Playwright](../data/processed/ltown/finish-84f1ec7/final/checks.json) đi qua bốn vai trò, mở lại sau F5, tra hồ sơ, kiểm tra tiếng Anh và màn 390 px. API trả 401 khi thiếu mã, 403 khi sai vai trò, 409 khi cố sửa bản duyệt hoặc chốt sớm. Đã thử đồng thời hai tab và van kẹt ở LT11. [Kịch bản](../scripts/check_delivery.cjs).
- [p257](http://127.0.0.1:5191/?case=e0580998659b43aa9d988aa9c4107daa) · SC-E05809 · 17 phiên bản. Cảnh báo 01:00, kỹ sư nhập mã ống. Tính đến khi hiển thị 14,66 s. Năm nút mất cấp 02:00–04:00. Tại 04:00 có 747 nút đủ nước và 35 nút chỉ đo. Nhật ký nhập minh họa n1 còn 9 m lúc 04:02, yêu cầu người xử lý, kiểm lại 24 m trước khi chốt. [Ảnh](../data/processed/ltown/finish-84f1ec7/final/p257-closed.png) · [PDF](../data/processed/ltown/finish-84f1ec7/final/p257-report.pdf).
- [p123](http://127.0.0.1:5191/?case=aa6acc0151d943d8a07da7e4b1682ad0) · BT-AA6ACC · 13 phiên bản. Bảo trì không có rò, hai van, 9,05 s. Không nút tiêu thụ mất cấp. [Ảnh](../data/processed/ltown/finish-84f1ec7/final/p123-closed.png) · [PDF](../data/processed/ltown/finish-84f1ec7/final/p123-report.pdf).
- [Mở tệp](../data/processed/ltown/finish-84f1ec7/final/exports.txt) bằng PyMuPDF, csv, json và đọc hai TXT mỗi ca. Mỗi PDF hai trang, CSV 782 nút × 73 mốc khớp số trạng thái từng mốc, SHA-256 INP khớp. [Khôi phục DB, mạng, van, model](../data/processed/ltown/finish-84f1ec7/final/restore.txt) trên Docker không mạng. Chạy lại từ JSON, đối chiếu chuỗi đếm, khoảng ảnh hưởng, lịch và khung 02:00. Sai khác số thực lớn nhất 1,42 × 10⁻¹⁴ m³ ở p257. Kiểm trạng thái và giờ chính xác, áp dụng sai số nhỏ cho đại lượng thực theo [script](../scripts/check_restore.py). Giả lập thay INP, báo cáo vẫn giữ nguyên. [Chặn file bị thay và đích đã tồn tại](../data/processed/ltown/finish-84f1ec7/final/tamper.txt).
- [122 pytest](../data/processed/ltown/finish-84f1ec7/release-pytest.txt) qua, còn cảnh báo Starlette TestClient/httpx. [29 frontend](../data/processed/ltown/finish-84f1ec7/frontend-test.txt) qua. Bài CORS kiểm tra origin thực cấu hình và header Authorization. Build có cảnh báo chunk lớn, thư viện PDF nạp khi xuất. [Hồi quy LT09](../data/processed/ltown/run-2026-12-14T18-14-52-502Z/lt09-evidence.json) trên cổng phát triển, 11 ảnh và video. Trong ZIP xem thư mục regression.
- L-Town mô phỏng, van giả định. Model 3cc505c77b91 có 5/6 vụ test, 0 cảnh báo sai trong 10,67 giờ bình thường. [Kiểm định mở rộng](../data/processed/ltown/finish-84f1ec7/final/benchmark.json) trùng các chỉ số LT14. Phát hiện 6/12 vụ trên ống mới và 8/19 sự kiện mới trên chuỗi mô phỏng 2019. Chưa đạt mức vận hành thực. Đầu vào thí điểm tiếp theo gồm INP hiệu chỉnh, van khảo sát, cảm biến, nhu cầu, vùng phục vụ, đối chiếu hiện trường, tài khoản cá nhân và quy trình phê duyệt.

## Lệnh đã chạy

Từ worktree gốc, sau clone đặt `$clone` là đường dẫn tuyệt đối của clone mới, `$proof` là đường dẫn tuyệt đối tới `data/processed/ltown/finish-84f1ec7`, `$kit` là đường dẫn tới `data/processed/ltown/AquaTwin-X-LT15`. Lệnh rút gọn phần ghi log. Playwright có trong NODE_PATH. Benchmark dùng ba CSV năm 2019 của worktree gốc.

```powershell
git clone --local --no-hardlinks --branch codex/ltown-end-to-end . ../aquatwin-x-lt15-release-1215
Push-Location $clone
docker compose -p aquatwin-lt15 -f compose.ltown.yml build
docker compose -p aquatwin-lt15 -f compose.ltown.yml up -d --no-build --pull never
docker compose -p aquatwin-lt15 -f compose.ltown.yml ps
Pop-Location
docker run --rm --network none -e OPENBLAS_NUM_THREADS=1 -e OMP_NUM_THREADS=1 aquatwin-ltown-runtime:local python -m pytest -q --tb=short
npm --prefix frontend test
node scripts/check_ltown.cjs
$env:LT_KEYS="$clone/data/ltown-keys.json"
$env:LT_OUT="$proof/final"
node scripts/check_delivery.cjs
python -X utf8 scripts/verify_delivery.py $env:LT_OUT
docker run --rm --network none -e OPENBLAS_NUM_THREADS=1 -e OMP_NUM_THREADS=1 --mount "type=bind,src=$clone/data,dst=/app/data" --mount "type=bind,src=$PWD/data/processed/open-data-audit,dst=/app/data/processed/open-data-audit,readonly" aquatwin-ltown-runtime:local python -m simulation.ltown.benchmark
docker run --rm --network none --mount "type=bind,src=$clone/data,dst=/app/data" aquatwin-ltown-runtime:local python -m simulation.ltown.admin backup /app/data/processed/archive
docker run --rm --network none --mount "type=bind,src=$clone/data,dst=/app/data" aquatwin-ltown-runtime:local python -m simulation.ltown.admin restore /app/data/processed/archive /app/data/processed/recovery
docker run --rm -e OPENBLAS_NUM_THREADS=1 --network none --mount "type=bind,src=$clone/data/processed/recovery,dst=/app/data" --mount "type=bind,src=$PWD/scripts,dst=/app/scripts,readonly" --mount "type=bind,src=$proof/final,dst=/evidence,readonly" aquatwin-ltown-runtime:local python -m scripts.check_restore /evidence
docker image save -o "$kit/images.tar" aquatwin-ltown-runtime:local aquatwin-ltown-web:local
docker image load -i "$kit/images.tar"
python -m scripts.package_ltown "$clone/data/processed/archive" "$kit/images.tar" "$proof" "$kit/AquaTwin-X-LT15.zip"
```

Chọn tên mới cho các lần đóng gói và phục hồi tiếp theo.
