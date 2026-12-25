# API Endpoint Inventory

**Project:** Car Workshop Management System  
**API version:** `v1`  
**Specification:** `1.0`  
**Status:** Canonical planning inventory

## 1. Base URL dan konvensi

Base URL lokal yang direncanakan:

```text
http://car-workshop-api.test/api/v1
```

Host dapat disesuaikan dengan konfigurasi Laragon. Semua path di bawah ini ditulis relatif terhadap `/api/v1`.

Header untuk endpoint terautentikasi:

```http
Authorization: Bearer <access_token>
Accept: application/json
Content-Type: application/json
```

Role:

- `Public`: tidak membutuhkan JWT.
- `Admin`: pengguna dengan role `admin`.
- `Car Owner`: pengguna dengan role `car_owner`, hanya untuk resource miliknya sendiri.
- `Mechanic`: pengguna dengan role `mechanic`, hanya untuk assignment miliknya sendiri.
- `System`: aksi otomatis oleh backend; bukan endpoint yang dapat dipanggil langsung oleh client.

## 2. Rekonsiliasi jumlah endpoint

Inventaris kanonis versi ini berisi **66 endpoint unik**. Setiap baris dihitung satu kali berdasarkan kombinasi HTTP method dan path.

| Kelompok | Jumlah |
|---|---:|
| Authentication | 3 |
| Admin — Car Owners | 6 |
| Admin — Mechanics | 6 |
| Admin — Services | 7 |
| Admin — Vehicles | 4 |
| Admin — Repair Orders dan Repair Items | 10 |
| Car Owner — Vehicles | 3 |
| Car Owner — Repair Orders dan Proposal | 5 |
| Car Owner — Inspections dan Complaints | 6 |
| Admin — Jobs dan Rework | 7 |
| Mechanic — Jobs dan Assignments | 5 |
| Invoices | 4 |
| **TOTAL** | **66** |

Pemeriksaan aritmetika:

```text
3 + 6 + 6 + 7 + 4 + 10 + 3 + 5 + 6 + 7 + 5 + 4 = 66
```

### Mengapa jumlahnya berubah dari daftar sebelumnya?

1. Endpoint `POST /admin/invoices/{id}/void` dikeluarkan dari API v1. Satu Repair Order hanya memiliki satu Invoice dan belum ada mekanisme invoice replacement/revision. Menyediakan void tanpa alur penerbitan pengganti akan menciptakan dead end bisnis.
2. Penulisan Complaint dan Complaint Inspection Review digabung ke dalam satu `POST /owner/repair-orders/{id}/inspections`. Request inspeksi dapat membawa `new_complaints` dan `complaint_reviews` sekaligus. Ini membuat pencatatan inspeksi, komplain, review, dan perubahan status dapat dilakukan dalam satu database transaction.
3. Endpoint GET untuk melihat review tetap dipertahankan karena merupakan kebutuhan baca yang berbeda: histori satu Complaint atau review dalam satu Inspection.

Endpoint void invoice dapat dipertimbangkan pada versi mendatang setelah kebijakan invoice replacement, nomor revisi, dan audit trail dirancang.

## 3. Daftar endpoint kanonis

### 3.1 Authentication — 3 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 1 | POST | `/auth/login` | Public | Login dengan email dan password; menerbitkan JWT 24 jam. |
| 2 | POST | `/auth/logout` | Authenticated | Menginvalidasi token yang sedang digunakan. |
| 3 | GET | `/auth/me` | Authenticated | Mengembalikan profil pengguna berdasarkan token. |

### 3.2 Admin — Car Owners — 6 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 4 | GET | `/admin/car-owners` | Admin | Daftar Car Owner; mendukung pagination dan filter. |
| 5 | POST | `/admin/car-owners` | Admin | Membuat akun Car Owner. |
| 6 | GET | `/admin/car-owners/{id}` | Admin | Detail Car Owner. |
| 7 | PATCH | `/admin/car-owners/{id}` | Admin | Memperbarui nama, email, atau password sesuai validasi. |
| 8 | PATCH | `/admin/car-owners/{id}/activate` | Admin | Mengaktifkan akun. |
| 9 | PATCH | `/admin/car-owners/{id}/deactivate` | Admin | Menonaktifkan akun sesuai aturan akun aktif/transaksi. |

### 3.3 Admin — Mechanics — 6 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 10 | GET | `/admin/mechanics` | Admin | Daftar mekanik; mendukung pagination dan filter. |
| 11 | POST | `/admin/mechanics` | Admin | Membuat akun Mechanic. |
| 12 | GET | `/admin/mechanics/{id}` | Admin | Detail Mechanic dan ringkasan assignment. |
| 13 | PATCH | `/admin/mechanics/{id}` | Admin | Memperbarui nama, email, atau password sesuai validasi. |
| 14 | PATCH | `/admin/mechanics/{id}/activate` | Admin | Mengaktifkan akun. |
| 15 | PATCH | `/admin/mechanics/{id}/deactivate` | Admin | Menonaktifkan akun jika tidak memiliki assignment aktif. |

