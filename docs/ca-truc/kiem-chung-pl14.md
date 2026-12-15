# PL14 · Biên bản kiểm chứng kỹ thuật

Bản chạy EC2 `770dd28`. Mốc ngày 15/12/2026. Các tệp trong `output/playwright/pilot/` nằm trên máy triển khai, được loại khỏi Git. Không đưa vào repo mã truy cập, thông tin hồ sơ cá nhân, ảnh người dùng hoặc cơ sở dữ liệu.

| Lệnh hoặc phép thử | Vị trí và kết quả |
|---|---|
| `.venv/Scripts/python.exe -m pytest -q backend/tests simulation/tests` | `pytest2.log` có 129 đạt, một cảnh báo TestClient |
| `npm --prefix frontend test` | `frontpl.log` có 33 đạt |
| `node node_modules/vite/bin/vite.js build` trong frontend, thiết lập VITE_INVITE_PILOT=1 và VITE_API_URL trỏ về miền HTTPS | `vite.log`, tạo thư mục riêng `site2`, thêm manifest, icon và service worker qua `node deploy/pilot/site.cjs output/playwright/pilot/site2` |
| `deploy/pilot/verify_release.py` trong bản sao thử | `release.log`, ca p123 v19, 30 phiên bản, kiểm tra đọc PDF bằng PyMuPDF và ZXing, XLSX bằng openpyxl, thu hồi phiên, lỗi WNTR, phản hồi push giả lập 410 và truy vấn dự báo |
| `node deploy/pilot/check_sync.cjs` từ thư mục chứa qa, có Playwright và LT_CHROME | `sync.log`, 30 thay đổi, 5 phiên độc lập, p95 1529 ms đến sự kiện làm mới. Thử trước khi chỉnh chu kỳ thăm dò dự phòng. |
| Kiểm tra website bằng Playwright và Edge | `final.log`, `prod1440-0.png` đến `prod1440-3.png` và `prod390-0.png` đến `prod390-3.png`. Xác nhận preview version true và assistant p257 passed ở cả hai độ rộng |
| SQLite mới trên Windows và EC2 | 289 khung, 782 nút. Dấu lưu lượng của mốc đầu trên máy thử gồm giá trị âm và dương. Mốc ngoài lưới trả 422. Đầu vào lỗi trả 503. |
| HTTPS có phiên và không có phiên | 401, 403, quản trị 200. Kiểm tra ba tài liệu trên cùng ca có phần đầu SHA-256 giống nhau trước và sau cập nhật. CV `bc8ceefd73`, DX `f0ec733efe`, TB `db52512567`. Mã QR của CV chỉ gồm miền và mã tài liệu. |
| Đối chiếu sau phát hành | `PRAGMA quick_check` trả ok. Hiệu tập hợp từ bản sao lưu sang dữ liệu sau nâng cấp bằng 0 cho năm bảng cần giữ. Nginx kiểm tra hợp lệ. MajorMatch 200, container không khởi động lại. |

## Chạy lại có cách ly

1. Dùng bản sao thử riêng có backend, simulation, optimization, experiments và `deploy/pilot/pilot.py` đặt dưới tên `pilot.py` ở gốc bản sao. Chuẩn bị dữ liệu L-Town đã xử lý, mạng, van, khóa vai riêng và `ltown-examples.db` trong data. Không dùng DB pilot. Cài các gói trong backend/requirements.txt, cùng PyMuPDF và zxing-cpp cho công cụ kiểm tra.
2. Dùng `members.py` tạo thư mục `test-users` bên trong bản sao. Truyền `--members ks=engineer lead=lead lan=field bao=field view=viewer` và `--expires` là mốc tương lai có múi giờ. Từ gốc bản sao chạy Python với đường dẫn đầy đủ tới `deploy/pilot/verify_release.py`. Công cụ ghi ca, tạo và thu hồi tài khoản thử, xuất PDF ra thư mục cha.
3. Phép đo đồng bộ chỉ chạy với địa chỉ localhost cổng 8027, trên bản sao đặt tại qa, phục vụ bản web cùng nguồn với API. Mỗi lần chạy tạo 30 ca thử. Không đổi địa chỉ sang EC2. Dùng hồ sơ trình duyệt độc lập để tránh dùng chung cookie.

## Phát hành và quay lui

- Dùng ảnh phụ thuộc `aquatwin-pilot-deps:pl09` trên runtime L-Town có sẵn. Công thức ở `deploy/pilot/deps.Dockerfile`. Tiến trình hiện tại dùng `deploy/pilot/launch.sh` tại thư mục bản phát hành. Không chạy lại trình tạo thành viên trên dữ liệu đang hoạt động.
- Máy chủ giữ các bản trong `/srv/aquatwin-x/releases/`. Bản `770dd28` dùng cổng nội bộ 18264. Bộ khóa Web Push và mã băm quản trị được tham chiếu từ bản `4b79365`, giữ thư mục này. Bản tiền nhiệm dùng cổng 18262. Các tệp `backup`, `prior.conf`, `next.conf` và `rollback` lưu riêng theo bản trên máy chủ.
- Đã thử đọc bản sao SQLite bằng container biệt lập và kiểm tra tính toàn vẹn. Nếu buộc quay lui, người vận hành xác nhận tình trạng DB, dùng kịch bản `rollback` trong bản phát hành để khởi động bản trước, kiểm tra Nginx rồi chuyển lại. Xác minh API, hai website và người dùng. Không tự chép đè DB bằng bản sao cũ. Chưa thực hiện diễn tập mất toàn bộ máy chủ.
