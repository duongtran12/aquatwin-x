# AquaTwin-X · CI/CD cho bản diễn tập Windows

PR vào main chạy pytest, kiểm tra WNTR thật, benchmark, test và build frontend, build Docker và khởi tạo L-Town trống để kiểm tra mạng, phiên bản, đăng nhập bốn vai cùng danh sách việc. Chỉ sự kiện push vào main đóng gói hai image đã kiểm bằng docker save. Artifact demo theo SHA có thời hạn 14 ngày, không chứa thư mục dữ liệu gắn ngoài.

Máy diễn tập đọc trạng thái GitHub Actions mỗi 10 phút khi người dùng đăng nhập và Docker Desktop chạy. Cần GitHub CLI đăng nhập, Git, Python 3.12 và Docker Compose. Chỉ tải khi HEAD của main khớp chính xác lượt push thành công của ci.yml và có artifact. Kiểm tra SHA-256 của gói trước khi nạp, kiểm tra lại main sau khi tải. Không chạy workflow PR trên máy cá nhân. Giới hạn quyền ghi vào main cho người tin cậy vì mã trong image sẽ đọc được dữ liệu diễn tập. Nên bật bảo vệ main trước khi thêm người có quyền ghi.

## Máy hiện tại

Dịch vụ aquatwin-ct ở http://127.0.0.1:5191 và http://127.0.0.1:8021. Thư mục dữ liệu tiếp tục dùng output/playwright/ct/release-data, gồm ltown-keys.json. Giữ riêng và sao lưu thư mục này trước khi dọn workspace. Cấu hình cài tại %LOCALAPPDATA%\AquaTwin-X-CD, tách khỏi các lần đổi nhánh. Lần đầu triển khai trực tiếp bản đã commit tại HEAD. Các bản tự động sau đó lấy từ main. Đợt cập nhật có thể làm gián đoạn yêu cầu đang chạy trong vài giây, nên tạm dừng khi bảo vệ.

Từ gốc dự án, với bản aquatwin-ct đang chạy theo [hướng dẫn diễn tập](ca-truc/README.md), chạy các lệnh riêng khi cần.

```powershell
# Cài hoặc cập nhật bộ triển khai và build HEAD
.\scripts\install-demo.ps1
$cdHome = Join-Path $env:LOCALAPPDATA 'AquaTwin-X-CD'
python "$cdHome/demo_cd.py" check
Get-Content "$cdHome/state.json"
Get-ScheduledTaskInfo -TaskName 'AquaTwin-X Local CD'
# Kiểm tra main ngay
python "$cdHome/demo_cd.py" poll
# Tạm dừng cập nhật, giữ ứng dụng
New-Item -ItemType File -Force "$cdHome/paused"
# Khôi phục image trước và tạm dừng cập nhật
python "$cdHome/demo_cd.py" rollback
# Bật lại và kiểm tra main
python "$cdHome/demo_cd.py" resume
# Gỡ tác vụ, giữ nguyên Docker và dữ liệu
Unregister-ScheduledTask -TaskName 'AquaTwin-X Local CD' -Confirm:$false
```

Trước mỗi lần chuyển phiên bản, bộ triển khai tạo bản sao SQLite và mô hình trong processed/cd-backups dưới thư mục dữ liệu. Khóa không đi cùng bản sao. Khi lỗi kiểm tra sau triển khai, bộ triển khai khởi động lại image cũ, giữ dữ liệu hiện tại. Nếu có thay đổi schema không tương thích, cần phục hồi sang thư mục mới theo [quy trình LT15](ltown-delivery.md) và kiểm tra trước khi đổi thư mục. Giữ lại image đang chạy và bản trước. Theo dõi dung lượng bản sao lưu. Cài lại bộ triển khai khi thay đổi Compose, cổng hoặc công cụ cập nhật. Không tự mở cổng Internet.
