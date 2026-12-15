# LT14 · Kiểm định mở rộng và tải

Nền 84f1ec7 · codex/ltown-end-to-end · Đã kiểm chứng

Chạy `docker exec -i aquatwin-ltown-api python -m simulation.ltown.benchmark`. [Mã](../simulation/ltown/benchmark.py) · [Số liệu từng ống, cỡ rò và khung giờ](../data/processed/ltown/finish-84f1ec7/benchmark.json). 12 ống mới, 3 diện tích × 4 khung nhu cầu, có cặp bình thường. 29,84 s, RSS đỉnh tiến trình chính 265752 KiB, tiến trình con lớn nhất 239476 KiB. CART độ sâu 4 huấn luyện trên cùng tập train, ngưỡng cố định 0,5. Không dùng tập này chỉnh model.

| Điều kiện | Logistic phát hiện / báo nhầm | CART phát hiện / báo nhầm |
|---|---|---|
| Số đo WNTR sạch | 6/12 · 0 | 11/12 · 33 |
| Thêm nhiễu 0,05 m và 0,05 L/s | 7/12 · 0 | 0/12 · 25 |
| Thiếu kênh đầu trong 3 mốc quanh lúc rò, chỉ chấm được 50% cửa sổ | 0/12 · 0 | 9/12 · 21 |

Logistic có trung vị trễ 0 phút trên các vụ phát hiện. CSV mô phỏng 2019, 105120 mốc. Tính một sự kiện khi ít nhất một ống chuyển từ 0 sang có rò, gộp cùng mốc. Cửa sổ ghép 30 phút. Logistic bắt 8/19, 22,17 cảnh báo ngoài cửa sổ/ngày. CART 10/19 và 28,63/ngày. Nền có rò liên tục nên cảnh báo ngoài cửa sổ chỉ là sai theo tiêu chí phát sinh mới. Giữ model ở mức minh họa, cần kỹ sư xác minh. Dữ liệu chưa đủ kiểm định định vị, ước lượng L/s hay triển khai thực tế.

[Đo TestClient đồng thời](../data/processed/ltown/finish-84f1ec7/lt14.json) bằng Python ThreadPoolExecutor qua docker exec. Hai ca p257 và p123 cho 5 và 0 nút mất cấp lúc 02:00, thời gian tính 22,24 và 13,81 s. [Giới hạn](../backend/app/api/operations.py) hai lượt tính mỗi process, yêu cầu thứ ba khi hết chỗ trả 429. Cache 64 khung theo DB, UUID phương án bất biến, pha, giây. 28 hit / 2 miss. Trung vị đọc lại 43 và 100 ms, lần đầu 88 và 243 ms. LT15 chạy một worker. [Kiểm định lại trên model bản giao 3cc505c77b91](../data/processed/ltown/finish-84f1ec7/final/benchmark.json) cho cùng chỉ số trên tất cả các nhóm và CSV năm 2019.
