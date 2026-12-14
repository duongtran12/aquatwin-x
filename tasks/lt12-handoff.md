# LT12 · Ghi nhận và tái cấp

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

[API hiện trường](../backend/app/services/field.py) · [Form](../frontend/src/operations/Field.jsx). Chạy `docker exec -i aquatwin-ltown-api python -` với TestClient và Chromium. [Đúng lịch](../data/processed/ltown/finish-84f1ec7/lt12-normal.json) · [gia hạn, thiếu áp và van kẹt](../data/processed/ltown/finish-84f1ec7/lt12.json). Đòi đủ thao tác van, sửa xong và từng điểm cấp lại. Khi đo 8 m phải ghi người phụ trách, chốt trả 409. Đo lại 25 m đủ ở mọi điểm mới chốt được. Van kẹt trả về bản nháp, giữ phiếu cũ và thêm trạng thái van vào ca cần xét lại.

Ngắt POST field trong Chromium, [mở lại bản chờ gửi](../data/processed/ltown/finish-84f1ec7/lt12-offline.png), [gửi và tải lại](../data/processed/ltown/finish-84f1ec7/lt12.png). Một bản chờ trên trình duyệt cho mỗi ca, dùng event_id và revision chống gửi trùng. LT13 dùng operation_events, work và field.
