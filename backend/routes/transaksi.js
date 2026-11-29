const express = require('express');
const { oracledb, jalankan, jalankanTransaksi } = require('../db');
const { kirimError } = require('../errors');

const router = express.Router();

function isValidIsoDate(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || ''));
}

async function resolveUserId(conn, req) {
  if (req.user?.id) return req.user.id;
  if (req.body?.userId && Number.isInteger(Number(req.body.userId))) {
    return Number(req.body.userId);
  }
  const r = await conn.execute(
    'SELECT user_id AS "id" FROM USERS WHERE status_aktif = 1 ORDER BY user_id ASC FETCH FIRST 1 ROWS ONLY'
  );
  if (!r.rows || r.rows.length === 0) {
    const err = new Error('Belum ada pengguna aktif di tabel USERS');
    err.errorNum = 20004;
    throw err;
  }
  return r.rows[0].id;
}

router.get('/transaksi', async (req, res) => {
  const arah = String(req.query.arah || 'semua').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);

  if (!['semua', 'masuk', 'keluar'].includes(arah)) {
    return res.status(400).json({ error: 'Filter arah harus semua, masuk, atau keluar' });
  }

  try {
    const kondisi = ['1 = 1'];
    const binds = { batas: limit };

    if (arah !== 'semua') {
      kondisi.push('arah = :arah');
      binds.arah = arah;
    }
    if (q) {
      kondisi.push('(LOWER(nama_produk) LIKE :q OR LOWER(kode_batch) LIKE :q OR LOWER(nomor_referensi) LIKE :q)');
      binds.q = '%' + q + '%';
    }

    const rows = await jalankan(
      `SELECT arah AS "arah",
              jenis AS "jenis",
              transaksi_id AS "transaksiId",
              nomor_referensi AS "nomorReferensi",
              TO_CHAR(tanggal_transaksi, 'YYYY-MM-DD') AS "tanggalTransaksi",
              TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS "dicatatPada",
              petugas AS "petugas",
              pihak_terkait AS "pihakTerkait",
              batch_id AS "batchId",
              kode_batch AS "kodeBatch",
              produk_id AS "produkId",
              sku AS "sku",
              nama_produk AS "namaProduk",
              satuan AS "satuan",
              jumlah AS "jumlah",
              harga_satuan AS "hargaSatuan",
              keterangan AS "keterangan"
         FROM V_RIWAYAT_TRANSAKSI
        WHERE ${kondisi.join(' AND ')}
        ORDER BY created_at DESC, transaksi_id DESC
        FETCH FIRST :batas ROWS ONLY`,
      binds
    );

    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

// Transaksi atomik penerimaan barang masuk menggunakan SP_CATAT_BARANG_MASUK
router.post('/transaksi/masuk', async (req, res) => {
  const produkId = Number(req.body?.produkId);
  const pemasokId = req.body?.pemasokId ? Number(req.body.pemasokId) : null;
  const kodeBatch = String(req.body?.kodeBatch || '').trim().toUpperCase();
  const jumlah = Number(req.body?.jumlah);
  const hargaSatuan = Number(req.body?.hargaSatuan ?? 0);
  const tanggalMasuk = req.body?.tanggalMasuk || new Date().toISOString().slice(0, 10);
  const tanggalKedaluwarsa = req.body?.tanggalKedaluwarsa;
  const keterangan = String(req.body?.keterangan || 'Penerimaan barang masuk').trim().slice(0, 255);

  if (!Number.isInteger(produkId)) {
    return res.status(400).json({ error: 'Produk wajib dipilih' });
  }
  if (pemasokId !== null && !Number.isInteger(pemasokId)) {
    return res.status(400).json({ error: 'ID pemasok tidak valid' });
  }
  if (!kodeBatch || kodeBatch.length > 60) {
    return res.status(400).json({ error: 'Kode batch wajib diisi (maksimal 60 karakter)' });
  }
  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    return res.status(400).json({ error: 'Jumlah masuk harus angka bulat lebih dari 0' });
  }
  if (Number.isNaN(hargaSatuan) || hargaSatuan < 0) {
    return res.status(400).json({ error: 'Harga satuan tidak boleh negatif' });
  }
  if (!isValidIsoDate(tanggalMasuk) || !isValidIsoDate(tanggalKedaluwarsa)) {
    return res.status(400).json({ error: 'Format tanggal masuk dan kedaluwarsa harus YYYY-MM-DD' });
  }

  try {
    const hasil = await jalankanTransaksi(async (conn) => {
      const userId = await resolveUserId(conn, req);
      const r = await conn.execute(
        `BEGIN
           SP_CATAT_BARANG_MASUK(
             p_produk_id           => :produkId,
             p_pemasok_id          => :pemasokId,
             p_user_id             => :userId,
             p_kode_batch          => :kodeBatch,
             p_jumlah              => :jumlah,
             p_harga_satuan        => :hargaSatuan,
             p_tanggal_masuk       => TO_DATE(:tanggalMasuk, 'YYYY-MM-DD'),
             p_tanggal_kedaluwarsa => TO_DATE(:tanggalKedaluwarsa, 'YYYY-MM-DD'),
             p_keterangan          => :keterangan,
             p_masuk_id            => :masukId,
             p_batch_id            => :batchId
           );
         END;`,
        {
          produkId,
          pemasokId,
          userId,
          kodeBatch,
          jumlah,
          hargaSatuan,
          tanggalMasuk,
          tanggalKedaluwarsa,
          keterangan,
          masukId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          batchId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
        }
      );
      return {
        masukId: r.outBinds.masukId,
        batchId: r.outBinds.batchId
      };
    });

    return res.status(201).json({
      ...hasil,
      produkId,
      kodeBatch,
      jumlah,
      tanggalKedaluwarsa,
      pesan: 'Barang masuk dicatat dan batch stok aktif otomatis diperbarui'
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

// Transaksi atomik pengeluaran stok FEFO menggunakan SP_KELUAR_STOK_FEFO (COMMIT / ROLLBACK)
router.post('/transaksi/keluar', async (req, res) => {
  const produkId = Number(req.body?.produkId);
  const jumlah = Number(req.body?.jumlah);
  const batchId = req.body?.batchId ? Number(req.body.batchId) : null;
  const jenisKeluar = String(req.body?.jenisKeluar || 'penjualan').trim().toLowerCase();
  const keterangan = String(req.body?.keterangan || '').trim().slice(0, 255);

  const allowedJenis = ['penjualan', 'penyesuaian', 'rusak', 'kedaluwarsa'];
  if (!Number.isInteger(produkId)) {
    return res.status(400).json({ error: 'Produk wajib dipilih' });
  }
  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    return res.status(400).json({ error: 'Jumlah keluar harus angka bulat lebih dari 0' });
  }
  if (batchId !== null && !Number.isInteger(batchId)) {
    return res.status(400).json({ error: 'ID batch tidak valid' });
  }
  if (!allowedJenis.includes(jenisKeluar)) {
    return res.status(400).json({ error: 'Jenis keluar harus penjualan, penyesuaian, rusak, atau kedaluwarsa' });
  }

  try {
    const hasil = await jalankanTransaksi(async (conn) => {
      const userId = await resolveUserId(conn, req);
      const r = await conn.execute(
        `BEGIN
           SP_KELUAR_STOK_FEFO(
             p_produk_id       => :produkId,
             p_jumlah_keluar   => :jumlah,
             p_user_id         => :userId,
             p_jenis_keluar    => :jenisKeluar,
             p_keterangan      => :keterangan,
             p_batch_id        => :batchId,
             p_keluar_id       => :keluarId,
             p_ringkasan_batch => :ringkasanBatch
           );
         END;`,
        {
          produkId,
          jumlah,
          userId,
          jenisKeluar,
          keterangan: keterangan || (jenisKeluar === 'penjualan' ? 'Penjualan prioritas FEFO' : 'Penyesuaian stok'),
          batchId,
          keluarId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          ringkasanBatch: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 4000 }
        }
      );
      return {
        keluarId: r.outBinds.keluarId,
        ringkasanBatch: r.outBinds.ringkasanBatch
      };
    });

    return res.status(201).json({
      ...hasil,
      produkId,
      jumlah,
      jenisKeluar,
      pesan: 'Pengeluaran stok berhasil dipotong dari batch: ' + hasil.ringkasanBatch
    });
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