### 3.4 Admin — Services — 7 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 16 | GET | `/admin/services` | Admin | Daftar master layanan. |
| 17 | POST | `/admin/services` | Admin | Membuat layanan. |
| 18 | GET | `/admin/services/{id}` | Admin | Detail layanan. |
| 19 | PATCH | `/admin/services/{id}` | Admin | Memperbarui nama, deskripsi, harga, atau status aktif. |
| 20 | DELETE | `/admin/services/{id}` | Admin | Menghapus layanan hanya jika belum direferensikan transaksi. |
| 21 | PATCH | `/admin/services/{id}/activate` | Admin | Mengaktifkan layanan. |
| 22 | PATCH | `/admin/services/{id}/deactivate` | Admin | Menonaktifkan layanan tanpa menghapus histori transaksi. |

### 3.5 Admin — Vehicles — 4 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 23 | GET | `/admin/vehicles` | Admin | Daftar seluruh kendaraan; dapat difilter berdasarkan owner, nomor polisi, atau merek. |
| 24 | POST | `/admin/vehicles` | Admin | Mendaftarkan kendaraan untuk Car Owner. |
| 25 | GET | `/admin/vehicles/{id}` | Admin | Detail kendaraan dan ringkasan histori Repair Order. |
| 26 | PATCH | `/admin/vehicles/{id}` | Admin | Memperbarui data kendaraan. |

### 3.6 Admin — Repair Orders dan Repair Items — 10 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 27 | GET | `/admin/repair-orders` | Admin | Daftar Repair Order; mendukung filter status, owner, vehicle, dan tanggal. Setiap item menyertakan ringkasan complaints (id, kode, deskripsi, status). |
| 28 | POST | `/admin/repair-orders` | Admin | Membuat Repair Order untuk kendaraan terdaftar. |
| 29 | GET | `/admin/repair-orders/{id}` | Admin | Detail Repair Order, kendaraan, owner, items, jobs, inspections, complaints, dan status history. |
| 30 | PATCH | `/admin/repair-orders/{id}` | Admin | Memperbarui diagnosis/data yang diizinkan sebelum proposal dikirim. |
| 31 | POST | `/admin/repair-orders/{id}/submit-proposal` | Admin | Mengirim proposal yang tervalidasi kepada Car Owner. |
| 32 | POST | `/admin/repair-orders/{id}/cancel` | Admin | Membatalkan Repair Order sebelum pekerjaan dimulai. |
| 33 | GET | `/admin/repair-orders/{id}/items` | Admin | Daftar Repair Items dalam proposal. |
| 34 | POST | `/admin/repair-orders/{id}/items` | Admin | Menambahkan Repair Item ke draft proposal. |
| 35 | PATCH | `/admin/repair-orders/{id}/items/{itemId}` | Admin | Memperbarui Repair Item pada draft proposal. |
| 36 | DELETE | `/admin/repair-orders/{id}/items/{itemId}` | Admin | Menghapus Repair Item dari draft proposal. |

### 3.7 Car Owner — Vehicles — 3 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 37 | GET | `/owner/vehicles` | Car Owner | Daftar kendaraan milik pengguna yang sedang login. |
| 38 | GET | `/owner/vehicles/{id}` | Car Owner | Detail kendaraan milik sendiri. |
| 39 | GET | `/owner/vehicles/{id}/repair-orders` | Car Owner | Histori Repair Order kendaraan milik sendiri. |

### 3.8 Car Owner — Repair Orders dan Proposal — 5 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 40 | GET | `/owner/repair-orders` | Car Owner | Daftar Repair Order untuk seluruh kendaraan milik sendiri. |
| 41 | GET | `/owner/repair-orders/{id}` | Car Owner | Detail Repair Order milik sendiri. |
| 42 | GET | `/owner/repair-orders/{id}/proposal` | Car Owner | Melihat proposal, snapshot harga, dan total. |
| 43 | POST | `/owner/repair-orders/{id}/approve` | Car Owner | Menyetujui proposal milik sendiri. |
| 44 | POST | `/owner/repair-orders/{id}/reject` | Car Owner | Menolak proposal milik sendiri. |

### 3.9 Car Owner — Inspections dan Complaints — 6 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 45 | GET | `/owner/repair-orders/{id}/inspections` | Car Owner | Histori inspeksi Repair Order milik sendiri. |
| 46 | POST | `/owner/repair-orders/{id}/inspections` | Car Owner | Mencatat inspeksi beserta review Complaint dan/atau Complaint baru dalam satu transaksi. |
| 47 | GET | `/owner/repair-orders/{id}/complaints` | Car Owner | Daftar Complaint dari Repair Order milik sendiri. |
| 48 | GET | `/owner/complaints/{id}` | Car Owner | Detail Complaint milik sendiri. |
| 49 | GET | `/owner/complaints/{id}/reviews` | Car Owner | Histori review inspeksi untuk satu Complaint. |
| 50 | GET | `/owner/inspections/{inspectionId}/complaint-reviews` | Car Owner | Daftar Complaint Review yang dibuat dalam satu Inspection. |

