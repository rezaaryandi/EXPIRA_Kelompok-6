-- Pengaturan awal ambang batas peringatan kedaluwarsa (30 hari)
MERGE INTO PENGATURAN_SISTEM t
USING (SELECT 'ambang_peringatan_hari' AS kunci, '30' AS nilai FROM DUAL) s
   ON (t.kunci = s.kunci)
WHEN MATCHED THEN UPDATE SET t.nilai = s.nilai, t.updated_at = SYSTIMESTAMP
WHEN NOT MATCHED THEN INSERT (kunci, nilai) VALUES (s.kunci, s.nilai);

-- Pengguna awal (password demo: pemilik123 dan pegawai123, di-hash SHA-256)
INSERT INTO USERS (username, nama_lengkap, password_hash, role, status_aktif)
VALUES ('pemilik', 'Muhammad Reza Aryandi', LOWER(RAWTOHEX(STANDARD_HASH('pemilik123', 'SHA256'))), 'pemilik', 1);

INSERT INTO USERS (username, nama_lengkap, password_hash, role, status_aktif)
VALUES ('pegawai', 'Rafid Khaulika', LOWER(RAWTOHEX(STANDARD_HASH('pegawai123', 'SHA256'))), 'pegawai', 1);

-- Kategori produk
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Susu & Olahan Dingin', 'Susu UHT, yoghurt, keju, dan produk berpendingin');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Roti & Kue Kemasan', 'Roti tawar, roti isi, dan kue masa simpan pendek');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Minuman Kemasan', 'Teh botol, air mineral, jus kotak, dan kopi siap minum');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Makanan Ringan', 'Biskuit, keripik, wafer, dan camilan kemasan');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Bahan Pokok', 'Beras, minyak goreng, gula, tepung, dan telur');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Bumbu & Saus', 'Kecap, saus sambal, bumbu instan, dan kaldu');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Mi & Makanan Instan', 'Mi instan, bubur instan, dan makanan kaleng');
INSERT INTO KATEGORI (nama_kategori, deskripsi) VALUES ('Perawatan Harian', 'Sabun, pasta gigi, dan kebutuhan rumah tangga');

-- Pemasok (supplier)
INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
VALUES ('PT Distribusi Pangan Banda', 'Hendra Wijaya', '0811-6801-210', 'Jl. Teuku Umar No. 42, Banda Aceh');

INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
VALUES ('CV Segar Mandiri Nusantara', 'Siti Rahmawati', '0812-6914-882', 'Jl. Soekarno-Hatta KM 4, Aceh Besar');

INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
VALUES ('UD Sumber Makmur Niaga', 'Zulkifli Hasan', '0813-6022-441', 'Jl. Panglima Polem No. 18, Banda Aceh');

INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
VALUES ('PT Minuman Prima Sentosa', 'Dian Kartika', '0821-7710-309', 'Kawasan Pergudangan Lambaro Blok C2');

INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
VALUES ('CV Bakery Harum Jaya', 'Fauzan Hakim', '0852-6044-915', 'Jl. T. Nyak Arief No. 95, Darussalam');

