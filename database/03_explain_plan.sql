-- 1. Perbarui statistik
BEGIN
  DBMS_STATS.GATHER_TABLE_STATS(
    ownname => USER,
    tabname => 'BATCH_STOK',
    cascade => TRUE
  );
END;
/

-- 2. Sebelum index FEFO (index lain tetap tersedia)
ALTER SESSION SET OPTIMIZER_USE_INVISIBLE_INDEXES = FALSE;
ALTER INDEX IDX_BATCH_FEFO INVISIBLE;

EXPLAIN PLAN SET STATEMENT_ID = 'SEBELUM_INDEX' FOR
SELECT batch_id, produk_id, jumlah_sisa,
       tanggal_kedaluwarsa
FROM BATCH_STOK
WHERE tanggal_kedaluwarsa >= TRUNC(SYSDATE)
  AND tanggal_kedaluwarsa < TRUNC(SYSDATE) + 7
  AND jumlah_sisa > 0
ORDER BY tanggal_kedaluwarsa;

SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY('PLAN_TABLE', 'SEBELUM_INDEX', 'ALL'));
-- Screenshot: explain-plan-before.png

-- 3. Sesudah index FEFO
-- WAJIB jalankan ini kembali meskipun langkah 2 mengalami error.
ALTER INDEX IDX_BATCH_FEFO VISIBLE;

EXPLAIN PLAN SET STATEMENT_ID = 'SESUDAH_INDEX' FOR
SELECT batch_id, produk_id, jumlah_sisa,
       tanggal_kedaluwarsa
FROM BATCH_STOK
WHERE tanggal_kedaluwarsa >= TRUNC(SYSDATE)
  AND tanggal_kedaluwarsa < TRUNC(SYSDATE) + 7
  AND jumlah_sisa > 0
ORDER BY tanggal_kedaluwarsa;

SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY('PLAN_TABLE', 'SESUDAH_INDEX', 'ALL'));
-- Screenshot: explain-plan-after.png

-- 4. Pastikan index kembali aktif
SELECT index_name, status, visibility
FROM user_indexes
WHERE index_name = 'IDX_BATCH_FEFO';
-- Pengujian sebelumnya: total estimasi cost 8 -> 5 (bukan waktu eksekusi).
-- Hasil baru dapat berbeda menurut statistik dan isi tabel.
