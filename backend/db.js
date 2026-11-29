const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const oracledb = require('oracledb');

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

let poolPromise;

function getPool() {
  if (!process.env.DB_USER || !process.env.DB_PASS || !process.env.DB_CONNECT) {
    const err = new Error('Variabel DB_USER, DB_PASS, atau DB_CONNECT di file .env belum diisi.');
    err.code = 'DB_CONFIG_MISSING';
    return Promise.reject(err);
  }
  if (!poolPromise) {
    poolPromise = oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      connectString: process.env.DB_CONNECT,
      poolMax: 4
    }).catch((e) => {
      poolPromise = null;
      throw e;
    });
  }
  return poolPromise;
}

async function jalankan(sql, binds = {}, commit = false) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  try {
    const r = await conn.execute(sql, binds, { autoCommit: commit });
    return r.rows;
  } finally {
    await conn.close();
  }
}

async function jalankanLengkap(sql, binds = {}, commit = false) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  try {
    return await conn.execute(sql, binds, { autoCommit: commit });
  } finally {
    await conn.close();
  }
}

// Menjalankan beberapa query dalam satu transaksi atomik (COMMIT saat sukses, ROLLBACK saat gagal)
async function jalankanTransaksi(fn) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  try {
    const hasil = await fn(conn);
    await conn.commit();
    return hasil;
  } catch (e) {
    try {
      await conn.rollback();
    } catch (_) {
      // Abaikan error rollback jika koneksi sudah terputus
    }
    throw e;
  } finally {
    await conn.close();
  }
}

module.exports = {
  oracledb,
  jalankan,
  jalankanLengkap,
  jalankanTransaksi
};
