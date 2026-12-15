# AquaTwin-X · Hướng dẫn bản diễn tập L-Town

AquaTwin-X giúp kỹ sư ước tính nơi mất nước, nước yếu và thời gian ảnh hưởng khi sửa ống. Màn hình phát lại số đo từ mô phỏng. Cảnh báo chỉ gợi ý đi kiểm tra. Kỹ sư xác minh mã ống. Mọi van cô lập trong bài tập đều là giả định. Không có lệnh đến thiết bị, tin nhắn gửi cư dân hoặc số hộ suy ra từ số nút.

## Cài từ đầu

Dùng Docker Desktop ở chế độ Linux containers và Compose v2. Chạy từ thư mục chứa `compose.ltown.yml`. Bản phát hành dùng web 5191 và API 8021 trên 127.0.0.1. Nếu dùng gói ngoại tuyến, giải nén ZIP, mở PowerShell tại thư mục gói và chạy

```powershell
docker image load -i images.tar
Set-Location source
docker compose -p aquatwin-lt15 -f compose.ltown.yml up -d --no-build --pull never
```

Với clone mã nguồn chưa có hai image, thay bước nạp image bằng lệnh build từ gốc clone. Lần đầu build cần mạng.

```powershell
docker compose -p aquatwin-lt15 -f compose.ltown.yml build
docker compose -p aquatwin-lt15 -f compose.ltown.yml up -d --no-build --pull never
docker compose -p aquatwin-lt15 -f compose.ltown.yml ps
docker compose -p aquatwin-lt15 -f compose.ltown.yml logs setup
```

