# SeatFlow — Library Seat & Shift Manager

A full-stack SaaS web application built for self-study and reading library owners to manage seats, shifts, partial/full fee collection, renewals, expenses, QR attendance, staff roles, and multi-branch operations.

## Live Deployment (Railway)

- **Live App (Frontend)**: https://seatflow-frontend-production.up.railway.app
- **Public Seat Inquiry Page**: https://seatflow-frontend-production.up.railway.app/?public=1
- **Backend API**: https://seatflow-backend-production.up.railway.app

---

## Features

### 1. Interactive Seat Map & Shift Management
- **Collapsible Sidebar & Modern UI**: Desktop collapsible sidebar + mobile slide-over drawer, **Dark / Light Theme** toggle (persisted in `localStorage`), clickable KPI cards with hover icon animations, toast notifications, and a **Notification Bell** aggregating expiry alerts, pending dues, waitlist inquiries, and recent activity.
- **Interactive Floor Plan**: Real-time seat grid (`#01` to configured total seats) with hover preview tooltips, clickable legend filters, zone filtering (`Standard`, `AC Zone`, `Cabins`), and `Card View` / `Hall View` aisle toggle.
- **Drag-and-Drop Seat Swap**: Drag any occupied seat onto an available seat to transfer the student instantly without losing booking history.
- **Flexible Shifts**: Pre-configured `Morning`, `Evening`, and `Full Day` shifts with automatic full-day conflict detection, plus support for adding custom shifts (e.g., `Night Shift`).
- **Keyboard Shortcuts**: Press `/` to focus search and `Esc` to close modals, dropdowns, or the Seat Inspector.

### 2. Billing, Partial Payments, Editing & Receipts
- **Booking with Add-ons & Partial Payments**: Record monthly fee, initial/partial payment (`paidAmount`), locker fee, registration fee, security deposit, discounts, and payment mode (`UPI`, `CASH`, `ONLINE`). Collect remaining balance installments at any time.
- **Edit Booking Details**: Update student name, phone, monthly fee, expiry date, or notes directly from the Seat Inspector.
- **1-Click Renewal**: Extend memberships by `+15`, `+30`, or `+90` days and generate an instant receipt.
- **Printable PDF Receipt & QR Codes**: Official receipt modal with a dynamic **UPI Payment QR** and **Student Gate Check-in QR**, plus **Print / Save PDF** and **WhatsApp Share**.

### 3. Finance, Expenses & Exports
- **Payment Ledger**: Complete audit-ready log of every booking, partial payment, fee settlement, re-admission, and renewal, filterable by payment mode.
- **Daily Cash Handover**: Automatic today's `Cash` vs `UPI / Online` breakdown.
- **Expense Tracker & Net Profit**: Track `Rent`, `Electricity`, `Wi-Fi`, `Maintenance`, `Staff Salary`, and other expenses with live Net Profit calculation.
- **Excel / CSV Export**: Export payment ledgers and student rosters as UTF-8 CSV files ready for Excel.

### 4. Operations, Camera QR Gate, Ex-Students Archive & Automation
- **Live Camera & Token QR Gate Desk**: Check students in/out via webcam/device camera (`html5-qrcode`), typed QR token (`SF-XXXXXX`), phone number, seat number, or quick-tap student chips — with automatic **red alerts** if fees are pending or membership has expired.
- **Soft-Delete Ex-Students Archive**: Vacated bookings are archived safely (`active = false`, `vacatedDate`) and can be re-admitted to any seat in 1 click.
- **Waitlist & Public Inquiries**: Manage waitlisted students and convert them to a seat booking in one click.
- **Daily Auto-Reminder Scheduler**: Scheduled Spring job (`@Scheduled(cron = "0 0 9 * * *")`) plus manual trigger to queue due/expiring student reminders and optionally dispatch to `WHATSAPP_WEBHOOK_URL`.

### 5. Security, Multi-Branch & Staff Roles
- **Signed JWT + BCrypt Authentication**: Passwords are hashed with BCrypt (`spring-security-crypto`) and protected `/api/**` endpoints validate HMAC-SHA256 Bearer JWT tokens (`JwtAuthFilter`). Includes a **Change Password** form in Settings.
- **Role-Based Access Control (`OWNER` vs `STAFF`)**: Staff can book seats, collect payments, and manage attendance/waitlist, while destructive or admin actions (vacating/archiving seats, deleting expenses, modifying shifts/settings, managing staff, resetting data) are restricted to `OWNER` (`403 Forbidden` enforced server-side).
- **Multi-Branch & Audit Log**: Create and switch between branches from the sidebar, with a timestamped security audit log of all actions.

### 6. Student Self-Portal, Public Inquiry Page & Analytics
- **Student Digital ID & Self-Portal** (`/?portal=<CHECKIN_TOKEN>`): Students can view their active pass, Gate Check-in QR, library Wi-Fi credentials, notice board, and payment receipts.
- **Public Seat Availability & Inquiry** (`/?public=<BRANCH_ID>`): Shareable QR link for walk-in students to view live seat availability per shift and submit inquiries straight into the waitlist.
- **Analytics & JSON Backup**: Interactive payment-split donut chart, clickable shift-wise occupancy/revenue bars, Revenue vs. Expenses breakdown, and 1-click full `.json` backup download.

