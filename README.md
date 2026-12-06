# KHT Laptop Store (`KhaHuuToan_2266`)

Đồ án giữa kỳ cá nhân **Website Thương Mại Điện Tử Bán Laptop Chính Hãng** — Sinh viên thực hiện: **Kha Hữu Toàn (MSSV: 2380602266)**, Trường Đại học Công nghệ TP.HCM (**HUTECH**). Dự án được quản lý theo quy trình **Agile/Scrum** kết nối trực tiếp với **Jira (`SCRUM`)** và **GitHub (`toankha3528-oss/KhaHuuToan_2266`)**.

## 1. Tính năng hoàn thiện (100% 27 hạng mục Jira `SCRUM-1` → `SCRUM-27`)
- **Frontend UI (`SCRUM-1`, `SCRUM-8`, `SCRUM-22`):** Trang chủ hiện đại, sản phẩm nổi bật, danh mục nhanh, thanh tìm kiếm toàn trang, thiết kế responsive mobile-first.
- **Quản lý & Khám phá sản phẩm (`SCRUM-2`, `SCRUM-9..11`, `SCRUM-23..24`):** Danh sách 16+ mẫu laptop đa phân khúc, lọc theo nhu cầu/thương hiệu/RAM/ngân sách, sắp xếp, phân trang, xem chi tiết cấu hình & đánh giá.
- **Giỏ hàng & Đặt hàng (`SCRUM-3`, `SCRUM-12..14`, `SCRUM-25`):** Thêm vào giỏ, tăng/giảm/xóa số lượng, kiểm tra tồn kho thực tế, đặt hàng nguyên tử hỗ trợ `Idempotency-Key`, hủy đơn & hoàn tồn kho.
- **Tài khoản & Bảo mật (`SCRUM-4`, `SCRUM-15..16`, `SCRUM-20`):** Đăng ký, đăng nhập, băm mật khẩu `scrypt + salt`, xác thực JWT HMAC-SHA256, phân quyền `customer` / `admin`.
- **Admin Dashboard (`SCRUM-5`, `SCRUM-17`):** KPI doanh thu/đơn hàng/tồn kho, CRUD sản phẩm laptop, quản lý & cập nhật trạng thái đơn hàng, danh sách người dùng.
- **Backend REST API & CSDL (`SCRUM-6`, `SCRUM-18..21`):** Node.js + Express + SQLite 8 bảng + OpenAPI 3.0 JSON (`/api/docs/openapi.json`).
- **Kiểm thử & Triển khai (`SCRUM-7`, `SCRUM-26..27`):** 20 kiểm thử tích hợp API tự động (`npm test`), `Dockerfile`, `start.bat`.

## 2. Tài khoản hệ thống (Demo)
| Vai trò | Email (ID) | Mật khẩu (PW) |
|---|---|---|
| **Quản trị viên (Admin)** | `admin@khtlaptop.vn` | `Admin@123456` |
| **Khách hàng (Customer)** | `khachhang@khtlaptop.vn` | `User@123456` |

## 3. Hướng dẫn cài đặt & chạy nhanh (1 bước)
Yêu cầu: **Node.js >= 22.5** (sử dụng SQLite tích hợp sẵn, không cần cài MySQL/Docker).

```bash
npm install
npm start
```
Hoặc trên Windows: nhấp đúp file `start.bat`.
- Website: `http://localhost:3000`
- OpenAPI Docs: `http://localhost:3000/api/docs/openapi.json`
- Chạy kiểm thử tự động: `npm test`

## 4. Quy ước nhánh Git
- `main`: Nhánh phát hành chính thức (`v1.0.0`)
- `develop`: Nhánh tích hợp phát triển chung
- `feature/SCRUM-<id>`: Nhánh tính năng gắn mã task Jira (`SCRUM-18`, `SCRUM-19`, `SCRUM-22`, `SCRUM-26`...)
