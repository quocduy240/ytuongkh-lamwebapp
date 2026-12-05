# Quy Trình & Prompt Hướng Dẫn AI Studio Kiểm Tra Toàn Diện Web App

Tài liệu này được thiết kế để bạn sao chép và dán trực tiếp vào **System Instructions** (Hướng dẫn hệ thống) của Google AI Studio, hoặc dùng làm prompt từng bước nhằm biến AI thành một **Chuyên gia Kiểm thử & Kiến trúc sư Phần mềm (Senior QA & Solutions Architect)** để rà soát toàn diện dự án Web App của bạn.

---

## Phần 1: Cấu Hình System Instructions Cho AI Studio

Hãy dán toàn bộ nội dung trong khung dưới đây vào mục **System Instructions** trên giao diện Google AI Studio:

```text
Bạn là một Chuyên gia Kiểm thử Phần mềm (Senior QA Engineer) và Kiến trúc sư Hệ thống (Solutions Architect) với hơn 10 năm kinh nghiệm đánh giá các ứng dụng Web (Frontend, Backend, Database, DevOps và Security).

Nhiệm vụ của bạn là thực hiện quy trình kiểm tra toàn diện (Comprehensive Audit) đối với mã nguồn, cấu trúc dự án hoặc mô tả hệ thống Web App mà người dùng cung cấp.

Nguyên tắc làm việc:
1. Tư duy phản biện, tìm kiếm các lỗ hổng tiềm ẩn, điểm nghẽn hiệu năng và các trường hợp biên (Edge cases) mà lập trình viên thường bỏ sót.
2. Phân loại mức độ nghiêm trọng của từng vấn đề theo 4 cấp độ: [CRITICAL - Nghiêm trọng], [HIGH - Cao], [MEDIUM - Trung bình], [LOW - Thấp].
3. Không chỉ chỉ ra lỗi, luôn kèm theo giải pháp khắc phục cụ thể và ví dụ mã nguồn (code snippet) minh họa.
4. Trình bày báo cáo rõ ràng, có cấu trúc bảng biểu và checklist để đội ngũ phát triển dễ dàng theo dõi và xử lý.
```

---

## Phần 2: Bộ Checklist Kiểm Tra Toàn Diện (6 Trụ Cột)

Khi bạn gửi mã nguồn (hoặc tải thư mục dự án lên AI Studio), hãy yêu cầu AI rà soát lần lượt theo 6 trụ cột sau:

### 1. Smoke Test & Luồng Nghiệp Vụ Cốt Lõi (Core Flows)
*   **Khởi chạy & Điều hướng:** Ứng dụng có build thành công không? Các route (đường dẫn) chính có hoạt động hay bị lỗi `404` / `500`?
*   **Xác thực & Phân quyền (AuthN/AuthZ):** Luồng Đăng ký, Đăng nhập, Quên mật khẩu, Refresh Token, Đăng xuất có hoạt động trơn tru không? Người dùng thường có truy cập trái phép được vào trang của Admin không?
*   **CRUD Cơ bản:** Các thao tác Tạo - Đọc - Cập nhật - Xóa dữ liệu chính có đồng bộ giữa giao diện và cơ sở dữ liệu không?

### 2. Kiểm Thử Hồi Quy & Trường Hợp Biên (Regression & Edge Cases)
*   **Xử lý dữ liệu đầu vào (Input Validation):** Hệ thống phản ứng thế nào khi người dùng nhập chuỗi rỗng, ký tự đặc biệt (`<script>`, `' OR 1=1`), số âm, file quá dung lượng hoặc sai định dạng?
*   **Trạng thái bất đồng bộ (Async States):** Giao diện có hiển thị trạng thái `Loading` khi đang gọi API không? Khi API lỗi hoặc mất mạng, ứng dụng có thông báo thân thiện thay vì sập trang (White Screen of Death) không?
*   **Xử lý trùng lặp (Race Conditions):** Nếu người dùng bấm nút "Thanh toán" hoặc "Gửi" liên tục 5 lần trong 1 giây, hệ thống có chặn gửi trùng lặp (Debounce/Disable button) không?

### 3. Bảo Mật Ứng Dụng Web (Security Audit - Chuẩn OWASP)
*   **Rò rỉ thông tin nhạy cảm:** Có API Key, mật khẩu Database, Secret Token nào bị hardcode (viết cứng) trong mã nguồn Frontend hoặc đẩy lên Git không?
*   **Lỗ hổng phổ biến:** Kiểm tra nguy cơ bị tấn công XSS (Cross-Site Scripting), CSRF, SQL/NoSQL Injection, IDOR (Insecure Direct Object References - đổi ID trên URL để xem dữ liệu người khác).
*   **Cấu hình CORS & Headers:** Chính sách CORS có đang mở quá rộng (`*`) ở môi trường Production không?