-- 24 Produk master utama (mewakili seluruh kategori retail/minimarket/kantin)
DECLARE
  TYPE t_produk_rec IS RECORD (
    sku          VARCHAR2(40),
    nama         VARCHAR2(150),
    kategori     VARCHAR2(80),
    pemasok      VARCHAR2(120),
    satuan       VARCHAR2(30),
    harga_beli   NUMBER,
    harga_jual   NUMBER,
    stok_min     NUMBER
  );
  TYPE t_produk_arr IS TABLE OF t_produk_rec;
  v_daftar t_produk_arr := t_produk_arr(
    t_produk_rec('SKU-SUSU-001', 'Susu UHT Full Cream 1L', 'Susu & Olahan Dingin', 'CV Segar Mandiri Nusantara', 'kotak', 16500, 19500, 15),
    t_produk_rec('SKU-SUSU-002', 'Susu UHT Cokelat 250ml', 'Susu & Olahan Dingin', 'CV Segar Mandiri Nusantara', 'kotak', 5200, 6500, 24),
    t_produk_rec('SKU-SUSU-003', 'Yoghurt Drink Stroberi 250ml', 'Susu & Olahan Dingin', 'CV Segar Mandiri Nusantara', 'botol', 7500, 9500, 12),
    t_produk_rec('SKU-SUSU-004', 'Keju Cheddar Blok 165g', 'Susu & Olahan Dingin', 'PT Distribusi Pangan Banda', 'pak', 19000, 23000, 10),
    t_produk_rec('SKU-ROTI-001', 'Roti Tawar Kupas 400g', 'Roti & Kue Kemasan', 'CV Bakery Harum Jaya', 'bungkus', 13500, 16500, 10),
    t_produk_rec('SKU-ROTI-002', 'Roti Sobek Cokelat Keju', 'Roti & Kue Kemasan', 'CV Bakery Harum Jaya', 'bungkus', 15000, 18500, 8),
    t_produk_rec('SKU-ROTI-003', 'Roti Gandum Utuh 380g', 'Roti & Kue Kemasan', 'CV Bakery Harum Jaya', 'bungkus', 17000, 21000, 8),
    t_produk_rec('SKU-MNM-001', 'Teh Melati Botol 350ml', 'Minuman Kemasan', 'PT Minuman Prima Sentosa', 'botol', 3200, 4500, 36),
    t_produk_rec('SKU-MNM-002', 'Kopi Susu Siap Minum 220ml', 'Minuman Kemasan', 'PT Minuman Prima Sentosa', 'botol', 5800, 7500, 24),
    t_produk_rec('SKU-MNM-003', 'Jus Jeruk Kemasan 1L', 'Minuman Kemasan', 'PT Minuman Prima Sentosa', 'kotak', 21000, 25500, 10),
    t_produk_rec('SKU-MNM-004', 'Minuman Isotonik 500ml', 'Minuman Kemasan', 'PT Minuman Prima Sentosa', 'botol', 5500, 7000, 24),
    t_produk_rec('SKU-SNK-001', 'Biskuit Gandum 216g', 'Makanan Ringan', 'UD Sumber Makmur Niaga', 'bungkus', 9200, 11500, 15),
    t_produk_rec('SKU-SNK-002', 'Wafer Cokelat Kaleng 240g', 'Makanan Ringan', 'UD Sumber Makmur Niaga', 'kaleng', 18500, 22500, 10),
    t_produk_rec('SKU-SNK-003', 'Keripik Kentang Original 68g', 'Makanan Ringan', 'UD Sumber Makmur Niaga', 'bungkus', 8500, 10500, 20),
    t_produk_rec('SKU-BHP-001', 'Telur Ayam Negeri Isi 10', 'Bahan Pokok', 'CV Segar Mandiri Nusantara', 'tray', 24000, 28000, 12),
    t_produk_rec('SKU-BHP-002', 'Minyak Goreng Pouch 2L', 'Bahan Pokok', 'PT Distribusi Pangan Banda', 'pouch', 32000, 36500, 15),
    t_produk_rec('SKU-BHP-003', 'Tepung Terigu Serbaguna 1kg', 'Bahan Pokok', 'PT Distribusi Pangan Banda', 'bungkus', 11500, 14000, 15),
    t_produk_rec('SKU-BHP-004', 'Gula Pasir Kemasan 1kg', 'Bahan Pokok', 'PT Distribusi Pangan Banda', 'bungkus', 15500, 18000, 20),
    t_produk_rec('SKU-BMB-001', 'Saus Sambal Botol 335ml', 'Bumbu & Saus', 'UD Sumber Makmur Niaga', 'botol', 13000, 16000, 12),
    t_produk_rec('SKU-BMB-002', 'Kecap Manis Refill 520ml', 'Bumbu & Saus', 'UD Sumber Makmur Niaga', 'pouch', 17500, 21000, 12),
    t_produk_rec('SKU-MIE-001', 'Mi Goreng Instan 85g', 'Mi & Makanan Instan', 'PT Distribusi Pangan Banda', 'bungkus', 2700, 3500, 40),
    t_produk_rec('SKU-MIE-002', 'Sarden Saus Tomat 155g', 'Mi & Makanan Instan', 'PT Distribusi Pangan Banda', 'kaleng', 9500, 12000, 15),
    t_produk_rec('SKU-PRW-001', 'Pasta Gigi Herbal 190g', 'Perawatan Harian', 'UD Sumber Makmur Niaga', 'tube', 13500, 17000, 10),
    t_produk_rec('SKU-PRW-002', 'Sabun Cair Refill 450ml', 'Perawatan Harian', 'UD Sumber Makmur Niaga', 'pouch', 19500, 24000, 10)
  );
  v_kat_id NUMBER;
  v_sup_id NUMBER;
