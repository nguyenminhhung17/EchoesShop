# Echoes Shop

A full-stack game top-up storefront and administration project built for a developer portfolio.

**Author:** leaf

**Contact:** [nguyenminhhungrg@gmail.com](mailto:nguyenminhhungrg@gmail.com)

## Overview

Echoes Shop demonstrates a complete order flow from product selection and authentication to payment instructions and administrative processing.

## Demo

![Echoes Shop storefront demo](frontend/public/demo-preview.png)

- Responsive React storefront
- ASP.NET Core Identity and JWT authentication
- Arithmetic CAPTCHA and API rate limiting
- Package and server selection
- VietQR payment payload generation
- Customer order history
- Admin dashboard for users and orders
- Receipt upload and download

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| Backend | ASP.NET Core Web API, .NET 10 |
| Database | SQL Server, Entity Framework Core |
| Authentication | ASP.NET Identity, JWT Bearer |
| Payment | VietQR |

## Features

### Customer

- Browse top-up packages and servers
- Register and sign in
- Enter a game UID and create an order
- View a VietQR payment code
- Track order status
- Download a completed receipt

### Admin

- Review order and revenue statistics
- Confirm or reject payments
- Manage customer accounts
- Upload receipts
- Delete accounts or orders and related files

## Project Structure

```text
EchoesShop/
├── frontend/
│   └── src/
│       ├── App.tsx
│       ├── style.css
│       └── services/
└── backend/
    └── EchoesShop.Api/
        ├── Controllers/
        ├── Data/
        ├── Migrations/
        ├── Models/
        └── Services/
```

## Run Locally

### Requirements

- .NET 10 SDK
- Node.js 20+
- SQL Server 2022 or SQL Server Developer

### Backend

Update the SQL Server connection and frontend origin in `backend/EchoesShop.Api/appsettings.Development.json`.

Create a JWT signing key with local user secrets:

```powershell
dotnet user-secrets set "Jwt:Key" "<random-secret-at-least-32-bytes>" --project backend\EchoesShop.Api\EchoesShop.Api.csproj
```

```powershell
cd backend\EchoesShop.Api
dotnet restore
dotnet tool install --global dotnet-ef
dotnet ef database update
dotnet run --launch-profile EchoesShop.Api
```

The API uses `http://localhost:5000` in the development launch profile.

After creating an account, grant admin access with SQL:

```sql
UPDATE AspNetUsers
SET IsAdmin = 1
WHERE Email = 'your-email@example.com';
```

### Frontend

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. Configure the `VITE_*` values in `frontend/.env` before enabling VietQR payments.

