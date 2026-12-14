# LT01 · Mạng, cảm biến và hợp đồng

Nền `50a5596` · `codex/ltown-end-to-end` · Đã kiểm chứng

- Đã đóng gói [INP gốc và hướng dẫn](../simulation/ltown/README.md), [cấu hình](../simulation/ltown/config.py), [ca rò](../simulation/ltown/leak.json), [ca bảo trì](../simulation/ltown/maintenance.json) và [lệnh chuẩn bị](../simulation/ltown/prepare.py).
- Đã chạy hai lần từ gốc trên Docker. Kết quả [nhập lần đầu](../data/processed/ltown/prepare-201.json) HTTP 201 và [tái sử dụng theo hash](../data/processed/ltown/prepare-200.json) HTTP 200, cùng 289 mốc tới 86.400 s. WNTR 1.5.0 real, 33 nút áp lực và 3 liên kết lưu lượng khớp danh sách CSV. Kiểm tra nền theo INP gốc. Các bài diễn tập đặt PDD 15 m vì INP thiếu ngưỡng và WNTR đọc 0,07 m mặc định.
- Hợp đồng ví dụ cho LT04 dùng mạng l-town-24h, mốc tính bằng giây. Cảm biến trong LT02 lấy áp lực m và lưu lượng m³/s từ kết quả WNTR. Các giá trị dưới đây là ví dụ cấu trúc dữ liệu.

```json
{"network_id":"l-town-24h","type":"maintenance","pipe_id":"p123","planned_start":7200,"planned_end":14400,"leaks":[]}
```

```powershell
docker run --rm -i --mount "type=bind,source=$($PWD.Path),target=/app" -w /app -e OPENBLAS_NUM_THREADS=1 -e OMP_NUM_THREADS=1 aquatwin-x-main-backend:latest python -m simulation.ltown.prepare
```

LT02 dùng manifest trên, giữ riêng p257. LT04 nhận loại ca và lịch độc lập. Các tệp bằng chứng trong data/processed là đầu ra cục bộ.
