# Expira: Sistem Manajemen Inventaris & Pemantauan Kedaluwarsa Produk (FEFO)

Expira adalah aplikasi web manajemen inventaris berbasis metode FEFO (First Expired, First Out) untuk toko, minimarket, kantin, dan usaha retail skala kecil hingga menengah. Sistem memisahkan master produk dari rincian stok per tanggal kedaluwarsa (`BATCH_STOK`), mengelompokkan status kedaluwarsa secara otomatis, dan mengurutkan batch yang harus diprioritaskan untuk dijual terlebih dahulu.

## Tangkapan Layar (Screenshots)

### 1. Antrean FEFO
![Antrean FEFO](screenshots/antrean-fefo.png)

### 2. Master Produk & Batch
![Master Produk dan Batch](screenshots/produk-batch.png)

### 3. Transaksi Stok
![Transaksi Stok](screenshots/transaksi-stok.png)

### 4. Bukti Network Tab (200 OK)
![Network Tab 200 OK](screenshots/network-200.png)

## Endpoint Kesehatan Server (Health Check)

Aplikasi menyediakan endpoint pemeriksaan konektivitas server dan database:

```text
GET http://localhost:3000/api/health
```

Saat Oracle Database XE terhubung, endpoint mengembalikan status `200 OK` dengan body JSON `{ "status": "ok", "database": "terhubung", "waktuServer": "..." }`. Jika layanan Oracle sedang mati atau konfigurasi `.env` keliru, server mengembalikan `503 Service Unavailable`.

## Masalah yang Diselesaikan

Banyak pemilik toko, minimarket, dan kantin masih mencatat persediaan secara manual atau di spreadsheet sederhana. Pencatatan seperti itu hanya menyimpan total stok per barang tanpa memisahkan tanggal kedaluwarsa antar pengiriman (batch). Akibatnya:

- Produk yang mendekati tanggal kedaluwarsa sering luput dipantau hingga akhirnya tidak layak jual dan terbuang.
- Pencatatan barang masuk dan keluar yang tidak terintegrasi menimbulkan selisih antara stok fisik dan catatan.
- Kasir atau pegawai kesulitan menentukan batch mana yang harus ditaruh di rak depan terlebih dahulu.

Expira menyelesaikan masalah tersebut melalui relasi 1:N antara `PRODUK` dan `BATCH_STOK`, trigger pembaruan stok otomatis, stored procedure pemotongan stok berurutan FEFO dalam transaksi atomik, serta peringatan dini kedaluwarsa.

## Fitur Utama

- **Antrean Prioritas Penjualan (FEFO):** Mengurutkan seluruh batch aktif dari tanggal kedaluwarsa paling dekat (`V_ANTRIAN_FEFO`) beserta aksi langsung untuk mengeluarkan stok atau menarik barang kedaluwarsa.
- **Pemantauan Kedaluwarsa per Batch:** Klasifikasi otomatis Aman (hijau), Mendekati Kedaluwarsa (kuning/oranye), dan Sudah Kedaluwarsa (merah) melalui fungsi `FN_STATUS_KEDALUWARSA` dengan ambang hari yang dapat dikonfigurasi (7, 14, 30, atau 60 hari).
- **Manajemen Master Produk, Kategori, dan Pemasok:** CRUD produk dengan akumulasi stok otomatis dari seluruh batch aktif (`V_RINGKASAN_PRODUK`).
- **Transaksi Barang Masuk & Keluar Atomik:** Prosedur `SP_CATAT_BARANG_MASUK` dan `SP_KELUAR_STOK_FEFO` dijalankan dalam blok transaksi (`COMMIT` / `ROLLBACK`) serta penguncian baris `FOR UPDATE` untuk mencegah stok minus atau overselling.
- **Notifikasi Otomatis Berbasis Trigger:** Trigger `TRG_BATCH_CEK_KEDALUWARSA` dan `TRG_DETAIL_KELUAR_STOK` mencatat peringatan kedaluwarsa serta stok menipis ke tabel `NOTIFIKASI`.
- **Laporan & Ekspor:** Rekapitulasi stok produk, batch mendekati kedaluwarsa, batch kedaluwarsa, dan riwayat transaksi dengan unduhan CSV (untuk Excel) serta cetak PDF.
- **Pemisahan Peran (Pemilik & Pegawai):** Autentikasi terhadap tabel `USERS` membatasi penghapusan data master dan perubahan ambang hari hanya untuk peran `pemilik`.

## Daftar Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript (Vanilla ES6+ dengan `fetch()`, satu origin bersama Express)
- **Backend:** Node.js, Express.js (`express`), `dotenv`
- **Database:** Oracle Database XE 21c, driver `oracledb` (Thin Mode), dikelola via DBeaver

## Alasan Pemilihan Teknologi

