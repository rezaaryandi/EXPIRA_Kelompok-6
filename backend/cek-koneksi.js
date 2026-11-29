const { jalankan } = require('./db');

jalankan('SELECT SYSDATE AS "sekarang" FROM DUAL')
  .then((rows) => {
    console.log('Koneksi Oracle XE berhasil:', rows);
  })
  .catch((e) => {
    console.error('Koneksi gagal:', e.message);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
