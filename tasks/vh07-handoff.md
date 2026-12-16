# VH07 · Giữ số đo ngoài dải và truy nguyên đính chính

Đầu vào `f579153` · FR10 · T06 phần đo. Hai bài mới thất bại trước sửa, gồm 170 m vẫn được tính đạt và thiếu thiết bị. `measurement.py` kiểm dải, trạng thái cấp, giờ từng điểm và mã máy. `workflow` đóng băng quy tắc điểm lúc duyệt. `field`, `evidence`, `Field.jsx` và `time.js` lưu liên kết, mã số đang xét, giờ đồng bộ và ngày diễn tập. Thêm trường JSON, phiếu cũ dùng cấu hình diễn tập mặc định. Không dùng ngưỡng này ngoài L-Town. Muốn lùi, đóng ghi, giữ bản mới để đối chiếu số ngoài dải rồi chạy riêng bản VH06.

- `pytest -q backend/tests/test_reading_quality.py backend/tests/test_shift.py` 12 đạt. Kiểm 12, 15, 17, 170 m, thiếu nước dù áp cao, trùng giờ hai máy, cùng máy phải giải thích, qua ngày và gửi muộn khác điểm. `python -m pytest -q backend/tests` 97 đạt. `npm --prefix frontend test` 33 đạt, Vite pilot thành công.
- `node scripts/vh/measure.cjs` từ bản sao VH06. Edge 390×844, n350 lúc 04:02 ghi 170 m còn chờ, sửa 17 m cùng giờ và máy có liên kết về số cũ, giữ cả hai. `output/van-hanh/VH07/measure.log`, `pressure-170.png`, `pressure-17.png`.
- Chưa có cấu hình máy thật. VH08 dùng n347 trong năm điểm còn chờ của p257.
