const express = require('express');
const { jalankan } = require('../db');
const { kirimError } = require('../errors');

const router = express.Router();

function escapeCsv(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function keCsv(kolom, rows) {
  const header = kolom.map((k) => escapeCsv(k.label)).join(',');
  const isi = rows.map((row) => kolom.map((k) => escapeCsv(row[k.key])).join(','));
  // BOM UTF-8 agar Microsoft Excel membaca karakter dan pemisah kolom dengan rapi
  return '\uFEFF' + [header, ...isi].join('\r\n');
}

router.get('/laporan', async (req, res) => {
  const jenis = String(req.query.jenis || 'stok').trim().toLowerCase();
  const format = String(req.query.format || 'json').trim().toLowerCase();

  try {
    let rows = [];
    let kolom = [];
    let judul = '';

    if (jenis === 'stok') {
      judul = 'Laporan Stok Produk dan Ringkasan Batch';
      kolom = [
        { key: 'sku', label: 'SKU' },
        { key: 'namaProduk', label: 'Nama Produk' },
        { key: 'namaKategori', label: 'Kategori' },
        { key: 'namaPemasok', label: 'Pemasok' },
        { key: 'totalStok', label: 'Total Stok' },
        { key: 'satuan', label: 'Satuan' },
        { key: 'stokMinimum', label: 'Stok Minimum' },
        { key: 'jumlahBatchAktif', label: 'Batch Aktif' },
        { key: 'kedaluwarsaTerdekat', label: 'Kedaluwarsa Terdekat' }
      ];
      rows = await jalankan(
        `SELECT sku AS "sku",
                nama_produk AS "namaProduk",
                nama_kategori AS "namaKategori",
                NVL(nama_pemasok, '-') AS "namaPemasok",
                total_stok AS "totalStok",
                satuan AS "satuan",
                stok_minimum AS "stokMinimum",
                jumlah_batch_aktif AS "jumlahBatchAktif",
                NVL(TO_CHAR(kedaluwarsa_terdekat, 'YYYY-MM-DD'), '-') AS "kedaluwarsaTerdekat"
           FROM V_RINGKASAN_PRODUK
          ORDER BY kedaluwarsa_terdekat ASC NULLS LAST, nama_produk ASC`
      );
    } else if (jenis === 'mendekati' || jenis === 'kedaluwarsa') {
      judul = jenis === 'mendekati'
        ? 'Laporan Batch Mendekati Kedaluwarsa (Prioritas FEFO)'
        : 'Laporan Batch Sudah Kedaluwarsa (Risiko Terbuang)';
      kolom = [
        { key: 'prioritas', label: 'Urutan FEFO' },
        { key: 'kodeBatch', label: 'Kode Batch' },
        { key: 'sku', label: 'SKU' },
        { key: 'namaProduk', label: 'Nama Produk' },
        { key: 'namaKategori', label: 'Kategori' },
        { key: 'jumlahSisa', label: 'Sisa Stok' },
        { key: 'satuan', label: 'Satuan' },
        { key: 'tanggalKedaluwarsa', label: 'Tanggal Kedaluwarsa' },
        { key: 'sisaHari', label: 'Sisa Hari' },
        { key: 'estimasiNilai', label: 'Estimasi Nilai (Rp)' }
      ];
      rows = await jalankan(
        `SELECT prioritas_fefo AS "prioritas",
                kode_batch AS "kodeBatch",
                sku AS "sku",
                nama_produk AS "namaProduk",
                nama_kategori AS "namaKategori",
                jumlah_sisa AS "jumlahSisa",
                satuan AS "satuan",
                TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS "tanggalKedaluwarsa",
                sisa_hari AS "sisaHari",
                jumlah_sisa * harga_jual AS "estimasiNilai"
           FROM V_ANTRIAN_FEFO
          WHERE status_kedaluwarsa = :status
          ORDER BY tanggal_kedaluwarsa ASC, batch_id ASC`,
        { status: jenis }
      );
    } else if (jenis === 'transaksi') {
      judul = 'Laporan Riwayat Transaksi Barang Masuk dan Keluar';
      kolom = [
        { key: 'tanggalTransaksi', label: 'Tanggal' },
        { key: 'nomorReferensi', label: 'Nomor Referensi' },
        { key: 'arah', label: 'Arah' },
        { key: 'jenis', label: 'Jenis' },
        { key: 'kodeBatch', label: 'Kode Batch' },
        { key: 'namaProduk', label: 'Nama Produk' },
        { key: 'jumlah', label: 'Jumlah' },
        { key: 'satuan', label: 'Satuan' },
        { key: 'petugas', label: 'Petugas' },
        { key: 'keterangan', label: 'Keterangan' }
      ];
      rows = await jalankan(
        `SELECT TO_CHAR(tanggal_transaksi, 'YYYY-MM-DD') AS "tanggalTransaksi",
                nomor_referensi AS "nomorReferensi",
                arah AS "arah",
                jenis AS "jenis",
                kode_batch AS "kodeBatch",
                nama_produk AS "namaProduk",
                jumlah AS "jumlah",
                satuan AS "satuan",
                petugas AS "petugas",
                NVL(keterangan, '-') AS "keterangan"
           FROM V_RIWAYAT_TRANSAKSI
          ORDER BY created_at DESC
          FETCH FIRST 300 ROWS ONLY`
      );
    } else {
      return res.status(400).json({ error: 'Jenis laporan harus stok, mendekati, kedaluwarsa, atau transaksi' });
    }

    if (format === 'csv') {
      const tanggal = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="expira-laporan-${jenis}-${tanggal}.csv"`);
      return res.status(200).send(keCsv(kolom, rows));
    }

    return res.status(200).json({ judul, jenis, totalBaris: rows.length, kolom, rows });
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = router;
