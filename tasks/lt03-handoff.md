# LT03 · Huấn luyện và đánh giá

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

Chạy trong Docker theo tiền tố LT01. [Bộ phát hiện](../simulation/ltown/detector.py) dùng 7 mẫu cách nhau 5 phút, xu hướng 15 và 30 phút, so với quá khứ và trung vị mạng. [Lệnh huấn luyện](../simulation/ltown/train.py) dùng hồi quy logistic có trọng số hai lớp, chuẩn hóa trên train và tối ưu L-BFGS với phạt L2.

```sh
python -m simulation.ltown.train fit
python -m simulation.ltown.train evaluate
python -m pytest -q simulation/tests/test_ltown_detector.py
```

[Tham số đã khóa](../data/processed/ltown/detector.json) · [Chọn ngưỡng, thử nạp lại](../data/processed/ltown/validation.json) · [Kết quả test, demo và ma trận nhầm lẫn](../data/processed/ltown/evaluation.json). Kiểm thử thiếu số đo và gom cảnh báo đạt 1/1. Bản nạp lại trả điểm giống hệt. Ngưỡng model 0,90, một mốc. Quy tắc đối chứng dùng mức giảm áp lớn nhất trong 30 phút, ngưỡng 0,103 m qua hai mốc.

| Kiểm tra 6 sự kiện mô phỏng | Phát hiện | Bỏ sót | Báo nhầm | Độ trễ các vụ bắt được | Precision / recall / F1 từng mốc |
| --- | --- | --- | --- | --- | --- |
| Logistic Regression | 5 | 1 | 0 | 0 phút theo bước 5 phút | 1,00 / 0,341 / 0,508 |
| Quy tắc giảm áp | 5 | 1 | 2 | 5 phút | 0,75 / 0,409 / 0,529 |

Tổng thời gian quan sát âm tính sau khởi động là 10 giờ 40 phút. Hai báo nhầm của quy tắc ở ca tăng nhu cầu. Hồi quy giảm báo nhầm ở mức phát hiện sự kiện bằng nhau trong mẫu này, nhưng F1 từng mốc thấp hơn. Mô hình nhạy với lúc xuất hiện thay đổi, có thể bỏ sót rò kéo dài. Tập nhỏ và mô phỏng. Ca demo p257 có một sự kiện phát hiện ngay mốc bắt đầu, không dùng để chọn ngưỡng. LT08 dùng chính JSON model và 36 kênh theo thứ tự đã khóa.
