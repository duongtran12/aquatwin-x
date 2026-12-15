# LT02 · Dữ liệu có đối chứng

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

Đã chạy trong Docker như LT01, thay phần lệnh Python bằng từng dòng sau.

```sh
python -m simulation.ltown.dataset --pilot
python -m simulation.ltown.dataset --workers 4
python -m simulation.ltown.validate_dataset
```

- [Thử một cặp](../data/processed/ltown/pilot/manifest.json) mất 7,6 s gồm thời gian khởi động, 13.488 byte NPZ. [Lượt đầy đủ](../data/processed/ltown/dataset/manifest.json) mất 52,36 s. WNTR 1.5.0 giải 31 cặp, 0 ca bị loại. [Mã tạo](../simulation/ltown/dataset.py) và [cấu hình thủy lực](../simulation/ltown/hydraulics.py) dùng seed 25704, nhiễu giả định 0,02 m và 0,00002 m³/s. Ca diễn tập giữ số đo WNTR gốc.
- [Kiểm tra dữ liệu](../data/processed/ltown/dataset/audit.json) qua [script](../simulation/ltown/validate_dataset.py) xác nhận 18/6/6 cặp train/validation/test và một cặp demo riêng p257. Tập test có hai cặp nhu cầu tăng. Tập train trước cắt cửa sổ gồm 264 mốc rò và 600 mốc âm. Không trùng nhóm, mã ống, cấu hình nhu cầu và chuỗi giữa các tập. Chưa đánh giá trên mạng thực.
- LT03 đọc NPZ theo thứ tự 36 kênh. Chỉ lấy phần có nhãn trước thời điểm cô lập. Mẫu cuối chuỗi 2 giờ là biên dừng, không dùng làm đầu vào train.
