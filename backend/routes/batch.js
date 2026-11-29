const express = require('express');
const { oracledb, jalankan, jalankanLengkap } = require('../db');
const { kirimError } = require('../errors');
const { wajibPemilik } = require('./auth');

const router = express.Router();

function isValidIsoDate(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || ''));
}

router.get('/batch', async (req, res) => {
  const produkId = req.query.produkId ? Number(req.query.produkId) : null;
  const hanyaAktif = req.query.hanyaAktif !== 'false';
  const status = String(req.query.status || 'semua').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 120, 1), 300);

  if (req.query.produkId && !Number.isInteger(produkId)) {
    return res.status(400).json({ error: 'produkId harus angka bulat' });
  }

  try {
    const kondisi = ['1 = 1'];
    const binds = { batas: limit };

    if (produkId !== null) {
      kondisi.push('b.produk_id = :produkId');
      binds.produkId = produkId;
    }
    if (hanyaAktif) {
      kondisi.push('b.jumlah_sisa > 0');
    }
    if (q) {
      kondisi.push('(LOWER(b.kode_batch) LIKE :q OR LOWER(p.nama_produk) LIKE :q OR LOWER(p.sku) LIKE :q)');
      binds.q = '%' + q + '%';
    }
    if (['aman', 'mendekati', 'kedaluwarsa'].includes(status)) {
      kondisi.push(
        `FN_STATUS_KEDALUWARSA(
           b.tanggal_kedaluwarsa,
           NVL((SELECT TO_NUMBER(nilai) FROM PENGATURAN_SISTEM WHERE kunci = 'ambang_peringatan_hari'), 30)
         ) = :status`
      );
      binds.status = status;
    }

    const rows = await jalankan(
      `SELECT b.batch_id AS "id",
              b.kode_batch AS "kodeBatch",
              b.produk_id AS "produkId",
              p.sku AS "sku",
              p.nama_produk AS "namaProduk",
              p.satuan AS "satuan",
              k.nama_kategori AS "namaKategori",
              b.jumlah_awal AS "jumlahAwal",
              b.jumlah_sisa AS "jumlahSisa",
              TO_CHAR(b.tanggal_masuk, 'YYYY-MM-DD') AS "tanggalMasuk",
              TO_CHAR(b.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
              TRUNC(b.tanggal_kedaluwarsa) - TRUNC(SYSDATE) AS "sisaHari",
              FN_STATUS_KEDALUWARSA(
                b.tanggal_kedaluwarsa,
                NVL((SELECT TO_NUMBER(nilai) FROM PENGATURAN_SISTEM WHERE kunci = 'ambang_peringatan_hari'), 30)
              ) AS "statusKedaluwarsa",
              b.catatan AS "catatan"
         FROM BATCH_STOK b
         JOIN PRODUK p ON p.produk_id = b.produk_id
         JOIN KATEGORI k ON k.kategori_id = p.kategori_id
        WHERE ${kondisi.join(' AND ')}
        ORDER BY b.tanggal_kedaluwarsa ASC, b.batch_id ASC
        FETCH FIRST :batas ROWS ONLY`,
      binds
    );

    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/batch', async (req, res) => {
  const produkId = Number(req.body?.produkId);
  const kodeBatch = String(req.body?.kodeBatch || '').trim().toUpperCase();
  const jumlah = Number(req.body?.jumlah);
  const tanggalMasuk = req.body?.tanggalMasuk || new Date().toISOString().slice(0, 10);
  const tanggalKedaluwarsa = req.body?.tanggalKedaluwarsa;
  const catatan = String(req.body?.catatan || '').trim().slice(0, 255);

  if (!Number.isInteger(produkId)) {
    return res.status(400).json({ error: 'Produk wajib dipilih' });
  }
  if (!kodeBatch || kodeBatch.length > 60) {
    return res.status(400).json({ error: 'Kode batch wajib diisi (maksimal 60 karakter)' });
  }
  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    return res.status(400).json({ error: 'Jumlah stok batch harus angka bulat lebih dari 0' });
  }
  if (!isValidIsoDate(tanggalMasuk) || !isValidIsoDate(tanggalKedaluwarsa)) {
    return res.status(400).json({ error: 'Format tanggal masuk dan kedaluwarsa harus YYYY-MM-DD' });
  }

  try {
    const r = await jalankanLengkap(
      `INSERT INTO BATCH_STOK (produk_id, kode_batch, jumlah_awal, jumlah_sisa, tanggal_masuk, tanggal_kedaluwarsa, catatan)
       VALUES (:produkId, :kodeBatch, :jumlah, :jumlah, TO_DATE(:tanggalMasuk, 'YYYY-MM-DD'), TO_DATE(:tanggalKedaluwarsa, 'YYYY-MM-DD'), :catatan)
       RETURNING batch_id INTO :outId`,
      {
        produkId,
        kodeBatch,
        jumlah,
        tanggalMasuk,
        tanggalKedaluwarsa,
        catatan: catatan || null,
        outId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
      },
      true
    );

    return res.status(201).json({
      id: r.outBinds.outId[0],
      produkId,
      kodeBatch,
      jumlahAwal: jumlah,
      jumlahSisa: jumlah,
      tanggalMasuk,
      tanggalKedaluwarsa,
      catatan
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.patch('/batch/:id', async (req, res) => {
  const id = Number(req.params.id);
  const tanggalKedaluwarsa = req.body?.tanggalKedaluwarsa;
  const catatan = req.body?.catatan !== undefined ? String(req.body.catatan).trim().slice(0, 255) : null;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID batch harus angka bulat' });
  }
  if (!isValidIsoDate(tanggalKedaluwarsa)) {
    return res.status(400).json({ error: 'Tanggal kedaluwarsa harus berformat YYYY-MM-DD' });
  }

  try {
    const r = await jalankanLengkap(
      `UPDATE BATCH_STOK
          SET tanggal_kedaluwarsa = TO_DATE(:tanggalKedaluwarsa, 'YYYY-MM-DD'),
              catatan = NVL(:catatan, catatan)
        WHERE batch_id = :id`,
      { id, tanggalKedaluwarsa, catatan },
      true
    );
    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Batch tidak ditemukan' });
    }
    return res.status(200).json({ id, tanggalKedaluwarsa, catatan });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.delete('/batch/:id', wajibPemilik, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID batch harus angka bulat' });
  }

  try {
    const r = await jalankanLengkap('DELETE FROM BATCH_STOK WHERE batch_id = :id', { id }, true);
    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Batch tidak ditemukan' });
    }
    return res.status(204).end();
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
