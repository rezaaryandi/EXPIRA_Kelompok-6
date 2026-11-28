const express = require('express');
const { jalankan, jalankanLengkap, jalankanTransaksi } = require('../db');
const { kirimError } = require('../errors');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    const rows = await jalankan('SELECT SYSDATE AS "waktuServer" FROM DUAL');
    return res.status(200).json({
      status: 'ok',
      database: 'terhubung',
      waktuServer: rows[0]?.waktuServer || null
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/dashboard', async (req, res) => {
  try {
    const [ambangRows, produkStats, batchStats, antreanFefo, daftarKedaluwarsa, daftarStokMenipis] = await Promise.all([
      jalankan(
        `SELECT TO_NUMBER(nilai) AS "ambangHari"
           FROM PENGATURAN_SISTEM
          WHERE kunci = 'ambang_peringatan_hari'`
      ),
      jalankan(
        `SELECT COUNT(*) AS "totalProduk",
                NVL(SUM(total_stok), 0) AS "totalUnit",
                SUM(CASE WHEN total_stok <= stok_minimum THEN 1 ELSE 0 END) AS "stokMenipis"
           FROM V_RINGKASAN_PRODUK
          WHERE status_produk = 'aktif'`
      ),
      jalankan(
        `SELECT COUNT(*) AS "totalBatchAktif",
                SUM(CASE WHEN status_kedaluwarsa = 'aman' THEN 1 ELSE 0 END) AS "batchAman",
                SUM(CASE WHEN status_kedaluwarsa = 'mendekati' THEN 1 ELSE 0 END) AS "mendekatiKedaluwarsa",
                SUM(CASE WHEN status_kedaluwarsa = 'kedaluwarsa' THEN 1 ELSE 0 END) AS "sudahKedaluwarsa",
                NVL(SUM(CASE WHEN status_kedaluwarsa = 'aman' THEN jumlah_sisa ELSE 0 END), 0) AS "unitAman",
                NVL(SUM(CASE WHEN status_kedaluwarsa = 'mendekati' THEN jumlah_sisa ELSE 0 END), 0) AS "unitMendekati",
                NVL(SUM(CASE WHEN status_kedaluwarsa = 'kedaluwarsa' THEN jumlah_sisa ELSE 0 END), 0) AS "unitKedaluwarsa"
           FROM V_ANTRIAN_FEFO`
      ),
      jalankan(
        `SELECT prioritas_fefo AS "prioritas",
                batch_id AS "batchId",
                kode_batch AS "kodeBatch",
                produk_id AS "produkId",
                sku AS "sku",
                nama_produk AS "namaProduk",
                satuan AS "satuan",
                nama_kategori AS "namaKategori",
                jumlah_sisa AS "jumlahSisa",
                TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
                sisa_hari AS "sisaHari",
                status_kedaluwarsa AS "statusKedaluwarsa"
           FROM V_ANTRIAN_FEFO
          WHERE sisa_hari >= 0
          ORDER BY tanggal_kedaluwarsa ASC, batch_id ASC
          FETCH FIRST 12 ROWS ONLY`
      ),
      jalankan(
        `SELECT batch_id AS "batchId",
                kode_batch AS "kodeBatch",
                produk_id AS "produkId",
                sku AS "sku",
                nama_produk AS "namaProduk",
                satuan AS "satuan",
                jumlah_sisa AS "jumlahSisa",
                TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
                sisa_hari AS "sisaHari"
           FROM V_ANTRIAN_FEFO
          WHERE sisa_hari < 0
          ORDER BY tanggal_kedaluwarsa ASC, batch_id ASC
          FETCH FIRST 10 ROWS ONLY`
      ),
      jalankan(
        `SELECT produk_id AS "produkId",
                sku AS "sku",
                nama_produk AS "namaProduk",
                nama_kategori AS "namaKategori",
                satuan AS "satuan",
                total_stok AS "totalStok",
                stok_minimum AS "stokMinimum"
           FROM V_RINGKASAN_PRODUK
          WHERE status_produk = 'aktif'
            AND total_stok <= stok_minimum
          ORDER BY (total_stok - stok_minimum) ASC, nama_produk ASC
          FETCH FIRST 10 ROWS ONLY`
      )
    ]);

    const pStat = produkStats[0] || {};
    const bStat = batchStats[0] || {};

    return res.status(200).json({
      ambangHari: ambangRows[0]?.ambangHari || 30,
      ringkasan: {
        totalProduk: pStat.totalProduk || 0,
        totalUnit: pStat.totalUnit || 0,
        stokMenipis: pStat.stokMenipis || 0,
        totalBatchAktif: bStat.totalBatchAktif || 0,
        batchAman: bStat.batchAman || 0,
        mendekatiKedaluwarsa: bStat.mendekatiKedaluwarsa || 0,
        sudahKedaluwarsa: bStat.sudahKedaluwarsa || 0,
        unitAman: bStat.unitAman || 0,
        unitMendekati: bStat.unitMendekati || 0,
        unitKedaluwarsa: bStat.unitKedaluwarsa || 0
      },
      antreanFefo,
      daftarKedaluwarsa,
      daftarStokMenipis
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/fefo', async (req, res) => {
  const status = String(req.query.status || 'semua').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  const kategoriId = req.query.kategoriId ? Number(req.query.kategoriId) : null;
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);

  if (req.query.kategoriId && !Number.isInteger(kategoriId)) {
    return res.status(400).json({ error: 'kategoriId harus berupa angka bulat' });
  }

  const allowedStatus = ['semua', 'layak', 'mendekati', 'aman', 'kedaluwarsa'];
  if (!allowedStatus.includes(status)) {
    return res.status(400).json({ error: 'Filter status tidak valid' });
  }

  try {
    const kondisi = ['1 = 1'];
    const binds = { batas: limit };

    if (status === 'layak') {
      kondisi.push('sisa_hari >= 0');
    } else if (status !== 'semua') {
      kondisi.push('status_kedaluwarsa = :status');
      binds.status = status;
    }

    if (kategoriId !== null) {
      kondisi.push('kategori_id = :kategoriId');
      binds.kategoriId = kategoriId;
    }

    if (q) {
      kondisi.push('(LOWER(nama_produk) LIKE :q OR LOWER(sku) LIKE :q OR LOWER(kode_batch) LIKE :q)');
      binds.q = '%' + q + '%';
    }

    const rows = await jalankan(
      `SELECT prioritas_fefo AS "prioritas",
              batch_id AS "batchId",
              kode_batch AS "kodeBatch",
              produk_id AS "produkId",
              sku AS "sku",
              nama_produk AS "namaProduk",
              satuan AS "satuan",
              harga_jual AS "hargaJual",
              kategori_id AS "kategoriId",
              nama_kategori AS "namaKategori",
              nama_pemasok AS "namaPemasok",
              jumlah_awal AS "jumlahAwal",
              jumlah_sisa AS "jumlahSisa",
              TO_CHAR(tanggal_masuk, 'YYYY-MM-DD') AS "tanggalMasuk",
              TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
              sisa_hari AS "sisaHari",
              status_kedaluwarsa AS "statusKedaluwarsa"
         FROM V_ANTRIAN_FEFO
        WHERE ${kondisi.join(' AND ')}
        ORDER BY tanggal_kedaluwarsa ASC, batch_id ASC
        FETCH FIRST :batas ROWS ONLY`,
      binds
    );

    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/notifikasi', async (req, res) => {
  const hanyaBelumDibaca = req.query.belumDibaca === 'true';

  try {
    const filterBaca = hanyaBelumDibaca ? 'AND n.status_baca = 0' : '';
    const rows = await jalankan(
      `SELECT n.notifikasi_id AS "id",
              n.batch_id AS "batchId",
              b.kode_batch AS "kodeBatch",
              b.jumlah_sisa AS "jumlahSisa",
              TO_CHAR(b.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
              p.produk_id AS "produkId",
              p.nama_produk AS "namaProduk",
              p.satuan AS "satuan",
              n.tingkat AS "tingkat",
              n.pesan AS "pesan",
              n.status_baca AS "statusBaca",
              TO_CHAR(n.created_at, 'YYYY-MM-DD HH24:MI') AS "dibuatPada"
         FROM NOTIFIKASI n
         JOIN BATCH_STOK b ON b.batch_id = n.batch_id
         JOIN PRODUK p ON p.produk_id = b.produk_id
        WHERE 1 = 1 ${filterBaca}
        ORDER BY n.status_baca ASC, n.created_at DESC
        FETCH FIRST 80 ROWS ONLY`
    );
    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.patch('/notifikasi/:id/baca', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID notifikasi harus angka bulat' });
  }

  try {
    const r = await jalankanLengkap(
      `UPDATE NOTIFIKASI
          SET status_baca = 1
        WHERE notifikasi_id = :id`,
      { id },
      true
    );

    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Notifikasi tidak ditemukan' });
    }
    return res.status(200).json({ id, statusBaca: 1 });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/notifikasi/sinkron', async (req, res) => {
  try {
    const ambangRows = await jalankan(
      `SELECT TO_NUMBER(nilai) AS "ambangHari"
         FROM PENGATURAN_SISTEM
        WHERE kunci = 'ambang_peringatan_hari'`
    );
    const ambang = ambangRows[0]?.ambangHari || 30;

    await jalankanTransaksi(async (conn) => {
      await conn.execute('BEGIN SP_SINKRON_NOTIFIKASI(:ambang); END;', { ambang });
    });

    return res.status(200).json({ pesan: 'Notifikasi berhasil disinkronkan', ambangHari: ambang });
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
