# LT11 · Duyệt và bàn giao

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

[Workflow](../backend/app/services/workflow.py) · [Màn duyệt](../frontend/src/operations/Handover.jsx). Chạy TestClient bằng `docker exec -i aquatwin-ltown-api python -` trên ca p123. Trình → trả có lý do → đổi lịch 02:05 → chạy lại WNTR → trình → duyệt đồng thời từ hai yêu cầu. Cùng id và revision, chỉ một bản duyệt. Duyệt/trả mâu thuẫn, sửa giờ, đổi van và cô lập lại trả 409. Chromium tải phiếu work-p123.txt sau khi mở lại. [Hồ sơ](../data/processed/ltown/finish-84f1ec7/lt11.json) · [Phiếu](../data/processed/ltown/finish-84f1ec7/work.txt) · [Nháp](../data/processed/ltown/finish-84f1ec7/notice.txt) · [Ảnh](../data/processed/ltown/finish-84f1ec7/lt11.png).

Các nhóm thông báo gom theo trạng thái và khoảng giờ tại nút. LT12 dùng work.points, actions và checksum. Duyệt diễn tập, tài liệu tiếng Việt.
