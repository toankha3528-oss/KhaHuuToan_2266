# Changelog — KHT Laptop Store

## [1.0.0] - 2026-12-06
### Added
- **SCRUM-18:** Cơ sở dữ liệu SQLite chuẩn hóa 8 bảng (`users`, `categories`, `products`, `cart_items`, `orders`, `order_items`, `reviews`, `idempotency_keys`) và dữ liệu mẫu 16 laptop, 5 danh mục, 2 tài khoản, 2 đơn hàng.
- **SCRUM-19, SCRUM-20, SCRUM-21:** Hệ thống REST API chuẩn OpenAPI 3.0 cho xác thực (scrypt + JWT), sản phẩm (phân trang, tìm kiếm, lọc đa tiêu chí), giỏ hàng, đặt hàng nguyên tử có `Idempotency-Key` và quản trị Admin.
- **SCRUM-8..17, SCRUM-22..25:** Giao diện Web Responsive đầy đủ 6 màn hình: Trang chủ, Danh sách & Tìm kiếm, Chi tiết Laptop, Giỏ hàng & Thanh toán, Tài khoản & Lịch sử đơn hàng, Admin Dashboard.
- **SCRUM-26:** Bộ 20 test case kiểm thử tích hợp API tự động (`npm test`) đạt tỷ lệ Pass 100%.
- **SCRUM-27:** Cấu hình đóng gói triển khai (`Dockerfile`, `start.bat`, hướng dẫn cài đặt & tài khoản mẫu).