**Penting:** endpoint nomor 46 adalah satu-satunya endpoint tulis untuk membuat Inspection, Complaint baru, dan Complaint Inspection Review. Tidak ada endpoint terpisah untuk membuat Complaint atau Review pada API v1.

### 3.10 Admin — Jobs dan Rework — 7 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 51 | GET | `/admin/jobs` | Admin | Daftar semua Job; filter status, type, Repair Order, dan mechanic. |
| 52 | GET | `/admin/jobs/{id}` | Admin | Detail Job dan assignment. |
| 53 | GET | `/admin/jobs/{id}/assignments` | Admin | Daftar seluruh assignment untuk Job. |
| 54 | POST | `/admin/jobs/{id}/assignments` | Admin | Menugaskan satu Mechanic ke Job. |
| 55 | POST | `/admin/job-assignments/{id}/revoke` | Admin | Mencabut assignment yang belum dimulai. |
| 56 | GET | `/admin/complaints/{id}/rework-jobs` | Admin | Daftar Rework Job dari Complaint. |
| 57 | POST | `/admin/complaints/{id}/rework-jobs` | Admin | Membuat satu atau beberapa Rework Job untuk Complaint. |

### 3.11 Mechanic — Jobs dan Assignments — 5 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 58 | GET | `/mechanic/jobs` | Mechanic | Daftar Job yang memiliki assignment aktif untuk mekanik yang login. |
| 59 | GET | `/mechanic/jobs/{id}` | Mechanic | Detail Job jika mekanik memiliki assignment yang sah. |
| 60 | GET | `/mechanic/job-assignments/{id}` | Mechanic | Detail assignment milik sendiri. |
| 61 | POST | `/mechanic/job-assignments/{id}/start` | Mechanic | Memulai assignment milik sendiri. |
| 62 | POST | `/mechanic/job-assignments/{id}/complete` | Mechanic | Menyelesaikan assignment milik sendiri. |

### 3.12 Invoices — 4 endpoint

| # | Method | Path | Role | Fungsi |
|---:|---|---|---|---|
| 63 | GET | `/admin/invoices` | Admin | Daftar seluruh invoice. |
| 64 | GET | `/admin/invoices/{id}` | Admin | Detail invoice dan invoice items. |
| 65 | GET | `/owner/invoices` | Car Owner | Daftar invoice untuk kendaraan milik sendiri. |
| 66 | GET | `/owner/invoices/{id}` | Car Owner | Detail invoice milik sendiri. |

## 4. Endpoint yang sengaja tidak masuk API v1

| Endpoint/aksi | Keputusan | Alasan |
|---|---|---|
| `POST /admin/invoices/{id}/void` | Tidak disediakan | Satu invoice per Repair Order dan belum ada desain invoice replacement/revision. |
| `POST /owner/inspections/{inspectionId}/complaints` | Digabung ke endpoint inspeksi | Pembuatan inspeksi dan komplain harus atomik. |
| `POST /owner/inspections/{inspectionId}/complaint-reviews` | Digabung ke endpoint inspeksi | Review komplain harus disimpan bersama inspeksi yang mengevaluasinya. |
| Public registration | Tidak disediakan | Akun Car Owner dan Mechanic dibuat oleh Admin. |
| Payment gateway/payment endpoint | Tidak disediakan | Tidak termasuk requirement awal Taksu. |
| Refresh-token endpoint | Tidak disediakan pada v1 | Token berlaku 24 jam; setelah kedaluwarsa pengguna login kembali. |

## 5. Query, pagination, dan filtering

Endpoint list menggunakan query parameter yang sesuai dengan resource, misalnya:

```http
GET /api/v1/admin/repair-orders?page=1&per_page=10&status=in_progress
GET /api/v1/admin/jobs?page=1&per_page=10&job_type=rework
GET /api/v1/admin/vehicles?page=1&per_page=10&owner_id=2
```

Default yang disarankan:

- `page=1`
- `per_page=10`
- Maksimum `per_page=100`
- Sorting hanya pada kolom yang diizinkan oleh backend.

Response pagination menggunakan envelope `data` dan `meta` yang dijelaskan pada `api-contract-business-rules.md`.

## 6. Catatan implementasi

- Endpoint di atas adalah inventaris contract, bukan bukti endpoint sudah tersedia.
- Semua route admin menggunakan autentikasi dan role middleware.
- Semua route owner melakukan ownership check dari identitas JWT, bukan dari `owner_id` yang dikirim client.
- Semua route mechanic memverifikasi assignment milik mechanic yang sedang login.
- Status yang mengubah business state hanya boleh diubah melalui action endpoint terkait, bukan melalui generic PATCH.