---

## Tech Stack

- **Backend**: Java 17, Spring Boot 4.2.0 (`spring-boot-starter-webmvc`, `spring-boot-starter-data-jpa`, `spring-security-crypto`), MySQL (`mysql-connector-j`)
- **Frontend**: React 19, Vite 8, `qrcode`, `html5-qrcode`, custom responsive CSS design system (Light & Dark themes)

---

## Project Structure

```text
Self-Study/
├── README.md
├── library-backend/          # Spring Boot REST API, JWT auth, scheduler & tests
│   └── src/
│       ├── main/java/com/seatflow/library_backend/
│       │   ├── AuthController.java
│       │   ├── BranchController.java
│       │   ├── DataSeeder.java
│       │   ├── FinanceController.java
│       │   ├── JwtAuthFilter.java
│       │   ├── JwtTokenUtil.java
│       │   ├── OperationsController.java
│       │   ├── PasswordConfig.java
│       │   ├── PublicPortalController.java
│       │   ├── ReminderScheduler.java
│       │   ├── SeatBookingController.java
│       │   ├── StaffController.java
│       │   └── ... (Entities & Repositories)
│       └── test/java/com/seatflow/library_backend/
│           └── LibraryBackendApplicationTests.java
└── library-frontend/         # React + Vite SPA
    └── src/
        ├── App.jsx
        ├── api.js
        ├── index.css
        └── components/
            ├── AnalyticsTab.jsx
            ├── FinanceTab.jsx
            ├── Icons.jsx
            ├── OperationsTab.jsx
            ├── PublicViews.jsx
            ├── QrImage.jsx
            ├── ReceiptModal.jsx
            ├── SeatMapTab.jsx
            └── SettingsTab.jsx
```

---

## Getting Started

### Prerequisites
- **Java 17+**
- **MySQL Server** running on `localhost:3306`
- **Node.js 18+** and **npm**

### 1. Database & Environment Setup
Create the MySQL database:
```sql
CREATE DATABASE IF NOT EXISTS library_db;
```
`library-backend/src/main/resources/application.properties` supports environment variable overrides with local defaults:
```properties
spring.datasource.url=${DB_URL:jdbc:mysql://localhost:3306/library_db}
spring.datasource.username=${DB_USER:root}
spring.datasource.password=${DB_PASS:sql123}
spring.jpa.hibernate.ddl-auto=update
seatflow.jwt.secret=${JWT_SECRET:SeatFlowSuperSecretKeyForLibraryManagement2026!ChangeInProd}
seatflow.jwt.expiration-ms=${JWT_EXPIRATION_MS:86400000}
seatflow.whatsapp.webhook-url=${WHATSAPP_WEBHOOK_URL:}
```

### 2. Run the Backend
```powershell
cd library-backend
.\mvnw.cmd spring-boot:run
```
The API server starts on `http://localhost:8080`. On first startup, `DataSeeder` seeds a default branch, shifts (`Morning`, `Evening`, `Full Day`), and BCrypt-hashed accounts.

### 3. Run the Frontend
```powershell
cd library-frontend
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

---

## Default Login Credentials

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Owner** | `admin` | `admin123` | Full access (bookings, edit, vacate/archive, expenses, settings, branches, staff, data reset) |
| **Staff** | `staff` | `staff123` | Bookings, edit, partial/full fee collection, renewals, attendance, waitlist (restricted from delete/settings) |

---

## Testing & Verification

### Backend Integration Tests
```powershell
cd library-backend
.\mvnw.cmd test
```
Covers unauthenticated `401` rejection, BCrypt + JWT login (`OWNER` & `STAFF`), shift conflict detection (`400`), partial payment completion, booking edits, `STAFF` `403` guard, and `OWNER` soft-delete archiving.

### Frontend Lint & Build
```powershell
cd library-frontend
npm run lint
npm run build
```

---

## Public URLs

- **Student Digital Pass**: `http://localhost:5173/?portal=<CHECKIN_TOKEN>`
- **Public Library Availability & Inquiry**: `http://localhost:5173/?public=1`

---

## Main API Endpoints

- `POST /api/auth/login`, `POST /api/auth/change-password` — JWT login & password updates
- `GET / POST /api/bookings`, `GET /api/bookings/archived`, `PUT /api/bookings/{id}`, `POST /api/bookings/{id}/pay`, `PUT /api/bookings/{id}/toggle-fee`, `POST /api/bookings/{id}/renew`, `POST /api/bookings/{id}/transfer`, `POST /api/bookings/{id}/readmit`, `DELETE /api/bookings/{id}`
- `GET / POST / PUT /api/branches`, `GET / POST / DELETE /api/branches/{branchId}/shifts`
- `GET /api/finance/payments`, `GET / POST / DELETE /api/finance/expenses`
- `GET / POST / PUT / DELETE /api/operations/waitlist`, `GET /api/operations/attendance/today`, `POST /api/operations/attendance/checkin`, `POST /api/operations/reminders/run`, `POST /api/operations/reset-data`, `GET /api/operations/audit-logs`
- `GET / POST / PUT / DELETE /api/staff`
- `GET /api/public/portal/{token}`, `GET /api/public/library/{branchId}`, `POST /api/public/inquiry`
