const fs = require('fs');
const path = require('path');

// Memisahkan SQL biasa dan blok PL/SQL
function parseOracleScript(rawSql) {
  const lines = rawSql
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n');

  const statements = [];
  let buffer = [];
  let inPlsql = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (!inPlsql && (trimmed === '' || trimmed.startsWith('--'))) {
      continue;
    }

    if (
      !inPlsql &&
      buffer.length === 0 &&
      /^(BEGIN|DECLARE|CREATE\s+OR\s+REPLACE\s+(FUNCTION|PROCEDURE|TRIGGER|PACKAGE))\b/i.test(trimmed)
    ) {
      inPlsql = true;
    }

    if (inPlsql) {
      if (trimmed === '/') {
        statements.push(buffer.join('\n').trim());
        buffer = [];
        inPlsql = false;
      } else {
        buffer.push(line);
      }

      continue;
    }

    if (trimmed === '/') continue;

    buffer.push(line);

    if (trimmed.endsWith(';')) {
      statements.push(
        buffer.join('\n').trim().replace(/;$/, '').trim()
      );

      buffer = [];
    }
  }

  if (inPlsql || buffer.join('').trim()) {
    throw new Error(
      'Skrip SQL belum lengkap: periksa delimiter ; atau /.'
    );
  }

  return statements;
}

// Daftar objek database yang harus tersedia
const expected = {
  TABLE: [
    'PENGATURAN_SISTEM',
    'USERS',
    'KATEGORI',
    'PEMASOK',
    'PRODUK',
    'BATCH_STOK',
    'BARANG_MASUK',
    'DETAIL_BARANG_MASUK',
    'BARANG_KELUAR',
    'DETAIL_BARANG_KELUAR',
    'NOTIFIKASI'
  ],

  INDEX: [
    'IDX_BATCH_FEFO',
    'IDX_BATCH_PRODUK',
    'IDX_PRODUK_KATEGORI',
    'IDX_NOTIF_BATCH_STATUS'
  ],

  FUNCTION: [
    'FN_STATUS_KEDALUWARSA'
  ],

  TRIGGER: [
    'TRG_DETAIL_MASUK_STOK',
    'TRG_DETAIL_KELUAR_STOK',
    'TRG_BATCH_CEK_KEDALUWARSA'
  ],

  VIEW: [
    'V_RINGKASAN_PRODUK',
    'V_ANTRIAN_FEFO',
    'V_RIWAYAT_TRANSAKSI'
  ],

  PROCEDURE: [
    'SP_CATAT_BARANG_MASUK',
    'SP_KELUAR_STOK_FEFO',
    'SP_SINKRON_NOTIFIKASI'
  ]
};

// Menjalankan file SQL
async function jalankanFile(conn, namaFile) {
  const isi = fs.readFileSync(
    path.join(__dirname, namaFile),
    'utf8'
  );

  const statements = parseOracleScript(isi);

  console.log(
    `Menjalankan ${namaFile} (${statements.length} perintah SQL)...`
  );

  let lastRows = null;

  for (let i = 0; i < statements.length; i++) {
    try {
      const res = await conn.execute(
        statements[i],
        {},
        { autoCommit: false }
      );

      if (res.rows) {
        lastRows = res.rows;
      }

    } catch (e) {
      throw new Error(
        `${namaFile}, perintah ${i + 1}: ${e.message}`
      );
    }
  }

  return lastRows;
}

// Proses utama setup database
async function main() {
  const {
    oracledb,
    jalankanTransaksi
  } = require('../backend/db');

  if (typeof jalankanTransaksi !== 'function') {
    throw new Error(
      'backend/db.js belum menyediakan jalankanTransaksi.'
    );
  }

  try {
    await jalankanTransaksi(async (conn) => {

      const execute = (sql, binds = {}) =>
        conn.execute(sql, binds, {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
          autoCommit: false
        });

      // Memeriksa apakah database sudah pernah dibuat
      const { rows: objects } = await execute(
        'SELECT object_name, object_type, status FROM user_objects'
      );

      const names = new Set(
        Object.values(expected).flat()
      );

      const existing = objects.filter(
        row => names.has(row.OBJECT_NAME)
      );

      if (existing.length) {
        throw new Error(
          'Setup dibatalkan: schema sudah memiliki objek Expira. ' +
          'Tidak ada tabel yang dihapus. ' +
          'Gunakan check-db untuk database yang sudah jadi.'
        );
      }

      // Membuat struktur database
      await jalankanFile(conn, '01_schema.sql');

      // Memeriksa kelengkapan objek database
      const { rows: created } = await execute(
        'SELECT object_name, object_type, status FROM user_objects'
      );

      const missing = [];

      for (const [type, list] of Object.entries(expected)) {
        for (const name of list) {
          const ditemukan = created.some(
            row =>
              row.OBJECT_TYPE === type &&
              row.OBJECT_NAME === name &&
              row.STATUS === 'VALID'
          );

          if (!ditemukan) {
            missing.push(name);
          }
        }
      }

      if (missing.length) {
        throw new Error(
          `Objek belum tersedia/VALID: ${missing.join(', ')}. ` +
          'Periksa USER_ERRORS.'
        );
      }

      // Memasukkan data awal
      const summary = await jalankanFile(
        conn,
        '02_seed.sql'
      );

      // Memastikan jumlah data batch sesuai
      const { rows: batches } = await execute(
        'SELECT COUNT(*) AS TOTAL_BATCH FROM BATCH_STOK'
      );

      if (Number(batches[0].TOTAL_BATCH) !== 1200) {
        throw new Error(
          'Jumlah batch bukan 1200. Periksa hasil seed.'
        );
      }

      if (summary) {
        console.table(summary);
      }
    });

    console.log(
      'Setup database Expira selesai. Jalankan npm run check-db.'
    );

  } finally {

    // Menutup connection pool
    try {
      await oracledb.getPool().close(0);
    } catch (_) {
      // Pool belum dibuat atau sudah ditutup
    }
  }
}

if (require.main === module) {
  main().catch(e => {
    console.error(
      'Gagal setup database:',
      e.message
    );

    console.error(
      'Jangan langsung ulangi setup; ' +
      'DDL Oracle dapat tersimpan walaupun terjadi error.'
    );

    process.exitCode = 1;
  });
}

module.exports = { parseOracleScript };