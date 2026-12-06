# Kế Hoạch Triển Khai Kỹ Thuật — Website Bán Laptop (`KHT Laptop Store`)

- **Theo dõi công việc (External Tracker):** Jira Project `SCRUM` — `https://toankha3528.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog`
- **Kho mã nguồn:** `https://github.com/toankha3528-oss/KhaHuuToan_2266`

## Tổng Quan Kiến Trúc
- **Backend:** Node.js + Express REST API (chuẩn OpenAPI 3.0, phản hồi lỗi thống nhất `{ error: { code, message, details } }`, kiểm tra dữ liệu tại ranh giới API, phân trang danh sách, hỗ trợ `Idempotency-Key` khi đặt hàng).
- **Cơ sở dữ liệu:** SQLite (`node:sqlite`, 8 bảng chuẩn hóa có khóa ngoại và chỉ mục).
- **Frontend:** Responsive SPA đa trang (Trang chủ, Danh sách & Tìm kiếm/Lọc, Chi tiết sản phẩm, Giỏ hàng & Thanh toán, Tài khoản & Đơn hàng, Admin Dashboard).
- **Kiểm thử:** Bộ test tự động `node:test` bao phủ toàn bộ 27 hạng mục Jira.

## Ánh Xạ Hạng Mục Jira (`SCRUM-1` → `SCRUM-27`)
- **Phase 1 — Nền tảng & CSDL (`feature/SCRUM-18`):** `SCRUM-18` (ERD 8 bảng, seed 16 laptop & tài khoản mẫu).
- **Phase 2 — Backend REST API (`feature/SCRUM-19`, `feature/SCRUM-20`, `feature/SCRUM-21`):**
  - `SCRUM-19`: API sản phẩm, danh mục, lọc, tìm kiếm, phân trang & CRUD Admin.
  - `SCRUM-20`: API đăng ký, đăng nhập (scrypt + JWT), hồ sơ cá nhân & phân quyền RBAC.
  - `SCRUM-21`: API giỏ hàng, đặt hàng nguyên tử + `Idempotency-Key`, lịch sử đơn, Admin thống kê & quản lý đơn.
- **Phase 3 — Frontend UI & Admin (`feature/SCRUM-22` → `SCRUM-25`, `feature/SCRUM-17`):**
  - `SCRUM-8`, `SCRUM-22`: Trang chủ & điều hướng.
  - `SCRUM-9`, `SCRUM-10`, `SCRUM-11`, `SCRUM-23`, `SCRUM-24`: Danh sách, tìm kiếm, bộ lọc, chi tiết thông số kỹ thuật.
  - `SCRUM-12`, `SCRUM-13`, `SCRUM-14`, `SCRUM-25`: Giỏ hàng & quy trình đặt hàng.
  - `SCRUM-15`, `SCRUM-16`, `SCRUM-17`: Đăng ký/Đăng nhập & Admin Dashboard.
- **Phase 4 — Kiểm thử & Triển khai (`feature/SCRUM-26`, `feature/SCRUM-27`):**
  - `SCRUM-26`: 25+ test case tự động (`npm test`) & báo cáo kiểm thử.
  - `SCRUM-27`: Đóng gói triển khai (`Dockerfile`, `start.bat`, `README.md`, `CHANGELOG.md`, tag `v1.0.0`).
