# VH06 · Thu hồi bàn giao và đối chiếu việc đang dở

Đầu vào `889a0ce` · FR07–08 · T05. Trước đây ca kẹt khi người nhận vắng mặt. Nay `shift`, `reassignment` và `operations` giữ một người có trách nhiệm, kiểm lượt và phiên bản trong giao dịch. Bổ sung sự kiện JSON, trạng thái tạm giữ, tin thu hồi tối thiểu trong `evidence`, danh bạ pilot và giao diện nhận, từ chối, thu hồi, đối chiếu. Không đổi bảng. Khi lùi dùng bản sao VH05 riêng, bảo toàn dữ liệu mới để đối chiếu các lượt đang giữ trước khi mở ghi.

- `python -m pytest -q backend/tests` 94 đạt rồi bổ sung thử khóa tài khoản, `pytest -q backend/tests/test_reassignment.py` 4 đạt. Nhận và thu hồi song song có đúng một lệnh ghi, thiếu căn cứ và phản hồi muộn bị từ chối. `npm --prefix frontend test` 33 đạt, Vite pilot thành công.
- `node scripts/vh/reassign.cjs` từ bản sao VH05 đã nâng cấp, Edge 390 và 1440, 4 tài khoản. Tổ 02 nhận một lần nhấn, giao 03, trưởng ca thu hồi, 03 nhận thông báo tối thiểu và GET cũ trả 403. Tạm giữ và đối chiếu xong trả 02, v4 → v11. Xem `output/van-hanh/VH06/reassign.log` và `recall.png`, `hold.png`, `release.png`.
- Đối chiếu ảnh chưa gửi qua lời xác nhận, máy chủ chưa đọc được nháp trên thiết bị vắng mặt. VH09, VH15–16 bổ sung kiểm tra chứng cứ và đồng bộ. VH07 dùng phiếu p257 đã nhận.