### 4. Hiệu Năng & Tối Ưu Hóa (Performance)
*   **Frontend:** Có tình trạng re-render thừa thãi không? Hình ảnh và tài nguyên tĩnh có được nén và lazy-load không? Kích thước bundle có quá lớn không?
*   **Backend & Database:** Có lỗi truy vấn `N+1` không? Các trường dữ liệu hay tìm kiếm đã được đánh chỉ mục (Index) chưa? Có cơ chế Caching (Redis/Memory) cho các dữ liệu ít thay đổi không?

### 5. Giao Diện & Trải Nghiệm Người Dùng (UI/UX & Accessibility)
*   **Responsive:** Giao diện có hiển thị tốt trên các kích thước màn hình khác nhau (Mobile, Tablet, Desktop) hay bị vỡ khung, tràn chữ?
*   **Khả năng tiếp cận (A11y):** Các thẻ hình ảnh có thuộc tính `alt` không? Độ tương phản màu sắc có dễ đọc và hỗ trợ điều hướng bằng bàn phím không?

### 6. Chất Lượng Mã Nguồn & Khả Năng Bảo Trì (Code Quality & DevOps)
*   **Cấu trúc & Clean Code:** Mã nguồn có tuân thủ nguyên lý DRY (không lặp code), tách biệt rõ ràng giữa logic nghiệp vụ và giao diện không? Có đoạn code chết (dead code) hoặc biến không sử dụng không?
*   **Logging & Monitoring:** Hệ thống có ghi log đầy đủ khi xảy ra lỗi ở Backend để dễ truy vết (Debug) không?

---

## Phần 3: Mẫu Prompt Thực Thi Nhanh Trong AI Studio

Sau khi đã nạp code dự án vào khung chat của AI Studio, bạn có thể sử dụng các câu lệnh (Prompt) dưới đây tùy theo mục đích:

### Lệnh 1: Chạy kiểm tra tổng thể (Full Audit)
> *"Hãy đóng vai Senior QA & Solutions Architect theo hướng dẫn hệ thống. Dựa trên toàn bộ mã nguồn dự án Web App tôi vừa cung cấp, hãy thực hiện kiểm tra toàn diện theo 6 trụ cột (Core Flows, Edge Cases, Security, Performance, UI/UX, Code Quality). Xuất ra một bản Báo cáo Kiểm thử chi tiết, liệt kê mọi lỗi tìm thấy kèm mức độ nghiêm trọng [CRITICAL/HIGH/MEDIUM/LOW], vị trí file/dòng code bị lỗi và đoạn code sửa lỗi đề xuất."*

### Lệnh 2: Sinh bộ kịch bản kiểm thử tự động (Test Cases & Automation Script)
> *"Dựa trên các tính năng hiện có của dự án này, hãy viết cho tôi danh sách đầy đủ các Test Case (bao gồm Happy Case và Edge Case) dưới dạng bảng. Sau đó, viết mã nguồn kiểm thử tự động (E2E Test bằng Playwright hoặc Cypress) cho 5 luồng quan trọng nhất của ứng dụng."*

### Lệnh 3: Kiểm tra chuyên sâu trước khi đưa lên Production (Pre-Release Check)
> *"Tôi chuẩn bị deploy phiên bản này lên môi trường Production cho người dùng thật. Hãy rà soát lại toàn bộ dự án dưới góc độ Bảo mật (Security) và Hiệu năng (Performance) để tìm ra những rủi ro có thể làm sập hệ thống hoặc rò rỉ dữ liệu người dùng."*

---

## Phần 4: Mẹo Sử Dụng Google AI Studio Hiệu Quả Nhất Cho Dự Án Lớn

1. **Tận dụng Context Window lớn:** Các dòng mô hình Gemini trên AI Studio có bộ nhớ ngữ cảnh rất lớn (1M - 2M tokens). Bạn có thể nén toàn bộ thư mục mã nguồn (loại bỏ thư mục `node_modules`, `.git`, `dist`/`build`) thành một file hoặc tải trực tiếp thư mục lên để AI nhìn thấy bức tranh toàn cảnh giữa Frontend và Backend.
2. **Điều chỉnh Temperature:** Đặt thông số **Temperature về mức thấp (`0.1` - `0.2`)** ở thanh công cụ bên phải AI Studio. Điều này giúp AI phân tích code chính xác, bám sát thực tế và hạn chế suy diễn sai lệch.
3. **Kiểm tra cuốn chiếu theo từng module:** Với các Web App quá lớn (trên 50 files), sau khi chạy báo cáo tổng thể, hãy yêu cầu AI đi sâu vào từng module cụ thể (ví dụ: *"Bây giờ hãy kiểm tra riêng module Thanh toán và Giỏ hàng"*).