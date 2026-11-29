const express = require('express');
const { oracledb, jalankan, jalankanLengkap } = require('../db');
const { kirimError } = require('../errors');
const { wajibPemilik } = require('./auth');

const router = express.Router();

const SORT_WHITELIST = {
  nama: 'nama_produk ASC',
  stok_asc: 'total_stok ASC, nama_produk ASC',
  stok_desc: 'total_stok DESC, nama_produk ASC',
  kedaluwarsa: 'kedaluwarsa_terdekat ASC NULLS LAST, nama_produk ASC'
};

router.get('/produk', async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || 'semua').trim().toLowerCase();
  const kategoriId = req.query.kategoriId ? Number(req.query.kategoriId) : null;
  const urut = SORT_WHITELIST[req.query.urut] || SORT_WHITELIST.kedaluwarsa;

  if (req.query.kategoriId && !Number.isInteger(kategoriId)) {
    return res.status(400).json({ error: 'kategoriId harus berupa angka bulat' });
  }

  try {
    const kondisi = ['1 = 1'];
    const binds = {};

    if (q) {
      kondisi.push('(LOWER(nama_produk) LIKE :q OR LOWER(sku) LIKE :q)');
      binds.q = '%' + q + '%';
    }
    if (kategoriId !== null) {
      kondisi.push('kategori_id = :kategoriId');
      binds.kategoriId = kategoriId;
    }
    if (status === 'aktif' || status === 'nonaktif') {
      kondisi.push('status_produk = :status');
      binds.status = status;
    }

    const rows = await jalankan(
      `SELECT produk_id AS "id",
              sku AS "sku",
              nama_produk AS "namaProduk",
              kategori_id AS "kategoriId",
              nama_kategori AS "namaKategori",
              pemasok_id AS "pemasokId",
              nama_pemasok AS "namaPemasok",
              satuan AS "satuan",
              harga_beli AS "hargaBeli",
              harga_jual AS "hargaJual",
              stok_minimum AS "stokMinimum",
              status_produk AS "statusProduk",
              total_stok AS "totalStok",
              jumlah_batch_aktif AS "jumlahBatchAktif",
              TO_CHAR(kedaluwarsa_terdekat, 'YYYY-MM-DD') AS "kedaluwarsaTerdekat"
         FROM V_RINGKASAN_PRODUK
        WHERE ${kondisi.join(' AND ')}
        ORDER BY ${urut}`,
      binds
    );
    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/produk/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID produk harus berupa angka bulat' });
  }

  try {
    const produkRows = await jalankan(
      `SELECT produk_id AS "id",
              sku AS "sku",
              nama_produk AS "namaProduk",
              kategori_id AS "kategoriId",
              nama_kategori AS "namaKategori",
              pemasok_id AS "pemasokId",
              nama_pemasok AS "namaPemasok",
              satuan AS "satuan",
              harga_beli AS "hargaBeli",
              harga_jual AS "hargaJual",
              stok_minimum AS "stokMinimum",
              status_produk AS "statusProduk",
              total_stok AS "totalStok",
              jumlah_batch_aktif AS "jumlahBatchAktif",
              TO_CHAR(kedaluwarsa_terdekat, 'YYYY-MM-DD') AS "kedaluwarsaTerdekat"
         FROM V_RINGKASAN_PRODUK
        WHERE produk_id = :id`,
      { id }
    );

    if (produkRows.length === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }

    const batchRows = await jalankan(
      `SELECT b.batch_id AS "id",
              b.kode_batch AS "kodeBatch",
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
        WHERE b.produk_id = :id
        ORDER BY CASE WHEN b.jumlah_sisa > 0 THEN 0 ELSE 1 END,
                 b.tanggal_kedaluwarsa ASC,
                 b.batch_id ASC
        FETCH FIRST 50 ROWS ONLY`,
      { id }
    );

    return res.status(200).json({ ...produkRows[0], batches: batchRows });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/produk', async (req, res) => {
  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const namaProduk = String(req.body?.namaProduk || '').trim();
  const kategoriId = Number(req.body?.kategoriId);
  const pemasokId = req.body?.pemasokId ? Number(req.body.pemasokId) : null;
  const satuan = String(req.body?.satuan || 'unit').trim();
  const hargaBeli = Number(req.body?.hargaBeli ?? 0);
  const hargaJual = Number(req.body?.hargaJual ?? 0);
  const stokMinimum = Number(req.body?.stokMinimum ?? 10);
  const statusProduk = req.body?.statusProduk === 'nonaktif' ? 'nonaktif' : 'aktif';

  if (!sku || sku.length > 40) {
    return res.status(400).json({ error: 'SKU wajib diisi (maksimal 40 karakter)' });
  }
  if (!namaProduk || namaProduk.length > 150) {
    return res.status(400).json({ error: 'Nama produk wajib diisi (maksimal 150 karakter)' });
  }
  if (!Number.isInteger(kategoriId)) {
    return res.status(400).json({ error: 'Kategori wajib dipilih' });
  }
  if (pemasokId !== null && !Number.isInteger(pemasokId)) {
    return res.status(400).json({ error: 'ID pemasok tidak valid' });
  }
  if (Number.isNaN(hargaBeli) || hargaBeli < 0 || Number.isNaN(hargaJual) || hargaJual < 0) {
    return res.status(400).json({ error: 'Harga beli dan harga jual tidak boleh negatif' });
  }
  if (!Number.isInteger(stokMinimum) || stokMinimum < 0) {
    return res.status(400).json({ error: 'Stok minimum harus angka bulat 0 atau lebih' });
  }

  try {
    const r = await jalankanLengkap(
      `INSERT INTO PRODUK (sku, nama_produk, kategori_id, pemasok_id, satuan, harga_beli, harga_jual, stok_minimum, status_produk)
       VALUES (:sku, :namaProduk, :kategoriId, :pemasokId, :satuan, :hargaBeli, :hargaJual, :stokMinimum, :statusProduk)
       RETURNING produk_id INTO :outId`,
      {
        sku,
        namaProduk,
        kategoriId,
        pemasokId,
        satuan: satuan || 'unit',
        hargaBeli,
        hargaJual,
        stokMinimum,
        statusProduk,
        outId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
      },
      true
    );

    return res.status(201).json({
      id: r.outBinds.outId[0],
      sku,
      namaProduk,
      kategoriId,
      pemasokId,
      satuan: satuan || 'unit',
      hargaBeli,
      hargaJual,
      stokMinimum,
      statusProduk
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.put('/produk/:id', async (req, res) => {
  const id = Number(req.params.id);
  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const namaProduk = String(req.body?.namaProduk || '').trim();
  const kategoriId = Number(req.body?.kategoriId);
  const pemasokId = req.body?.pemasokId ? Number(req.body.pemasokId) : null;
  const satuan = String(req.body?.satuan || 'unit').trim();
  const hargaBeli = Number(req.body?.hargaBeli ?? 0);
  const hargaJual = Number(req.body?.hargaJual ?? 0);
  const stokMinimum = Number(req.body?.stokMinimum ?? 10);
  const statusProduk = req.body?.statusProduk === 'nonaktif' ? 'nonaktif' : 'aktif';

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID produk harus angka bulat' });
  }
  if (!sku || !namaProduk || !Number.isInteger(kategoriId)) {
    return res.status(400).json({ error: 'SKU, nama produk, dan kategori wajib diisi' });
  }
  if (Number.isNaN(hargaBeli) || hargaBeli < 0 || Number.isNaN(hargaJual) || hargaJual < 0) {
    return res.status(400).json({ error: 'Harga tidak boleh negatif' });
  }
  if (!Number.isInteger(stokMinimum) || stokMinimum < 0) {
    return res.status(400).json({ error: 'Stok minimum harus angka bulat 0 atau lebih' });
  }

  try {
    const r = await jalankanLengkap(
      `UPDATE PRODUK
          SET sku = :sku,
              nama_produk = :namaProduk,
              kategori_id = :kategoriId,
              pemasok_id = :pemasokId,
              satuan = :satuan,
              harga_beli = :hargaBeli,
              harga_jual = :hargaJual,
              stok_minimum = :stokMinimum,
              status_produk = :statusProduk
        WHERE produk_id = :id`,
      { id, sku, namaProduk, kategoriId, pemasokId, satuan, hargaBeli, hargaJual, stokMinimum, statusProduk },
      true
    );

    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }
    return res.status(200).json({
      id,
      sku,
      namaProduk,
      kategoriId,
      pemasokId,
      satuan,
      hargaBeli,
      hargaJual,
      stokMinimum,
      statusProduk
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.delete('/produk/:id', wajibPemilik, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID produk harus angka bulat' });
  }

  try {
    const r = await jalankanLengkap(
      'DELETE FROM PRODUK WHERE produk_id = :id',
      { id },
      true
    );
    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }
    return res.status(204).end();
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