- **Node.js + Express.js:** Ringan, mendukung pemrosesan I/O asinkron untuk query database, dan selaras dengan struktur proyek pada Modul Praktikum Basis Data Lanjut.
- **Driver `oracledb` (Thin Mode):** Berjalan murni di JavaScript tanpa perlu instalasi Oracle Instant Client tambahan pada laptop tiap anggota kelompok.
- **Oracle Database XE 21c:** Mendukung penuh fitur basis data lanjut yang dibutuhkan sistem inventaris (relasi 1:N, constraint, B-tree index, `EXPLAIN PLAN`, trigger, stored procedure/function, view, dan transaction `COMMIT`/`ROLLBACK`).
- **HTML, CSS, dan JavaScript murni di folder `frontend/`:** Disajikan langsung oleh `express.static('../frontend')` pada port yang sama sehingga tidak memerlukan konfigurasi CORS dan mempermudah penelusuran alur request-response di DevTools.

## Diagram Arsitektur & Struktur 3 Folder Utama

```text
ProjekUASPrakBDL/
├── frontend/              # Antarmuka web (index.html, css/styles.css, js/api.js, js/app.js)
├── backend/               # Server Express & REST API (server.js, db.js, errors.js, routes/*.js)
├── database/              # Skrip Oracle XE 21c (01_schema.sql, 02_seed.sql, 03_explain_plan.sql, 04_demo_transaction.sql, setup-db.js)
├── .env.example           # Template konfigurasi koneksi Oracle (salin menjadi .env)
└── package.json
```

```text
[ Browser (Frontend: frontend/index.html, css/styles.css, js/api.js, js/app.js) ]
                                    |
                                    |  HTTP + JSON (fetch API, satu origin)
                                    v
[ Server Backend (Node.js + Express: backend/server.js, routes/*.js, errors.js, db.js) ]
                                    |
                                    |  oracledb Thin Mode (Pool + Bind Variables)
                                    v
[ Database Oracle XE 21c: 11 Tabel, 4 Index, 3 View, 3 Trigger, 3 Procedure, 1 Function ]
```

### Fitur Basis Data Wajib UAS yang Diimplementasikan

1. **Tabel Normalisasi (11 Tabel):** `PENGATURAN_SISTEM`, `USERS`, `KATEGORI`, `PEMASOK`, `PRODUK`, `BATCH_STOK`, `BARANG_MASUK`, `DETAIL_BARANG_MASUK`, `BARANG_KELUAR`, `DETAIL_BARANG_KELUAR`, `NOTIFIKASI`.
2. **Data Uji > 1.000 Baris:** `database/02_seed.sql` mengisi 1.200 baris pada tabel utama `BATCH_STOK` beserta riwayat penerimaan, pengeluaran, dan notifikasi.
3. **Index & `EXPLAIN PLAN`:** `IDX_BATCH_FEFO`, `IDX_BATCH_PRODUK`, `IDX_PRODUK_KATEGORI`, `IDX_NOTIF_BATCH_STATUS`, disertai skrip uji sebelum dan sesudah di `database/03_explain_plan.sql`.
4. **Trigger:** `TRG_DETAIL_MASUK_STOK`, `TRG_DETAIL_KELUAR_STOK`, `TRG_BATCH_CEK_KEDALUWARSA`.
5. **Stored Procedure & Function:** `FN_STATUS_KEDALUWARSA`, `SP_CATAT_BARANG_MASUK`, `SP_KELUAR_STOK_FEFO`, `SP_SINKRON_NOTIFIKASI`.
6. **Transaction (`COMMIT` & `ROLLBACK`):** Implementasi `jalankanTransaksi()` di `db.js` pada endpoint `/api/transaksi/masuk` dan `/api/transaksi/keluar`, ditambah skrip demo di `database/04_demo_transaction.sql`.
7. **View:** `V_RINGKASAN_PRODUK`, `V_ANTRIAN_FEFO`, `V_RIWAYAT_TRANSAKSI`.

## Prasyarat (Prerequisites)

- Node.js versi LTS (minimal v18+, disarankan v20+ / v22+)
- Oracle Database XE 21c yang aktif (service name default `XEPDB1`)
- DBeaver untuk menjalankan skrip SQL dan mengecek tabel
- Postman atau ekstensi Thunder Client (opsional untuk pengujian endpoint API)

## Langkah Instalasi & Konfigurasi Environment Variables

1. Clone repositori dan masuk ke folder proyek:
   ```bash
   git clone https://github.com/rezaaryandi/EXPIRA_Kelompok-6.git
   cd EXPIRA_Kelompok-6
   ```
2. Pasang dependensi Node.js:
   ```bash
   npm install
   ```
3. Siapkan database Oracle XE melalui DBeaver:
   - Hubungkan DBeaver ke akun Oracle XE.
   - Buka dan jalankan `database/01_schema.sql` menggunakan `Alt+X` (Execute Script).
   - Buka dan jalankan `database/02_seed.sql` menggunakan `Alt+X` untuk mengisi data uji 1.200+ baris batch.
4. Buat file `.env`:
   Isi variabel berikut di file `.env` sesuai parameter koneksi DBeaver Anda:
   - `PORT`: port server Express lokal (default `3000`).
   - `DB_USER`: username akun Oracle XE di DBeaver.
   - `DB_PASS`: password akun Oracle XE di DBeaver.
   - `DB_CONNECT`: connection string Easy Connect Oracle, misalnya `localhost:1521/XEPDB1`.