## Main API Routes

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/packages` | Public |
| `GET` | `/api/servers` | Public |
| `POST` | `/api/orders` | Customer |
| `GET` | `/api/orders/my` | Customer |
| `GET` | `/api/admin/stats` | Admin |
| `GET` | `/api/admin/orders` | Admin |
| `POST` | `/api/admin/orders/{id}/confirm-payment` | Admin |
| `POST` | `/api/admin/orders/{id}/receipt` | Admin |

## Security Notes

This repository is a development showcase, not a production payment integration. It does not verify bank transfers automatically; an administrator must inspect each transaction. For production, add HTTPS, a real payment webhook or provider, distributed rate limiting, email verification, password recovery, audit logging, upload malware scanning, private receipt storage, and secure backup procedures.

---

# Echoes Shop - Tiếng Việt

Một mini e-commerce full-stack dành cho trải nghiệm nạp game, được xây dựng như một portfolio project thực tế.

**Tác giả:** leaf

**Liên hệ:** [nguyenminhhungrg@gmail.com](mailto:nguyenminhhungrg@gmail.com)

## Demo

![Giao diện demo Echoes Shop](frontend/public/demo-preview.png)

## Tổng quan

Echoes Shop mô phỏng quy trình đặt hàng, thanh toán bằng VietQR và quản trị đơn hàng trong giao diện tối giản, tông màu sang trọng.

- Cửa hàng responsive trên desktop và mobile
- Đăng ký, đăng nhập bằng ASP.NET Identity và JWT
- CAPTCHA số và giới hạn thao tác đăng ký, đăng nhập
- Chọn gói, máy chủ và tạo đơn hàng
- Tạo mã VietQR trực tiếp trên frontend
- Lịch sử đơn hàng dành cho khách hàng
- Dashboard quản trị đơn hàng, người dùng và doanh thu
- Upload, lưu trữ và tải bill cho đơn hàng

## Công nghệ

| Khu vực | Công nghệ |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| Backend | ASP.NET Core Web API, .NET 10 |
| Cơ sở dữ liệu | SQL Server, Entity Framework Core |
| Bảo mật | ASP.NET Identity, JWT Bearer |
| Thanh toán | VietQR |

## Tính năng chính

### Khách hàng

- Xem danh sách gói nạp và máy chủ
- Tạo tài khoản và đăng nhập
- Điền UID và xác nhận trước khi đặt hàng
- Nhận mã QR thanh toán theo từng đơn
- Theo dõi trạng thái đơn hàng
- Tải bill khi đơn được hoàn tất

### Quản trị

- Xem thống kê đơn hàng và doanh thu
- Xác nhận hoặc từ chối thanh toán
- Quản lý danh sách tài khoản
- Upload bill cho đơn hàng
- Xóa đơn hàng hoặc tài khoản cùng dữ liệu liên quan

## Cấu trúc

```text
EchoesShop/
├── frontend/
│   └── src/
│       ├── App.tsx
│       ├── style.css
│       └── services/
└── backend/
    └── EchoesShop.Api/
        ├── Controllers/
        ├── Data/
        ├── Migrations/
        ├── Models/
        └── Services/
```

## Chạy local

### Yêu cầu

- .NET 10 SDK
- Node.js 20+
- SQL Server 2022 hoặc SQL Server Developer

### Backend

Cập nhật connection string và frontend origin trong `backend/EchoesShop.Api/appsettings.Development.json`.

Tạo JWT signing key bằng User Secrets:

```powershell
dotnet user-secrets set "Jwt:Key" "<random-secret-at-least-32-bytes>" --project backend\EchoesShop.Api\EchoesShop.Api.csproj
```

```powershell
cd backend\EchoesShop.Api
dotnet restore
dotnet tool install --global dotnet-ef
dotnet ef database update
dotnet run --launch-profile EchoesShop.Api
```

API chạy tại `http://localhost:5000` trong môi trường development.

Sau khi đăng ký tài khoản, đặt quyền quản trị bằng SQL:

```sql
UPDATE AspNetUsers
SET IsAdmin = 1
WHERE Email = 'your-email@example.com';
```

### Frontend

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Frontend chạy tại `http://localhost:5173`. Điền thông tin tài khoản VietQR vào `frontend/.env` trước khi sử dụng tính năng thanh toán.

## API chính

| Method | Endpoint | Quyền |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/packages` | Public |
| `GET` | `/api/servers` | Public |
| `POST` | `/api/orders` | Customer |
| `GET` | `/api/orders/my` | Customer |
| `GET` | `/api/admin/stats` | Admin |
| `GET` | `/api/admin/orders` | Admin |
| `POST` | `/api/admin/orders/{id}/confirm-payment` | Admin |
| `POST` | `/api/admin/orders/{id}/receipt` | Admin |

## Lưu ý an toàn

Đây là project showcase cho môi trường development, chưa phải cổng thanh toán production. Hệ thống chưa xác minh giao dịch ngân hàng tự động; quản trị viên cần kiểm tra trước khi xác nhận. Khi triển khai thật, hãy bổ sung HTTPS, payment webhook/provider, distributed rate limiting, email verification, audit logging, upload scanning, private receipt storage và quy trình quản trị tài khoản an toàn.
