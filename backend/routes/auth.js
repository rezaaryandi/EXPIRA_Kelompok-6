const crypto = require('crypto');
const express = require('express');
const { jalankan } = require('../db');
const { kirimError } = require('../errors');

const router = express.Router();
const sesiAktif = new Map();

function hashPassword(teks) {
  return crypto.createHash('sha256').update(String(teks)).digest('hex');
}

function ambilPengguna(req, res, next) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    const sesi = sesiAktif.get(token);
    if (sesi) {
      req.user = sesi;
      req.token = token;
    }
  }
  next();
}

function wajibPemilik(req, res, next) {
  if (req.user && req.user.role !== 'pemilik') {
    return res.status(403).json({
      error: 'Akses ditolak. Tindakan ini hanya diperbolehkan untuk Pemilik Usaha.'
    });
  }
  next();
}

router.post('/auth/login', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi' });
  }

  try {
    const rows = await jalankan(
      `SELECT user_id AS "id",
              username AS "username",
              nama_lengkap AS "namaLengkap",
              role AS "role",
              password_hash AS "passwordHash",
              status_aktif AS "statusAktif"
         FROM USERS
        WHERE LOWER(username) = :username`,
      { username }
    );

    if (rows.length === 0 || rows[0].statusAktif !== 1) {
      return res.status(401).json({ error: 'Username atau password tidak sesuai' });
    }

    const user = rows[0];
    if (user.passwordHash.toLowerCase() !== hashPassword(password)) {
      return res.status(401).json({ error: 'Username atau password tidak sesuai' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const profil = {
      id: user.id,
      username: user.username,
      namaLengkap: user.namaLengkap,
      role: user.role
    };
    sesiAktif.set(token, profil);

    return res.status(200).json({ token, user: profil });
  } catch (e) {
    return kirimError(res, e);
  }
});

router.post('/auth/logout', (req, res) => {
  if (req.token) {
    sesiAktif.delete(req.token);
  }
  return res.status(204).end();
});

router.get('/auth/me', (req, res) => {
  return res.status(200).json({ user: req.user || null });
});

router.get('/users', async (req, res) => {
  try {
    const rows = await jalankan(
      `SELECT user_id AS "id",
              username AS "username",
              nama_lengkap AS "namaLengkap",
              role AS "role",
              status_aktif AS "statusAktif"
         FROM USERS
        WHERE status_aktif = 1
        ORDER BY user_id ASC`
    );
    return res.status(200).json(rows);
  } catch (e) {
    return kirimError(res, e);
  }
});

module.exports = {
  router,
  ambilPengguna,
  wajibPemilik
};