5. Uji koneksi database terlebih dahulu:
   ```bash
   npm run check-db
   ```
   Jika berhasil, terminal menampilkan tanggal dan waktu dari `SELECT SYSDATE FROM DUAL`.
6. Jalankan server fullstack:
   ```bash
   npm start
   ```
   Buka `http://localhost:3000` di browser. (Gunakan `npm run dev` untuk mode auto-restart saat mengembangkan kode.)

### Akun Uji Awal

- **Pemilik Usaha:** username `pemilik`, password `pemilik123`
- **Pegawai:** username `pegawai`, password `pegawai123`

## Daftar Endpoint REST API Utama

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Cek status server & koneksi Oracle XE |
| `GET` | `/api/dashboard` | Ringkasan stok, antrean FEFO, batch kedaluwarsa, stok menipis |
| `GET` | `/api/fefo` | Antrean prioritas FEFO dengan filter status, kategori, pencarian |
| `GET/POST/PUT/DELETE` | `/api/produk` | Manajemen master produk (relasi ke kategori & pemasok) |
| `GET` | `/api/produk/:id` | Detail produk beserta seluruh daftar batch (relasi 1:N) |
| `GET/POST/PATCH/DELETE` | `/api/batch` | Pengelolaan batch persediaan & tanggal kedaluwarsa |
| `GET` | `/api/transaksi` | Riwayat transaksi barang masuk & keluar (`V_RIWAYAT_TRANSAKSI`) |
| `POST` | `/api/transaksi/masuk` | Catat barang masuk & batch baru (`SP_CATAT_BARANG_MASUK`) |
| `POST` | `/api/transaksi/keluar` | Keluarkan stok berurutan FEFO (`SP_KELUAR_STOK_FEFO`) |
| `GET/POST/DELETE` | `/api/kategori`, `/api/pemasok` | Manajemen data kategori dan pemasok |
| `GET/PATCH/POST` | `/api/notifikasi` | Daftar peringatan kedaluwarsa, tandai dibaca, sinkronisasi |
| `GET/PUT` | `/api/pengaturan/ambang` | Baca/ubah ambang batas hari peringatan kedaluwarsa |
| `GET` | `/api/laporan?jenis=...&format=csv` | Data laporan dan ekspor CSV untuk Excel |
| `POST/GET` | `/api/auth/login`, `/api/auth/me`, `/api/auth/logout` | Autentikasi sesi pemilik dan pegawai |

## Penggunaan AI

Dalam pengembangan proyek **Expira** ini, kelompok kami memanfaatkan beberapa alat AI chatbot secara terbatas sebagai asisten belajar dan referensi teknis:

* **ChatGPT:** Kami menggunakannya untuk konsultasi rancangan ERD, normalisasi tabel, referensi sintaks Oracle PL/SQL (pembuatan *trigger*, *stored procedure*, *function*, dan *view*), serta pembuatan variasi data uji (*seed data*).
* **Claude:** Kami menggunakannya sebagai referensi penulisan dan perapian struktur kode backend (Express.js dan pemetaan status code HTTP), logika antrean FEFO, serta penyempurnaan tata letak CSS dan interaksi frontend.
* **Gemini:** Kami menggunakannya untuk membantu *debugging* dan penjelasan pesan error (seperti error koneksi Oracle XE/DBeaver dan sintaks terminal), panduan alur kerja kolaborasi Git/GitHub (branching, pull request, dan penanganan konflik), serta penyusunan dokumentasi proyek.

## Tantangan, Pembelajaran, dan Roadmap

### Tantangan & Pembelajaran

- **Menghindari mutating table error (`ORA-04091`) pada trigger Oracle:** Pemisahan tanggung jawab trigger antara `DETAIL_BARANG_MASUK`/`DETAIL_BARANG_KELUAR` (yang mengubah `BATCH_STOK`) dan trigger `TRG_BATCH_CEK_KEDALUWARSA` (yang membaca `:NEW` lalu menulis ke `NOTIFIKASI`) menjaga konsistensi stok tanpa memicu error mutating table.
- **Menjaga atomisitas pemotongan lintas batch FEFO:** Saat jumlah penjualan lebih besar dari satu batch terdekat, `SP_KELUAR_STOK_FEFO` mengunci baris kandidat dengan `FOR UPDATE` dan memanfaatkan `SAVEPOINT` sehingga seluruh potongan dibatalkan (`ROLLBACK`) bila total stok layak jual tidak mencukupi.

### Roadmap Pengembangan Mendatang

- Pemindaian barcode SKU menggunakan kamera perangkat untuk mempercepat input barang masuk dan keluar.
- Pengingat otomatis harian melalui email atau pesan untuk batch yang masuk batas 7 hari sebelum kedaluwarsa.
- Dukungan multi-cabang/gudang untuk usaha retail dengan lebih dari satu lokasi penyimpanan.