Setup kiểm INP, sinh danh mục van, chạy nền WNTR 289 mốc, sinh 31 cặp kịch bản và huấn luyện Logistic Regression. Khi đã có model, setup kiểm lại dữ liệu. Chờ web và api healthy. Mở [AquaTwin-X](http://127.0.0.1:5191/). Lấy mã tương ứng trong `data/ltown-keys.json` ở máy đang chạy. File tạo riêng sau cài đặt. Không chuyển file này cùng bản sao hay chụp mã trong video. Dùng nút Đăng xuất để đổi vai trò trên cùng mã ca. Tiếng Việt mặc định, chọn English ở đầu trang.

Bản thử dùng khóa chung theo vai trò và tên do người thao tác nhập. API phân quyền theo khóa, lưu vai trò với từng phiên bản phiếu. Màn công cụ phát triển LT09 dùng 5181/8011 và mặc định không bật phân quyền. Chỉ dùng Compose LT15 cho kiểm tra bốn vai trò. Môi trường này chỉ dùng cục bộ.

## Trình diễn hai lối vào

1. **Kỹ sư** dùng `engineer`. Chọn **Cảnh báo → Ca diễn tập → Phát tín hiệu**. Khi model cảnh báo lúc 01:00, trường mã ống còn trống. Điền p257, người xác minh và ghi chú diễn tập. Chọn **Xác minh và lập phiếu**. Khi chưa có căn cứ, chọn tiếp tục theo dõi hoặc báo nhầm.
2. Với **bảo trì**, tạo một ca khác từ **Tổng quan → Lên lịch bảo trì**, nhập p123, ghi lý do, giữ lịch 02:00–04:00. Ca này không có lỗ rò.
3. Cả hai ca dùng **Xác định van cô lập → Chạy mô phỏng WNTR**. Xem các mốc 01:55, 02:00, 04:00. Với p257 xem n1 và n350. Có 5 nút mất nước trong 120 phút. Với p123 mặc định, không nút tiêu thụ nào mất nước. 35 nút chỉ đo được tính riêng. Chỉ có một cách phù hợp thì xem diễn biến trên bản đồ. Điền người thực hiện và lý do để trình duyệt.
4. **Trưởng ca** dùng `lead`. Đối chiếu mã ca, giờ, tác động, điểm ưu tiên và các phương án. Trả lại kèm lý do để kỹ sư sửa và tính lại, hoặc duyệt diễn tập. Tải phiếu và nháp thông báo. Nhóm thông báo dựa trên nút có cùng tình trạng và khung giờ.
5. **Hiện trường** dùng `field`. Nhập phút tính từ 00:00. Ghi từng van ở phút 120, sửa xong 235, khôi phục từng van 240, ghi đo từng điểm lúc 245. Số 24 m trong kịch bản kiểm thử là giá trị nhập minh họa. Dưới 15 m hoặc chưa có nước thì ghi người xử lý và kiểm tra lại. Khi van kẹt chọn lập lại phương án. Khi sửa kéo dài ghi giờ kết thúc mới. Khi mất mạng, giữ nguyên trình duyệt và gửi lại bản chờ sau khi có mạng. Chỉ lưu một thao tác chờ cho mỗi ca. Xem nhật ký nếu phiên bản đã thay đổi.
6. **Trưởng ca** chốt khi đủ xác nhận. **Chỉ xem** dùng `viewer` để tra cứu **Hồ sơ** theo mã, ống, giờ, nguồn hoặc trạng thái và tải PDF, CSV, JSON. Kết quả WNTR, phiếu duyệt và ghi nhận hiện trường là ba phần riêng.

**Thử trường hợp có đánh đổi.** Tạo ca bảo trì p123 khác. Tại Điểm ưu tiên và liên thông, khai báo hai van dự phòng ban đầu đóng `V_p84_START, V_p570_START`. Sau khi chạy, mở Thử phương án khác. Cấu hình một van khiến n159 mất nước 120 phút. Cấu hình ba thao tác có thể giữ cấp nước. Thử đóng thủ công `V_p123_START` và mở `V_p84_START` để xem đường cấp còn sót. Không được duyệt cấu hình này. Với hơn tám tổ hợp, GA chỉ tìm trong ngân sách tám lượt. Không khẳng định tối ưu toàn cục.

## Sao lưu và phục hồi

Chờ hết lượt ghi. Từ gốc clone, dùng tên thư mục mới cho mỗi lần. Sao lưu dùng SQLite backup, lưu model, dữ liệu huấn luyện và bản mạng, kiểm SHA-256 và DB. Khóa đăng nhập được cấp lại khi chuyển thư mục dữ liệu.

```powershell
docker compose -p aquatwin-lt15 -f compose.ltown.yml exec -T api python -m simulation.ltown.admin backup /app/data/processed/backup-01
docker compose -p aquatwin-lt15 -f compose.ltown.yml exec -T api python -m simulation.ltown.admin restore /app/data/processed/backup-01 /app/data/processed/recovered-01
```

Muốn xem hai ca đã chốt trong gói ZIP, thay hai lệnh trên bằng lệnh dưới đây từ thư mục `source`. Thư mục `sample` là bản sao lưu riêng, không có khóa.

```powershell
docker run --rm --network none --mount "type=bind,src=$((Resolve-Path ../sample).Path),dst=/sample,readonly" --mount "type=bind,src=$((Resolve-Path data).Path),dst=/app/data" aquatwin-ltown-runtime:local python -m simulation.ltown.admin restore /sample /app/data/processed/recovered-01
```

Sau khi kiểm tra, chuyển Compose sang bản đã phục hồi

```powershell
docker compose -p aquatwin-lt15 -f compose.ltown.yml down
$env:LT_DATA="./data/processed/recovered-01"
docker compose -p aquatwin-lt15 -f compose.ltown.yml up -d --no-build --pull never
```

Dùng mã ở thư mục dữ liệu đang hoạt động. Để trở lại, chạy down, bỏ biến bằng `Remove-Item Env:LT_DATA`, rồi up lại. Giữ nguyên dữ liệu cũ. Trước nâng cấp lưu cả image web và API bằng `docker image save`, lưu commit và bản sao dữ liệu đi cùng. Khi cần quay lại, dừng bản mới, nạp lại image cũ, dùng Compose và thư mục dữ liệu tương ứng phiên bản trước. Không mở DB mới bằng mã cũ khi chưa kiểm tra tương thích.

## Kiểm chứng và nguồn

Kiểm thử trình duyệt tạo hồ sơ mới. Dùng trên môi trường diễn tập với Node 22, Playwright và Chromium. Từ thư mục nguồn, cài Playwright vào môi trường kiểm thử, mở API và web rồi chạy

```powershell
npm install --prefix .qa playwright
$env:NODE_PATH=(Resolve-Path .qa/node_modules).Path
./.qa/node_modules/.bin/playwright.cmd install chromium
$env:LT_OUT="data/processed/ltown/check-01"
node scripts/check_delivery.cjs
python -m pip install pymupdf
python -X utf8 scripts/verify_delivery.py $env:LT_OUT
```

Dữ liệu mô phỏng [BattLeDIM 2020](https://doi.org/10.5281/zenodo.4017659) của Vrachimis và cộng sự, KIOS, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). INP gốc trong `simulation/ltown`. Bản nhập đổi 168 giờ thành 24 giờ. Kịch bản PDD dùng ngưỡng giả định 15 m, bước 300 s, 33 kênh áp lực và 3 kênh lưu lượng. Model học trên các cặp WNTR, giữ riêng p257. Ba CSV mô phỏng năm 2019 trong gói phục vụ kiểm định riêng, giữ tên và mã băm trong benchmark. Để kiểm định lại từ gốc source có dữ liệu đã tạo, chạy

```powershell
docker compose -p aquatwin-lt15 -f compose.ltown.yml exec -T api python -m simulation.ltown.benchmark
```

Cần CSV dưới `data/processed/open-data-audit`. Báo cáo được ghi vào `data/processed/ltown/finish-84f1ec7/benchmark.json`. Lưu bản cũ riêng trước khi chạy. Phiên bản model có thể thay đổi khi sinh lại dữ liệu do manifest có thời gian tính và sai khác số thực. Dùng bản sao lưu nếu cần đúng phiên bản.

Trước thí điểm cần INP đã hiệu chỉnh, danh mục và trạng thái van đã khảo sát, ánh xạ cảm biến đúng đơn vị và thời gian, nhu cầu theo giờ, vùng phục vụ và điểm ưu tiên trên cùng mạng. Phải đối chiếu mô phỏng với số đo và sự cố thật, đánh giá bỏ sót và báo sai, kiểm tra quy trình phê duyệt, xác thực cá nhân và bảo mật triển khai. Chưa có cơ sở để tự xác định ống rò, quy đổi thành số hộ hay điều khiển van thực.
