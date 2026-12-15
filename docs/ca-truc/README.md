# AquaTwin-X · Bản diễn tập theo ca trực

[Trình chiếu 2D/3D và hỏi đáp](minh-hoa.md) · [Phiếu MH16](phieu-mh16.pdf) · [Bản giao kỹ thuật](../../tasks/mh-handoff.md)

**15/12/2026 · L-Town · Mốc gốc d01370b**. [Mở ứng dụng trên máy này](http://127.0.0.1:5191/) · [PRD](../../tasks/prd-aquatwin-x-ca-truc.md) · [Kế hoạch và các bước còn chờ](../../tasks/implementation-plan-aquatwin-x-ca-truc.md).

## Dùng thử

Mở một cửa sổ hoặc hồ sơ trình duyệt riêng cho mỗi vai. Mã nằm trong `output/playwright/ct/release-data/ltown-keys.json` trên máy đã dựng bản này. Không gửi tệp mã cho người khác. Tiếng Việt mặc định, có tiếng Anh. Bắt đầu bằng vai kỹ sư.

| Vai | Việc cần làm |
|---|---|
| Kỹ sư · engineer | Mở **Bắt đầu diễn tập** để xem tín hiệu. Kiểm tra rồi ghi kết luận. Đã biết ống có thể chọn **Rò đã xác minh** hoặc **Lên lịch bảo trì**. Kiểm tra phạm vi cô lập, dự báo theo giờ, cân nhắc lựa chọn rồi trình. |
| Trưởng ca · lead | Từ **Đến lượt tôi**, mở ca, kiểm tra lý do, van và các điểm phải đo. Trả lại kèm lý do hoặc duyệt và giao đội. Đặt hạn nhận theo giờ thực UTC+7. |
| Hiện trường · field | Nhận bằng tên đã giao. Ghi từng việc theo phiếu, hoàn tất sửa, khôi phục, đo từng điểm. Nếu chưa đạt, ghi người xử lý và đo lại. Khi mất mạng giữ nguyên trình duyệt để gửi lại. |
| Trưởng ca · lead | Rà soát bản nháp nội bộ, đối chiếu số đo với phiếu, chốt ca khi đủ điều kiện. Tải tệp ở **Hồ sơ ca**. |
| Chỉ xem · viewer | Xem tiến độ, dự báo và hồ sơ. |

**Thử mù CT14 đang chờ xác minh.** Người tổ chức đọc [hướng dẫn](thu-nguoi-moi.md), in [thẻ A–E trên một tờ A4](the-thu.pdf), mở [phiếu có đồng hồ và xuất CSV](phieu-quan-sat.html) và [biên bản chấm](bien-ban.md). Không đưa hướng dẫn thao tác hay đáp án cho người thử. Phiếu chỉ lưu cục bộ trong trình duyệt, nên xuất CSV sau mỗi lượt. Dòng kiểm thử tự động không phải số liệu người tham gia.

![Danh sách việc theo vai](bang-chung/work-list.png)

## Kết quả kỹ thuật

| Tình huống | Kết quả | Bằng chứng |
|---|---|---|
| Bản trước và sau | Bản chạy chính đọc lại 2 hồ sơ đã chốt trên bản sao LT15. Dữ liệu kiểm thử ghi riêng | [Trước](bang-chung/baseline-home.png) · [Sau](bang-chung/release.png) |
| Rò p257 | 01:55 → 02:00 → 04:00 có 0 → 5 → 0 nút mất cấp. Cần đo 6 điểm. n350 chưa đạt buộc xử lý và đo lại | [Tín hiệu](bang-chung/p257-alert.png) · [Tác động](bang-chung/p257-impact.png) · [Đo lại](bang-chung/p257-recheck.png) |
| Bảo trì p123 chuẩn | 0 → 0 → 0 nút mất cấp. Vẫn phải xác minh n155 và n159 | [Cô lập](bang-chung/p123-valves.png) · [Thiếu van](bang-chung/backfeed-map.png) · [Màn hẹp](bang-chung/backfeed-mobile.png) · [Tiếng Anh](bang-chung/p123-mobile-en.png) |
| p123 cấu hình LT10 | Khác mạng chuẩn ở hai van dự phòng đóng giả định. Xem thử không ghi. Có lựa chọn tránh 120 phút mất cấp n159 | [So sánh](bang-chung/comparison.png) · [Đường cấp ngược](bang-chung/lt10-remaining.png) · [Phiếu trả lại](bang-chung/returned.png) · [Duyệt sau chỉnh lịch](bang-chung/reapproved.png) |
| Duyệt và hiện trường | Gắn đúng bản duyệt, thử sai quyền và xung đột, ghi tạm và gửi lại, chốt hai ca | [Trưởng ca](bang-chung/p257-approved.png) · [Điện thoại](bang-chung/p257-field-mobile.png) · [Mất mạng](bang-chung/unsent.png) · [Hai phiên](bang-chung/conflict.png) |
| Qua ngày và ngoại lệ | 145 khung, lịch 21:00–03:00. Gia hạn yêu cầu rà soát. Van kẹt chuyển lập lại. Tin khẩn lưu riêng | [Đối chiếu WNTR](bang-chung/overnight.txt) · [Gia hạn](bang-chung/extended.png) · [Tệp xuất](bang-chung/verify.txt) · [Kẹt](bang-chung/reconcile.png) · [Tin khẩn](bang-chung/emergency.png) |
| Bốn vai và tệp xuất | [Hai ca](bang-chung/checks.json) chốt ở v19 và v15. Mỗi PDF 2 trang, CSV 57.086 dòng. Đọc lại JSON, phiếu và thông báo | [Hồ sơ](bang-chung/p257-closed.png) · [Bàn giao](bang-chung/shift-checks.json) · [Ca đêm](bang-chung/night-checks.json) |
| Giao diện | Quét tự động 11 màn bằng axe với các nhóm WCAG 2.0/2.1 A và AA. Kiểm tra riêng tràn ngang ở 320, 390, 768, 1024 và 1366 px. Không phát hiện lỗi trong lượt quét này | [Kết quả](bang-chung/accessibility.json) · [Chi tiết ống trên điện thoại](bang-chung/sheet.png) |

Mạng dùng dữ liệu mô phỏng và van giả định. AI báo nghi rò, kỹ sư xác nhận ống. Không quy đổi 35 nút chỉ đo thành khách hàng. Bản ghi thao tác chỉ dùng diễn tập, không điều khiển thiết bị hay gửi thông báo thật. Tên người thao tác do người dùng nhập, khóa chỉ phân vai. Chưa đánh giá hiệu quả thực địa, thao tác người mới, tải lớn hay khả năng phục hồi trên máy thứ hai.

## Chạy lại

Bản Docker cục bộ này dùng dữ liệu sao chép từ LT15, giữ nguyên bản gốc. Đứng tại thư mục gốc nhánh `codex/ltown-end-to-end`. Khởi động lại hai dịch vụ đã dựng bằng PowerShell.

```powershell
$env:LT_DATA='./output/playwright/ct/release-data'
$env:LT_TAG='shift'
docker compose -p aquatwin-ct -f compose.ltown.yml up -d --no-deps --no-build --pull never api web
```

Khi mã thay đổi, chạy `docker compose -p aquatwin-ct -f compose.ltown.yml build setup web` trước lệnh up. Dừng bằng `docker compose -p aquatwin-ct -f compose.ltown.yml stop web api` trước khi chạy lại bản LT15 dùng chung cổng. Khi cài mới, làm theo [quy trình LT15](../../tasks/lt15-handoff.md) để tạo dữ liệu và mã mới. Các thư mục output chứa khóa, không đưa vào Git.

**Kiểm thử ghi** dùng bản sao riêng. Playwright và Chromium có sẵn trong môi trường kiểm thử. Chạy tại gốc dự án với các phụ thuộc Python của runtime và frontend đã cài. Mở 5181/8011 ở chế độ local và 5192/8022 trên bản sao có khóa. Đặt NODE_PATH và LT_CHROME nếu Playwright nằm ngoài dự án. Không dùng cổng 5191 cho các lệnh ghi.

```powershell
npm --prefix frontend test
npm --prefix frontend run build
python -m pytest -q backend/tests simulation/tests
python -m scripts.check_overnight
$env:LT_SITE='http://127.0.0.1:5181/'
$env:LT_API='http://127.0.0.1:8011/api/'
node scripts/check_ltown.cjs
$env:LT_SITE='http://127.0.0.1:5192/'
$env:LT_API='http://127.0.0.1:8022/api/'
$env:LT_KEYS='output/playwright/ct/data/ltown-keys.json'
$env:LT_OUT='output/playwright/ct/journeys'
node scripts/check_delivery.cjs
python -X utf8 scripts/verify_delivery.py $env:LT_OUT
node scripts/check_shift.cjs
node scripts/check_shift.cjs --night
python -X utf8 scripts/verify_delivery.py $env:LT_OUT --night
node scripts/check_shift_session.cjs
```

Đã chạy song song hai kịch bản mở rộng. Ghi nhận và sửa lỗi luồng xuất CSV giữ kết nối SQLite giữa các luồng xử lý. Kiểm thử lại ca đêm đủ 113.390 dòng cho 145 mốc, cùng mã ca, phiên bản và thời gian. [Kết quả đối chiếu](bang-chung/verify.txt).

115 kiểm thử Python và 29 kiểm thử frontend đạt. Vite build thành công, có cảnh báo kích thước gói. FastAPI báo phụ thuộc kiểm thử httpx cần cập nhật. Các báo cáo lớn giữ cục bộ trong `output/playwright/ct/journeys`. Bộ trình chiếu ngoại tuyến có 11 màn trong `data/processed/ltown/run-2026-12-15T03-54-03-693Z/lt09-offline.html`.

## Bàn giao từng phần

- [CT01 · Đo bản gốc và khóa bộ đề](../../tasks/ct01-handoff.md)
- [CT02 · Nguồn việc theo quyền](../../tasks/ct02-handoff.md)
- [CT03 · Màn Việc trong ca](../../tasks/ct03-handoff.md)
- [CT04 · Một hồ sơ theo bước](../../tasks/ct04-handoff.md)
- [CT05 · Tiếp nhận rò và xác minh](../../tasks/ct05-handoff.md)
- [CT06 · Lập lịch và xem cô lập](../../tasks/ct06-handoff.md)
- [CT07 · Đọc tác động và so sánh](../../tasks/ct07-handoff.md)
- [CT08 · Duyệt và khóa phiếu](../../tasks/ct08-handoff.md)
- [CT09 · Giao đội và nhận phiếu](../../tasks/ct09-handoff.md)
- [CT10 · Ghi hiện trường, tái cấp và chốt](../../tasks/ct10-handoff.md)
- [CT11 · Van kẹt, khẩn cấp và lập lại](../../tasks/ct11-handoff.md)
- [CT12 · Giờ qua ngày và gia hạn](../../tasks/ct12-handoff.md)
- [CT13 · Bàn giao ca và thông báo](../../tasks/ct13-handoff.md)
- [CT14 · Nghiệm thu với người mới](../../tasks/ct14-handoff.md)
