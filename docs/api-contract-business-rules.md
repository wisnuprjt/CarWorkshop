# API Contract and Business Rules Alignment

**Project:** Car Workshop Management System  
**API version:** `v1`  
**Specification:** `1.0`  
**Backend:** Laravel 13  
**Database:** MySQL 8  
**Frontend:** Next.js + TypeScript

Dokumen ini menetapkan kontrak umum request/response dan aturan bisnis yang wajib dipatuhi oleh seluruh endpoint pada `endpoint-inventory.md`.

---

## 1. Prinsip kontrak API

1. API menggunakan RESTful resource paths dan JSON.
2. Seluruh API selain `POST /auth/login` memerlukan JWT, kecuali route publik lain yang secara eksplisit ditambahkan pada versi berikutnya.
3. Client tidak boleh menentukan role, owner ID, actor ID, timestamp audit, harga snapshot, total transaksi, atau status sistem yang seharusnya ditentukan backend.
4. Semua perubahan state bisnis harus melalui action endpoint dan Service Layer, bukan generic PATCH.
5. Data yang berada di luar kepemilikan pengguna tidak boleh dibocorkan; gunakan 404 untuk resource yang tidak dapat diakses bila diperlukan untuk mencegah enumerasi ID.
6. Operasi multi-entitas harus menggunakan database transaction.
7. Email dikirim setelah database transaction berhasil di-commit. Kegagalan SMTP tidak boleh membatalkan transaksi bisnis yang sudah sah.

## 2. Base URL, headers, dan authentication

Base URL lokal yang direncanakan:

```text
http://car-workshop-api.test/api/v1
```

Headers untuk endpoint terautentikasi:

```http
Authorization: Bearer <access_token>
Accept: application/json
Content-Type: application/json
```

### JWT contract

- Token validity: 24 jam atau 86.400 detik.
- Login menerima email dan password.
- Akun harus aktif (`users.is_active = true`).
- Password disimpan sebagai password hash; plaintext tidak pernah disimpan atau dikembalikan.
- Logout menginvalidasi token yang sedang digunakan melalui mekanisme blacklist/revocation dari library JWT.
- Token kedaluwarsa menghasilkan `401` dan pengguna harus login kembali pada API v1.
- Middleware memeriksa status akun aktif agar akun yang dinonaktifkan tidak terus dapat menggunakan token yang belum kedaluwarsa.
- Role berasal dari record user/token yang tervalidasi; role tidak boleh diterima dari request body.

### Role

| Role | Hak akses utama |
|---|---|
| `admin` | Master data, kendaraan, Repair Order, proposal draft, assignment, Rework Job, monitoring, invoice read. |
| `car_owner` | Kendaraan sendiri, Repair Order sendiri, proposal approval/rejection, inspection, complaint/review, invoice sendiri. |
| `mechanic` | Job dan assignment milik sendiri; mulai dan selesaikan assignment sendiri. |

Akun dibuat oleh Admin. Tidak ada public registration pada API v1.

## 3. Standard request/response envelope

### Success — single resource

```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": {
    "id": 1
  }
}
```

### Success — created resource

Gunakan HTTP `201 Created`.

```json
{
  "success": true,
  "message": "Resource created successfully",
  "data": {
    "id": 1
  }
}
```

### Success — list resource

```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 10,
    "total": 0,
    "last_page": 1
  }
}
```

### Success — no response body

Gunakan HTTP `204 No Content` hanya ketika tidak diperlukan response body. Jika client perlu pesan/hasil aksi, gunakan HTTP `200` dengan envelope standar.

