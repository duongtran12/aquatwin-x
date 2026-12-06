# Optimization

Module này chứa baseline cô lập sự cố, hàm mục tiêu đa tiêu chí và các thuật toán tìm kiếm phương án phục hồi.

## Hàm mục tiêu

Mỗi phương án nhận điểm từ 0 đến 100 dựa trên năm thành phần đã chuẩn hóa.

- Khả năng đáp ứng nhu cầu nước: 40%.
- Tuân thủ ngưỡng áp suất: 20%.
- Khả năng kiểm soát thất thoát: 20%.
- Phạm vi nút bị ảnh hưởng: 15%.
- Số thao tác vận hành: 5%.

Điểm là tổng có trọng số của các thành phần trên. Mức phục vụ dùng giá trị thấp nhất trong kịch bản; thất thoát là tổng thể tích của mọi lỗ rò tích lũy theo bước thời gian; áp suất dùng số nút vi phạm lớn nhất; phạm vi ảnh hưởng dùng hợp các nút bị ảnh hưởng qua mọi bước. Đây là tiêu chí xếp hạng mô phỏng, không phải xác nhận an toàn vận hành thực địa. Kết quả hiển thị áp suất thấp nhất, các nút giảm áp và thời điểm đóng/mở van để người dùng kiểm tra đánh đổi.

Ứng viên bị loại nếu WNTR không mô phỏng được, toàn bộ nút tiêu thụ bị ngắt khỏi nguồn hoặc không nút nào nhận được nước sau thời điểm đóng van. Các trường hợp giảm mức phục vụ hoặc thiếu áp cục bộ vẫn được giữ trong bảng để thấy rõ đánh đổi. Danh sách van thực phải được đối chiếu với hồ sơ hiện trường trước khi dùng đề xuất.

## Exhaustive search

Với 12 van và tối đa hai thao tác đóng van, hệ thống đánh giá 79 tổ hợp. Baseline đóng van đầu/cuối của mỗi ống sự cố khác nhau, không lặp lại thao tác khi một ống có nhiều lỗ rò. Baseline vẫn được mô phỏng riêng nếu vượt giới hạn thao tác của lượt tìm kiếm.

```bash
python -m optimization.cli exhaustive
```

Các trạng thái bình thường và sự cố được mô phỏng một lần rồi tái sử dụng. Mỗi ứng viên chỉ cần chạy thêm trạng thái phục hồi. Kết quả mặc định được ghi tại `optimization/outputs/exhaustive.json`.

## Genetic Algorithm

Mỗi chromosome có 12 gene nhị phân tương ứng với 12 van. Gene bằng 1 biểu thị van được đóng. Thuật toán mặc định sử dụng quần thể 20 cá thể, chạy 20 thế hệ và giới hạn tối đa hai thao tác.

```bash
python -m optimization.cli ga
```

Các tham số có thể điều chỉnh trực tiếp từ dòng lệnh.

```bash
python -m optimization.cli ga --population-size 30 --generations 40 --mutation-rate 0.15 --seed 42
```

Thuật toán lưu cache theo chromosome, vì vậy một phương án lặp lại giữa các thế hệ chỉ được mô phỏng một lần. Kết quả và lịch sử fitness được ghi tại `optimization/outputs/ga.json`.

Mỗi lượt GA giới hạn tối đa 120 ứng viên thủy lực duy nhất. Khi đạt giới hạn, kết quả đánh dấu `evaluation_budget_exhausted`; phương án đứng đầu chỉ tốt nhất trong phần đã tìm, không được gọi là tối ưu toàn cục. Baseline đa ống được đánh giá riêng, kể cả khi nó vượt giới hạn thao tác GA. API trả tối đa `top_k` phương án hợp lệ cùng baseline để so sánh.

## So sánh thuật toán

Sau khi chạy exhaustive search và GA, tạo bảng đối chiếu bằng lệnh sau.

```bash
python -m optimization.cli compare
```

File `optimization/outputs/comparison.json` cho biết chênh lệch điểm, số phương án đã đánh giá, thời gian chạy và GA có tìm được nghiệm tối ưu toàn cục hay không.

