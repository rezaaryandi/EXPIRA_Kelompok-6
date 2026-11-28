(function () {
  'use strict';

  const state = {
    mode: 'landing',
    view: 'dashboard',
    user: null,
    ambangHari: 30,
    kategori: [],
    pemasok: [],
    produkCache: [],
    fefoFilter: { status: 'layak', q: '', kategoriId: '' },
    produkFilter: { q: '', kategoriId: '', urut: 'kedaluwarsa' },
    transaksiFilter: { arah: 'semua', q: '' },
    notifFilter: { hanyaBelumDibaca: true },
    laporanJenis: 'stok',
    lastTriggerEl: null,
    renderSeq: 0
  };

  const dom = {
    landingPage: document.getElementById('landingPage'),
    shell: document.getElementById('appShell'),
    railNav: document.getElementById('railNav'),
    railIndicator: document.getElementById('railIndicator'),
    viewRoot: document.getElementById('viewRoot'),
    collapseBtn: document.getElementById('collapseSidebarBtn'),
    expandSubBtn: document.getElementById('expandSubBtn'),
    quickMasukBtn: document.getElementById('quickMasukBtn'),
    quickKeluarBtn: document.getElementById('quickKeluarBtn'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    mobileBackdrop: document.getElementById('mobileBackdrop'),
    globalSearchForm: document.getElementById('globalSearchForm'),
    globalSearchInput: document.getElementById('globalSearchInput'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeSwitchIcon: document.getElementById('themeSwitchIcon'),
    themeLabel: document.getElementById('themeLabel'),
    notifBellBtn: document.getElementById('notifBellBtn'),
    bellBadge: document.getElementById('bellBadge'),
    navNotifCount: document.getElementById('navNotifCount'),
    authTriggerBtn: document.getElementById('authTriggerBtn'),
    sidebarAuthBtn: document.getElementById('sidebarAuthBtn'),
    sidebarAuthLabel: document.getElementById('sidebarAuthLabel'),
    profileAvatar: document.getElementById('profileAvatar'),
    profileName: document.getElementById('profileName'),
    profileRole: document.getElementById('profileRole'),
    dbStatusDot: document.getElementById('dbStatusDot'),
    dbStatusText: document.getElementById('dbStatusText'),
    modalOverlay: document.getElementById('modalOverlay'),
    modalDialog: document.getElementById('modalDialog'),
    modalTitle: document.getElementById('modalTitle'),
    modalBody: document.getElementById('modalBody'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    toastRegion: document.getElementById('toastRegion')
  };

  // Pembentuk DOM aman memakai textContent agar data server bebas XSS
  function h(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'value') {
          node.value = String(v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child === undefined || child === null || child === false) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      }
    }
    return node;
  }

  function svgEl(paths, size = 18) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '1.7');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p);
    }
    return svg;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function formatAngka(n) {
    return new Intl.NumberFormat('id-ID').format(Number(n || 0));
  }

  function formatRupiah(n) {
    return 'Rp ' + formatAngka(n);
  }

  function formatSisaHari(sisaHari) {
    const n = Number(sisaHari);
    if (n < 0) return 'Lewat ' + Math.abs(n) + ' hari';
    if (n === 0) return 'Hari ini';
    return n + ' hari lagi';
  }

  function buatStatusPill(status, teksKustom) {
    const labelMap = {
      aman: 'Aman',
      mendekati: 'Mendekati',
      kedaluwarsa: 'Kedaluwarsa',
      habis: 'Habis'
    };
    const classMap = {
      aman: 'status-pill status-safe',
      mendekati: 'status-pill status-warn',
      kedaluwarsa: 'status-pill status-danger',
      habis: 'status-pill status-neutral'
    };
    return h('span', {
      className: classMap[status] || 'status-pill status-neutral',
      text: teksKustom || labelMap[status] || status
    });
  }

  function showToast(pesan, isError) {
    const toast = h('div', {
      className: isError ? 'toast is-error' : 'toast',
      role: 'status',
      text: pesan
    });
    dom.toastRegion.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 4200);
  }

  function todayIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function plusDaysIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function renderLoading(pesan) {
    return h('div', { className: 'panel view-animate' }, [
      h('div', { className: 'state-box', role: 'status' }, [
        h('p', { className: 'state-title', text: 'Memuat data' }),
        h('p', { className: 'state-desc', text: pesan || 'Mengambil data terbaru dari server dan Oracle XE.' })
      ])
    ]);
  }

  // Transisi perpindahan halaman mulus tanpa kedip skeleton sesaat maupun balapan request
  function mulaiTransisiView(pesanLoading) {
    const token = ++state.renderSeq;
    let timer = null;
    if (dom.viewRoot.children.length === 0) {
      dom.viewRoot.appendChild(renderLoading(pesanLoading));
    } else {
      dom.viewRoot.classList.add('is-switching');
      timer = setTimeout(() => {
        if (token !== state.renderSeq) return;
        clearNode(dom.viewRoot);
        dom.viewRoot.appendChild(renderLoading(pesanLoading));
        dom.viewRoot.classList.remove('is-switching');
      }, 260);
    }

    return {
      aktif() {
        return token === state.renderSeq;
      },
      selesai(node) {
        if (timer) clearTimeout(timer);
        if (token !== state.renderSeq) return false;
        clearNode(dom.viewRoot);
        dom.viewRoot.appendChild(node);
        dom.viewRoot.classList.remove('is-switching');
        return true;
      },
      gagal(err, retryFn) {
        if (timer) clearTimeout(timer);
        if (token !== state.renderSeq) return false;
        clearNode(dom.viewRoot);
        dom.viewRoot.appendChild(renderError(err, retryFn));
        dom.viewRoot.classList.remove('is-switching');
        return true;
      }
    };
  }

  function renderError(err, onRetry) {
    const isDbError = err && err.status === 503;
    const hint = isDbError
      ? 'Pastikan layanan Oracle XE berjalan, skrip setup database sudah dijalankan (npm run setup-db), dan file .env lokal sudah diisi.'
      : 'Periksa koneksi jaringan atau pesan detail di terminal server Express.';

    return h('div', { className: 'state-box state-error view-animate', role: 'alert' }, [
      h('p', { className: 'state-title', text: isDbError ? 'Database Oracle XE belum terhubung' : 'Gagal memuat data' }),
      h('p', { className: 'state-desc', text: (err && err.message) || 'Terjadi kendala saat mengambil data.' }),
      h('p', { className: 'state-desc', text: hint }),
      onRetry ? h('button', { type: 'button', className: 'btn', text: 'Coba Lagi', onClick: onRetry }) : null
    ]);
  }

  function renderEmpty(judul, deskripsi, aksiLabel, onAksi) {
    return h('div', { className: 'state-box' }, [
      h('p', { className: 'state-title', text: judul }),
      h('p', { className: 'state-desc', text: deskripsi }),
      aksiLabel && onAksi
        ? h('button', { type: 'button', className: 'btn btn-primary', text: aksiLabel, onClick: onAksi })
        : null
    ]);
  }

  // Modal dengan manajemen fokus dan tombol Escape
  function openModal(title, contentNode, options = {}) {
    state.lastTriggerEl = document.activeElement;
    dom.modalTitle.textContent = title;
    dom.modalDialog.classList.toggle('is-wide', Boolean(options.wide));
    clearNode(dom.modalBody);
    dom.modalBody.appendChild(contentNode);
    dom.modalOverlay.hidden = false;

    const firstField = dom.modalBody.querySelector('input, select, textarea, button');
    if (firstField) firstField.focus();
    else dom.modalCloseBtn.focus();
  }

  function closeModal() {
    if (dom.modalOverlay.hidden) return;
    dom.modalOverlay.hidden = true;
    clearNode(dom.modalBody);
    if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === 'function') {
      state.lastTriggerEl.focus();
    }
  }

  // Tema terang hangat (bawaan mengikuti referensi) dan gelap arang
  function applyTheme(theme) {
    const mode = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', mode);
    localStorage.setItem('expira_theme_v2', mode);

    const isDark = mode === 'dark';
    dom.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    dom.themeLabel.textContent = isDark ? 'Gelap' : 'Terang';

    clearNode(dom.themeSwitchIcon);
    if (isDark) {
      dom.themeSwitchIcon.appendChild(svgEl([
        'M15 11.8A6.2 6.2 0 0 1 8.2 5a6.2 6.2 0 1 0 6.8 6.8Z'
      ], 16));
    } else {
      dom.themeSwitchIcon.appendChild(svgEl([
        'M10 6.5A3.5 3.5 0 1 0 10 13.5A3.5 3.5 0 1 0 10 6.5Z',
        'M10 2.2V4M10 16V17.8M2.2 10H4M16 10H17.8M4.5 4.5L5.8 5.8M14.2 14.2L15.5 15.5M15.5 4.5L14.2 5.8M5.8 14.2L4.5 15.5'
      ], 16));
    }

    if (window.ExpiraLanding && typeof window.ExpiraLanding.syncThemeLabel === 'function') {
      window.ExpiraLanding.syncThemeLabel(mode);
    }
  }

  function setMobileMenu(open) {
    dom.shell.classList.toggle('is-mobile-open', open);
    dom.mobileBackdrop.hidden = !open;
    dom.mobileMenuBtn.setAttribute('aria-expanded', String(open));
    if (!open && window.innerWidth <= 960) {
      dom.mobileMenuBtn.focus();
    }
  }

  function setSidebarCollapsed(collapsed) {
    dom.shell.classList.toggle('is-collapsed', collapsed);
    dom.collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    if (dom.expandSubBtn) dom.expandSubBtn.setAttribute('aria-expanded', String(!collapsed));
    localStorage.setItem('expira_sidebar_collapsed', collapsed ? '1' : '0');
    setTimeout(() => window.dispatchEvent(new Event('resize')), 240);
  }

  function setActiveQuick(key) {
    document.querySelectorAll('.sub-nav-item[data-quick]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-quick') === key);
    });
  }

  function inisialNama(nama) {
    const bagian = String(nama || '').trim().split(/\s+/).filter(Boolean);
    if (bagian.length === 0) return 'EX';
    if (bagian.length === 1) return bagian[0].slice(0, 2).toUpperCase();
    return (bagian[0][0] + bagian[1][0]).toUpperCase();
  }

  function updateAuthUI() {
    if (state.user) {
      const peran = state.user.role === 'pemilik' ? 'Pemilik usaha' : 'Pegawai operasional';
      dom.profileAvatar.textContent = inisialNama(state.user.namaLengkap);
      dom.profileName.textContent = state.user.namaLengkap;
      dom.profileRole.textContent = peran;
      dom.sidebarAuthLabel.textContent = 'Keluar';
    } else {
      dom.profileAvatar.textContent = 'EX';
      dom.profileName.textContent = 'Tamu operasional';
      dom.profileRole.textContent = 'Klik untuk masuk akun';
      dom.sidebarAuthLabel.textContent = 'Masuk';
    }
  }

  function updateNotifBadge(jumlah) {
    const teks = jumlah > 99 ? '99+' : String(jumlah);
    if (jumlah > 0) {
      dom.navNotifCount.hidden = false;
      dom.navNotifCount.textContent = teks;
      dom.bellBadge.hidden = false;
      dom.bellBadge.textContent = teks;
    } else {
      dom.navNotifCount.hidden = true;
      dom.bellBadge.hidden = true;
    }
  }

  async function cekKesehatanDb() {
    try {
      await Api.get('/api/health');
      dom.dbStatusDot.className = 'status-dot status-dot-ok';
      dom.dbStatusText.textContent = 'Terhubung';
    } catch (_) {
      dom.dbStatusDot.className = 'status-dot status-dot-err';
      dom.dbStatusText.textContent = 'Terputus';
    }
  }

  async function muatReferensiDasar() {
    try {
      const [kat, sup, prod, notif] = await Promise.all([
        Api.get('/api/kategori'),
        Api.get('/api/pemasok'),
        Api.get('/api/produk?status=aktif'),
        Api.get('/api/notifikasi?belumDibaca=true')
      ]);
      state.kategori = kat || [];
      state.pemasok = sup || [];
      state.produkCache = prod || [];
      updateNotifBadge(notif ? notif.length : 0);
    } catch (_) {
      // Error ditangani pada masing-masing tampilan
    }
  }

  function posisikanRailIndicator(animate) {
    if (!dom.railNav || !dom.railIndicator || state.mode !== 'app') return;
    const activeLink = dom.railNav.querySelector('.nav-link.is-active');
    if (!activeLink) return;
    const box = activeLink.querySelector('.nav-icon-box');
    if (!box) return;
    const navRect = dom.railNav.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    if (!boxRect.height) return;
    const offsetY = Math.round(boxRect.top - navRect.top + dom.railNav.scrollTop);
    dom.railNav.classList.add('has-indicator');
    if (!animate) {
      dom.railIndicator.classList.add('no-anim');
    } else {
      dom.railIndicator.classList.remove('no-anim');
    }
    dom.railIndicator.style.transform = 'translate3d(-50%, ' + offsetY + 'px, 0)';
    dom.railIndicator.classList.add('is-ready');
    if (!animate) {
      void dom.railIndicator.offsetHeight;
      dom.railIndicator.classList.remove('no-anim');
    }
  }

  function setActiveNav(view, animateIndicator = true) {
    state.view = view;
    document.querySelectorAll('.nav-link[data-nav]').forEach((link) => {
      const active = link.getAttribute('data-nav') === view;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    posisikanRailIndicator(animateIndicator);
  }

  function setAppMode(mode) {
    const next = mode === 'app' ? 'app' : 'landing';
    state.mode = next;
    document.body.setAttribute('data-mode', next);
    if (dom.landingPage) dom.landingPage.hidden = next !== 'landing';
    if (dom.shell) dom.shell.hidden = next !== 'app';
    if (next === 'app') {
      requestAnimationFrame(() => posisikanRailIndicator(false));
    } else if (window.ExpiraLanding && typeof window.ExpiraLanding.resetScrollReveal === 'function') {
      window.ExpiraLanding.resetScrollReveal();
    }
  }

  // Modal Login (terhubung ke tabel USERS di Oracle XE)
  function bukaModalLogin() {
    const errBox = h('div', { className: 'form-error', hidden: true });

    if (state.user) {
      const wrap = h('div', {}, [
        h('p', {
          className: 'inline-note',
          text: 'Anda masuk sebagai ' + state.user.namaLengkap + ' (' + state.user.username + ', peran: ' + state.user.role + ').'
        }),
        h('p', {
          className: 'state-desc',
          text: state.user.role === 'pemilik'
            ? 'Peran Pemilik memiliki akses penuh termasuk pengelolaan kategori, pemasok, penghapusan data, dan pengaturan ambang peringatan.'
            : 'Peran Pegawai dapat memantau antrean FEFO, mencatat barang masuk, dan memproses pengeluaran stok.'
        }),
        h('div', { className: 'form-actions' }, [
          h('button', { type: 'button', className: 'btn', text: 'Tutup', onClick: closeModal }),
          h('button', {
            type: 'button',
            className: 'btn btn-danger',
            text: 'Keluar Akun',
            onClick: async () => {
              try {
                await Api.post('/api/auth/logout', {});
              } catch (_) {}
              Api.setToken('');
              state.user = null;
              updateAuthUI();
              closeModal();
              showToast('Sesi pengguna telah diakhiri.');
              renderCurrentView();
            }
          })
        ])
      ]);
      openModal('Akun Aktif', wrap);
      return;
    }

    const userInput = h('input', {
      id: 'loginUsername',
      type: 'text',
      className: 'field-input',
      required: true,
      placeholder: 'Username akun (contoh: pemilik atau pegawai)'
    });
    const passInput = h('input', {
      id: 'loginPassword',
      type: 'password',
      className: 'field-input',
      required: true,
      placeholder: 'Masukkan password'
    });
    const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: 'Masuk' });

    const form = h('form', {
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        submitBtn.disabled = true;
        try {
          const data = await Api.post('/api/auth/login', {
            username: userInput.value.trim(),
            password: passInput.value
          });
          Api.setToken(data.token);
          state.user = data.user;
          updateAuthUI();
          closeModal();
          showToast('Berhasil masuk sebagai ' + data.user.namaLengkap + '.');
          renderCurrentView();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      }
    }, [
      errBox,
      h('p', {
        className: 'inline-note',
        text: 'Autentikasi memeriksa username dan hash SHA-256 pada tabel USERS di Oracle XE. Akun seed awal: pemilik (pemilik123) atau pegawai (pegawai123).'
      }),
      h('div', { className: 'form-grid' }, [
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'loginUsername', text: 'Username' }), userInput]),
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'loginPassword', text: 'Password' }), passInput])
      ]),
      h('div', { className: 'form-actions' }, [
        h('button', { type: 'button', className: 'btn', text: 'Batal', onClick: closeModal }),
        submitBtn
      ])
    ]);

    openModal('Masuk Akun Expira', form);
  }

  // Modal Catat Barang Masuk (SP_CATAT_BARANG_MASUK)
  async function bukaModalBarangMasuk(prefillProdukId) {
    if (state.produkCache.length === 0) await muatReferensiDasar();

    const errBox = h('div', { className: 'form-error', hidden: true });
    const produkSelect = h('select', { id: 'masukProduk', className: 'field-select', required: true }, [
      h('option', { value: '', text: 'Pilih produk...' }),
      ...state.produkCache.map((p) =>
        h('option', {
          value: p.id,
          selected: prefillProdukId && Number(prefillProdukId) === Number(p.id),
          text: p.sku + ' - ' + p.namaProduk + ' (Stok: ' + p.totalStok + ' ' + p.satuan + ')'
        })
      )
    ]);

    const pemasokSelect = h('select', { id: 'masukPemasok', className: 'field-select' }, [
      h('option', { value: '', text: 'Tanpa pemasok spesifik' }),
      ...state.pemasok.map((s) => h('option', { value: s.id, text: s.namaPemasok }))
    ]);

    const kodeAuto = 'BCH-' + todayIso().replace(/-/g, '').slice(2) + '-' + String(Math.floor(100 + Math.random() * 900));
    const kodeBatchInput = h('input', {
      id: 'masukKodeBatch',
      type: 'text',
      className: 'field-input mono',
      required: true,
      value: kodeAuto,
      placeholder: 'Contoh: BCH-2611-001'
    });
    const jumlahInput = h('input', { id: 'masukJumlah', type: 'number', min: '1', step: '1', className: 'field-input', required: true, placeholder: 'Jumlah unit diterima' });
    const hargaInput = h('input', { id: 'masukHarga', type: 'number', min: '0', step: '100', className: 'field-input', value: '0' });
    const tglMasukInput = h('input', { id: 'masukTanggal', type: 'date', className: 'field-input', required: true, value: todayIso() });
    const tglExpInput = h('input', { id: 'masukKedaluwarsa', type: 'date', className: 'field-input', required: true, value: plusDaysIso(45) });
    const ketInput = h('input', { id: 'masukKet', type: 'text', className: 'field-input', placeholder: 'Catatan penerimaan atau nomor surat jalan' });

    function sinkronDefaults() {
      const terpilih = state.produkCache.find((p) => String(p.id) === String(produkSelect.value));
      if (terpilih) {
        if (terpilih.pemasokId) pemasokSelect.value = String(terpilih.pemasokId);
        if (terpilih.hargaBeli !== undefined) hargaInput.value = String(terpilih.hargaBeli);
      }
    }
    produkSelect.addEventListener('change', sinkronDefaults);
    sinkronDefaults();

    const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: 'Simpan Barang Masuk' });

    const form = h('form', {
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        submitBtn.disabled = true;
        try {
          const res = await Api.post('/api/transaksi/masuk', {
            produkId: Number(produkSelect.value),
            pemasokId: pemasokSelect.value ? Number(pemasokSelect.value) : null,
            kodeBatch: kodeBatchInput.value.trim(),
            jumlah: Number(jumlahInput.value),
            hargaSatuan: Number(hargaInput.value || 0),
            tanggalMasuk: tglMasukInput.value,
            tanggalKedaluwarsa: tglExpInput.value,
            keterangan: ketInput.value.trim() || 'Penerimaan barang masuk'
          });
          closeModal();
          showToast('Batch ' + res.kodeBatch + ' (+' + res.jumlah + ') berhasil dicatat.');
          await muatReferensiDasar();
          renderCurrentView();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      }
    }, [
      errBox,
      h('p', {
        className: 'inline-note',
        text: 'Menjalankan SP_CATAT_BARANG_MASUK dalam satu transaksi database dan memicu trigger penambahan stok otomatis.'
      }),
      h('div', { className: 'form-grid' }, [
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'masukProduk', text: 'Produk' }), produkSelect]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukKodeBatch', text: 'Kode Batch' }), kodeBatchInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukPemasok', text: 'Pemasok' }), pemasokSelect]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukJumlah', text: 'Jumlah Masuk' }), jumlahInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukHarga', text: 'Harga Beli Satuan (Rp)' }), hargaInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukTanggal', text: 'Tanggal Masuk' }), tglMasukInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'masukKedaluwarsa', text: 'Tanggal Kedaluwarsa' }), tglExpInput]),
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'masukKet', text: 'Keterangan' }), ketInput])
      ]),
      h('div', { className: 'form-actions' }, [
        h('button', { type: 'button', className: 'btn', text: 'Batal', onClick: closeModal }),
        submitBtn
      ])
    ]);

    openModal('Catat Barang Masuk & Batch Baru', form);
  }

  // Modal Pengeluaran Stok FEFO (SP_KELUAR_STOK_FEFO)
  async function bukaModalBarangKeluar(prefill = {}) {
    if (state.produkCache.length === 0) await muatReferensiDasar();

    const errBox = h('div', { className: 'form-error', hidden: true });
    const produkSelect = h('select', { id: 'keluarProduk', className: 'field-select', required: true }, [
      h('option', { value: '', text: 'Pilih produk...' }),
      ...state.produkCache.map((p) =>
        h('option', {
          value: p.id,
          selected: prefill.produkId && Number(prefill.produkId) === Number(p.id),
          text: p.sku + ' - ' + p.namaProduk + ' (Total: ' + p.totalStok + ' ' + p.satuan + ')'
        })
      )
    ]);

    const jenisSelect = h('select', { id: 'keluarJenis', className: 'field-select', required: true }, [
      h('option', { value: 'penjualan', selected: !prefill.jenisKeluar || prefill.jenisKeluar === 'penjualan', text: 'Penjualan (prioritas FEFO, hanya stok layak jual)' }),
      h('option', { value: 'kedaluwarsa', selected: prefill.jenisKeluar === 'kedaluwarsa', text: 'Penarikan Produk Kedaluwarsa' }),
      h('option', { value: 'rusak', selected: prefill.jenisKeluar === 'rusak', text: 'Barang Rusak / Cacat' }),
      h('option', { value: 'penyesuaian', selected: prefill.jenisKeluar === 'penyesuaian', text: 'Penyesuaian Stok (Stock Opname)' })
    ]);

    const batchSelect = h('select', { id: 'keluarBatch', className: 'field-select' }, [
      h('option', { value: '', text: 'Otomatis ikuti urutan FEFO (kedaluwarsa paling dekat)' })
    ]);

    const jumlahInput = h('input', {
      id: 'keluarJumlah',
      type: 'number',
      min: '1',
      step: '1',
      className: 'field-input',
      required: true,
      value: prefill.jumlah ? String(prefill.jumlah) : '',
      placeholder: 'Jumlah unit yang dikeluarkan'
    });

    const ketInput = h('input', {
      id: 'keluarKet',
      type: 'text',
      className: 'field-input',
      value: prefill.keterangan || '',
      placeholder: 'Keterangan transaksi atau alasan penyesuaian'
    });

    async function muatOpsiBatch() {
      const pid = produkSelect.value;
      clearNode(batchSelect);
      batchSelect.appendChild(h('option', { value: '', text: 'Otomatis ikuti urutan FEFO (kedaluwarsa paling dekat)' }));
      if (!pid) return;
      try {
        const batches = await Api.get('/api/batch?produkId=' + encodeURIComponent(pid) + '&hanyaAktif=true');
        batches.forEach((b) => {
          batchSelect.appendChild(h('option', {
            value: b.id,
            selected: prefill.batchId && Number(prefill.batchId) === Number(b.id),
            text: b.kodeBatch + ' | Sisa: ' + b.jumlahSisa + ' ' + b.satuan + ' | Exp: ' + b.tanggalKedaluwarsa + ' (' + formatSisaHari(b.sisaHari) + ')'
          }));
        });
      } catch (_) {}
    }

    produkSelect.addEventListener('change', () => {
      prefill.batchId = null;
      muatOpsiBatch();
    });
    if (prefill.produkId) muatOpsiBatch();

    const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: 'Proses Pengeluaran Stok' });

    const form = h('form', {
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        submitBtn.disabled = true;
        try {
          const res = await Api.post('/api/transaksi/keluar', {
            produkId: Number(produkSelect.value),
            batchId: batchSelect.value ? Number(batchSelect.value) : null,
            jumlah: Number(jumlahInput.value),
            jenisKeluar: jenisSelect.value,
            keterangan: ketInput.value.trim()
          });
          closeModal();
          showToast(res.pesan || 'Pengeluaran stok berhasil dicatat.');
          await muatReferensiDasar();
          renderCurrentView();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      }
    }, [
      errBox,
      h('p', {
        className: 'inline-note',
        text: 'Mode otomatis memanggil SP_KELUAR_STOK_FEFO untuk memotong batch dari kedaluwarsa terdekat dan melakukan ROLLBACK bila stok tidak mencukupi.'
      }),
      h('div', { className: 'form-grid' }, [
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'keluarProduk', text: 'Produk' }), produkSelect]),
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'keluarJenis', text: 'Jenis Pengeluaran' }), jenisSelect]),
        h('div', { className: 'form-field is-full' }, [
          h('label', { for: 'keluarBatch', text: 'Pilihan Batch' }),
          batchSelect,
          h('span', { className: 'form-hint', text: 'Biarkan otomatis untuk memotong lintas batch sesuai urutan FEFO.' })
        ]),
        h('div', { className: 'form-field' }, [h('label', { for: 'keluarJumlah', text: 'Jumlah Keluar' }), jumlahInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'keluarKet', text: 'Keterangan' }), ketInput])
      ]),
      h('div', { className: 'form-actions' }, [
        h('button', { type: 'button', className: 'btn', text: 'Batal', onClick: closeModal }),
        submitBtn
      ])
    ]);

    openModal('Keluarkan Stok (FEFO)', form);
  }

  // Modal Tambah / Edit Produk
  async function bukaModalProduk(produkEdit) {
    if (state.kategori.length === 0) await muatReferensiDasar();
    const isEdit = Boolean(produkEdit);
    const errBox = h('div', { className: 'form-error', hidden: true });

    const skuInput = h('input', { id: 'prodSku', type: 'text', className: 'field-input mono', required: true, value: isEdit ? produkEdit.sku : '', placeholder: 'Contoh: SKU-SUSU-005' });
    const namaInput = h('input', { id: 'prodNama', type: 'text', className: 'field-input', required: true, value: isEdit ? produkEdit.namaProduk : '', placeholder: 'Nama produk lengkap' });
    const katSelect = h('select', { id: 'prodKat', className: 'field-select', required: true }, [
      h('option', { value: '', text: 'Pilih kategori...' }),
      ...state.kategori.map((k) => h('option', { value: k.id, selected: isEdit && Number(produkEdit.kategoriId) === Number(k.id), text: k.namaKategori }))
    ]);
    const supSelect = h('select', { id: 'prodSup', className: 'field-select' }, [
      h('option', { value: '', text: 'Tanpa pemasok utama' }),
      ...state.pemasok.map((s) => h('option', { value: s.id, selected: isEdit && Number(produkEdit.pemasokId) === Number(s.id), text: s.namaPemasok }))
    ]);
    const satuanInput = h('input', { id: 'prodSatuan', type: 'text', className: 'field-input', required: true, value: isEdit ? produkEdit.satuan : 'unit', placeholder: 'kotak, botol, bungkus' });
    const stokMinInput = h('input', { id: 'prodMin', type: 'number', min: '0', className: 'field-input', required: true, value: isEdit ? String(produkEdit.stokMinimum) : '10' });
    const beliInput = h('input', { id: 'prodBeli', type: 'number', min: '0', step: '100', className: 'field-input', value: isEdit ? String(produkEdit.hargaBeli) : '0' });
    const jualInput = h('input', { id: 'prodJual', type: 'number', min: '0', step: '100', className: 'field-input', value: isEdit ? String(produkEdit.hargaJual) : '0' });
    const statusSelect = h('select', { id: 'prodStatus', className: 'field-select' }, [
      h('option', { value: 'aktif', selected: !isEdit || produkEdit.statusProduk === 'aktif', text: 'Aktif' }),
      h('option', { value: 'nonaktif', selected: isEdit && produkEdit.statusProduk === 'nonaktif', text: 'Nonaktif' })
    ]);

    const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary', text: isEdit ? 'Simpan Perubahan' : 'Simpan Produk' });

    const form = h('form', {
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        submitBtn.disabled = true;
        const body = {
          sku: skuInput.value.trim(),
          namaProduk: namaInput.value.trim(),
          kategoriId: Number(katSelect.value),
          pemasokId: supSelect.value ? Number(supSelect.value) : null,
          satuan: satuanInput.value.trim() || 'unit',
          stokMinimum: Number(stokMinInput.value || 0),
          hargaBeli: Number(beliInput.value || 0),
          hargaJual: Number(jualInput.value || 0),
          statusProduk: statusSelect.value
        };
        try {
          if (isEdit) {
            await Api.put('/api/produk/' + produkEdit.id, body);
            showToast('Data produk ' + body.namaProduk + ' diperbarui.');
          } else {
            await Api.post('/api/produk', body);
            showToast('Produk baru ' + body.namaProduk + ' ditambahkan.');
          }
          closeModal();
          await muatReferensiDasar();
          renderCurrentView();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      }
    }, [
      errBox,
      h('div', { className: 'form-grid' }, [
        h('div', { className: 'form-field' }, [h('label', { for: 'prodSku', text: 'Kode Produk (SKU)' }), skuInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodStatus', text: 'Status Produk' }), statusSelect]),
        h('div', { className: 'form-field is-full' }, [h('label', { for: 'prodNama', text: 'Nama Produk' }), namaInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodKat', text: 'Kategori' }), katSelect]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodSup', text: 'Pemasok Utama' }), supSelect]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodSatuan', text: 'Satuan' }), satuanInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodMin', text: 'Batas Stok Minimum' }), stokMinInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodBeli', text: 'Harga Beli (Rp)' }), beliInput]),
        h('div', { className: 'form-field' }, [h('label', { for: 'prodJual', text: 'Harga Jual (Rp)' }), jualInput])
      ]),
      h('div', { className: 'form-actions' }, [
        h('button', { type: 'button', className: 'btn', text: 'Batal', onClick: closeModal }),
        submitBtn
      ])
    ]);

    openModal(isEdit ? 'Ubah Produk: ' + produkEdit.namaProduk : 'Tambah Produk Baru', form);
  }

  // Modal Detail Batch 1:N per Produk
  async function bukaModalDetailBatch(produkId) {
    openModal('Memuat rincian batch...', renderLoading('Mengambil daftar batch persediaan produk.'), { wide: true });
    try {
      const detail = await Api.get('/api/produk/' + produkId);
      const wrap = h('div', {}, [
        h('div', { className: 'inline-note' }, [
          h('strong', { text: detail.namaProduk }),
          ' (' + detail.sku + ') | Kategori: ' + detail.namaKategori + ' | Total stok aktif: ' + formatAngka(detail.totalStok) + ' ' + detail.satuan + ' dalam ' + detail.jumlahBatchAktif + ' batch aktif.'
        ]),
        h('div', { className: 'page-actions', style: 'margin-bottom: 14px;' }, [
          h('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            text: 'Terima Batch Baru',
            onClick: () => {
              closeModal();
              bukaModalBarangMasuk(detail.id);
            }
          }),
          h('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Keluarkan Stok FEFO',
            onClick: () => {
              closeModal();
              bukaModalBarangKeluar({ produkId: detail.id });
            }
          })
        ])
      ]);

      if (!detail.batches || detail.batches.length === 0) {
        wrap.appendChild(renderEmpty(
          'Belum ada batch untuk produk ini',
          'Catat penerimaan barang masuk agar produk memiliki stok batch dan tanggal kedaluwarsa.',
          'Catat Barang Masuk',
          () => {
            closeModal();
            bukaModalBarangMasuk(detail.id);
          }
        ));
      } else {
        wrap.appendChild(h('div', { className: 'table-wrap' }, [
          h('table', { className: 'data-table' }, [
            h('thead', {}, [
              h('tr', {}, [
                h('th', { text: 'Kode Batch' }),
                h('th', { text: 'Tgl Masuk' }),
                h('th', { text: 'Kedaluwarsa' }),
                h('th', { text: 'Sisa / Awal' }),
                h('th', { text: 'Status' }),
                h('th', { text: 'Aksi' })
              ])
            ]),
            h('tbody', {}, detail.batches.map((b) => {
              const aktif = b.jumlahSisa > 0;
              return h('tr', {}, [
                h('td', { className: 'mono cell-primary', text: b.kodeBatch }),
                h('td', { className: 'mono nowrap', text: b.tanggalMasuk }),
                h('td', { className: 'mono nowrap', text: b.tanggalKedaluwarsa }),
                h('td', { className: 'num', text: formatAngka(b.jumlahSisa) + ' / ' + formatAngka(b.jumlahAwal) + ' ' + detail.satuan }),
                h('td', {}, aktif ? buatStatusPill(b.statusKedaluwarsa, formatSisaHari(b.sisaHari)) : buatStatusPill('habis', 'Habis')),
                h('td', {}, aktif
                  ? h('button', {
                      type: 'button',
                      className: b.sisaHari < 0 ? 'btn btn-danger btn-sm' : 'btn btn-sm',
                      text: b.sisaHari < 0 ? 'Tarik' : 'Keluarkan',
                      onClick: () => {
                        closeModal();
                        bukaModalBarangKeluar({
                          produkId: detail.id,
                          batchId: b.id,
                          jenisKeluar: b.sisaHari < 0 ? 'kedaluwarsa' : 'penjualan',
                          jumlah: b.sisaHari < 0 ? b.jumlahSisa : undefined
                        });
                      }
                    })
                  : h('span', { className: 'cell-sub', text: 'Selesai' }))
              ]);
            }))
          ])
        ]));
      }

      openModal('Batch Persediaan: ' + detail.namaProduk, wrap, { wide: true });
    } catch (err) {
      openModal('Gagal memuat rincian batch', renderError(err, () => bukaModalDetailBatch(produkId)));
    }
  }

  // Komponen segmented tab dengan indikator hijau bergeser mulus tanpa me-refresh halaman
  function buatSegmentedSlider(options, initialValue, onSelect, ariaLabel) {
    const slider = h('span', { className: 'segmented-slider no-anim', 'aria-hidden': 'true' });
    const container = h('div', {
      className: 'segmented has-slider',
      role: 'tablist',
      'aria-label': ariaLabel
    }, [slider]);

    const btnMap = new Map();
    let currentVal = initialValue;

    function posisikanSlider(val, animate) {
      const btn = btnMap.get(val);
      if (!btn || !btn.offsetWidth) return;
      if (!animate) {
        slider.classList.add('no-anim');
      } else {
        slider.classList.remove('no-anim');
      }
      slider.style.width = btn.offsetWidth + 'px';
      slider.style.height = btn.offsetHeight + 'px';
      slider.style.transform = 'translate3d(' + btn.offsetLeft + 'px, ' + btn.offsetTop + 'px, 0)';
      slider.classList.add('is-ready');
      if (!animate) {
        void slider.offsetWidth;
        slider.classList.remove('no-anim');
      }
    }

    function pilih(val, triggerCallback) {
      currentVal = val;
      btnMap.forEach((b, key) => {
        const aktif = key === val;
        b.classList.toggle('is-active', aktif);
        b.setAttribute('aria-selected', String(aktif));
      });
      posisikanSlider(val, true);
      if (triggerCallback && typeof onSelect === 'function') {
        onSelect(val);
      }
    }

    options.forEach((opt) => {
      const aktif = opt.val === initialValue;
      const btn = h('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(aktif),
        className: 'segmented-btn' + (aktif ? ' is-active' : ''),
        text: opt.label,
        onClick: () => {
          if (currentVal === opt.val) return;
          pilih(opt.val, true);
        }
      });
      btnMap.set(opt.val, btn);
      container.appendChild(btn);
    });

    const syncAwal = () => posisikanSlider(currentVal, false);
    requestAnimationFrame(() => {
      syncAwal();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(syncAwal);
      }
    });

    const onResize = () => {
      if (!document.body.contains(container)) {
        window.removeEventListener('resize', onResize);
        return;
      }
      posisikanSlider(currentVal, false);
    };
    window.addEventListener('resize', onResize);

    return {
      element: container,
      setValue(val, triggerCallback = false) {
        if (btnMap.has(val)) {
          pilih(val, triggerCallback);
        }
      }
    };
  }

  function renderIsiTabelFefo(antrean) {
    if (antrean.length === 0) {
      return renderEmpty(
        'Tidak ada batch yang cocok dengan filter ini',
        'Ubah filter status atau catat penerimaan barang masuk baru untuk menambah batch.',
        'Catat Barang Masuk',
        () => bukaModalBarangMasuk()
      );
    }

    return h('div', { className: 'table-wrap table-slot-enter' }, [
      h('table', { className: 'data-table is-fixed' }, [
        h('colgroup', {}, [
          h('col', { style: 'width: 72px;' }),
          h('col', { style: 'width: auto;' }),
          h('col', { style: 'width: 176px;' }),
          h('col', { style: 'width: 114px;' }),
          h('col', { style: 'width: 120px;' }),
          h('col', { style: 'width: 256px;' }),
          h('col', { style: 'width: 146px;' })
        ]),
        h('thead', {}, [
          h('tr', {}, [
            h('th', { text: 'Urutan' }),
            h('th', { text: 'Produk dan batch' }),
            h('th', { text: 'Kategori' }),
            h('th', { text: 'Sisa stok' }),
            h('th', { text: 'Kedaluwarsa' }),
            h('th', { text: 'Status' }),
            h('th', { text: 'Aksi' })
          ])
        ]),
        h('tbody', {}, antrean.map((item, idx) => {
          const isExp = item.sisaHari < 0;
          const labelStatus = item.statusKedaluwarsa === 'aman'
            ? 'Aman (' + formatSisaHari(item.sisaHari) + ')'
            : (item.statusKedaluwarsa === 'mendekati'
              ? 'Mendekati (' + formatSisaHari(item.sisaHari) + ')'
              : 'Kedaluwarsa (' + formatSisaHari(item.sisaHari) + ')');

          return h('tr', {}, [
            h('td', {}, h('span', {
              className: 'priority-rank' + (!isExp && item.statusKedaluwarsa === 'mendekati' ? ' is-urgent' : ''),
              text: '#' + (idx + 1)
            })),
            h('td', {}, [
              h('span', { className: 'cell-primary', text: item.namaProduk }),
              h('span', { className: 'cell-sub mono', text: item.kodeBatch + ' | ' + item.sku })
            ]),
            h('td', { text: item.namaKategori }),
            h('td', { className: 'num', text: formatAngka(item.jumlahSisa) + ' ' + item.satuan }),
            h('td', { className: 'mono nowrap', text: item.tanggalKedaluwarsa }),
            h('td', { className: 'cell-status' }, buatStatusPill(item.statusKedaluwarsa, labelStatus)),
            h('td', { className: 'cell-action' }, h('button', {
              type: 'button',
              className: (isExp ? 'btn btn-danger btn-sm' : 'btn btn-sm') + ' table-action-btn',
              text: isExp ? 'Tarik stok' : 'Keluarkan',
              onClick: () => bukaModalBarangKeluar({
                produkId: item.produkId,
                batchId: item.batchId,
                jenisKeluar: isExp ? 'kedaluwarsa' : 'penjualan',
                jumlah: isExp ? item.jumlahSisa : undefined,
                keterangan: isExp ? 'Penarikan batch melewati kedaluwarsa' : 'Penjualan sesuai urutan FEFO'
              })
            }))
          ]);
        }))
      ])
    ]);
  }

  // Helper tabel antrean FEFO dengan tab geser dan pembaruan tabel parsial tanpa kedip
  function buatPanelTabelFefo(antreanAwal, judul, limitBaris, onAmbangUpdated) {
    const descEl = h('p', {
      className: 'panel-desc',
      text: 'Menampilkan ' + antreanAwal.length + ' batch aktif dari tanggal kedaluwarsa terdekat.'
    });
    const tableSlot = h('div', { className: 'table-slot' }, [renderIsiTabelFefo(antreanAwal)]);
    let reqSeq = 0;

    async function muatUlangTabel() {
      const seq = ++reqSeq;
      tableSlot.classList.add('is-updating');
      try {
        const qs = new URLSearchParams({
          status: state.fefoFilter.status,
          q: state.fefoFilter.q,
          kategoriId: state.fefoFilter.kategoriId,
          limit: String(limitBaris || 100)
        });
        const data = await Api.get('/api/fefo?' + qs.toString());
        if (seq !== reqSeq) return;
        descEl.textContent = 'Menampilkan ' + data.length + ' batch aktif dari tanggal kedaluwarsa terdekat.';
        clearNode(tableSlot);
        tableSlot.appendChild(renderIsiTabelFefo(data));
      } catch (err) {
        if (seq !== reqSeq) return;
        clearNode(tableSlot);
        tableSlot.appendChild(renderError(err, muatUlangTabel));
      } finally {
        if (seq === reqSeq) tableSlot.classList.remove('is-updating');
      }
    }

    const searchInput = h('input', {
      type: 'search',
      className: 'field-input search-input',
      value: state.fefoFilter.q,
      placeholder: 'Filter produk, SKU, atau kode batch...',
      'aria-label': 'Filter tabel antrean FEFO'
    });

    let searchTimer;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.fefoFilter.q = searchInput.value.trim();
        muatUlangTabel();
      }, 240);
    });

    const statusOptions = [
      { val: 'layak', label: 'Layak jual FEFO' },
      { val: 'mendekati', label: 'Mendekati' },
      { val: 'kedaluwarsa', label: 'Kedaluwarsa' },
      { val: 'aman', label: 'Aman' },
      { val: 'semua', label: 'Semua' }
    ];

    const seg = buatSegmentedSlider(
      statusOptions,
      state.fefoFilter.status,
      (val) => {
        state.fefoFilter.status = val;
        muatUlangTabel();
      },
      'Filter status kedaluwarsa'
    );

    const ambangSelect = h('select', {
      className: 'field-select',
      'aria-label': 'Ambang batas hari peringatan kedaluwarsa',
      onChange: async (e) => {
        const baru = Number(e.target.value);
        try {
          await Api.put('/api/pengaturan/ambang', { ambangHari: baru });
          showToast('Ambang peringatan diperbarui menjadi ' + baru + ' hari.');
          await muatReferensiDasar();
          if (typeof onAmbangUpdated === 'function') {
            onAmbangUpdated();
          } else {
            muatUlangTabel();
          }
        } catch (err) {
          showToast(err.message, true);
          e.target.value = String(state.ambangHari);
        }
      }
    }, [7, 14, 30, 60].map((hari) =>
      h('option', { value: hari, selected: Number(state.ambangHari) === hari, text: 'Ambang ' + hari + ' hari' })
    ));

    const panel = h('section', { className: 'panel', 'aria-label': judul }, [
      h('div', { className: 'panel-header' }, [
        h('div', {}, [
          h('h2', { className: 'panel-title', text: judul }),
          descEl
        ]),
        ambangSelect
      ]),
      h('div', { className: 'toolbar' }, [
        seg.element,
        h('span', { className: 'toolbar-spacer' }),
        searchInput
      ]),
      tableSlot
    ]);

    return {
      panel,
      setStatus(statusBaru, scroll = true) {
        state.fefoFilter.status = statusBaru;
        seg.setValue(statusBaru, false);
        muatUlangTabel();
        if (scroll) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
      setKategori(kategoriId) {
        state.fefoFilter.kategoriId = kategoriId ? String(kategoriId) : '';
        muatUlangTabel();
      }
    };
  }

  // TAMPILAN 1: Dashboard inventaris bergaya krem hangat dengan 4 kartu KPI, grafik kategori, dan antrean FEFO
  async function renderViewDashboard() {
    const transisi = mulaiTransisiView('Menyiapkan ringkasan inventaris dan antrean FEFO dari Oracle XE.');

    try {
      const qs = new URLSearchParams({
        status: state.fefoFilter.status,
        q: state.fefoFilter.q,
        kategoriId: state.fefoFilter.kategoriId,
        limit: '30'
      });

      const [dash, antrean, semuaBatch] = await Promise.all([
        Api.get('/api/dashboard'),
        Api.get('/api/fefo?' + qs.toString()),
        Api.get('/api/fefo?status=semua&limit=300')
      ]);
      if (!transisi.aktif()) return;

      state.ambangHari = dash.ambangHari || 30;
      const r = dash.ringkasan;
      const root = h('div', { className: 'view-animate' });

      const fefoCtrl = buatPanelTabelFefo(
        antrean,
        'Antrean prioritas penjualan FEFO',
        30,
        renderViewDashboard
      );

      // Baris judul breadcrumb mengikuti "Dashboard / Inventory"
      const ambangHeaderSelect = h('select', {
        className: 'field-select',
        'aria-label': 'Ambang batas hari peringatan kedaluwarsa',
        onChange: async (e) => {
          const baru = Number(e.target.value);
          try {
            await Api.put('/api/pengaturan/ambang', { ambangHari: baru });
            showToast('Ambang peringatan diperbarui menjadi ' + baru + ' hari.');
            await muatReferensiDasar();
            renderViewDashboard();
          } catch (err) {
            showToast(err.message, true);
            e.target.value = String(state.ambangHari);
          }
        }
      }, [7, 14, 30, 60].map((hari) =>
        h('option', { value: hari, selected: Number(state.ambangHari) === hari, text: 'Ambang ' + hari + ' hari' })
      ));

      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { className: 'breadcrumb-heading' }, [
            h('span', { className: 'breadcrumb-parent', text: 'Dashboard / ' }),
            document.createTextNode('Inventaris')
          ]),
          h('p', {
            className: 'page-subtitle',
            text: 'Stok per batch terurut FEFO. Ambang peringatan aktif ' + state.ambangHari + ' hari.'
          })
        ]),
        h('div', { className: 'page-actions' }, [
          ambangHeaderSelect,
          h('a', {
            href: '/api/laporan?jenis=stok&format=csv',
            className: 'btn',
            download: '',
            text: 'Unduh CSV'
          }),
          h('button', { type: 'button', className: 'btn', text: 'Catat barang masuk', onClick: () => bukaModalBarangMasuk() }),
          h('button', { type: 'button', className: 'btn btn-primary', text: 'Keluarkan FEFO', onClick: () => bukaModalBarangKeluar() })
        ])
      ]));

      const kurangiGerak = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function buatAngkaKpi(target) {
        const nilaiAkhir = Number(target || 0);
        const span = h('span', { className: 'kpi-value', text: kurangiGerak ? formatAngka(nilaiAkhir) : '0' });
        if (!kurangiGerak && nilaiAkhir > 0) {
          const durasi = 420;
          const mulai = performance.now();
          const langkah = (waktu) => {
            const p = Math.min((waktu - mulai) / durasi, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            span.textContent = formatAngka(Math.round(nilaiAkhir * eased));
            if (p < 1) requestAnimationFrame(langkah);
          };
          requestAnimationFrame(langkah);
        }
        return span;
      }

      // 4 Kartu KPI bergaya Tangerine + Butter Yellow + Krem Gading
      const kpiGrid = h('section', { className: 'kpi-grid', 'aria-label': 'Ringkasan metrik inventaris' }, [
        h('button', {
          type: 'button',
          className: 'kpi-card kpi-orange',
          onClick: () => navigateTo('produk')
        }, [
          h('div', { className: 'kpi-head' }, [
            h('span', { className: 'kpi-icon-circle' }, svgEl(['M3 6.5L10 3L17 6.5V13.5L10 17L3 13.5V6.5Z', 'M3 6.5L10 10L17 6.5M10 10V17'])),
            h('span', { className: 'kpi-tag kpi-tag-dark', text: formatAngka(r.totalBatchAktif) + ' batch' })
          ]),
          h('div', { className: 'kpi-body' }, [
            buatAngkaKpi(r.totalUnit),
            h('span', { className: 'kpi-label', text: 'Total persediaan aktif' }),
            h('span', { className: 'kpi-sub', text: formatAngka(r.totalProduk) + ' produk aktif' })
          ])
        ]),
        h('button', {
          type: 'button',
          className: 'kpi-card kpi-yellow',
          onClick: () => fefoCtrl.setStatus('aman')
        }, [
          h('div', { className: 'kpi-head' }, [
            h('span', { className: 'kpi-icon-circle' }, svgEl(['M4.5 10.5L8.2 14.2L15.5 6.8'])),
            h('span', { className: 'kpi-tag kpi-tag-dark', text: formatAngka(r.unitAman) + ' unit' })
          ]),
          h('div', { className: 'kpi-body' }, [
            buatAngkaKpi(r.batchAman),
            h('span', { className: 'kpi-label', text: 'Batch status aman' }),
            h('span', { className: 'kpi-sub', text: 'lebih dari ' + state.ambangHari + '\u00A0hari' })
          ])
        ]),
        h('button', {
          type: 'button',
          className: 'kpi-card kpi-warn-tone',
          onClick: () => fefoCtrl.setStatus('mendekati')
        }, [
          h('div', { className: 'kpi-head' }, [
            h('span', { className: 'kpi-icon-circle' }, svgEl(['M10 4.5V10L13.5 12', 'M10 2.5A7.5 7.5 0 1 0 10 17.5A7.5 7.5 0 1 0 10 2.5Z'])),
            h('span', { className: 'kpi-tag kpi-tag-warn', text: formatAngka(r.unitMendekati) + ' unit' })
          ]),
          h('div', { className: 'kpi-body' }, [
            buatAngkaKpi(r.mendekatiKedaluwarsa),
            h('span', { className: 'kpi-label', text: 'Mendekati kedaluwarsa' }),
            h('span', { className: 'kpi-sub', text: 'kurang dari sama dengan ' + state.ambangHari + '\u00A0hari' })
          ])
        ]),
        h('button', {
          type: 'button',
          className: 'kpi-card kpi-danger-tone',
          onClick: () => fefoCtrl.setStatus('kedaluwarsa')
        }, [
          h('div', { className: 'kpi-head' }, [
            h('span', { className: 'kpi-icon-circle' }, svgEl(['M10 3.2L17 15.8H3L10 3.2Z', 'M10 8V11.5', 'M10 13.8H10.01'])),
            h('span', { className: 'kpi-tag kpi-tag-danger', text: formatAngka(r.unitKedaluwarsa) + ' unit' })
          ]),
          h('div', { className: 'kpi-body' }, [
            buatAngkaKpi(r.sudahKedaluwarsa),
            h('span', { className: 'kpi-label', text: 'Sudah kedaluwarsa' }),
            h('span', { className: 'kpi-sub', text: 'perlu ditarik dari rak' })
          ])
        ])
      ]);
      root.appendChild(kpiGrid);

      // Bagian tengah 2 kolom: Grafik batang per kategori di kiri + Status batch dan aksi cepat di kanan
      const batchList = Array.isArray(semuaBatch) ? semuaBatch : [];
      const lowList = Array.isArray(dash.daftarStokMenipis) ? dash.daftarStokMenipis : [];
      let chartMode = 'berisiko';
      let selectedKatId = state.fefoFilter.kategoriId ? String(state.fefoFilter.kategoriId) : '';

      const jumlahBerisiko = Number(r.mendekatiKedaluwarsa || 0) + Number(r.sudahKedaluwarsa || 0);
      const chartCard = h('section', { className: 'surface-card', 'aria-label': 'Distribusi stok per kategori' });
      const chartContentSlot = h('div', { style: 'display:flex;flex-direction:column;flex:1;' });

      const modeButtons = [
        { key: 'berisiko', label: 'Batch berisiko', count: jumlahBerisiko },
        { key: 'semua', label: 'Semua batch aktif', count: Number(r.totalBatchAktif || 0) },
        { key: 'menipis', label: 'Stok menipis', count: Number(r.stokMenipis || 0) }
      ];

      const modeBar = h('div', { className: 'chart-mode-bar', role: 'tablist', 'aria-label': 'Mode grafik kategori' });
      const modeBtnEls = new Map();

      function singkatKategori(nama) {
        const teks = String(nama || 'Lainnya').trim();
        const kata = teks.split(/\s+/);
        if (teks.length <= 13) return teks;
        return kata[0].length >= 11 ? kata[0].slice(0, 11) + '.' : kata[0];
      }

      function hitungDataKategori(mode) {
        const peta = new Map();
        if (mode === 'menipis') {
          lowList.forEach((p) => {
            const nama = p.namaKategori || 'Produk menipis';
            const prev = peta.get(nama) || { id: '', nama, nilai: 0, satuanLabel: 'produk' };
            prev.nilai += 1;
            peta.set(nama, prev);
          });
        } else {
          const sumber = mode === 'berisiko'
            ? batchList.filter((b) => b.statusKedaluwarsa === 'mendekati' || b.statusKedaluwarsa === 'kedaluwarsa')
            : batchList;
          sumber.forEach((b) => {
            const key = String(b.kategoriId || b.namaKategori || 'lainnya');
            const prev = peta.get(key) || {
              id: b.kategoriId ? String(b.kategoriId) : '',
              nama: b.namaKategori || 'Lainnya',
              nilai: 0,
              satuanLabel: 'batch'
            };
            prev.nilai += 1;
            peta.set(key, prev);
          });
        }
        return Array.from(peta.values())
          .sort((a, b) => b.nilai - a.nilai)
          .slice(0, 6);
      }

      function renderGrafikKategori() {
        modeBtnEls.forEach((btn, key) => {
          btn.classList.toggle('is-active', key === chartMode);
          btn.setAttribute('aria-selected', String(key === chartMode));
        });

        clearNode(chartContentSlot);
        const items = hitungDataKategori(chartMode);

        const captionText = chartMode === 'menipis'
          ? 'Kategori dengan stok di bawah batas minimum ' + items.length
          : (chartMode === 'berisiko'
            ? 'Kategori memiliki batch berisiko ' + items.length
            : 'Kategori memiliki batch aktif ' + items.length);

        const captionRow = h('div', { className: 'chart-caption' }, [
          h('span', { text: captionText }),
          selectedKatId
            ? h('button', {
                type: 'button',
                className: 'chart-clear-btn',
                text: 'Tampilkan semua kategori',
                onClick: () => {
                  selectedKatId = '';
                  fefoCtrl.setKategori('');
                  renderGrafikKategori();
                }
              })
            : null
        ]);
        chartContentSlot.appendChild(captionRow);

        if (items.length === 0) {
          chartContentSlot.appendChild(renderEmpty(
            'Tidak ada kategori pada filter ini',
            'Semua batch pada mode ini berada dalam kondisi bersih.'
          ));
          return;
        }

        const maxVal = Math.max(...items.map((x) => x.nilai), 1);
        const rawStep = Math.max(1, maxVal / 5);
        const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
        const norm = rawStep / mag;
        const niceNorm = norm <= 1 ? 1 : (norm <= 2 ? 2 : (norm <= 5 ? 5 : 10));
        const step = Math.max(1, Math.round(niceNorm * mag));
        const tickIntervals = 6;
        const topTick = step * tickIntervals;
        const yTicks = Array.from({ length: tickIntervals + 1 }, (_, i) => topTick - i * step);

        const activeIndex = selectedKatId
          ? items.findIndex((it) => it.id && it.id === selectedKatId)
          : -1;

        const barCols = items.map((item, idx) => {
          const tinggiPersen = Math.max(4, (item.nilai / topTick) * 100).toFixed(2);
          const isSelected = idx === activeIndex;
          const delayMs = idx * 65;
          return h('div', { className: 'cat-bar-col' + (isSelected ? ' is-selected' : '') }, [
            h('button', {
              type: 'button',
              className: 'cat-bar-btn',
              style: 'height: ' + tinggiPersen + '%; --bar-delay: ' + delayMs + 'ms;',
              'aria-label': item.nilai + ' ' + item.satuanLabel + ' pada kategori ' + item.nama,
              onClick: () => {
                if (chartMode === 'menipis') {
                  state.produkFilter.urut = 'stok_asc';
                  navigateTo('produk');
                  return;
                }
                selectedKatId = selectedKatId === item.id ? '' : item.id;
                fefoCtrl.setKategori(selectedKatId);
                renderGrafikKategori();
              }
            }),
            h('div', { className: 'cat-bar-tip', role: 'tooltip' }, [
              h('strong', { text: formatAngka(item.nilai) + ' ' + item.satuanLabel }),
              h('span', { text: 'di ' + item.nama })
            ])
          ]);
        });

        const labelEls = items.map((item, idx) =>
          h('span', {
            className: 'cat-label-text',
            style: '--bar-delay: ' + (idx * 65) + 'ms;',
            title: item.nama,
            text: singkatKategori(item.nama)
          })
        );

        chartContentSlot.appendChild(h('div', { className: 'cat-chart' }, [
          h('div', { className: 'cat-y-axis', 'aria-hidden': 'true' }, yTicks.map((v) => h('span', { text: String(v) }))),
          h('div', { className: 'cat-plot-stage' }, [
            h('div', { className: 'cat-gridlines', 'aria-hidden': 'true' }, yTicks.map(() => h('div', { className: 'cat-gridline' }))),
            h('div', { className: 'cat-bars' }, barCols)
          ]),
          h('div', { className: 'cat-y-spacer', 'aria-hidden': 'true' }),
          h('div', { className: 'cat-labels' }, labelEls)
        ]));
      }

      modeButtons.forEach((m) => {
        const btn = h('button', {
          type: 'button',
          role: 'tab',
          className: 'chart-mode-pill' + (m.key === chartMode ? ' is-active' : ''),
          onClick: () => {
            chartMode = m.key;
            renderGrafikKategori();
          }
        }, [
          document.createTextNode(m.label),
          h('strong', { text: formatAngka(m.count) })
        ]);
        modeBtnEls.set(m.key, btn);
        modeBar.appendChild(btn);
      });

      chartCard.appendChild(modeBar);
      chartCard.appendChild(chartContentSlot);
      renderGrafikKategori();

      // Kolom kanan bertumpuk mengikuti "Purchase orders open" dan "Inventory adjustments open"
      const rightStatusCard = h('section', { className: 'surface-card', 'aria-label': 'Status batch aktif' }, [
        h('div', { className: 'summary-head' }, [
          h('div', {}, [
            h('h2', { className: 'summary-title', text: 'Status batch aktif' }),
            h('button', {
              type: 'button',
              className: 'summary-link',
              text: 'Kelola antrean FEFO',
              onClick: () => navigateTo('fefo')
            })
          ]),
          h('span', { className: 'summary-total', text: formatAngka(r.totalBatchAktif) })
        ]),
        h('div', { className: 'summary-rows' }, [
          h('button', {
            type: 'button',
            className: 'summary-row-btn',
            onClick: () => fefoCtrl.setStatus('aman')
          }, [
            h('span', { className: 'summary-row-left' }, [
              h('span', { className: 'summary-dot summary-dot-safe', 'aria-hidden': 'true' }),
              h('span', { text: 'Batch status aman' })
            ]),
            h('span', { className: 'summary-row-val', text: formatAngka(r.batchAman) })
          ]),
          h('button', {
            type: 'button',
            className: 'summary-row-btn',
            onClick: () => fefoCtrl.setStatus('mendekati')
          }, [
            h('span', { className: 'summary-row-left' }, [
              h('span', { className: 'summary-dot summary-dot-warn', 'aria-hidden': 'true' }),
              h('span', { text: 'Mendekati kedaluwarsa' })
            ]),
            h('span', { className: 'summary-row-val', text: formatAngka(r.mendekatiKedaluwarsa) })
          ]),
          h('button', {
            type: 'button',
            className: 'summary-row-btn',
            onClick: () => fefoCtrl.setStatus('kedaluwarsa')
          }, [
            h('span', { className: 'summary-row-left' }, [
              h('span', { className: 'summary-dot summary-dot-danger', 'aria-hidden': 'true' }),
              h('span', { text: 'Sudah kedaluwarsa' })
            ]),
            h('span', { className: 'summary-row-val', text: formatAngka(r.sudahKedaluwarsa) })
          ]),
          h('button', {
            type: 'button',
            className: 'summary-row-btn',
            onClick: () => {
              state.produkFilter.urut = 'stok_asc';
              navigateTo('produk');
            }
          }, [
            h('span', { className: 'summary-row-left' }, [
              h('span', { className: 'summary-dot summary-dot-orange', 'aria-hidden': 'true' }),
              h('span', { text: 'Produk stok menipis' })
            ]),
            h('span', { className: 'summary-row-val', text: formatAngka(r.stokMenipis) })
          ])
        ])
      ]);

      const rightOpsCard = h('section', { className: 'surface-card', 'aria-label': 'Aksi operasional cepat' }, [
        h('div', { className: 'quick-op-item' }, [
          h('div', {}, [
            h('p', { className: 'quick-op-title', text: 'Penerimaan stok baru' }),
            h('button', {
              type: 'button',
              className: 'summary-link',
              text: 'Catat barang masuk',
              onClick: () => bukaModalBarangMasuk()
            })
          ]),
          h('span', { className: 'summary-total', text: formatAngka(r.totalProduk) })
        ]),
        h('div', { className: 'quick-op-item' }, [
          h('div', {}, [
            h('p', { className: 'quick-op-title', text: 'Pengeluaran stok FEFO' }),
            h('button', {
              type: 'button',
              className: 'summary-link',
              text: 'Proses pengeluaran',
              onClick: () => bukaModalBarangKeluar()
            })
          ]),
          h('span', { className: 'summary-total', text: formatAngka(r.totalUnit) })
        ])
      ]);

      root.appendChild(h('div', { className: 'bento-split' }, [
        chartCard,
        h('div', { className: 'bento-right-stack' }, [rightStatusCard, rightOpsCard])
      ]));

      root.appendChild(fefoCtrl.panel);

      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewDashboard);
    }
  }

  // TAMPILAN 2: Halaman penuh antrean FEFO
  async function renderViewFefo() {
    const transisi = mulaiTransisiView('Memuat daftar lengkap antrean FEFO dari Oracle XE.');

    try {
      const qs = new URLSearchParams({
        status: state.fefoFilter.status,
        q: state.fefoFilter.q,
        kategoriId: state.fefoFilter.kategoriId,
        limit: '150'
      });
      const antrean = await Api.get('/api/fefo?' + qs.toString());
      if (!transisi.aktif()) return;

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Antrean prioritas penjualan FEFO' }),
          h('p', {
            className: 'page-subtitle',
            text: 'Batch dengan tanggal kedaluwarsa paling dekat tampil paling atas agar keluar lebih dulu.'
          })
        ]),
        h('div', { className: 'page-actions' }, [
          h('button', { type: 'button', className: 'btn', text: 'Catat barang masuk', onClick: () => bukaModalBarangMasuk() }),
          h('button', { type: 'button', className: 'btn btn-primary', text: 'Keluarkan stok FEFO', onClick: () => bukaModalBarangKeluar() })
        ])
      ]));

      const fefoCtrl = buatPanelTabelFefo(antrean, 'Daftar batch aktif terurut FEFO', 150);
      root.appendChild(fefoCtrl.panel);

      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewFefo);
    }
  }

  // Helper isi tabel transaksi
  function renderIsiTabelTransaksi(rows) {
    if (rows.length === 0) {
      return renderEmpty(
        'Belum ada catatan transaksi',
        'Catat barang masuk dari pemasok atau proses pengeluaran stok FEFO.',
        'Catat Barang Masuk',
        () => bukaModalBarangMasuk()
      );
    }

    return h('div', { className: 'table-wrap table-slot-enter' }, [
      h('table', { className: 'data-table is-fixed' }, [
        h('colgroup', {}, [
          h('col', { style: 'width: 162px;' }),
          h('col', { style: 'width: 196px;' }),
          h('col', { style: 'width: 23%;' }),
          h('col', { style: 'width: 120px;' }),
          h('col', { style: 'width: 136px;' }),
          h('col', { style: 'width: auto;' })
        ]),
        h('thead', {}, [
          h('tr', {}, [
            h('th', { text: 'Tanggal & Referensi' }),
            h('th', { text: 'Arah & Jenis' }),
            h('th', { text: 'Produk & Batch' }),
            h('th', { text: 'Jumlah' }),
            h('th', { text: 'Petugas' }),
            h('th', { text: 'Keterangan' })
          ])
        ]),
        h('tbody', {}, rows.map((tr) => {
          const isMasuk = tr.arah === 'masuk';
          const statusKey = isMasuk ? 'aman' : (tr.jenis === 'kedaluwarsa' || tr.jenis === 'rusak' ? 'kedaluwarsa' : 'mendekati');
          return h('tr', {}, [
            h('td', {}, [
              h('span', { className: 'mono cell-primary nowrap', text: tr.tanggalTransaksi }),
              h('span', { className: 'cell-sub mono', text: tr.nomorReferensi })
            ]),
            h('td', { className: 'cell-status' }, buatStatusPill(statusKey, isMasuk ? 'Masuk (' + tr.jenis + ')' : 'Keluar (' + tr.jenis + ')')),
            h('td', {}, [
              h('span', { className: 'cell-primary', text: tr.namaProduk }),
              h('span', { className: 'cell-sub mono', text: tr.kodeBatch })
            ]),
            h('td', { className: 'mono num', text: (isMasuk ? '+' : '-') + formatAngka(tr.jumlah) + ' ' + tr.satuan }),
            h('td', { text: tr.petugas }),
            h('td', { text: tr.keterangan || (tr.pihakTerkait ? 'Pemasok: ' + tr.pihakTerkait : '-') })
          ]);
        }))
      ])
    ]);
  }

  // TAMPILAN 3: Transaksi Barang Masuk & Keluar (tab geser mulus tanpa kedip)
  async function renderViewTransaksi() {
    const transisi = mulaiTransisiView('Memuat riwayat transaksi barang masuk dan keluar.');

    try {
      const qs = new URLSearchParams({
        arah: state.transaksiFilter.arah,
        q: state.transaksiFilter.q,
        limit: '120'
      });
      const rowsAwal = await Api.get('/api/transaksi?' + qs.toString());
      if (!transisi.aktif()) return;

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Riwayat transaksi stok' }),
          h('p', {
            className: 'page-subtitle',
            text: 'Trigger Oracle XE memperbarui jumlah stok batch setiap kali transaksi dicatat.'
          })
        ]),
        h('div', { className: 'page-actions' }, [
          h('button', { type: 'button', className: 'btn', text: 'Penyesuaian stok', onClick: () => bukaModalBarangKeluar({ jenisKeluar: 'penyesuaian' }) }),
          h('button', { type: 'button', className: 'btn', text: 'Catat barang masuk', onClick: () => bukaModalBarangMasuk() }),
          h('button', { type: 'button', className: 'btn btn-primary', text: 'Keluarkan stok FEFO', onClick: () => bukaModalBarangKeluar() })
        ])
      ]));

      const tableSlot = h('div', { className: 'table-slot' }, [renderIsiTabelTransaksi(rowsAwal)]);
      let reqSeq = 0;

      async function muatUlangTransaksi() {
        const seq = ++reqSeq;
        tableSlot.classList.add('is-updating');
        try {
          const params = new URLSearchParams({
            arah: state.transaksiFilter.arah,
            q: state.transaksiFilter.q,
            limit: '120'
          });
          const data = await Api.get('/api/transaksi?' + params.toString());
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderIsiTabelTransaksi(data));
        } catch (err) {
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderError(err, muatUlangTransaksi));
        } finally {
          if (seq === reqSeq) tableSlot.classList.remove('is-updating');
        }
      }

      const searchInput = h('input', {
        type: 'search',
        className: 'field-input search-input',
        value: state.transaksiFilter.q,
        placeholder: 'Cari referensi, produk, atau kode batch...',
        'aria-label': 'Cari riwayat transaksi'
      });
      let timer;
      searchInput.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          state.transaksiFilter.q = searchInput.value.trim();
          muatUlangTransaksi();
        }, 240);
      });

      const arahSeg = buatSegmentedSlider(
        [
          { val: 'semua', label: 'Semua' },
          { val: 'masuk', label: 'Barang masuk' },
          { val: 'keluar', label: 'Barang keluar' }
        ],
        state.transaksiFilter.arah,
        (val) => {
          state.transaksiFilter.arah = val;
          muatUlangTransaksi();
        },
        'Filter arah transaksi'
      );

      const panel = h('section', { className: 'panel' }, [
        h('div', { className: 'toolbar' }, [arahSeg.element, h('span', { className: 'toolbar-spacer' }), searchInput]),
        tableSlot
      ]);

      root.appendChild(panel);
      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewTransaksi);
    }
  }

  // Helper isi tabel produk
  function renderIsiTabelProduk(produkList, onDeleted) {
    if (produkList.length === 0) {
      return renderEmpty(
        'Belum ada produk yang sesuai',
        'Tambahkan produk baru atau ubah kata kunci pencarian.',
        'Tambah Produk',
        () => bukaModalProduk(null)
      );
    }

    return h('div', { className: 'table-wrap table-slot-enter' }, [
      h('table', { className: 'data-table is-fixed' }, [
        h('colgroup', {}, [
          h('col', { style: 'width: 24%;' }),
          h('col', { style: 'width: 21%;' }),
          h('col', { style: 'width: 145px;' }),
          h('col', { style: 'width: 148px;' }),
          h('col', { style: 'width: 118px;' }),
          h('col', { style: 'width: 234px;' })
        ]),
        h('thead', {}, [
          h('tr', {}, [
            h('th', { text: 'Produk & SKU' }),
            h('th', { text: 'Kategori & Pemasok' }),
            h('th', { text: 'Total Stok' }),
            h('th', { text: 'Kedaluwarsa Terdekat' }),
            h('th', { text: 'Harga Jual' }),
            h('th', { text: 'Aksi' })
          ])
        ]),
        h('tbody', {}, produkList.map((p) => {
          const menipis = p.totalStok <= p.stokMinimum;
          return h('tr', {}, [
            h('td', {}, [
              h('span', { className: 'cell-primary', text: p.namaProduk }),
              h('span', { className: 'cell-sub mono', text: p.sku + (p.statusProduk === 'nonaktif' ? ' (nonaktif)' : '') })
            ]),
            h('td', {}, [
              h('span', { text: p.namaKategori }),
              h('span', { className: 'cell-sub', text: p.namaPemasok || 'Tanpa pemasok' })
            ]),
            h('td', {}, [
              h('span', { className: 'num cell-primary', text: formatAngka(p.totalStok) + ' ' + p.satuan }),
              h('span', { className: 'cell-sub', text: p.jumlahBatchAktif + ' batch aktif' + (menipis ? ' | Stok menipis' : '') })
            ]),
            h('td', { className: 'mono nowrap', text: p.kedaluwarsaTerdekat || 'Belum ada stok' }),
            h('td', { className: 'num', text: formatRupiah(p.hargaJual) }),
            h('td', { className: 'cell-action' }, h('div', { className: 'action-row' }, [
              h('button', { type: 'button', className: 'btn btn-sm', text: 'Lihat Batch', onClick: () => bukaModalDetailBatch(p.id) }),
              h('button', { type: 'button', className: 'btn btn-sm', text: 'Edit', onClick: () => bukaModalProduk(p) }),
              h('button', {
                type: 'button',
                className: 'btn btn-danger btn-sm',
                text: 'Hapus',
                onClick: async () => {
                  if (!confirm('Hapus produk "' + p.namaProduk + '"? Produk yang sudah memiliki batch tidak dapat dihapus.')) return;
                  try {
                    await Api.del('/api/produk/' + p.id);
                    showToast('Produk ' + p.namaProduk + ' dihapus.');
                    await muatReferensiDasar();
                    onDeleted();
                  } catch (err) {
                    showToast(err.message, true);
                  }
                }
              })
            ]))
          ]);
        }))
      ])
    ]);
  }

  // TAMPILAN 4: Master Produk & Rincian Batch (1:N, filter parsial tanpa kedip)
  async function renderViewProduk() {
    const transisi = mulaiTransisiView('Memuat daftar master produk dan akumulasi batch.');

    try {
      const qs = new URLSearchParams({
        q: state.produkFilter.q,
        kategoriId: state.produkFilter.kategoriId,
        urut: state.produkFilter.urut
      });
      const produkAwal = await Api.get('/api/produk?' + qs.toString());
      if (!transisi.aktif()) return;

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Produk dan batch persediaan' }),
          h('p', {
            className: 'page-subtitle',
            text: 'Total stok dihitung dari seluruh batch aktif. Pilih Lihat batch untuk memeriksa tanggal kedaluwarsa tiap batch.'
          })
        ]),
        h('div', { className: 'page-actions' }, [
          h('button', { type: 'button', className: 'btn btn-primary', text: 'Tambah produk', onClick: () => bukaModalProduk(null) })
        ])
      ]));

      const tableSlot = h('div', { className: 'table-slot' });
      let reqSeq = 0;

      async function muatUlangProduk() {
        const seq = ++reqSeq;
        tableSlot.classList.add('is-updating');
        try {
          const params = new URLSearchParams({
            q: state.produkFilter.q,
            kategoriId: state.produkFilter.kategoriId,
            urut: state.produkFilter.urut
          });
          const data = await Api.get('/api/produk?' + params.toString());
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderIsiTabelProduk(data, muatUlangProduk));
        } catch (err) {
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderError(err, muatUlangProduk));
        } finally {
          if (seq === reqSeq) tableSlot.classList.remove('is-updating');
        }
      }

      tableSlot.appendChild(renderIsiTabelProduk(produkAwal, muatUlangProduk));

      const searchInput = h('input', {
        type: 'search',
        className: 'field-input search-input',
        value: state.produkFilter.q,
        placeholder: 'Cari nama produk atau SKU...',
        'aria-label': 'Cari produk'
      });
      let timer;
      searchInput.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          state.produkFilter.q = searchInput.value.trim();
          muatUlangProduk();
        }, 240);
      });

      const katFilter = h('select', {
        className: 'field-select',
        'aria-label': 'Filter kategori produk',
        onChange: (e) => {
          state.produkFilter.kategoriId = e.target.value;
          muatUlangProduk();
        }
      }, [
        h('option', { value: '', text: 'Semua kategori' }),
        ...state.kategori.map((k) => h('option', { value: k.id, selected: String(state.produkFilter.kategoriId) === String(k.id), text: k.namaKategori }))
      ]);

      const urutFilter = h('select', {
        className: 'field-select',
        'aria-label': 'Urutkan produk',
        onChange: (e) => {
          state.produkFilter.urut = e.target.value;
          muatUlangProduk();
        }
      }, [
        h('option', { value: 'kedaluwarsa', selected: state.produkFilter.urut === 'kedaluwarsa', text: 'Urutkan kedaluwarsa terdekat' }),
        h('option', { value: 'stok_asc', selected: state.produkFilter.urut === 'stok_asc', text: 'Urutkan stok terendah' }),
        h('option', { value: 'stok_desc', selected: state.produkFilter.urut === 'stok_desc', text: 'Urutkan stok tertinggi' }),
        h('option', { value: 'nama', selected: state.produkFilter.urut === 'nama', text: 'Urutkan nama A sampai Z' })
      ]);

      const panel = h('section', { className: 'panel' }, [
        h('div', { className: 'toolbar' }, [searchInput, katFilter, urutFilter]),
        tableSlot
      ]);

      root.appendChild(panel);
      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewProduk);
    }
  }

  // TAMPILAN 5: Kategori & Pemasok
  async function renderViewMaster() {
    const transisi = mulaiTransisiView('Memuat daftar kategori dan pemasok dari Oracle XE.');

    try {
      const [kategoriList, pemasokList] = await Promise.all([
        Api.get('/api/kategori'),
        Api.get('/api/pemasok')
      ]);
      if (!transisi.aktif()) return;
      state.kategori = kategoriList;
      state.pemasok = pemasokList;

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Kategori dan pemasok' }),
          h('p', {
            className: 'page-subtitle',
            text: 'Kelola pengelompokan produk dan pemasok. Data yang masih dipakai produk tidak dapat dihapus.'
          })
        ])
      ]));

      const katNamaInput = h('input', { id: 'katNama', type: 'text', className: 'field-input', required: true, placeholder: 'Nama kategori baru' });
      const katDeskInput = h('input', { id: 'katDesk', type: 'text', className: 'field-input', placeholder: 'Deskripsi singkat (opsional)' });
      const katForm = h('form', {
        className: 'panel-body',
        style: 'border-bottom: 1px solid var(--border);',
        onSubmit: async (e) => {
          e.preventDefault();
          try {
            await Api.post('/api/kategori', { namaKategori: katNamaInput.value.trim(), deskripsi: katDeskInput.value.trim() });
            showToast('Kategori baru berhasil disimpan.');
            renderViewMaster();
          } catch (err) {
            showToast(err.message, true);
          }
        }
      }, [
        h('div', { className: 'form-grid' }, [
          h('div', { className: 'form-field is-full' }, [h('label', { for: 'katNama', text: 'Nama Kategori' }), katNamaInput]),
          h('div', { className: 'form-field is-full' }, [h('label', { for: 'katDesk', text: 'Deskripsi' }), katDeskInput])
        ]),
        h('div', { style: 'margin-top: 12px;' }, [
          h('button', { type: 'submit', className: 'btn btn-primary btn-sm', text: 'Tambah Kategori' })
        ])
      ]);

      const katPanel = h('section', { className: 'panel' }, [
        h('div', { className: 'panel-header' }, [h('h2', { className: 'panel-title', text: 'Kategori (' + kategoriList.length + ')' })]),
        katForm,
        kategoriList.length === 0
          ? renderEmpty('Belum ada kategori', 'Tambahkan kategori pertama melalui formulir di atas.')
          : h('ul', { className: 'mini-list' }, kategoriList.map((k) =>
              h('li', { className: 'mini-item' }, [
                h('div', { className: 'mini-info' }, [
                  h('p', { className: 'mini-title', text: k.namaKategori }),
                  h('p', { className: 'mini-sub', text: (k.deskripsi || 'Tanpa deskripsi') + ' | ' + k.jumlahProduk + ' produk' })
                ]),
                h('button', {
                  type: 'button',
                  className: 'btn btn-danger btn-sm',
                  text: 'Hapus',
                  onClick: async () => {
                    if (!confirm('Hapus kategori "' + k.namaKategori + '"?')) return;
                    try {
                      await Api.del('/api/kategori/' + k.id);
                      showToast('Kategori dihapus.');
                      renderViewMaster();
                    } catch (err) {
                      showToast(err.message, true);
                    }
                  }
                })
              ])
            ))
      ]);

      const supNama = h('input', { id: 'supNama', type: 'text', className: 'field-input', required: true, placeholder: 'Nama perusahaan pemasok' });
      const supKontak = h('input', { id: 'supKontak', type: 'text', className: 'field-input', placeholder: 'Nama narahubung' });
      const supTelp = h('input', { id: 'supTelp', type: 'text', className: 'field-input', placeholder: 'Nomor telepon' });
      const supAlamat = h('input', { id: 'supAlamat', type: 'text', className: 'field-input', placeholder: 'Alamat gudang atau kantor' });

      const supForm = h('form', {
        className: 'panel-body',
        style: 'border-bottom: 1px solid var(--border);',
        onSubmit: async (e) => {
          e.preventDefault();
          try {
            await Api.post('/api/pemasok', {
              namaPemasok: supNama.value.trim(),
              kontakPerson: supKontak.value.trim(),
              telepon: supTelp.value.trim(),
              alamat: supAlamat.value.trim()
            });
            showToast('Pemasok baru berhasil ditambahkan.');
            renderViewMaster();
          } catch (err) {
            showToast(err.message, true);
          }
        }
      }, [
        h('div', { className: 'form-grid' }, [
          h('div', { className: 'form-field is-full' }, [h('label', { for: 'supNama', text: 'Nama Pemasok' }), supNama]),
          h('div', { className: 'form-field' }, [h('label', { for: 'supKontak', text: 'Narahubung' }), supKontak]),
          h('div', { className: 'form-field' }, [h('label', { for: 'supTelp', text: 'Telepon' }), supTelp]),
          h('div', { className: 'form-field is-full' }, [h('label', { for: 'supAlamat', text: 'Alamat' }), supAlamat])
        ]),
        h('div', { style: 'margin-top: 12px;' }, [
          h('button', { type: 'submit', className: 'btn btn-primary btn-sm', text: 'Tambah Pemasok' })
        ])
      ]);

      const supPanel = h('section', { className: 'panel' }, [
        h('div', { className: 'panel-header' }, [h('h2', { className: 'panel-title', text: 'Pemasok (' + pemasokList.length + ')' })]),
        supForm,
        pemasokList.length === 0
          ? renderEmpty('Belum ada pemasok', 'Tambahkan data pemasok pertama melalui formulir di atas.')
          : h('div', { className: 'table-wrap' }, [
              h('table', { className: 'data-table' }, [
                h('thead', {}, [
                  h('tr', {}, [
                    h('th', { text: 'Pemasok' }),
                    h('th', { text: 'Kontak' }),
                    h('th', { text: 'Produk' }),
                    h('th', { text: 'Aksi' })
                  ])
                ]),
                h('tbody', {}, pemasokList.map((s) =>
                  h('tr', {}, [
                    h('td', {}, [
                      h('span', { className: 'cell-primary', text: s.namaPemasok }),
                      h('span', { className: 'cell-sub', text: s.alamat || '-' })
                    ]),
                    h('td', {}, [
                      h('span', { text: s.kontakPerson || '-' }),
                      h('span', { className: 'cell-sub mono', text: s.telepon || '' })
                    ]),
                    h('td', { className: 'num', text: String(s.jumlahProduk) }),
                    h('td', {}, h('button', {
                      type: 'button',
                      className: 'btn btn-danger btn-sm',
                      text: 'Hapus',
                      onClick: async () => {
                        if (!confirm('Hapus pemasok "' + s.namaPemasok + '"?')) return;
                        try {
                          await Api.del('/api/pemasok/' + s.id);
                          showToast('Pemasok dihapus.');
                          renderViewMaster();
                        } catch (err) {
                          showToast(err.message, true);
                        }
                      }
                    }))
                  ])
                ))
              ])
            ])
      ]);

      root.appendChild(h('div', { className: 'split-master-layout' }, [katPanel, supPanel]));
      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewMaster);
    }
  }

  // Helper isi tabel peringatan
  function renderIsiTabelPeringatan(rows, onRefresh) {
    if (rows.length === 0) {
      return renderEmpty(
        state.notifFilter.hanyaBelumDibaca ? 'Tidak ada peringatan baru' : 'Belum ada riwayat notifikasi',
        'Jalankan sinkronisasi peringatan untuk memeriksa seluruh batch aktif terhadap tanggal hari ini.',
        'Sinkronkan Peringatan',
        async () => {
          await Api.post('/api/notifikasi/sinkron', {});
          onRefresh();
        }
      );
    }

    return h('div', { className: 'table-wrap table-slot-enter' }, [
      h('table', { className: 'data-table is-fixed' }, [
        h('colgroup', {}, [
          h('col', { style: 'width: 152px;' }),
          h('col', { style: 'width: 22%;' }),
          h('col', { style: 'width: auto;' }),
          h('col', { style: 'width: 120px;' }),
          h('col', { style: 'width: 240px;' })
        ]),
        h('thead', {}, [
          h('tr', {}, [
            h('th', { text: 'Tingkat' }),
            h('th', { text: 'Produk & Batch' }),
            h('th', { text: 'Pesan Peringatan' }),
            h('th', { text: 'Kedaluwarsa' }),
            h('th', { text: 'Tindakan' })
          ])
        ]),
        h('tbody', {}, rows.map((n) => {
          const statusKey = n.tingkat === 'kedaluwarsa' ? 'kedaluwarsa' : (n.tingkat === 'mendekati' ? 'mendekati' : 'habis');
          const label = n.tingkat === 'kedaluwarsa' ? 'Kedaluwarsa' : (n.tingkat === 'mendekati' ? 'Mendekati' : 'Stok Menipis');

          return h('tr', {}, [
            h('td', { className: 'cell-status' }, buatStatusPill(statusKey, label)),
            h('td', {}, [
              h('span', { className: 'cell-primary', text: n.namaProduk }),
              h('span', { className: 'cell-sub mono', text: n.kodeBatch + ' | Sisa: ' + formatAngka(n.jumlahSisa) + ' ' + n.satuan })
            ]),
            h('td', { text: n.pesan }),
            h('td', { className: 'mono nowrap', text: n.tanggalKedaluwarsa }),
            h('td', { className: 'cell-action' }, h('div', { className: 'action-row' }, [
              n.jumlahSisa > 0 ? h('button', {
                type: 'button',
                className: n.tingkat === 'kedaluwarsa' ? 'btn btn-danger btn-sm' : 'btn btn-sm',
                text: n.tingkat === 'kedaluwarsa' ? 'Tarik' : 'Keluarkan',
                onClick: () => bukaModalBarangKeluar({
                  produkId: n.produkId,
                  batchId: n.batchId,
                  jenisKeluar: n.tingkat === 'kedaluwarsa' ? 'kedaluwarsa' : 'penjualan',
                  jumlah: n.tingkat === 'kedaluwarsa' ? n.jumlahSisa : undefined
                })
              }) : null,
              n.statusBaca === 0 ? h('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Tandai Dibaca',
                onClick: async () => {
                  try {
                    await Api.patch('/api/notifikasi/' + n.id + '/baca', {});
                    showToast('Notifikasi ditandai sudah dibaca.');
                    onRefresh();
                  } catch (err) {
                    showToast(err.message, true);
                  }
                }
              }) : h('span', { className: 'cell-sub', text: 'Dibaca' })
            ]))
          ]);
        }))
      ])
    ]);
  }

  // TAMPILAN 6: Peringatan Kedaluwarsa & Notifikasi Trigger (tab geser mulus)
  async function renderViewPeringatan() {
    const transisi = mulaiTransisiView('Memuat log peringatan kedaluwarsa dari tabel NOTIFIKASI.');

    try {
      const qs = state.notifFilter.hanyaBelumDibaca ? '?belumDibaca=true' : '';
      const rowsAwal = await Api.get('/api/notifikasi' + qs);
      if (!transisi.aktif()) return;
      if (state.notifFilter.hanyaBelumDibaca) updateNotifBadge(rowsAwal.length);

      const tableSlot = h('div', { className: 'table-slot' });
      let reqSeq = 0;

      async function muatUlangPeringatan() {
        const seq = ++reqSeq;
        tableSlot.classList.add('is-updating');
        try {
          const query = state.notifFilter.hanyaBelumDibaca ? '?belumDibaca=true' : '';
          const data = await Api.get('/api/notifikasi' + query);
          if (seq !== reqSeq) return;
          if (state.notifFilter.hanyaBelumDibaca) updateNotifBadge(data.length);
          clearNode(tableSlot);
          tableSlot.appendChild(renderIsiTabelPeringatan(data, muatUlangPeringatan));
        } catch (err) {
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderError(err, muatUlangPeringatan));
        } finally {
          if (seq === reqSeq) tableSlot.classList.remove('is-updating');
        }
      }

      tableSlot.appendChild(renderIsiTabelPeringatan(rowsAwal, muatUlangPeringatan));

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Peringatan kedaluwarsa dan stok' }),
          h('p', {
            className: 'page-subtitle',
            text: 'Peringatan dicatat otomatis saat batch mendekati kedaluwarsa, melewati kedaluwarsa, atau stok menipis.'
          })
        ]),
        h('div', { className: 'page-actions' }, [
          h('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Sinkronkan peringatan',
            onClick: async () => {
              try {
                await Api.post('/api/notifikasi/sinkron', {});
                showToast('Peringatan kedaluwarsa selesai disinkronkan.');
                muatUlangPeringatan();
              } catch (err) {
                showToast(err.message, true);
              }
            }
          })
        ])
      ]));

      const notifSeg = buatSegmentedSlider(
        [
          { val: 'belum', label: 'Belum dibaca' },
          { val: 'semua', label: 'Semua riwayat' }
        ],
        state.notifFilter.hanyaBelumDibaca ? 'belum' : 'semua',
        (val) => {
          state.notifFilter.hanyaBelumDibaca = val === 'belum';
          muatUlangPeringatan();
        },
        'Filter status baca notifikasi'
      );

      const panel = h('section', { className: 'panel' }, [
        h('div', { className: 'toolbar' }, [notifSeg.element]),
        tableSlot
      ]);

      root.appendChild(panel);
      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewPeringatan);
    }
  }

  // Helper isi tabel laporan
  function renderIsiTabelLaporan(data) {
    if (!data.rows || data.rows.length === 0) {
      return renderEmpty(
        'Tidak ada data pada laporan ini',
        'Belum ditemukan baris yang memenuhi kriteria untuk ' + data.judul.toLowerCase() + '.'
      );
    }

    return h('div', { className: 'table-wrap table-slot-enter' }, [
      h('table', { className: 'data-table' }, [
        h('thead', {}, [
          h('tr', {}, data.kolom.map((k) => h('th', { text: k.label })))
        ]),
        h('tbody', {}, data.rows.map((row) =>
          h('tr', {}, data.kolom.map((k) => {
            const val = row[k.key];
            const isRupiah = k.key === 'estimasiNilai';
            return h('td', {
              className: isRupiah ? 'num mono' : (typeof val === 'number' ? 'num' : ''),
              text: isRupiah ? formatRupiah(val) : (val === null || val === undefined ? '-' : String(val))
            });
          }))
        ))
      ])
    ]);
  }

  // TAMPILAN 7: Laporan & Ekspor CSV / Cetak PDF (tab geser mulus)
  async function renderViewLaporan() {
    const transisi = mulaiTransisiView('Menyusun laporan inventaris dari Oracle XE.');

    try {
      const dataAwal = await Api.get('/api/laporan?jenis=' + encodeURIComponent(state.laporanJenis));
      if (!transisi.aktif()) return;

      const subtitleEl = h('p', {
        className: 'page-subtitle',
        text: dataAwal.judul + ', ' + formatAngka(dataAwal.totalBaris) + ' baris data.'
      });

      const csvLink = h('a', {
        href: '/api/laporan?jenis=' + encodeURIComponent(state.laporanJenis) + '&format=csv',
        className: 'btn',
        download: '',
        text: 'Unduh CSV'
      });

      const tableSlot = h('div', { className: 'table-slot' }, [renderIsiTabelLaporan(dataAwal)]);
      let reqSeq = 0;

      async function muatUlangLaporan() {
        const seq = ++reqSeq;
        tableSlot.classList.add('is-updating');
        csvLink.setAttribute('href', '/api/laporan?jenis=' + encodeURIComponent(state.laporanJenis) + '&format=csv');
        try {
          const data = await Api.get('/api/laporan?jenis=' + encodeURIComponent(state.laporanJenis));
          if (seq !== reqSeq) return;
          subtitleEl.textContent = data.judul + ', ' + formatAngka(data.totalBaris) + ' baris data.';
          clearNode(tableSlot);
          tableSlot.appendChild(renderIsiTabelLaporan(data));
        } catch (err) {
          if (seq !== reqSeq) return;
          clearNode(tableSlot);
          tableSlot.appendChild(renderError(err, muatUlangLaporan));
        } finally {
          if (seq === reqSeq) tableSlot.classList.remove('is-updating');
        }
      }

      const root = h('div', { className: 'view-animate' });
      root.appendChild(h('div', { className: 'page-header' }, [
        h('div', { className: 'page-title-block' }, [
          h('h1', { text: 'Laporan inventaris dan risiko kedaluwarsa' }),
          subtitleEl
        ]),
        h('div', { className: 'page-actions' }, [
          csvLink,
          h('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Cetak PDF',
            onClick: () => window.print()
          })
        ])
      ]));

      const jenisSeg = buatSegmentedSlider(
        [
          { val: 'stok', label: 'Stok produk' },
          { val: 'mendekati', label: 'Mendekati kedaluwarsa' },
          { val: 'kedaluwarsa', label: 'Sudah kedaluwarsa' },
          { val: 'transaksi', label: 'Riwayat transaksi' }
        ],
        state.laporanJenis,
        (val) => {
          state.laporanJenis = val;
          muatUlangLaporan();
        },
        'Jenis laporan inventaris'
      );

      const panel = h('section', { className: 'panel' }, [
        h('div', { className: 'toolbar' }, [jenisSeg.element]),
        tableSlot
      ]);

      root.appendChild(panel);
      transisi.selesai(root);
    } catch (err) {
      transisi.gagal(err, renderViewLaporan);
    }
  }

  function renderCurrentView() {
    switch (state.view) {
      case 'fefo':
        return renderViewFefo();
      case 'transaksi':
        return renderViewTransaksi();
      case 'produk':
        return renderViewProduk();
      case 'master':
        return renderViewMaster();
      case 'peringatan':
        return renderViewPeringatan();
      case 'laporan':
        return renderViewLaporan();
      case 'dashboard':
      default:
        return renderViewDashboard();
    }
  }

  const APP_VIEWS = ['dashboard', 'fefo', 'transaksi', 'produk', 'master', 'peringatan', 'laporan'];

  function openLanding(sectionHash) {
    setMobileMenu(false);
    setAppMode('landing');
    const targetHash = sectionHash || 'beranda';
    if (window.location.hash !== '#' + targetHash) {
      window.history.pushState(null, '', '#' + targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (sectionHash === 'fitur' && window.ExpiraLanding) {
      window.ExpiraLanding.scrollToSection('#lp-fitur');
    } else if (sectionHash === 'cara-kerja' && window.ExpiraLanding) {
      window.ExpiraLanding.scrollToSection('#lp-cara-kerja');
    }
  }

  function navigateTo(view) {
    if (view === 'beranda' || view === 'fitur' || view === 'cara-kerja') {
      openLanding(view);
      return;
    }
    const target = APP_VIEWS.includes(view) ? view : 'dashboard';
    const wasLanding = state.mode !== 'app';
    setMobileMenu(false);
    if (wasLanding) setAppMode('app');
    setActiveNav(target, !wasLanding);
    if (window.location.hash !== '#' + target) {
      window.history.pushState(null, '', '#' + target);
    }
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
    renderCurrentView();
  }

  function bindGlobalEvents() {
    document.querySelectorAll('[data-nav]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(link.getAttribute('data-nav'));
      });
    });

    const onHistoryChange = () => {
      const raw = window.location.hash.replace(/^#/, '');
      if (!raw || raw === 'beranda' || raw === 'fitur' || raw === 'cara-kerja') {
        if (state.mode !== 'landing') {
          setAppMode('landing');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        return;
      }
      const target = APP_VIEWS.includes(raw) ? raw : 'dashboard';
      if (state.mode === 'app' && target === state.view && dom.viewRoot.children.length > 0) return;
      const wasLanding = state.mode !== 'app';
      if (wasLanding) setAppMode('app');
      setActiveNav(target, !wasLanding);
      if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
      renderCurrentView();
    };
    window.addEventListener('hashchange', onHistoryChange);
    window.addEventListener('popstate', onHistoryChange);
    window.addEventListener('resize', () => posisikanRailIndicator(false));

    dom.collapseBtn.addEventListener('click', () => {
      setSidebarCollapsed(true);
    });

    if (dom.expandSubBtn) {
      dom.expandSubBtn.addEventListener('click', () => {
        setSidebarCollapsed(false);
      });
    }

    if (dom.quickMasukBtn) {
      dom.quickMasukBtn.addEventListener('click', () => bukaModalBarangMasuk());
    }

    if (dom.quickKeluarBtn) {
      dom.quickKeluarBtn.addEventListener('click', () => bukaModalBarangKeluar());
    }

    document.querySelectorAll('.sub-nav-item[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-quick');
        setActiveQuick(key);
        if (key === 'ringkasan') {
          state.fefoFilter.status = 'layak';
          state.fefoFilter.kategoriId = '';
          navigateTo('dashboard');
        } else if (key === 'mendekati') {
          state.fefoFilter.status = 'mendekati';
          state.fefoFilter.kategoriId = '';
          navigateTo('fefo');
        } else if (key === 'kedaluwarsa') {
          state.fefoFilter.status = 'kedaluwarsa';
          state.fefoFilter.kategoriId = '';
          navigateTo('fefo');
        } else if (key === 'menipis') {
          state.produkFilter.urut = 'stok_asc';
          navigateTo('produk');
        } else if (key === 'beranda') {
          openLanding('beranda');
        }
      });
    });

    dom.mobileMenuBtn.addEventListener('click', () => {
      setMobileMenu(!dom.shell.classList.contains('is-mobile-open'));
    });

    dom.mobileBackdrop.addEventListener('click', () => setMobileMenu(false));

    dom.globalSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const kata = dom.globalSearchInput.value.trim();
      state.fefoFilter.q = kata;
      state.fefoFilter.status = 'semua';
      navigateTo('fefo');
    });

    dom.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    dom.notifBellBtn.addEventListener('click', () => navigateTo('peringatan'));
    dom.authTriggerBtn.addEventListener('click', () => bukaModalLogin());
    dom.sidebarAuthBtn.addEventListener('click', () => bukaModalLogin());

    dom.modalCloseBtn.addEventListener('click', closeModal);
    dom.modalOverlay.addEventListener('click', (e) => {
      if (e.target === dom.modalOverlay) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.modalOverlay.hidden) {
          closeModal();
        } else if (dom.shell.classList.contains('is-mobile-open')) {
          setMobileMenu(false);
        }
      }
    });
  }

  async function muatPreviewLanding() {
    if (!window.ExpiraLanding || typeof window.ExpiraLanding.hydrate !== 'function') return;
    try {
      const dash = await Api.get('/api/dashboard');
      window.ExpiraLanding.hydrate(dash);
    } catch (_) {
      // Tetap tampilkan pratinjau landing jika database belum aktif
    }
  }

  async function init() {
    applyTheme(localStorage.getItem('expira_theme_v2') || 'light');
    if (localStorage.getItem('expira_sidebar_collapsed') === '1') {
      setSidebarCollapsed(true);
    }

    if (dom.landingPage && window.ExpiraLanding && typeof window.ExpiraLanding.mount === 'function') {
      window.ExpiraLanding.mount(dom.landingPage, {
        onOpenApp: (target) => navigateTo(target || 'dashboard'),
        onToggleTheme: () => {
          const current = document.documentElement.getAttribute('data-theme') || 'light';
          applyTheme(current === 'dark' ? 'light' : 'dark');
        }
      });
    }

    bindGlobalEvents();

    try {
      const me = await Api.get('/api/auth/me');
      state.user = me ? me.user : null;
    } catch (_) {
      state.user = null;
    }
    updateAuthUI();

    const initialHash = window.location.hash.replace(/^#/, '');
    cekKesehatanDb();
    await muatReferensiDasar();

    if (APP_VIEWS.includes(initialHash)) {
      setAppMode('app');
      setActiveNav(initialHash, false);
      renderCurrentView();
      muatPreviewLanding();
    } else {
      setAppMode('landing');
      await muatPreviewLanding();
      if (initialHash === 'fitur' && window.ExpiraLanding) {
        window.ExpiraLanding.scrollToSection('#lp-fitur');
      } else if (initialHash === 'cara-kerja' && window.ExpiraLanding) {
        window.ExpiraLanding.scrollToSection('#lp-cara-kerja');
      }
    }
  }

  init();
})();
