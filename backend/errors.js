function ekstrakPesanBisnis(message) {
  if (!message) return 'Permintaan tidak dapat diproses oleh aturan bisnis';
  const barisPertama = String(message).split('\n')[0];
  return barisPertama.replace(/^ORA-\d+:\s*/i, '').trim() || 'Permintaan ditolak oleh validasi stok';
}

function kirimError(res, e) {
  console.error(e.code || e.errorNum || 'ERR', e.message);

  if (e.errorNum === 1 || e.code === '23505') {
    return res.status(409).json({ error: 'Data sudah ada (kode atau nama unik sudah terdaftar)' });
  }
  if (e.errorNum === 2292) {
    return res.status(409).json({ error: 'Data tidak dapat dihapus karena masih digunakan oleh batch atau transaksi' });
  }
  if (e.errorNum === 2291) {
    return res.status(400).json({ error: 'Data referensi induk (kategori, pemasok, produk, atau pengguna) tidak ditemukan' });
  }
  if (e.errorNum === 1400 || e.errorNum === 12899 || e.errorNum === 2290) {
    return res.status(400).json({ error: 'Format atau panjang data tidak memenuhi ketentuan kolom database' });
  }
  if (e.errorNum >= 20001 && e.errorNum <= 20099) {
    const status = e.errorNum === 20001 || e.errorNum === 20002 ? 409 : 400;
    return res.status(status).json({ error: ekstrakPesanBisnis(e.message) });
  }

  if (e.code === 'DB_CONFIG_MISSING') {
    return res.status(503).json({
      error: 'File .env belum dikonfigurasi. Salin .env.example menjadi .env lalu isi DB_USER, DB_PASS, dan DB_CONNECT sesuai koneksi DBeaver.'
    });
  }

  const msg = String(e.message || '');
  const dbMati = /NJS-51[18]|NJS-50[03]|ORA-125(41|14)|ENOTFOUND|ETIMEDOUT|DPI-1047/i.test(msg);
  if (dbMati || e.code === 'ECONNREFUSED') {
    return res.status(503).json({
      error: 'Database Oracle tidak terjangkau. Pastikan layanan Oracle XE berjalan dan konfigurasi .env sesuai dengan DBeaver.'
    });
  }
  if (e.errorNum === 1017 || /ORA-01017/i.test(msg)) {
    return res.status(503).json({
      error: 'Autentikasi database Oracle ditolak. Periksa DB_USER dan DB_PASS di file .env.'
    });
  }

  return res.status(500).json({ error: 'Terjadi kesalahan pada server' });
}

module.exports = { kirimError };
