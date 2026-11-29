const express = require('express');
const { oracledb, jalankan, jalankanLengkap, jalankanTransaksi } = require('../db');
const { kirimError } = require('../errors');
const { wajibPemilik } = require('./auth');

const router = express.Router();

router.get('/kategori', async (req, res) => {
  try {
    const rows = await jalankan(
      `SELECT k.kategori_id AS "id",
              k.nama_kategori AS "namaKategori",
              k.deskripsi AS "deskripsi",
              COUNT(p.produk_id) AS "jumlahProduk"
         FROM KATEGORI k
         LEFT JOIN PRODUK p ON p.kategori_id = k.kategori_id
        GROUP BY k.kategori_id, k.nama_kategori, k.deskripsi
        ORDER BY k.nama_kategori ASC`
    );
    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/kategori', wajibPemilik, async (req, res) => {
  const namaKategori = String(req.body?.namaKategori || '').trim();
  const deskripsi = String(req.body?.deskripsi || '').trim().slice(0, 255);

  if (!namaKategori || namaKategori.length > 80) {
    return res.status(400).json({ error: 'Nama kategori wajib diisi (maksimal 80 karakter)' });
  }

  try {
    const r = await jalankanLengkap(
      `INSERT INTO KATEGORI (nama_kategori, deskripsi)
       VALUES (:namaKategori, :deskripsi)
       RETURNING kategori_id INTO :outId`,
      {
        namaKategori,
        deskripsi: deskripsi || null,
        outId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
      },
      true
    );
    return res.status(201).json({ id: r.outBinds.outId[0], namaKategori, deskripsi });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.delete('/kategori/:id', wajibPemilik, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID kategori harus angka bulat' });
  }

  try {
    const r = await jalankanLengkap('DELETE FROM KATEGORI WHERE kategori_id = :id', { id }, true);
    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Kategori tidak ditemukan' });
    }
    return res.status(204).end();
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/pemasok', async (req, res) => {
  try {
    const rows = await jalankan(
      `SELECT s.pemasok_id AS "id",
              s.nama_pemasok AS "namaPemasok",
              s.kontak_person AS "kontakPerson",
              s.telepon AS "telepon",
              s.alamat AS "alamat",
              COUNT(p.produk_id) AS "jumlahProduk"
         FROM PEMASOK s
         LEFT JOIN PRODUK p ON p.pemasok_id = s.pemasok_id
        GROUP BY s.pemasok_id, s.nama_pemasok, s.kontak_person, s.telepon, s.alamat
        ORDER BY s.nama_pemasok ASC`
    );
    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/pemasok', wajibPemilik, async (req, res) => {
  const namaPemasok = String(req.body?.namaPemasok || '').trim();
  const kontakPerson = String(req.body?.kontakPerson || '').trim().slice(0, 100);
  const telepon = String(req.body?.telepon || '').trim().slice(0, 30);
  const alamat = String(req.body?.alamat || '').trim().slice(0, 255);

  if (!namaPemasok || namaPemasok.length > 120) {
    return res.status(400).json({ error: 'Nama pemasok wajib diisi (maksimal 120 karakter)' });
  }

  try {
    const r = await jalankanLengkap(
      `INSERT INTO PEMASOK (nama_pemasok, kontak_person, telepon, alamat)
       VALUES (:namaPemasok, :kontakPerson, :telepon, :alamat)
       RETURNING pemasok_id INTO :outId`,
      {
        namaPemasok,
        kontakPerson: kontakPerson || null,
        telepon: telepon || null,
        alamat: alamat || null,
        outId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
      },
      true
    );
    return res.status(201).json({
      id: r.outBinds.outId[0],
      namaPemasok,
      kontakPerson,
      telepon,
      alamat
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.delete('/pemasok/:id', wajibPemilik, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID pemasok harus angka bulat' });
  }

  try {
    const r = await jalankanLengkap('DELETE FROM PEMASOK WHERE pemasok_id = :id', { id }, true);
    if (r.rowsAffected === 0) {
      return res.status(404).json({ error: 'Pemasok tidak ditemukan' });
    }
    return res.status(204).end();
  } catch (e) {
    return kirimError(res, e);
  }
});

router.get('/pengaturan/ambang', async (req, res) => {
  try {
    const rows = await jalankan(
      `SELECT TO_NUMBER(nilai) AS "ambangHari"
         FROM PENGATURAN_SISTEM
        WHERE kunci = 'ambang_peringatan_hari'`
    );
    return res.status(200).json({ ambangHari: rows[0]?.ambangHari || 30 });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.put('/pengaturan/ambang', wajibPemilik, async (req, res) => {
  const ambangHari = Number(req.body?.ambangHari);
  if (!Number.isInteger(ambangHari) || ambangHari < 1 || ambangHari > 365) {
    return res.status(400).json({ error: 'Ambang hari peringatan harus angka bulat antara 1 dan 365' });
  }

  try {
    await jalankanTransaksi(async (conn) => {
      await conn.execute('BEGIN SP_SINKRON_NOTIFIKASI(:ambangHari); END;', { ambangHari });
    });
    return res.status(200).json({ ambangHari, pesan: 'Ambang batas peringatan dan notifikasi diperbarui' });
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
