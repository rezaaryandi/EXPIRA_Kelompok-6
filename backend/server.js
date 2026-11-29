const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const { router: authRouter, ambilPengguna } = require('./routes/auth');
const dashboardRouter = require('./routes/dashboard');
const produkRouter = require('./routes/produk');
const batchRouter = require('./routes/batch');
const transaksiRouter = require('./routes/transaksi');
const masterRouter = require('./routes/master');
const laporanRouter = require('./routes/laporan');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use(ambilPengguna);

app.use('/api', authRouter);
app.use('/api', dashboardRouter);
app.use('/api', produkRouter);
app.use('/api', batchRouter);
app.use('/api', transaksiRouter);
app.use('/api', masterRouter);
app.use('/api', laporanRouter);

// Tangani JSON rusak pada request body agar dijawab 400 sesuai modul
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Format body JSON tidak valid' });
  }
  return next(err);
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan' });
});

app.listen(PORT, () => {
  console.log(`Server Expira berjalan di http://localhost:${PORT}`);
});
