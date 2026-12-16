# Phục hồi AquaTwin-X L-Town trên máy cách ly

Dành cho người vận hành dự phòng. Dừng nếu thiếu quyền, không có mật khẩu phục hồi độc lập, thiếu dung lượng hoặc không xác định được phiên bản. Lệnh `simulation.ltown.admin backup` trước đây chỉ lưu dữ liệu mô phỏng, không đủ để chuyển pilot có người dùng.

## Tạo bản sao

1. Ghi ID bản đang chạy từ biên bản phát hành, phiên bản Python, image, tệp cấu hình, mốc ngừng nhận ghi, phiếu chưa gửi và người giữ từng thiết bị. Hoàn tất hoặc kiểm kê nháp ngoại tuyến ngay trên từng thiết bị. Nháp chưa gửi không có trong DB.
2. Dừng ghi bao gồm dịch vụ nền, chụp thư mục dữ liệu và cơ sở danh tính cùng mốc, gồm cả tệp SQLite WAL nếu có. Dùng bản sao đã ngừng hoạt động trên ổ mã hóa của máy độc lập. Không chạy công cụ tạo gói trong container 640 MiB. Công cụ đọc cả gói nén vào RAM. Dự trù ít nhất vài lần kích thước gói và dung lượng lưu tạm. Không dùng thư mục chia sẻ công cộng.
3. Dùng Python 3.12, phụ thuộc backend và công cụ phục hồi VH21 hoặc mới hơn. Trong PowerShell thay các biến với đường dẫn đã xác nhận. `$revision` là SHA 40 ký tự của phiên bản chạy khi chụp. Nhập cụm bí mật dài ngẫu nhiên qua hộp nhập ẩn. Không viết cụm này vào dòng lệnh, nhật ký hay thư mục gói.

```powershell
python -m simulation.ltown.recovery snapshot $data $members $revision $archive
Get-FileHash -LiteralPath $archive -Algorithm SHA256
```

4. Giữ gói và mã kiểm tra trên phương tiện độc lập do đơn vị duyệt. Lưu cụm phục hồi trong kho bí mật khác, có người thứ hai truy cập được. Duy trì riêng bản git/image, cấu hình triển khai đã loại bí mật, mã truy cập, khóa quản trị, VAPID, Gemini và cấu hình TLS. Gói chứa dữ liệu nghiệp vụ và danh tính nhạy cảm đã mã hóa. Gói không chứa bản cài, tệp mời rõ, khóa bên ngoài hay cấu hình tùy biến của máy.

## Thử khôi phục

1. Ngắt kết nối bên ngoài. Giữ AWS, push, Gemini và tác vụ gửi tắt. So SHA với sổ lưu độc lập. Chọn đường dẫn đích chưa tồn tại trên ổ riêng. Không ghi đè máy đang hoạt động.

```powershell
python -m simulation.ltown.recovery restore $archive $newData
Get-Content -LiteralPath (Join-Path $newData 'release.json')
Get-Content -LiteralPath (Join-Path $newData 'recovered.json')
```

2. Đối chiếu `inventory.json` trước thu hồi với `recovered.json`. Các phiên và đăng ký thiết bị cũ phải về 0, lời mời chưa dùng bị khóa và tác vụ đám mây chưa hoàn tất chuyển sang đối chiếu. Giữ nguồn cũ nguyên vẹn nếu giải mã, kiểm SQLite, SHA tệp, ảnh hay PDF lỗi. Kiểm riêng lịch sử cấp tài khoản, thu hồi hay xoay mã đã đổi sau mốc sao lưu, cấp lại quyền cá nhân qua kênh quản trị đã xác minh trước khi cho truy cập.
3. Dựng đúng phiên bản trong môi trường thử. Gắn dữ liệu và `members.db` đã phục hồi, so vai và danh sách chờ bằng tài khoản kiểm thử được cấp riêng. Kiểm tra mã phiếu cuối, số bản ghi, ảnh, tra QR, tải PDF hai lần và kiểm quyền từ tài khoản khác. Đối chiếu các tác vụ chờ với tổ đang giữ việc, không tự phát lại thông báo.
4. Ghi giờ bắt đầu, giờ vào được bản thử, giờ kiểm đủ, mốc ghi gần nhất của từng nguồn, phần mất giữa lúc sao lưu và sự cố, kết quả, người xác nhận. Chỉ đề xuất chuyển khi đơn vị đã duyệt ngưỡng và đạt. Nếu thiếu bằng chứng, dừng, giữ cả hai bản, dùng bản hợp lệ gần nhất và đối chiếu sổ tay. Tách quyết định mở truy cập ngoài khỏi diễn tập này.
