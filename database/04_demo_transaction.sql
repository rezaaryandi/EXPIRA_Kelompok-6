-- Cek stok produk pertama sebelum demo
SELECT b.batch_id, b.kode_batch, p.nama_produk, b.jumlah_sisa, b.tanggal_kedaluwarsa
  FROM BATCH_STOK b
  JOIN PRODUK p ON p.produk_id = b.produk_id
 WHERE p.sku = 'SKU-SUSU-001'
   AND b.jumlah_sisa > 0
 ORDER BY b.tanggal_kedaluwarsa ASC;

-- SKENARIO 1: Transaksi BERHASIL lalu COMMIT (stok berkurang permanen sesuai urutan FEFO)
DECLARE
  v_produk_id NUMBER;
  v_user_id   NUMBER;
  v_keluar_id NUMBER;
  v_ringkasan VARCHAR2(4000);
BEGIN
  SELECT produk_id INTO v_produk_id FROM PRODUK WHERE sku = 'SKU-SUSU-001';
  SELECT user_id INTO v_user_id FROM USERS WHERE username = 'pegawai';

  SP_KELUAR_STOK_FEFO(
    p_produk_id       => v_produk_id,
    p_jumlah_keluar   => 2,
    p_user_id         => v_user_id,
    p_jenis_keluar    => 'penjualan',
    p_keterangan      => 'Demo COMMIT penjualan FEFO',
    p_batch_id        => NULL,
    p_keluar_id       => v_keluar_id,
    p_ringkasan_batch => v_ringkasan
  );

  COMMIT;
  DBMS_OUTPUT.PUT_LINE('COMMIT berhasil. Keluar ID: ' || v_keluar_id || ', Batch: ' || v_ringkasan);
END;
/

-- Bukti COMMIT: cek header transaksi tersimpan dan jalankan lagi query stok awal.
SELECT keluar_id, nomor_referensi, keterangan
FROM BARANG_KELUAR
WHERE keterangan = 'Demo COMMIT penjualan FEFO';

-- SKENARIO 2: ROLLBACK manual (pengujian yang berhasil di DBeaver).
-- Pastikan hasil awal = 0. Jangan lanjut jika bukan 0; gunakan label uji baru.
SELECT COUNT(*) AS TOTAL_TRANSAKSI
FROM BARANG_KELUAR
WHERE keterangan = 'Demo ROLLBACK UJI 2';

DECLARE
  v_produk_id NUMBER;
  v_user_id NUMBER;
  v_keluar_id NUMBER;
  v_ringkasan VARCHAR2(4000);
BEGIN
  SELECT produk_id INTO v_produk_id FROM PRODUK WHERE sku = 'SKU-SUSU-001';
  SELECT user_id INTO v_user_id FROM USERS WHERE username = 'pegawai';

  SP_KELUAR_STOK_FEFO(
    p_produk_id       => v_produk_id,
    p_jumlah_keluar   => 1,
    p_user_id         => v_user_id,
    p_jenis_keluar    => 'penjualan',
    p_keterangan      => 'Demo ROLLBACK UJI 2',
    p_batch_id        => NULL,
    p_keluar_id       => v_keluar_id,
    p_ringkasan_batch => v_ringkasan
  );
END;
/

-- Target = 1; screenshot before-rollback.png.
SELECT COUNT(*) AS TOTAL_TRANSAKSI
FROM BARANG_KELUAR
WHERE keterangan = 'Demo ROLLBACK UJI 2';

ROLLBACK;

-- Target = 0; screenshot after-rollback.png.
SELECT COUNT(*) AS TOTAL_TRANSAKSI
FROM BARANG_KELUAR
WHERE keterangan = 'Demo ROLLBACK UJI 2';

-- Ulangi query stok awal untuk memeriksa stok kembali seperti semula.

-- SKENARIO 3 (tambahan dari skrip asli, belum diuji pengguna): Transaksi GAGAL lalu ROLLBACK (permintaan melebihi stok layak jual)
-- Header BARANG_KELUAR dan potongan batch parsial dibatalkan seluruhnya (atomik).
DECLARE
  v_produk_id NUMBER;
  v_user_id   NUMBER;
  v_keluar_id NUMBER;
  v_ringkasan VARCHAR2(4000);
BEGIN
  SELECT produk_id INTO v_produk_id FROM PRODUK WHERE sku = 'SKU-SUSU-001';
  SELECT user_id INTO v_user_id FROM USERS WHERE username = 'pegawai';

  SP_KELUAR_STOK_FEFO(
    p_produk_id       => v_produk_id,
    p_jumlah_keluar   => 999999,
    p_user_id         => v_user_id,
    p_jenis_keluar    => 'penjualan',
    p_keterangan      => 'Demo ROLLBACK stok kurang',
    p_batch_id        => NULL,
    p_keluar_id       => v_keluar_id,
    p_ringkasan_batch => v_ringkasan
  );

  -- Jika permintaan ternyata berhasil, tetap batalkan transaksi uji.
  ROLLBACK;
  RAISE_APPLICATION_ERROR(-20010, 'Uji gagal: permintaan seharusnya ditolak');
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK;
    IF SQLCODE <> -20002 THEN
      RAISE;
    END IF;
    DBMS_OUTPUT.PUT_LINE('ROLLBACK dijalankan otomatis. Alasan: ' || SQLERRM);
END;
/

-- Pastikan tidak ada record 'Demo ROLLBACK stok kurang' yang tersimpan di BARANG_KELUAR
SELECT keluar_id, nomor_referensi, keterangan
  FROM BARANG_KELUAR
 WHERE keterangan LIKE 'Demo%';
