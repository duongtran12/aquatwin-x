# Báo cáo triển khai AquaTwin-X · 15/12/2026

**Kết luận** — [Website HTTPS](https://aquatwinx.vanhoang.online/) đã chạy trên EC2 hiện có. Đủ cơ sở để dùng đến hết 19/12/2026 cho nhóm nhỏ với 1 phép mô phỏng nặng tại một thời điểm. Không cần để máy cá nhân bật. Không quay video. [PRD](../../tasks/prd-aquatwin-x-pilot.md) · [Kế hoạch theo phiên](../../tasks/implementation-plan-aquatwin-x-pilot.md).

## 1. Cách sử dụng

1. Mở [Minh họa](https://aquatwinx.vanhoang.online/?page=guide) và nhập mã riêng. Chủ dự án xem mã trong `%LOCALAPPDATA%\AquaTwin-X-Pilot\private.json` trên máy Windows. Tệp này chứa toàn bộ mã. Chỉ chuyển đúng giá trị của từng người qua kênh riêng. Không chiếu tệp trong lúc trình bày.
2. `ks-01` là kỹ sư, `truong-ca-01` là trưởng ca, `hien-truong-01` và `hien-truong-02` là hai người hiện trường, `xem-01` chỉ xem. Đây là định danh tạm, không nhập tên thay cho mã. Mỗi vai nên dùng một trình duyệt hoặc thiết bị riêng. Các mã hết hiệu lực lúc **00:00 ngày 20/12/2026, UTC+7**. Hết hạn không tự tắt EC2.
3. Chọn **Giữ nước khi sửa ống → So sánh A/B → Hỏi về đoạn này**. Chọn dùng Gemini rồi hỏi “Vì sao thêm hai thao tác?”. Kiểm tra nhãn nguồn. Thử **Từ cảnh báo đến chốt ca → Đo 04:02 → Đo 04:05** để phân biệt dự báo và đo lại.
4. Android Chrome dùng menu cài đặt ứng dụng hoặc thêm vào màn hình chính. iPhone Safari dùng Chia sẻ → Thêm vào màn hình chính. Mở từ biểu tượng rồi đăng nhập trong cửa sổ vừa cài. Có thể phải nhập lại mã khi mở phiên mới. Xem [hướng dẫn cài PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
5. Dùng [bản Docker cục bộ](http://127.0.0.1:5191/?page=guide) nếu mạng Internet mất. Bản Docker dùng mã cục bộ và cơ sở dữ liệu khác. Không nhập cùng ca trên hai máy chủ rồi kỳ vọng tự đồng bộ.

## 2. EC2 và chi phí

AWS CLI đã đối chiếu tài khoản với máy chủ được chỉ định. Free Plan đang ACTIVE, số dư ghi nhận **158,806801 USD**, hết hạn theo API vào 18/04/2027 nếu còn tín dụng. AWS có thể kết thúc gói sớm khi dùng hết tín dụng. Danh sách get-free-tier-usage trả rỗng, không lấy đó làm bằng chứng chi phí bằng 0. Xem [GetAccountPlanState](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetAccountPlanState.html) và [điều kiện gói](https://docs.aws.amazon.com/us_en/awsaccountbilling/latest/aboutv2/free-tier-plans.html).

**Cửa sổ dự toán** từ 14:00 ngày 15/12 đến 00:00 ngày 20/12 theo UTC+7. Tính tròn 106 giờ liên tục. Đơn giá t3.small lấy từ Pricing API, ổ đĩa từ [bảng giá Sydney](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/ap-southeast-2/index.csv). Đây là chi phí gộp của hạ tầng đang chạy cả hai ứng dụng, trước khi dùng tín dụng.

| Khoản | Phép tính bằng USD | Ước tính |
|---|---|---:|
| EC2 Linux t3.small On-Demand, ap-southeast-2 | 106 × 0,0264 | 2,7984 |
| 1 IPv4 công khai [theo giá VPC](https://aws.amazon.com/vpc/pricing/) | 106 × 0,005 | 0,5300 |
| EBS gp3 12 GiB, IOPS 3000, 125 MiB/s | 12 × 0,096 × 106 / 744 giờ tháng 12 | 0,1641 |
| **Tổng nền ước tính** | | **3,4925** |

Theo riêng ba khoản này, tín dụng ước còn 155,31 USD. Không tạo thêm máy, IP, ổ đĩa, RDS, S3 hoặc SNS. Không nâng cấp gói. Không gọi [Cost Explorer API tính phí theo yêu cầu](https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/).

**Điều kiện của ước tính** — chưa cộng lưu lượng ra ngoài định mức, dịch vụ khác trong tài khoản, thuế, snapshot và phần vượt CPU credit. Máy ở chế độ [T3 Unlimited](https://docs.aws.amazon.com/us_en/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode-concepts.html). Không có cam kết hóa đơn tuyệt đối bằng 0. Nên kiểm tra lại số dư trước buổi báo cáo. Không thay đổi máy dùng chung khi tín dụng giảm bất thường. Địa chỉ đang dùng không có Elastic IP trong danh sách khu vực. Sau stop/start cần kiểm tra lại DNS.

## 3. Kiểm chứng trên bản thực thi

| Mục | Kết quả |
|---|---|
| Máy chủ chung | 2 vCPU, 1905 MiB RAM, không swap. Trước triển khai còn 1295 MiB khả dụng. Sau khi chạy, một lần đọc cho thấy 1133 MiB khả dụng và ổ gốc còn khoảng 6,6 GiB sau dọn gói cài |
| Cách chạy | Nginx theo hostname riêng, chuyển /api tới 127.0.0.1:18261. Container aquatwin-pilot bị giới hạn 0,60 CPU và 640 MiB. Nguồn backend f75a68f kèm lớp pilot. Dữ liệu, mã và tệp cấu hình riêng với MajorMatch |
| WNTR | Khởi tạo 3 mẫu chuẩn trên EC2. Thử chạy p123 mới trong DB tạm của container, 25,6 giây cho cả khởi tạo dịch vụ thử, cô lập và mô phỏng. Hai thao tác, 0 phút-nút mất cấp, 0 phút-nút thiếu. Không phát sinh OOM. Đây là một lượt đo, chưa phải kiểm thử tải |
| API | 5 mã cá nhân trả đúng vai. Không mã đọc ca mẫu trả 401. Viewer thử tạo ca trả 403. Ca mẫu p257 khớp 600 phút-nút. Endpoint trạng thái nội bộ không công khai |
| Gemini | Đã gọi thật trên Docker và EC2 với câu hỏi so sánh ca mẫu. Provider trả gemini với căn cứ cost và route. Dữ liệu mẫu được kiểm tra phía server. Không có bài thử phân tích lịch sử bằng Gemini |
| Điện thoại | 33 kiểm thử frontend qua. Chromium 390×844 đăng nhập, xem 120 → 0 phút, mở 3D, kiểm tra 12 m và 17 m đúng thời điểm, 6/6 điểm, thử trang mất mạng. Hồ sơ Chromium thường không có lỗi manifest hoặc điều kiện cài đặt. Chưa cài thực trên Android/iPhone |
| Dịch vụ cũ | MajorMatch trả HTTP 200 trước và sau, kể cả sau mô phỏng. Không khởi động lại container cũ. Chưa kiểm tra từng chức năng bên trong MajorMatch |

## 4. Gemini và lựa chọn hạ tầng

**Hiện tại** ứng dụng tự nhận dạng chủ đề, tính số và soạn các câu dựa trên hồ sơ. Gemini chỉ chọn thứ tự các mã căn cứ cho câu đủ điều kiện trong ca mẫu. Bản thực hành có giải thích cục bộ. Model phát hiện nghi rò và WNTR chạy trên EC2, độc lập với Gemini. Khóa Gemini được chuyển qua SSH, đặt trên vùng tạm /run của máy chủ, gắn chỉ đọc vào API. Sau khi EC2 khởi động lại, cần nạp lại khóa nếu muốn gọi Gemini. Nếu thiếu khóa hoặc lỗi API, ứng dụng quay về câu trả lời cục bộ. Giới hạn ứng dụng hiện là 20 lượt mỗi ngày UTC cho mỗi tiến trình, khởi động lại tiến trình sẽ đặt lại bộ đếm. Không gửi hồ sơ riêng vào [dịch vụ miễn phí](https://ai.google.dev/gemini-api/docs/pricing).

**Đề xuất** xây chatbot theo ba phạm vi. Cách dùng lấy hướng dẫn theo vai và màn hình. Ca đang xem dùng dữ kiện WNTR, phương án và đo thực hành. Lịch sử dùng truy vấn tổng hợp có bộ lọc và liên kết về hồ sơ. Câu trả lời cần chứng cứ, được phép nói thiếu dữ liệu và không có quyền thao tác van hoặc duyệt phiếu.

| Phương án | Quyết định |
|---|---|
| EC2 chung | Đã chọn. Dùng trọng số đã train, một phép tính nặng mỗi lượt. Ưu tiên mẫu dựng sẵn để trình bày nhanh. Không train lại trên máy chung |
| [Hugging Face Spaces](https://huggingface.co/docs/hub/spaces-gpus) | Chỉ cân nhắc cho mô hình thử tách biệt. Máy miễn phí có thể ngủ khi không dùng, không chọn làm nơi lưu DB hoặc thành phần bắt buộc của ca |
| Laptop qua HTTPS | Chỉ bổ sung nếu hàng chờ dài hoặc thiếu RAM. Máy tự kết nối lấy việc, báo trạng thái và trả kết quả. Chưa cài worker hay theo dõi laptop từ xa |
| [ngrok](https://ngrok.com/docs/pricing-limits/free-plan-limits) | Có thể thử ngắn hạn. Hạn mức gói miễn phí và phụ thuộc máy cá nhân không cần thiết khi đã có tên miền và EC2 |

## 5. Phần còn thiếu và vận hành

- Bản thí điểm dùng mã cá nhân có hạn, SQLite lưu mã băm, quyền thao tác vẫn theo vai. Hai người hiện trường cùng vai có thể thấy chung hộp tin. Chưa có đăng ký, đổi mật khẩu, giao đích danh có kiểm soát, trạng thái đọc cá nhân hay push khi đóng app. Không dùng dữ liệu khách hàng thật.
- Trình duyệt đang mở thăm dò hộp tin khoảng 7,5 giây. Các phiên trên cùng EC2 dùng chung DB, một số màn hình cần tải lại để thấy thay đổi. Trang dự phòng chỉ báo mất mạng. Chưa đồng bộ ngoại tuyến đầy đủ. Thông báo iOS cần ứng dụng trên màn hình chính và quyền người dùng theo [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- Không tự động triển khai lại từ GitHub. Tệp tại `deploy/pilot` mô tả lớp chạy riêng. Máy chưa cài plugin Compose, bản thực tế dùng docker run với secret gắn từ /run/aquatwin-private. Khi cần lùi, đưa riêng site AquaTwin-X về trang bảo trì, kiểm tra `nginx -t`, reload rồi dừng riêng container aquatwin-pilot. Giữ DB trong `/srv/aquatwin-x/data`. Không dừng EC2 hay thay đổi chứng chỉ MajorMatch.
- Nếu cần thu hồi mã sớm, quản trị cập nhật enabled=0 theo username trong members.db. Không gửi toàn bộ tệp mã. Trước khi đổi schema, sao lưu cơ sở dữ liệu chính và bảng thành viên riêng, kiểm tra khôi phục. Sau 19/12 cần quyết định tiếp tục hay đóng site. Hết hạn truy cập không xóa hồ sơ.