BEGIN
  FOR i IN 1 .. v_daftar.COUNT LOOP
    SELECT kategori_id INTO v_kat_id FROM KATEGORI WHERE nama_kategori = v_daftar(i).kategori;
    SELECT pemasok_id  INTO v_sup_id FROM PEMASOK  WHERE nama_pemasok  = v_daftar(i).pemasok;

    INSERT INTO PRODUK (sku, nama_produk, kategori_id, pemasok_id, satuan, harga_beli, harga_jual, stok_minimum, status_produk)
    VALUES (
      v_daftar(i).sku, v_daftar(i).nama, v_kat_id, v_sup_id,
      v_daftar(i).satuan, v_daftar(i).harga_beli, v_daftar(i).harga_jual,
      v_daftar(i).stok_min, 'aktif'
    );
  END LOOP;
END;
/

-- Trigger notifikasi tetap aktif agar tidak ada DDL (implicit COMMIT)
-- di tengah transaksi seed. Notifikasi kedaluwarsa disinkronkan di akhir.

-- Generate 1.200 baris BATCH_STOK (memenuhi syarat minimal 1.000 baris tabel utama untuk uji EXPLAIN PLAN)
-- Sebagian batch awal diberi tanggal kedaluwarsa realistis (sudah lewat, 2-28 hari lagi, dan >30 hari)
-- sedangkan batch historis lama diset jumlah_sisa = 0 (habis terjual) agar dashboard tetap bersih dan realistis.
DECLARE
  TYPE t_num_arr IS TABLE OF NUMBER;
  v_produk_ids  t_num_arr;
  v_pemasok_ids t_num_arr;
  v_harga_beli  t_num_arr;
  v_user_pemilik NUMBER;
  v_user_pegawai NUMBER;
  v_idx          NUMBER;
  v_tgl_masuk    DATE;
  v_tgl_exp      DATE;
  v_qty_awal     NUMBER;
  v_qty_sisa     NUMBER;
  v_batch_id     NUMBER;
  v_masuk_id     NUMBER;
  v_keluar_id    NUMBER;
