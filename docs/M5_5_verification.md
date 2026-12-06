# M5.5 — Kiểm chứng tích hợp WNTR real

Ngày chạy: 2026-12-06. Mạng: `simulation/networks/aquatwin_demo.inp`; WNTR 1.5.0 trong Docker backend Python 3.12. Thời lượng mỗi kịch bản 6 giờ, bước 1 giờ. Thời gian dưới đây là một lần chạy trên máy phát triển; thời gian trên máy khác và mạng lớn có thể thay đổi đáng kể.

| Kịch bản | Điểm rò | Van baseline | Thất thoát sự cố (m³) | Sau cô lập (m³) | Mô phỏng sự cố (s) | Cô lập (s) | GA (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Một lỗ, payload cũ | 1 | 2 | 49.7831 | 16.5915 | 0.037 | 0.089 | 0.125 |
| Hai lỗ cùng P3 | 2 | 2 | 115.9919 | 33.1104 | 0.029 | 0.056 | 0.142 |
| Hai lỗ P3, P4 | 2 | 4 | 131.7384 | 32.9257 | 0.027 | 0.051 | 0.156 |
| Ba lỗ P3, P3, P4; mốc lệch nhau | 3 | 4 | 99.2574 | 16.5496 | 0.031 | 0.060 | 0.177 |

Cả 4 kịch bản qua kiểm tra; mỗi lần GA đánh giá 4 phương án. Phương án vi phạm ràng buộc an toàn được tính là không khả thi; bộ kiểm chứng chỉ thất bại khi có ngoại lệ mô phỏng. Bộ test backend: **103 passed**. Lệnh chạy lại:

```powershell
docker compose build backend
docker compose run --rm --no-deps backend python -m experiments.verify_multi_leak
docker compose run --rm --no-deps backend python -m pytest -q
```

Các kiểm tra gồm số bước và mốc thời gian, từng lỗ chỉ có lưu lượng trong khoảng `[start_time, repair_time)`, tổng lưu lượng và thể tích bằng tổng từng lỗ, thể tích cộng dồn đúng, phục hồi trước giờ đóng van trùng với sự cố, baseline không lặp van, số thao tác GA không vượt giới hạn, phương án GA có điểm hữu hạn. Một lỗ dùng payload cũ để kiểm tra tương thích.

WNTR thành công trong cả bốn trường hợp. Test giả lập mã lỗi WNTR, kết quả thiếu bước cuối và ngoại lệ không hội tụ xác nhận hệ thống báo lỗi theo giai đoạn; test `auto` xác nhận không chuyển sang demo khi WNTR không hội tụ. Đây là kiểm chứng trên mạng demo nhỏ và bộ GA rất gọn để chạy nhanh, chưa đo hiệu năng trên mạng phân phối thực tế hoặc nhiều seed. Mức giảm thất thoát là kết quả mô phỏng và phụ thuộc dữ liệu INP, registry van, nhu cầu cùng giả định kịch bản.