### Validation error — 422

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email": ["The email field is required."]
  }
}
```

### Authentication error — 401

```json
{
  "success": false,
  "message": "Unauthenticated",
  "data": null
}
```

### Authorization error — 403

```json
{
  "success": false,
  "message": "You are not authorized to perform this action.",
  "data": null
}
```

### Resource not found / inaccessible — 404

```json
{
  "success": false,
  "message": "Resource not found",
  "data": null
}
```

### Business state conflict — 409

```json
{
  "success": false,
  "message": "Invalid state transition",
  "errors": {
    "status": ["This action is not allowed in the current state."]
  }
}
```

### Rate limit — 429

Digunakan terutama untuk login yang terlalu sering gagal.

### Internal error — 500

Jangan mengembalikan stack trace, SQL, credentials, atau detail internal kepada client.

## 4. Serialization, money, and dates

- Tanggal/waktu API menggunakan ISO 8601 dengan timezone, misalnya `2026-12-24T10:00:00+08:00`.
- Server menyimpan timestamp secara konsisten; timezone aplikasi dikonfigurasi secara eksplisit.
- Nilai uang menggunakan DECIMAL di MySQL, bukan FLOAT/DOUBLE.
- API sebaiknya menserialisasi nilai uang sebagai string desimal dua digit, misalnya `"1000000.00"`, agar tidak terkena masalah floating-point di JavaScript.
- `quantity` harus integer positif.
- Nilai subtotal/total dihitung backend, bukan dipercaya dari client.

## 5. Business rules kanonis

### BR-01 — User, role, dan authentication

- Sistem mempunyai tiga role: `admin`, `car_owner`, `mechanic`.
- Email harus unik.
- Password wajib di-hash.
- Hanya Admin yang dapat membuat akun Car Owner dan Mechanic.
- Client tidak dapat mengirim `role`, `created_by_id`, `assigned_by_id`, `reported_by_id`, `inspected_by_id`, atau `changed_by_id` untuk menentukan actor. Backend mengambil actor dari JWT.
- Akun nonaktif tidak dapat login atau menggunakan token aktif.
- Mechanic tidak boleh dinonaktifkan ketika masih memiliki assignment aktif; Admin harus menyelesaikan atau mencabut assignment yang belum dimulai terlebih dahulu.
- Car Owner tidak boleh dinonaktifkan selama masih mempunyai Repair Order yang membutuhkan tindakan Owner atau masih berjalan (`awaiting_approval`, `approved`, `in_progress`, `ready_for_inspection`, atau `rework_required`). Admin harus menyelesaikan/mengalihkan proses tersebut terlebih dahulu agar workflow tidak macet.

### BR-02 — Vehicle ownership

- Satu Car Owner dapat mempunyai banyak Vehicle.
- Satu Vehicle dimiliki tepat satu Car Owner pada satu waktu.
- `vehicles.owner_id` harus menunjuk user ber-role `car_owner` yang aktif saat kendaraan didaftarkan.
- Admin dapat membuat dan memperbarui data Vehicle.
- Car Owner hanya dapat membaca Vehicle yang `owner_id`-nya sama dengan user dari JWT.
- Car Owner tidak mengirim `owner_id` untuk mengakses resource.
- `license_plate` unik.
- Vehicle dengan histori Repair Order tidak dihapus secara permanen.

### BR-03 — Service master

- Service mempunyai nama, deskripsi, harga, dan `is_active`.
- Harga tidak boleh negatif.
- Repair Item hanya dapat mengambil Service aktif ketika draft proposal dibuat/diubah.
- Service yang sudah direferensikan oleh Repair Item tidak boleh dihapus secara permanen; nonaktifkan Service.
- Perubahan harga master tidak mengubah transaksi lama karena Repair Item menyimpan snapshot.

### BR-04 — Repair Order creation

- Repair Order dibuat Admin untuk Vehicle terdaftar.
- `created_by_id` diambil dari JWT Admin.
- Status awal `pending_diagnosis`.
- `code` harus unik dan dibuat server.
- `received_at` wajib dan harus tanggal/waktu valid.
- Vehicle harus dimiliki Car Owner yang valid.
- Admin tidak boleh membuat Repair Order untuk Vehicle yang tidak ditemukan atau tidak valid.

### BR-05 — Proposal draft dan submission

- Repair Order `pending_diagnosis` dapat mempunyai nol atau lebih draft Repair Items.
- Proposal hanya dapat disubmit jika diagnosis terisi dan mempunyai minimal satu Repair Item.
- Setiap Repair Item menyimpan `service_name_snapshot`, `description_snapshot`, `unit_price_snapshot`, `quantity`, dan `subtotal`.
- Harga diambil dari Services oleh backend.
- Setelah proposal disubmit, Repair Order berubah menjadi `awaiting_approval` dan item proposal terkunci.
- API v1 tidak mendukung revisi proposal setelah submission. Jika Owner menolak, Repair Order menjadi terminal `rejected`; Admin dapat membuat Repair Order baru jika perlu mengajukan proposal lain.
- `proposal_submitted_at` ditentukan backend.

### BR-06 — Proposal approval/rejection

- Hanya Car Owner pemilik Vehicle terkait yang dapat approve atau reject.
- Aksi hanya sah ketika Repair Order `awaiting_approval`.
- Persetujuan berlaku untuk seluruh proposal; tidak ada partial approval pada API v1.
- Saat approve, backend dalam satu transaction: mengubah status menjadi `approved`, mengisi `approved_at`, menulis status history, dan membuat satu regular Job untuk setiap Repair Item.
- Regular Job memiliki `job_type = regular`, `repair_item_id` terisi, dan `complaint_id = null`.
- Saat reject, backend mengubah status `rejected`, mengisi `rejected_at`, menulis history, dan tidak membuat Job.
- Pengulangan approve/reject setelah status berubah menghasilkan `409 Conflict`.

### BR-07 — Job generation, assignment, dan execution

- Regular Jobs dibuat otomatis saat proposal disetujui.
- Untuk Regular Job yang dibuat otomatis setelah Owner menyetujui proposal, `jobs.created_by_id` mengambil nilai `repair_orders.created_by_id` dari Repair Order induk. Ini mempertahankan identitas Admin yang membuat transaksi awal.
- Untuk Rework Job yang dibuat Admin, `jobs.created_by_id` mengambil ID Admin yang sedang terautentikasi dari JWT.
- Client tidak boleh mengirim `created_by_id`; backend menentukan nilainya berdasarkan jenis dan sumber Job.
- Rework Jobs hanya dibuat Admin sebagai tanggapan atas Complaint.
- Satu Job dapat memiliki satu atau lebih Mechanic melalui `job_assignments`.
- Mechanic yang ditugaskan harus ber-role `mechanic` dan aktif.
- Admin adalah satu-satunya role yang dapat membuat atau mencabut assignment.
- Assignment dibuat dengan status `assigned`; `assignment_round` ditentukan server.
- Unique key yang disarankan: `(job_id, mechanic_id, assignment_round)`.
- Assignment hanya dapat dicabut ketika statusnya `assigned` dan belum pernah dimulai.
- Assignment yang sudah `in_progress` tidak dapat dicabut pada API v1.
- Jika semua assignment sebuah Job dicabut sebelum pekerjaan dimulai, Job kembali ke `pending` dan dapat ditugaskan ulang.
- Mechanic hanya dapat memulai/menyelesaikan assignment miliknya sendiri.
- Saat assignment pertama mulai, assignment menjadi `in_progress`, Job menjadi `in_progress`, dan Repair Order berpindah ke `in_progress` jika sebelumnya `approved` atau `rework_required`.
- Job menjadi `done` hanya jika mempunyai minimal satu assignment aktif dan seluruh assignment non-revoked berstatus `done`.
- Satu Mechanic yang menyelesaikan assignment tidak otomatis menyelesaikan Job bila masih ada assignment aktif lain yang belum selesai.

### BR-08 — Job cancellation

- Tidak ada endpoint pembatalan Job individual pada API v1.
- Jika Admin membatalkan Repair Order sebelum pekerjaan dimulai, backend secara atomik membatalkan seluruh Job pending/assigned di bawah Repair Order tersebut dan mencabut assignment yang belum dimulai.
- Job `in_progress` tidak dapat dibatalkan melalui alur pembatalan Repair Order v1.
- Karena itu, state `cancelled` pada Job hanya dicapai sebagai efek samping pembatalan parent Repair Order yang masih memenuhi syarat.

### BR-09 — Repair Order cancellation

- Hanya Admin yang dapat membatalkan Repair Order.
- Pembatalan hanya diizinkan pada `pending_diagnosis`, `awaiting_approval`, atau `approved`, dan hanya jika belum ada Mechanic yang memulai pekerjaan.
- Request harus menyertakan alasan pembatalan.
- Backend mengisi `cancelled_at`, menulis `repair_order_status_histories`, membatalkan Job yang belum dimulai, dan mencabut assignment yang belum dimulai.
- Pembatalan setelah pekerjaan dimulai tidak tersedia pada API v1 dan menghasilkan `409 Conflict`.

### BR-10 — Inspection dan Complaint creation

- Inspection hanya dapat dilakukan oleh Car Owner pemilik Vehicle.
- Inspection hanya dapat dibuat ketika Repair Order berstatus `ready_for_inspection`.
- Satu Inspection dapat mengevaluasi banyak Complaint.
- Pembuatan Inspection, Complaint baru, Complaint Inspection Review, perubahan status Complaint, dan perubahan status Repair Order dilakukan dalam satu database transaction.
- Client tidak mengirim nilai `inspections.result` sebagai sumber kebenaran. Backend menghitung `satisfied` atau `not_satisfied` dari complaint reviews dan new complaints.
- Setiap Complaint baru dibuat dari Inspection yang menemukan ketidakpuasan; Complaint memiliki status awal `open`.
- Setiap Complaint baru otomatis mendapat Complaint Inspection Review pertama dengan result `unresolved`.
- `reported_by_id`, `reviewed_by_id`, `reviewed_at`, `inspected_by_id`, dan `inspected_at` ditentukan backend dari actor dan waktu server.
- Complaint dan Inspection yang direferensikan harus berada pada Repair Order yang sama.

### BR-11 — Complaint review and lifecycle

Status Complaint yang digunakan:

- `open`: Complaint baru dicatat, belum dibuatkan Rework Job.
- `rework_in_progress`: Rework Jobs sudah dibuat dan pekerjaan ulang belum semuanya selesai.
- `awaiting_reinspection`: seluruh Rework Job untuk Complaint tersebut selesai dan menunggu penilaian Owner.
- `resolved`: Owner menyatakan Complaint sudah diselesaikan.

Hasil Complaint Inspection Review:

- `resolved`
- `unresolved`

Aturan:

- Review untuk Complaint yang sama dan Inspection yang sama hanya boleh satu (`UNIQUE complaint_id, inspection_id`).
- Pada re-inspection, seluruh Complaint yang sedang `awaiting_reinspection` pada Repair Order itu harus memperoleh tepat satu review dalam request tersebut.
- Review `resolved` mengubah Complaint menjadi `resolved`.
- Review `unresolved` membuat Complaint tetap `awaiting_reinspection` sampai Admin membuat Rework Job berikutnya.
- Complaint baru dalam inspection request otomatis dibuat `open` dan diberi review `unresolved`.
- Review yang telah dibuat tidak boleh ditimpa; review berikutnya dibuat pada Inspection berikutnya.

### BR-12 — Inspection result and Repair Order completion

Backend menghitung hasil Inspection:

- `satisfied` jika tidak ada Complaint baru dan semua Complaint yang sedang menunggu re-inspection mendapat review `resolved`.
- `not_satisfied` jika ada Complaint baru atau minimal satu review berstatus `unresolved`.

Jika hasil `not_satisfied`:

- Repair Order berubah menjadi `rework_required`.
- Complaint baru berstatus `open`.
- Complaint unresolved tetap `awaiting_reinspection` sampai Admin membuat pekerjaan ulang.

Jika hasil `satisfied`:

- Semua Complaint pada Repair Order harus `resolved`.
- Seluruh Job reguler dan Rework harus `done` atau dibatalkan secara sah melalui pembatalan parent sebelum pekerjaan dimulai; Repair Order yang sudah masuk tahap inspeksi tidak seharusnya mempunyai Job terbuka.
- Repair Order berubah menjadi `completed`.
- Backend mengisi `completed_at`.
- Backend membuat Invoice dan Invoice Items dalam transaction yang sama.
- Bila masih ada Complaint yang belum resolved, backend menolak final completion dengan `409 Conflict`.

### BR-13 — Rework Job

- Admin membuat satu atau lebih Rework Job untuk Complaint berstatus `open` atau `awaiting_reinspection`.
- Rework Job mempunyai `job_type = rework`, `complaint_id` terisi, dan `repair_item_id = null`.
- `jobs.repair_order_id` wajib sama dengan `complaints.repair_order_id`.
- Pembuatan Rework Job dan perubahan Complaint ke `rework_in_progress` berada dalam satu transaction.
- Ketika seluruh Rework Job untuk Complaint selesai, Complaint berpindah ke `awaiting_reinspection`.
- Ketika seluruh Job di Repair Order selesai dan tidak ada Complaint berstatus `open` atau `rework_in_progress`, Repair Order berpindah ke `ready_for_inspection`.
- Rework menggunakan Repair Order asli; tidak membuat Repair Order baru.
- Rework tidak otomatis menambah biaya Invoice pada API v1.

### BR-14 — Invoice

- Invoice dibuat otomatis hanya ketika Repair Order berhasil diselesaikan setelah Owner puas.
- Satu Repair Order memiliki maksimal satu Invoice (`UNIQUE invoices.repair_order_id`).
- Invoice v1 berstatus `issued`; tidak ada endpoint void, payment, atau replacement invoice.
- Invoice berisi snapshot deskripsi, quantity, unit price, dan line total dari Repair Items yang disetujui.
- Rework tidak ditagihkan terpisah pada v1.
- `subtotal` dan `total` dihitung backend dari Invoice Items.
- Invoice dan Invoice Items dibuat atomik bersama penyelesaian Repair Order.
- Email invoice dikirim setelah transaction commit. Kegagalan pengiriman email tidak mengubah status Invoice dari `issued`.
- Data Invoice yang telah diterbitkan bersifat immutable pada API v1.

### BR-15 — Status history

- Setiap perubahan status Repair Order harus menghasilkan satu record `repair_order_status_histories`.
- Setiap perubahan status Job harus menghasilkan satu record `job_status_histories`.
- `changed_by_id` diisi dari actor JWT untuk aksi pengguna; untuk aksi otomatis boleh `null` jika tidak ada actor manusia, dengan notes yang menjelaskan event system.
- History dibuat dalam transaction yang sama dengan perubahan status.
- History bersifat append-only; tidak diedit atau dihapus melalui API.

## 6. Endpoint contract untuk workflow penting

### 6.1 Submit proposal

`POST /api/v1/admin/repair-orders/{id}/submit-proposal`

Request body: tidak diperlukan.

Preconditions:

- Actor adalah Admin.
- Repair Order berstatus `pending_diagnosis`.
- Diagnosis terisi.
- Minimal satu Repair Item tersedia.
- Seluruh Service yang digunakan valid dan aktif saat item dibuat.

Transaction:

1. Lock Repair Order dan Repair Items yang relevan.
2. Validasi ulang semua data.
3. Ubah status menjadi `awaiting_approval`.
4. Set `proposal_submitted_at`.
5. Simpan status history.
6. Commit.
7. Kirim email proposal kepada Car Owner setelah commit.

Success `200`:

```json
{
  "success": true,
  "message": "Service proposal submitted successfully",
  "data": {
    "id": 1,
    "code": "RO-2026-00001",
    "status": "awaiting_approval",
    "proposal_submitted_at": "2026-12-24T11:00:00+08:00"
  }
}
```

### 6.2 Approve proposal

`POST /api/v1/owner/repair-orders/{id}/approve`

Request:

```json
{
  "notes": "I approve the proposed services."
}
```

Preconditions:

- Actor adalah Car Owner yang memiliki Vehicle pada Repair Order.
- Status saat ini `awaiting_approval`.

Transaction:

1. Lock Repair Order.
2. Verifikasi ownership dan status.
3. Ubah status menjadi `approved`, isi `approved_at`.
4. Buat tepat satu regular Job untuk setiap Repair Item.
5. Simpan status history.
6. Commit.
7. Kirim notifikasi kepada Admin setelah commit.

Pengulangan approval menghasilkan `409`, bukan membuat Job duplikat.

### 6.3 Reject proposal

`POST /api/v1/owner/repair-orders/{id}/reject`

Request:

```json
{
  "reason": "I do not want to proceed with the proposed services."
}
```

Reason wajib. Status menjadi `rejected`, `rejected_at` diisi, history disimpan. Tidak ada Job yang dibuat. Rejected adalah terminal state pada v1.

### 6.4 Assign mechanic

`POST /api/v1/admin/jobs/{id}/assignments`

Request:

```json
{
  "mechanic_id": 3
}
```

Preconditions:

- Actor Admin.
- Mechanic aktif dan ber-role `mechanic`.
- Job berstatus `pending` atau `assigned` dan belum `done`.
- Mechanic yang sama belum mempunyai assignment aktif untuk Job tersebut.

Backend menentukan `assignment_round`, membuat assignment `assigned`, dan memperbarui Job menjadi `assigned` jika ini assignment aktif pertama. Email mekanik dikirim setelah commit.

### 6.5 Revoke assignment

`POST /api/v1/admin/job-assignments/{id}/revoke`

Request:

```json
{
  "reason": "Mechanic reassignment required."
}
```

Hanya assignment `assigned` yang belum mulai dapat dicabut. Backend mengisi `revoked_at`, `revoked_by_id`, `revocation_reason`, dan status `revoked`. Jika tidak ada assignment aktif lain dan Job belum pernah dimulai, Job kembali `pending`.

### 6.6 Start and complete assignment

`POST /api/v1/mechanic/job-assignments/{id}/start`

Request body: tidak diperlukan.

`POST /api/v1/mechanic/job-assignments/{id}/complete`

Request:

```json
{
  "notes": "Tyre replacement completed successfully."
}
```

Backend wajib memverifikasi assignment milik Mechanic yang sedang login.

Saat start:

- Assignment menjadi `in_progress`.
- Isi `started_at`.
- Job menjadi `in_progress` saat assignment pertama dimulai.
- Repair Order berubah dari `approved` atau `rework_required` menjadi `in_progress` pada saat pekerjaan pertama dimulai.

Saat complete:

- Assignment menjadi `done` dan `completed_at` diisi.
- Jika semua assignment non-revoked pada Job telah `done`, Job menjadi `done`.
- Jika semua Job pada Repair Order telah selesai dan tidak ada Complaint berstatus `open` atau `rework_in_progress`, Repair Order menjadi `ready_for_inspection`.
- Jika seluruh Rework Job milik Complaint selesai, Complaint menjadi `awaiting_reinspection`.
- Semua perubahan status/history harus terjadi dalam transaction.

### 6.7 Create Rework Jobs

`POST /api/v1/admin/complaints/{id}/rework-jobs`

Request:

```json
{
  "jobs": [
    {
      "title": "Reinstall Front Tyre",
      "description": "Check and reinstall the front left tyre."
    },
    {
      "title": "Inspect Wheel Alignment",
      "description": "Verify the wheel alignment."
    }
  ]
}
```

Preconditions:

- Actor Admin.
- Complaint berada pada status `open` atau `awaiting_reinspection`.
- Array `jobs` tidak kosong.
- Setiap job mempunyai title.

Backend membuat Rework Job dengan Repair Order yang sama dengan Complaint, mengubah Complaint menjadi `rework_in_progress`, dan mengirim notifikasi assignment setelah mekanik ditugaskan.

### 6.8 Record customer inspection, complaints, and reviews atomically

`POST /api/v1/owner/repair-orders/{id}/inspections`

Endpoint ini menggantikan dua write endpoint lama untuk membuat Complaint dan Complaint Review secara terpisah. Tujuannya agar satu sesi pemeriksaan pelanggan tersimpan atomik.

Request format:

```json
{
  "notes": "Customer inspected the repaired vehicle.",
  "complaint_reviews": [
    {
      "complaint_id": 1,
      "result": "resolved",
      "notes": "The tyre has been installed correctly."
    },
    {
      "complaint_id": 2,
      "result": "unresolved",
      "notes": "The dent is still visible."
    }
  ],
  "new_complaints": [
    {
      "description": "A new issue was found on the front bumper."
    }
  ]
}
```

Aturan payload:

- `notes` opsional.
- `complaint_reviews` opsional hanya jika tidak ada Complaint yang menunggu re-inspection.
- Jika ada Complaint dengan status `awaiting_reinspection`, setiap Complaint tersebut harus mempunyai tepat satu review pada request ini.
- `complaint_id` harus berasal dari Repair Order yang sama dan harus berstatus `awaiting_reinspection`.
- `result` hanya `resolved` atau `unresolved`.
- `new_complaints` opsional; setiap item wajib mempunyai `description` tidak kosong.
- `reviewed_by_id`, `reviewed_at`, `reported_by_id`, `inspected_by_id`, dan timestamp lain diisi server.
- Client tidak mengirim `Inspection.result`; backend menghitungnya.

Perhitungan Inspection result:

- `satisfied` jika tidak ada Complaint baru dan seluruh Complaint yang sedang menunggu re-inspection dinilai `resolved`.
- `not_satisfied` jika ada Complaint baru atau setidaknya satu review `unresolved`.
- Pada pemeriksaan awal tanpa Complaint lama, tidak adanya `new_complaints` berarti `satisfied`; adanya satu atau lebih `new_complaints` berarti `not_satisfied`.

Transaction:

1. Lock Repair Order dan Complaint yang menunggu re-inspection.
2. Verifikasi bahwa Repair Order `ready_for_inspection` dan pemilik sesuai JWT.
3. Buat Inspection.
4. Buat seluruh Complaint Inspection Review yang dikirim.
5. Perbarui status Complaint yang direview.
6. Buat Complaint baru dan initial review `unresolved` untuk setiap `new_complaints`.
7. Hitung Inspection result.
8. Jika `not_satisfied`, ubah Repair Order menjadi `rework_required`.
9. Jika `satisfied`, pastikan semua Complaint pada Repair Order `resolved`, ubah Repair Order menjadi `completed`, isi `completed_at`, buat Invoice dan Invoice Items.
10. Simpan semua status history yang relevan.
11. Commit.
12. Setelah commit, kirim email hasil inspeksi dan/atau Invoice sesuai hasilnya.

Jika terdapat Complaint lama yang belum direview, Complaint yang tidak terkait, Review duplikat, atau status Repair Order salah, seluruh request gagal dengan `422` atau `409` dan tidak boleh menyimpan sebagian record.

### 6.9 Create invoice

Invoice bukan dibuat melalui endpoint POST terpisah. Invoice diterbitkan secara otomatis di transaction yang menyelesaikan Repair Order.

Kondisi:

- Inspection result `satisfied`.
- Semua Complaint pada Repair Order `resolved`.
- Semua Job reguler dan Rework selesai.
- Belum ada Invoice untuk Repair Order tersebut.

Invoice Items dibuat dari Repair Items yang disetujui. Total dihitung server. Email invoice dikirim setelah transaction commit.

## 7. State transition and side-effect matrix

| Entity | Transition/Event | Actor/Trigger | Side effects |
|---|---|---|---|
| Repair Order | `pending_diagnosis -> awaiting_approval` | Admin submit proposal | Set submission time, history, email owner. |
| Repair Order | `awaiting_approval -> approved` | Owner approve | Generate regular Jobs, timestamp, history, notify Admin. |
| Repair Order | `awaiting_approval -> rejected` | Owner reject | Set rejection time, history, notify Admin; no Jobs. |
| Repair Order | `approved -> in_progress` | First assigned mechanic starts | Update RO history. |
| Repair Order | `in_progress -> ready_for_inspection` | All Jobs done and no Complaint open/rework_in_progress | Notify Owner. |
| Repair Order | `ready_for_inspection -> rework_required` | Inspection has new/unresolved Complaint | Store Inspection, reviews, complaints, history. |
| Repair Order | `rework_required -> in_progress` | First assigned Rework Job starts | Update history. |
| Repair Order | `ready_for_inspection -> completed` | Inspection satisfied and all complaints resolved | Set completion time; create Invoice/Items; notify owner. |
| Repair Order | `pending_diagnosis/awaiting_approval/approved -> cancelled` | Admin cancels before any work starts | Cancel eligible Jobs, revoke unstarted assignments, history. |
| Job | `pending -> assigned` | First assignment created | Create assignment and notify mechanic. |
| Job | `assigned -> pending` | All unstarted assignments revoked | Retain assignment history. |
| Job | `assigned -> in_progress` | First assigned Mechanic starts | Set start time/history. |
| Job | `in_progress -> done` | All non-revoked assignments done | Set completion time/history; evaluate RO/Complaint. |
| Job | `pending/assigned -> cancelled` | Parent RO cancelled while no work started | System cascade only; no individual cancel endpoint. |
| Assignment | `assigned -> in_progress` | Assigned Mechanic starts | Set start time. |
| Assignment | `in_progress -> done` | Assigned Mechanic completes | Set completion time. |
| Assignment | `assigned -> revoked` | Admin revokes before start | Store actor, time, reason. |
| Complaint | `open -> rework_in_progress` | Admin creates Rework Jobs | Create Jobs in same RO. |
| Complaint | `rework_in_progress -> awaiting_reinspection` | All related Rework Jobs done | Notify Owner. |
| Complaint | `awaiting_reinspection -> resolved` | Owner review resolved | Store review and resolution time. |
| Complaint | `awaiting_reinspection -> rework_in_progress` | Admin creates additional Rework Jobs after unresolved review | Create next Rework Jobs. |
| Invoice | `[*] -> issued` | System completes RO | Create invoice and items; send email after commit. |

## 8. Cross-entity integrity rules

These rules must be enforced by database constraints where practical and by Laravel Service Layer/Policies for cross-table conditions.

| Rule | Required enforcement |
|---|---|
| Owner role validity | `vehicles.owner_id` must reference a `users` row with role `car_owner`; validate in service layer. |
| Creator role validity | `repair_orders.created_by_id` and `jobs.created_by_id` must reference Admin users. |
| Mechanic role validity | `job_assignments.mechanic_id` must reference an active Mechanic. |
| Regular Job source | `job_type=regular` requires `repair_item_id NOT NULL`, `complaint_id NULL`. |
| Rework Job source | `job_type=rework` requires `repair_item_id NULL`, `complaint_id NOT NULL`. |
| Regular Job parent consistency | Job and Repair Item must belong to the same Repair Order. |
| Rework Job parent consistency | Job and Complaint must belong to the same Repair Order. |
| Complaint/Inspection consistency | Complaint Review's Complaint and Inspection must belong to the same Repair Order. |
| Assignment uniqueness | `UNIQUE(job_id, mechanic_id, assignment_round)`. |
| Review uniqueness | `UNIQUE(complaint_id, inspection_id)`. |
| One regular Job per Repair Item | Unique `repair_item_id` for non-null regular Job references. |
| One invoice per Repair Order | `UNIQUE(invoices.repair_order_id)`. |
| One invoice line per Repair Item | `UNIQUE(invoice_items.repair_item_id)`. |
| Snapshot totals | Subtotals and totals are calculated and verified in backend. |
| Status history | Status update and history insert occur in the same transaction. |

For MySQL, partial unique constraints may need an index strategy or generated column depending on the selected schema. Composite foreign keys require matching composite unique keys on the referenced table. Do not assume a simple FK proves that two rows belong to the same Repair Order.

## 9. ERD v2.0 delta required by this API contract

Before migrations are created, update the ERD draft as follows:

### `complaint_inspection_reviews`

Required fields:

- `id` PK
- `complaint_id` FK
- `inspection_id` FK
- `reviewed_by_id` FK to `users.id`
- `result` (`resolved` or `unresolved`)
- `notes` nullable
- `reviewed_at`
- `created_at`, `updated_at`

Constraint: `UNIQUE(complaint_id, inspection_id)`.

`reviewed_by_id` and `reviewed_at` are set by backend and must correspond to the authenticated Car Owner and the Inspection event.

### `complaints`

- Remove `inspection_id`; the relationship to one or more inspections is represented by `complaint_inspection_reviews`.
- Status values: `open`, `rework_in_progress`, `awaiting_reinspection`, `resolved`.

### `job_assignments`

Add:

- `assignment_round` SMALLINT, server-generated.
- `revoked_at` nullable.
- `revoked_by_id` nullable FK to `users.id`.
- `revocation_reason` nullable text.

Unique key: `(job_id, mechanic_id, assignment_round)`.

### `invoices`

API v1 does not expose invoice void/replacement. Remove `voided_at`, `voided_by_id`, and `void_reason` from the v1 schema. Invoice status is `issued` for v1. If invoice void/reissue is needed later, design an explicit invoice revision model before adding the endpoint.

### `jobs`

Enforce XOR source relationship:

```sql
CHECK (
  (job_type = 'regular' AND repair_item_id IS NOT NULL AND complaint_id IS NULL)
  OR
  (job_type = 'rework' AND repair_item_id IS NULL AND complaint_id IS NOT NULL)
)
```

Also enforce that the Job and its source (Repair Item or Complaint) belong to the same Repair Order.

## 10. Concurrency, transactions, and idempotency

- Lock Repair Order rows during approval, cancellation, inspection completion, and invoice creation (`SELECT ... FOR UPDATE` or Laravel equivalent).
- Lock relevant Job/Assignment/Complaint rows when evaluating completion to prevent two concurrent mechanic completions from producing duplicate transitions.
- Use a unique constraint as the final guard against duplicate Invoice creation.
- Approval must not generate duplicate Jobs if two requests arrive simultaneously.
- Inspection submission must be atomic across Inspection, Reviews, new Complaints, statuses, histories, and possible Invoice creation.
- Email dispatch occurs after commit. Use queued mail or after-commit dispatch where configured.
- If SMTP is unavailable, persist the business result and record/log mail failure for retry; do not roll back a completed Repair Order or issued Invoice.
- For create/action endpoints where clients may retry after timeouts, consider an idempotency key in a future hardening pass. Database uniqueness and state validation are mandatory even if idempotency keys are not implemented in v1.

## 11. HTTP status selection

| Status | Use |
|---:|---|
| 200 | Successful read or action returning a response body. |
| 201 | Resource successfully created. |
| 204 | Successful action with no response body. |
| 401 | Missing, invalid, expired, or revoked JWT. |
| 403 | Authenticated role lacks permission. |
| 404 | Resource does not exist or is intentionally hidden due to ownership rules. |
| 409 | Valid request conflicts with current business state, e.g. approving a rejected proposal. |
| 422 | Field validation or semantically invalid input, e.g. negative quantity. |
| 429 | Rate limit exceeded. |
| 500 | Unexpected server error; no internal details exposed. |

Distinguish `409` from `422`: invalid lifecycle transition is a state conflict; malformed or invalid field values are validation errors.

## 12. API contract acceptance checklist

- [x] Endpoint inventory has one canonical count: 66 unique method/path pairs.
- [x] Role is defined for every endpoint.
- [x] Owner access is restricted by ownership derived from JWT.
- [x] Mechanic actions are restricted to their own assignments.
- [x] Proposal approval/rejection belongs only to Car Owner.
- [x] Price and totals are calculated/snapshotted server-side.
- [x] Inspection, Complaint, Review, and relevant status changes are atomic.
- [x] Rework remains attached to the original Repair Order.
- [x] Completion requires all jobs done and all complaints resolved.
- [x] Invoice is created once, on successful completion, with no unsupported void/reissue path in v1.
- [x] Status history is written with each status transition.
- [x] Email is sent after successful database commit.
- [ ] Implement and verify with Laravel feature tests.
- [ ] Build and verify Postman Collection in the testing/documentation phases.

## 13. Scope boundary

The following are not part of API v1 unless the test reviewer clarifies otherwise:

- Online payment and payment gateway.
- Invoice void/reissue and invoice revision history.
- Partial acceptance of proposal items.
- Proposal revision after submission.
- Public user registration.
- Refresh token endpoint.
- Job cancellation independent of parent Repair Order.
- Additional charge for rework.

These boundaries keep the implementation focused on the process described in the Taksu exercise.