BEGIN
  SELECT produk_id, NVL(pemasok_id, 1), harga_beli
    BULK COLLECT INTO v_produk_ids, v_pemasok_ids, v_harga_beli
    FROM PRODUK
   ORDER BY produk_id;

  SELECT user_id INTO v_user_pemilik FROM USERS WHERE username = 'pemilik';
  SELECT user_id INTO v_user_pegawai FROM USERS WHERE username = 'pegawai';

  -- 1. Buat 1.120 batch historis (sebagian besar sudah habis/terjual, sebagian kecil masih aktif jangka panjang)
  FOR i IN 1 .. 1120 LOOP
    v_idx := MOD(i - 1, v_produk_ids.COUNT) + 1;
    v_tgl_masuk := TRUNC(SYSDATE) - (400 - MOD(i, 360));

    IF MOD(i, 16) = 0 THEN
      -- Batch aktif dengan masa simpan aman (45 sampai 220 hari ke depan)
      v_tgl_exp  := TRUNC(SYSDATE) + 45 + MOD(i * 7, 175);
      v_qty_awal := 20 + MOD(i * 3, 45);
      v_qty_sisa := 10 + MOD(i * 5, 30);
    ELSE
      -- Batch historis yang sudah habis terjual (jumlah_sisa = 0) untuk menguji performa index di tabel besar
      v_tgl_exp  := v_tgl_masuk + 60 + MOD(i * 11, 240);
      v_qty_awal := 15 + MOD(i * 3, 50);
      v_qty_sisa := 0;
    END IF;

    v_qty_sisa := LEAST(v_qty_awal, v_qty_sisa);

    INSERT INTO BATCH_STOK (produk_id, kode_batch, jumlah_awal, jumlah_sisa, tanggal_masuk, tanggal_kedaluwarsa, catatan)
    VALUES (
      v_produk_ids(v_idx),
      'BCH-' || TO_CHAR(v_tgl_masuk, 'YYMM') || '-' || LPAD(i, 4, '0'),
      v_qty_awal,
      v_qty_sisa,
      v_tgl_masuk,
      v_tgl_exp,
      CASE WHEN v_qty_sisa = 0 THEN 'Batch historis telah habis terjual' ELSE 'Stok reguler gudang utama' END
    );
  END LOOP;

  -- 2. Buat 80 batch aktif operasional untuk demo FEFO yang sangat jelas
  --    (termasuk beberapa yang sudah kedaluwarsa, mendekati 2-28 hari, dan aman 35-120 hari)
  FOR j IN 1 .. 80 LOOP
    v_idx := MOD(j - 1, v_produk_ids.COUNT) + 1;
    v_tgl_masuk := TRUNC(SYSDATE) - MOD(j * 2, 25);

    IF j <= 6 THEN
      -- Sudah kedaluwarsa (1 sampai 12 hari lalu)
      v_tgl_exp  := TRUNC(SYSDATE) - (j * 2);
      v_qty_awal := 12 + j;
      v_qty_sisa := 3 + MOD(j, 7);
    ELSIF j <= 28 THEN
      -- Mendekati kedaluwarsa (1 sampai 27 hari ke depan -> Prioritas utama FEFO)
      v_tgl_exp  := TRUNC(SYSDATE) + (j - 5);
      v_qty_awal := 20 + MOD(j * 3, 25);
      v_qty_sisa := 6 + MOD(j * 4, 22);
    ELSE
      -- Aman (35 sampai 180 hari ke depan)
      v_tgl_exp  := TRUNC(SYSDATE) + 35 + MOD(j * 5, 145);
      v_qty_awal := 30 + MOD(j * 4, 40);
      v_qty_sisa := 18 + MOD(j * 3, 35);
    END IF;

    v_qty_sisa := LEAST(v_qty_awal, v_qty_sisa);

    INSERT INTO BATCH_STOK (produk_id, kode_batch, jumlah_awal, jumlah_sisa, tanggal_masuk, tanggal_kedaluwarsa, catatan)
    VALUES (
      v_produk_ids(v_idx),
      'BCH-OP-' || LPAD(j, 3, '0'),
      v_qty_awal,
      0,
      v_tgl_masuk,
      v_tgl_exp,
      'Penerimaan stok operasional toko'
    )
    RETURNING batch_id INTO v_batch_id;

    -- Catat transaksi barang masuk resmi (memicu TRG_DETAIL_MASUK_STOK untuk mengisi jumlah_sisa)
    INSERT INTO BARANG_MASUK (nomor_referensi, pemasok_id, user_id, tanggal_masuk, keterangan)
    VALUES (
      'MSK-SEED-' || LPAD(j, 4, '0'),
      v_pemasok_ids(v_idx),
      CASE WHEN MOD(j, 2) = 0 THEN v_user_pemilik ELSE v_user_pegawai END,
      v_tgl_masuk,
      'Pasokan rutin pemasok'
    )
    RETURNING masuk_id INTO v_masuk_id;

    INSERT INTO DETAIL_BARANG_MASUK (masuk_id, batch_id, jumlah, harga_satuan)
    VALUES (v_masuk_id, v_batch_id, v_qty_awal, v_harga_beli(v_idx));

    -- Catat sebagian penjualan keluar agar jumlah_sisa mencerminkan mutasi nyata
    IF v_qty_awal > v_qty_sisa THEN
      INSERT INTO BARANG_KELUAR (nomor_referensi, user_id, jenis_keluar, tanggal_keluar, keterangan)
      VALUES (
        'KLR-SEED-' || LPAD(j, 4, '0'),
        v_user_pegawai,
        'penjualan',
        LEAST(TRUNC(SYSDATE), v_tgl_masuk + 1),
        'Penjualan harian kasir (FEFO)'
      )
      RETURNING keluar_id INTO v_keluar_id;

      INSERT INTO DETAIL_BARANG_KELUAR (keluar_id, batch_id, jumlah, harga_satuan)
      VALUES (v_keluar_id, v_batch_id, v_qty_awal - v_qty_sisa, v_harga_beli(v_idx) + 3000);
    END IF;
  END LOOP;
END;
/


-- Jalankan sinkronisasi notifikasi awal sesuai ambang 30 hari
BEGIN
  SP_SINKRON_NOTIFIKASI(30);
END;
/

COMMIT;

-- Kumpulkan statistik setelah data disimpan (DBMS_STATS dapat melakukan commit).
-- Statistik tabel digunakan oleh optimizer Oracle untuk EXPLAIN PLAN.
BEGIN
  DBMS_STATS.GATHER_TABLE_STATS(USER, 'BATCH_STOK');
  DBMS_STATS.GATHER_TABLE_STATS(USER, 'PRODUK');
END;
/

-- Verifikasi jumlah baris setelah seed (BATCH_STOK harus >= 1000 baris)
SELECT 'PRODUK' AS tabel, COUNT(*) AS jumlah FROM PRODUK
UNION ALL
SELECT 'BATCH_STOK', COUNT(*) FROM BATCH_STOK
UNION ALL
SELECT 'BARANG_MASUK', COUNT(*) FROM BARANG_MASUK
UNION ALL
SELECT 'BARANG_KELUAR', COUNT(*) FROM BARANG_KELUAR
UNION ALL
SELECT 'NOTIFIKASI', COUNT(*) FROM NOTIFIKASI;
