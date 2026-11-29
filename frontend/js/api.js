const TOKEN_KEY = 'expira_auth_token';

const Api = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  },

  async request(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const token = this.getToken();
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    let res;
    try {
      res = await fetch(path, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined
      });
    } catch (_) {
      const err = new Error('Tidak dapat menghubungi server Express. Pastikan server berjalan di http://localhost:3000.');
      err.status = 0;
      throw err;
    }

    if (res.status === 204) {
      return null;
    }

    let payload = null;
    try {
      payload = await res.json();
    } catch (_) {
      payload = null;
    }

    if (!res.ok) {
      const err = new Error((payload && payload.error) || 'Permintaan gagal dengan status HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }

    return payload;
  },

  get(path) {
    return this.request(path, { method: 'GET' });
  },

  post(path, body) {
    return this.request(path, { method: 'POST', body });
  },

  put(path, body) {
    return this.request(path, { method: 'PUT', body });
  },

  patch(path, body) {
    return this.request(path, { method: 'PATCH', body });
  },

  del(path) {
    return this.request(path, { method: 'DELETE' });
  }
};

window.Api = Api;
