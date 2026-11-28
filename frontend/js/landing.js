(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DONUT_RADIUS = 38;
  const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

  const state = {
    container: null,
    onOpenApp: function () {},
    onToggleTheme: function () {},
    observer: null,
    refs: null
  };

  function el(tag, attrs, children) {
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

  function svgEl(tag, attrs, children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        node.setAttribute(k, String(v));
      }
    }
    if (children) {
      for (const child of children) {
        if (child) node.appendChild(child);
      }
    }
    return node;
  }

  function iconSvg(paths, size) {
    const s = size || 18;
    const nodes = paths.map(function (d) {
      return svgEl('path', {
        d: d,
        stroke: 'currentColor',
        'stroke-width': '1.75',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      });
    });
    return svgEl('svg', {
      width: s,
      height: s,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': 'true'
    }, nodes);
  }

  function cubeLogoSvg(size) {
    return iconSvg([
      'M4 7.5L12 3.5L20 7.5V16.5L12 20.5L4 16.5V7.5Z',
      'M4 7.5L12 11.5L20 7.5',
      'M12 11.5V20.5'
    ], size || 18);
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function formatAngka(n) {
    return new Intl.NumberFormat('id-ID').format(Number(n || 0));
  }

  function formatSisaHari(sisaHari) {
    const n = Number(sisaHari);
    if (!Number.isFinite(n)) return 'Terjadwal';
    if (n < 0) return 'Lewat ' + Math.abs(n) + ' hr';
    if (n === 0) return 'Hari ini';
    return n + ' hr lagi';
  }

  function resolveOptions(options) {
    const opts = options && typeof options === 'object' ? options : {};
    return {
      onOpenApp: typeof opts.onOpenApp === 'function' ? opts.onOpenApp : function () {},
      onToggleTheme: typeof opts.onToggleTheme === 'function' ? opts.onToggleTheme : function () {}
    };
  }

  function normalizeDashData(dashData) {
    const src = dashData && typeof dashData === 'object' ? dashData : {};
    const r = src.ringkasan && typeof src.ringkasan === 'object' ? src.ringkasan : {};
    const rawQueue = Array.isArray(src.antreanFefo) ? src.antreanFefo : [];
    return {
      totalProduk: Math.max(0, Number(r.totalProduk) || 0),
      totalUnit: Math.max(0, Number(r.totalUnit) || 0),
      mendekatiKedaluwarsa: Math.max(0, Number(r.mendekatiKedaluwarsa) || 0),
      sudahKedaluwarsa: Math.max(0, Number(r.sudahKedaluwarsa) || 0),
      unitAman: Math.max(0, Number(r.unitAman) || 0),
      unitMendekati: Math.max(0, Number(r.unitMendekati) || 0),
      unitKedaluwarsa: Math.max(0, Number(r.unitKedaluwarsa) || 0),
      antreanFefo: rawQueue.slice(0, 6).map(function (item) {
        return {
          namaProduk: String(item && item.namaProduk ? item.namaProduk : 'Produk'),
          kodeBatch: String(item && item.kodeBatch ? item.kodeBatch : '-'),
          jumlahSisa: Math.max(0, Number(item && item.jumlahSisa) || 0),
          satuan: String(item && item.satuan ? item.satuan : 'unit'),
          sisaHari: Number(item && item.sisaHari),
          statusKedaluwarsa: String(item && item.statusKedaluwarsa ? item.statusKedaluwarsa : 'aman')
        };
      })
    };
  }

  function smoothScrollTo(selector) {
    const target = state.container ? state.container.querySelector(selector) : document.querySelector(selector);
    if (!target) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  function buildNav() {
    const navLinks = [
      { label: 'Beranda', target: '#lp-beranda' },
      { label: 'Fitur', target: '#lp-fitur' },
      { label: 'Cara kerja', target: '#lp-cara-kerja' },
      { label: 'Dashboard', openApp: 'dashboard' }
    ];

    const themeBtn = el('button', {
      type: 'button',
      className: 'lp-theme-btn',
      id: 'lpThemeToggleBtn',
      'aria-label': 'Ganti tema terang atau gelap',
      text: document.documentElement.getAttribute('data-theme') === 'dark' ? 'Gelap' : 'Terang',
      onClick: function () {
        state.onToggleTheme();
      }
    });

    return el('header', { className: 'lp-nav' }, [
      el('div', { className: 'lp-container lp-nav-inner' }, [
        el('a', {
          href: '#lp-beranda',
          className: 'lp-brand',
          onClick: function (e) {
            e.preventDefault();
            smoothScrollTo('#lp-beranda');
          }
        }, [
          el('span', { className: 'lp-brand-badge', 'aria-hidden': 'true' }, [cubeLogoSvg(18)]),
          el('span', { text: 'expira.' })
        ]),
        el('nav', { 'aria-label': 'Navigasi halaman utama' }, [
          el('ul', { className: 'lp-nav-links' }, navLinks.map(function (item) {
            if (item.openApp) {
              return el('li', {}, [
                el('button', {
                  type: 'button',
                  className: 'lp-nav-link',
                  text: item.label,
                  onClick: function () {
                    state.onOpenApp(item.openApp);
                  }
                })
              ]);
            }
            return el('li', {}, [
              el('a', {
                href: item.target,
                className: 'lp-nav-link',
                text: item.label,
                onClick: function (e) {
                  e.preventDefault();
                  smoothScrollTo(item.target);
                }
              })
            ]);
          }))
        ]),
        el('div', { className: 'lp-nav-right' }, [
          themeBtn,
          el('button', {
            type: 'button',
            className: 'lp-btn lp-btn-primary lp-btn-sm',
            text: 'Coba Expira',
            onClick: function () {
              state.onOpenApp('dashboard');
            }
          })
        ])
      ])
    ]);
  }

  function buildPreviewCard() {
    const sidebarItems = [
      { label: 'Dashboard', view: 'dashboard', active: true },
      { label: 'Produk', view: 'produk', active: false },
      { label: 'Batch', view: 'fefo', active: false },
      { label: 'FEFO', view: 'fefo', active: false },
      { label: 'Laporan', view: 'laporan', active: false }
    ];

    const metricProdukVal = el('span', { className: 'lp-metric-value', text: '...' });
    const metricStokVal = el('span', { className: 'lp-metric-value', text: '...' });
    const metricWarnVal = el('span', { className: 'lp-metric-value', text: '...' });
    const metricExpVal = el('span', { className: 'lp-metric-value', text: '...' });

    const barsContainer = el('div', { className: 'lp-bars', 'aria-label': 'Grafik aktivitas batch' });
    const defaultBars = [
      { label: 'B1', pct: 46, warn: false },
      { label: 'B2', pct: 74, warn: false },
      { label: 'B3', pct: 58, warn: true },
      { label: 'B4', pct: 88, warn: false },
      { label: 'B5', pct: 64, warn: false },
      { label: 'B6', pct: 40, warn: true }
    ];

    function renderBars(bars) {
      clearNode(barsContainer);
      bars.forEach(function (item, idx) {
        const fill = el('div', {
          className: item.warn ? 'lp-bar-fill is-warn' : 'lp-bar-fill'
        });
        fill.style.setProperty('--bar-h', Math.max(14, Math.min(100, item.pct)) + '%');
        fill.style.setProperty('--bar-delay', String(100 + idx * 75) + 'ms');
        barsContainer.appendChild(el('div', { className: 'lp-bar-col' }, [
          el('div', { className: 'lp-bar-track' }, [fill]),
          el('span', { className: 'lp-bar-label', text: item.label })
        ]));
      });
    }
    renderBars(defaultBars);

    const segSafe = svgEl('circle', {
      class: 'lp-donut-seg',
      cx: 50,
      cy: 50,
      r: DONUT_RADIUS,
      stroke: '#16a34a',
      'stroke-dasharray': '0 ' + DONUT_CIRCUMFERENCE.toFixed(2),
      'stroke-dashoffset': '0',
      transform: 'rotate(-90 50 50)'
    });
    const segWarn = svgEl('circle', {
      class: 'lp-donut-seg',
      cx: 50,
      cy: 50,
      r: DONUT_RADIUS,
      stroke: '#d97706',
      'stroke-dasharray': '0 ' + DONUT_CIRCUMFERENCE.toFixed(2),
      'stroke-dashoffset': '0',
      transform: 'rotate(-90 50 50)'
    });
    const segDanger = svgEl('circle', {
      class: 'lp-donut-seg',
      cx: 50,
      cy: 50,
      r: DONUT_RADIUS,
      stroke: '#dc2626',
      'stroke-dasharray': '0 ' + DONUT_CIRCUMFERENCE.toFixed(2),
      'stroke-dashoffset': '0',
      transform: 'rotate(-90 50 50)'
    });
    const donutTotalText = svgEl('text', {
      class: 'lp-donut-total',
      x: 50,
      y: 48,
      'text-anchor': 'middle'
    });
    donutTotalText.textContent = '...';
    const donutSubText = svgEl('text', {
      class: 'lp-donut-sub',
      x: 50,
      y: 61,
      'text-anchor': 'middle'
    });
    donutSubText.textContent = 'total unit';

    const donutSvg = svgEl('svg', {
      class: 'lp-donut-svg',
      viewBox: '0 0 100 100',
      role: 'img',
      'aria-label': 'Distribusi kesehatan stok'
    }, [
      svgEl('circle', { class: 'lp-donut-track', cx: 50, cy: 50, r: DONUT_RADIUS }),
      segSafe,
      segWarn,
      segDanger,
      donutTotalText,
      donutSubText
    ]);

    const legendSafeVal = el('span', { className: 'lp-legend-val', text: '...' });
    const legendWarnVal = el('span', { className: 'lp-legend-val', text: '...' });
    const legendDangerVal = el('span', { className: 'lp-legend-val', text: '...' });

    const fefoList = el('ul', { className: 'lp-fefo-list' }, [
      el('li', { className: 'lp-fefo-empty', text: 'Memuat antrean FEFO dari server...' })
    ]);

    const previewCard = el('div', {
      className: 'lp-preview',
      role: 'region',
      'aria-label': 'Pratinjau dashboard Expira',
      onClick: function (e) {
        if (e.target.closest('button')) return;
        state.onOpenApp('dashboard');
      }
    }, [
      el('div', { className: 'lp-preview-chrome' }, [
        el('div', { className: 'lp-chrome-dots', 'aria-hidden': 'true' }, [
          el('span', { className: 'lp-chrome-dot' }),
          el('span', { className: 'lp-chrome-dot' }),
          el('span', { className: 'lp-chrome-dot' })
        ]),
        el('span', { className: 'lp-chrome-url', text: 'expira / dashboard' }),
        el('span', { className: 'lp-chrome-pill', text: 'Oracle XE' })
      ]),
      el('div', { className: 'lp-preview-body' }, [
        el('div', { className: 'lp-preview-sidebar' }, [
          el('div', { className: 'lp-preview-brand' }, [
            el('span', { className: 'lp-preview-brand-dot', 'aria-hidden': 'true' }, [cubeLogoSvg(14)]),
            el('span', { text: 'expira.' })
          ]),
          el('div', { className: 'lp-preview-nav' }, sidebarItems.map(function (item) {
            return el('button', {
              type: 'button',
              className: item.active ? 'lp-preview-nav-item is-active' : 'lp-preview-nav-item',
              text: item.label,
              onClick: function (e) {
                e.stopPropagation();
                state.onOpenApp(item.view);
              }
            });
          }))
        ]),
        el('div', { className: 'lp-preview-main' }, [
          el('div', { className: 'lp-metric-grid' }, [
            el('div', { className: 'lp-metric-tile', 'data-tone': 'orange' }, [
              el('span', { className: 'lp-metric-label', text: 'Total produk' }),
              metricProdukVal,
              el('span', { className: 'lp-metric-sub', text: 'Produk aktif' })
            ]),
            el('div', { className: 'lp-metric-tile', 'data-tone': 'yellow' }, [
              el('span', { className: 'lp-metric-label', text: 'Total stok' }),
              metricStokVal,
              el('span', { className: 'lp-metric-sub', text: 'Unit tersedia' })
            ]),
            el('div', { className: 'lp-metric-tile', 'data-tone': 'warn' }, [
              el('span', { className: 'lp-metric-label', text: 'Mendekati kedaluwarsa' }),
              metricWarnVal,
              el('span', { className: 'lp-metric-sub', text: 'Batch perlu diprioritaskan' })
            ]),
            el('div', { className: 'lp-metric-tile', 'data-tone': 'danger' }, [
              el('span', { className: 'lp-metric-label', text: 'Sudah kedaluwarsa' }),
              metricExpVal,
              el('span', { className: 'lp-metric-sub', text: 'Perlu penarikan' })
            ])
          ]),
          el('div', { className: 'lp-widget-grid' }, [
            el('div', { className: 'lp-widget' }, [
              el('div', { className: 'lp-widget-head' }, [
                el('h3', { className: 'lp-widget-title', text: 'Aktivitas batch' }),
                el('span', { className: 'lp-widget-tag', text: 'Sisa unit' })
              ]),
              barsContainer
            ]),
            el('div', { className: 'lp-widget' }, [
              el('div', { className: 'lp-widget-head' }, [
                el('h3', { className: 'lp-widget-title', text: 'Kesehatan stok' }),
                el('span', { className: 'lp-widget-tag', text: 'Per kondisi' })
              ]),
              el('div', { className: 'lp-donut-wrap' }, [
                donutSvg,
                el('div', { className: 'lp-donut-legend' }, [
                  el('div', { className: 'lp-legend-row' }, [
                    el('span', { className: 'lp-legend-left' }, [
                      el('span', { className: 'lp-legend-dot', style: 'background:#16a34a' }),
                      el('span', { text: 'Aman' })
                    ]),
                    legendSafeVal
                  ]),
                  el('div', { className: 'lp-legend-row' }, [
                    el('span', { className: 'lp-legend-left' }, [
                      el('span', { className: 'lp-legend-dot', style: 'background:#d97706' }),
                      el('span', { text: 'Mendekati' })
                    ]),
                    legendWarnVal
                  ]),
                  el('div', { className: 'lp-legend-row' }, [
                    el('span', { className: 'lp-legend-left' }, [
                      el('span', { className: 'lp-legend-dot', style: 'background:#dc2626' }),
                      el('span', { text: 'Kedaluwarsa' })
                    ]),
                    legendDangerVal
                  ])
                ])
              ])
            ]),
            el('div', { className: 'lp-widget' }, [
              el('div', { className: 'lp-widget-head' }, [
                el('h3', { className: 'lp-widget-title', text: 'Prioritas FEFO' }),
                el('span', { className: 'lp-widget-tag', text: 'Terdekat' })
              ]),
              fefoList
            ])
          ])
        ])
      ]),
      el('div', { className: 'lp-preview-footer' }, [
        el('span', { className: 'lp-preview-hint', text: 'Data langsung tersinkron dari inventaris Oracle XE' }),
        el('button', {
          type: 'button',
          className: 'lp-preview-cta',
          onClick: function (e) {
            e.stopPropagation();
            state.onOpenApp('dashboard');
          }
        }, [
          el('span', { text: 'Jelajahi dashboard interaktif' }),
          iconSvg(['M5 12H19', 'M13 6L19 12L13 18'], 15)
        ])
      ])
    ]);

    state.refs = {
      metricProdukVal: metricProdukVal,
      metricStokVal: metricStokVal,
      metricWarnVal: metricWarnVal,
      metricExpVal: metricExpVal,
      renderBars: renderBars,
      segSafe: segSafe,
      segWarn: segWarn,
      segDanger: segDanger,
      donutTotalText: donutTotalText,
      legendSafeVal: legendSafeVal,
      legendWarnVal: legendWarnVal,
      legendDangerVal: legendDangerVal,
      fefoList: fefoList
    };

    return previewCard;
  }

  function buildHero() {
    const audiences = [
      { label: 'Toko retail', paths: ['M3 9L5 4H19L21 9', 'M4 9V20H20V9', 'M9 20V14H15V20'] },
      { label: 'Minimarket', paths: ['M4 6H20', 'M6 6L7 18H17L18 6', 'M9 10V14', 'M15 10V14'] },
      { label: 'Kantin', paths: ['M5 12H19', 'M6 12C6 8.5 8.7 6 12 6C15.3 6 18 8.5 18 12', 'M4 16H20'] },
      { label: 'UMKM', paths: ['M4 19V7L12 3L20 7V19', 'M9 19V12H15V19'] }
    ];

    return el('section', { id: 'lp-beranda', className: 'lp-hero' }, [
      el('div', { className: 'lp-container' }, [
        el('div', { className: 'lp-hero-panel' }, [
          el('div', { className: 'lp-eyebrow-pill lp-reveal', style: '--delay:0ms' }, [
            el('span', { className: 'lp-eyebrow-tag', text: 'FEFO' }),
            el('span', { text: 'Manajemen inventaris dan kedaluwarsa' })
          ]),
          el('h1', { className: 'lp-hero-title lp-reveal', style: '--delay:70ms' }, [
            el('span', { className: 'lp-hero-line', text: 'Kelola stok lebih cerdas,' }),
            el('span', { className: 'lp-hero-line' }, [
              'sebelum ',
              el('span', { className: 'lp-accent', text: 'kedaluwarsa.' })
            ])
          ]),
          el('p', {
            className: 'lp-hero-subtitle lp-reveal',
            style: '--delay:130ms',
            text: 'Catat stok per batch, pantau tanggal kedaluwarsa, dan prioritaskan penjualan dengan metode FEFO dalam satu platform.'
          }),
          el('div', { className: 'lp-hero-actions lp-reveal', style: '--delay:190ms' }, [
            el('button', {
              type: 'button',
              className: 'lp-btn lp-btn-primary',
              text: 'Mulai gunakan',
              onClick: function () {
                state.onOpenApp('dashboard');
              }
            }),
            el('button', {
              type: 'button',
              className: 'lp-btn lp-btn-ghost',
              text: 'Pelajari fitur',
              onClick: function () {
                smoothScrollTo('#lp-fitur');
              }
            })
          ]),
          el('p', { className: 'lp-status-note lp-reveal', style: '--delay:240ms' }, [
            el('span', { className: 'lp-status-dot', 'aria-hidden': 'true' }),
            el('span', { text: 'Terhubung langsung ke Oracle XE' })
          ])
        ]),
        buildPreviewCard(),
        el('div', { className: 'lp-audience lp-reveal', style: '--delay:120ms' }, [
          el('p', { className: 'lp-audience-label', text: 'Dirancang untuk' }),
          el('ul', { className: 'lp-audience-list' }, audiences.map(function (item) {
            return el('li', { className: 'lp-audience-item' }, [
              iconSvg(item.paths, 16),
              el('span', { text: item.label })
            ]);
          }))
        ])
      ])
    ]);
  }

  function buildFeaturesSection() {
    const features = [
      {
        title: 'Inventaris terpusat',
        desc: 'Kelola produk, kategori, pemasok, dan setiap batch persediaan.',
        paths: ['M4 7.5L12 3.5L20 7.5V16.5L12 20.5L4 16.5V7.5Z', 'M4 7.5L12 11.5L20 7.5', 'M12 11.5V20.5']
      },
      {
        title: 'Peringatan kedaluwarsa',
        desc: 'Ketahui batch yang mendekati tanggal kedaluwarsa sebelum terlambat.',
        paths: ['M12 4L21 19H3L12 4Z', 'M12 10V13.5', 'M12 16.5H12.01']
      },
      {
        title: 'Prioritas FEFO',
        desc: 'Jual produk dengan tanggal kedaluwarsa terdekat lebih dulu.',
        paths: ['M4 6H20', 'M4 12H15', 'M4 18H11', 'M17 15L20 18L17 21']
      },
      {
        title: 'Laporan yang jelas',
        desc: 'Pantau kondisi stok, risiko kedaluwarsa, dan unduh laporan CSV.',
        paths: ['M6 3H14L19 8V21H6V3Z', 'M9 12H16', 'M9 16H14']
      }
    ];

    return el('section', { id: 'lp-fitur', className: 'lp-section' }, [
      el('div', { className: 'lp-container' }, [
        el('div', { className: 'lp-section-head lp-reveal', style: '--delay:0ms' }, [
          el('span', { className: 'lp-section-eyebrow', text: 'FITUR UTAMA' }),
          el('h2', { className: 'lp-section-title', text: 'Kontrol stok. Kurangi pemborosan.' }),
          el('p', {
            className: 'lp-section-subtitle',
            text: 'Semua kebutuhan pemantauan stok per batch dalam satu tempat.'
          })
        ]),
        el('div', { className: 'lp-feature-grid' }, features.map(function (feat, idx) {
          return el('article', {
            className: 'lp-feature-card lp-reveal',
            style: '--delay:' + String(idx * 80) + 'ms'
          }, [
            el('span', { className: 'lp-feature-icon', 'aria-hidden': 'true' }, [iconSvg(feat.paths, 20)]),
            el('h3', { className: 'lp-feature-title', text: feat.title }),
            el('p', { className: 'lp-feature-desc', text: feat.desc })
          ]);
        }))
      ])
    ]);
  }

  function buildWorkflowSection() {
    const steps = [
      {
        num: '01',
        title: 'Catat barang masuk',
        desc: 'Masukkan informasi produk, jumlah, dan tanggal kedaluwarsa per batch.'
      },
      {
        num: '02',
        title: 'Pantau persediaan',
        desc: 'Lihat kondisi stok dan peringatan kedaluwarsa secara terpusat.'
      },
      {
        num: '03',
        title: 'Terapkan FEFO',
        desc: 'Prioritaskan batch yang paling dekat dengan tanggal kedaluwarsa.'
      }
    ];

    return el('section', { id: 'lp-cara-kerja', className: 'lp-section' }, [
      el('div', { className: 'lp-container' }, [
        el('div', { className: 'lp-section-head lp-reveal', style: '--delay:0ms' }, [
          el('span', { className: 'lp-section-eyebrow', text: 'CARA KERJA' }),
          el('h2', { className: 'lp-section-title', text: 'Tiga langkah, stok lebih terkendali.' })
        ]),
        el('div', { className: 'lp-steps-grid' }, steps.map(function (step, idx) {
          return el('article', {
            className: 'lp-step-card lp-reveal',
            style: '--delay:' + String(idx * 90) + 'ms'
          }, [
            el('span', { className: 'lp-step-num', text: step.num }),
            el('h3', { className: 'lp-step-title', text: step.title }),
            el('p', { className: 'lp-step-desc', text: step.desc })
          ]);
        })),
        el('div', { className: 'lp-steps-cta lp-reveal', style: '--delay:120ms' }, [
          el('button', {
            type: 'button',
            className: 'lp-btn lp-btn-primary',
            text: 'Buka dashboard',
            onClick: function () {
              state.onOpenApp('dashboard');
            }
          })
        ])
      ])
    ]);
  }

  function buildFooter() {
    return el('footer', { className: 'lp-footer' }, [
      el('div', { className: 'lp-container lp-footer-inner' }, [
        el('span', { className: 'lp-footer-brand', text: 'expira.' }),
        el('p', { className: 'lp-footer-copy', text: '\u00A9 2026 Expira, manajemen inventaris FEFO' }),
        el('button', {
          type: 'button',
          className: 'lp-top-btn',
          onClick: function () {
            smoothScrollTo('#lp-beranda');
          }
        }, [
          el('span', { text: 'Kembali ke atas' }),
          iconSvg(['M12 19V5', 'M6 11L12 5L18 11'], 14)
        ])
      ])
    ]);
  }

  function setupScrollReveal() {
    if (!state.container) return;
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }

    const targets = state.container.querySelectorAll('.lp-reveal, .lp-preview');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver !== 'function') {
      targets.forEach(function (node) {
        node.classList.add('is-visible');
      });
      return;
    }

    state.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          if (state.observer) state.observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.14,
      rootMargin: '0px 0px -40px 0px'
    });

    targets.forEach(function (node) {
      if (!node.classList.contains('is-visible')) {
        state.observer.observe(node);
      }
    });
  }

  function resetScrollReveal() {
    if (!state.container) return;
    const targets = state.container.querySelectorAll('.lp-reveal, .lp-preview');
    targets.forEach(function (node) {
      node.classList.remove('is-visible');
    });
    requestAnimationFrame(function () {
      setupScrollReveal();
    });
  }

  function hydrate(dashData) {
    if (!state.refs) return;
    const d = normalizeDashData(dashData);
    const r = state.refs;

    r.metricProdukVal.textContent = formatAngka(d.totalProduk);
    r.metricStokVal.textContent = formatAngka(d.totalUnit);
    r.metricWarnVal.textContent = formatAngka(d.mendekatiKedaluwarsa);
    r.metricExpVal.textContent = formatAngka(d.sudahKedaluwarsa);

    const totalKesehatan = d.unitAman + d.unitMendekati + d.unitKedaluwarsa;
    r.donutTotalText.textContent = formatAngka(d.totalUnit);
    r.legendSafeVal.textContent = formatAngka(d.unitAman);
    r.legendWarnVal.textContent = formatAngka(d.unitMendekati);
    r.legendDangerVal.textContent = formatAngka(d.unitKedaluwarsa);

    if (totalKesehatan > 0) {
      const safeLen = (d.unitAman / totalKesehatan) * DONUT_CIRCUMFERENCE;
      const warnLen = (d.unitMendekati / totalKesehatan) * DONUT_CIRCUMFERENCE;
      const dangerLen = (d.unitKedaluwarsa / totalKesehatan) * DONUT_CIRCUMFERENCE;

      r.segSafe.setAttribute('stroke-dasharray', safeLen.toFixed(2) + ' ' + DONUT_CIRCUMFERENCE.toFixed(2));
      r.segSafe.setAttribute('stroke-dashoffset', '0');

      r.segWarn.setAttribute('stroke-dasharray', warnLen.toFixed(2) + ' ' + DONUT_CIRCUMFERENCE.toFixed(2));
      r.segWarn.setAttribute('stroke-dashoffset', (-safeLen).toFixed(2));

      r.segDanger.setAttribute('stroke-dasharray', dangerLen.toFixed(2) + ' ' + DONUT_CIRCUMFERENCE.toFixed(2));
      r.segDanger.setAttribute('stroke-dashoffset', (-(safeLen + warnLen)).toFixed(2));
    }

    if (d.antreanFefo.length > 0) {
      const maxSisa = Math.max.apply(null, d.antreanFefo.map(function (item) { return item.jumlahSisa; }).concat([1]));
      const barData = d.antreanFefo.slice(0, 6).map(function (item, idx) {
        return {
          label: 'B' + (idx + 1),
          pct: Math.round(Math.sqrt(item.jumlahSisa / maxSisa) * 100),
          warn: item.statusKedaluwarsa !== 'aman'
        };
      });
      r.renderBars(barData);
    }

    clearNode(r.fefoList);
    const topThree = d.antreanFefo.slice(0, 3);
    if (topThree.length === 0) {
      r.fefoList.appendChild(el('li', { className: 'lp-fefo-empty', text: 'Belum ada batch aktif di antrean FEFO.' }));
    } else {
      topThree.forEach(function (item) {
        const badgeCls = item.statusKedaluwarsa === 'kedaluwarsa'
          ? 'lp-fefo-badge is-danger'
          : (item.statusKedaluwarsa === 'mendekati' ? 'lp-fefo-badge is-warn' : 'lp-fefo-badge');
        r.fefoList.appendChild(el('li', { className: 'lp-fefo-item' }, [
          el('div', { className: 'lp-fefo-meta' }, [
            el('span', { className: 'lp-fefo-name', text: item.namaProduk }),
            el('span', { className: 'lp-fefo-code', text: item.kodeBatch + ' | ' + formatAngka(item.jumlahSisa) + ' ' + item.satuan })
          ]),
          el('span', { className: badgeCls, text: formatSisaHari(item.sisaHari) })
        ]));
      });
    }
  }

  function syncThemeLabel(mode) {
    const btn = document.getElementById('lpThemeToggleBtn');
    if (btn) {
      btn.textContent = mode === 'dark' ? 'Gelap' : 'Terang';
      btn.setAttribute('aria-pressed', String(mode === 'dark'));
    }
  }

  function mount(container, options) {
    if (!container) return;
    const opts = resolveOptions(options);
    state.container = container;
    state.onOpenApp = opts.onOpenApp;
    state.onToggleTheme = opts.onToggleTheme;

    clearNode(container);
    container.appendChild(buildNav());
    container.appendChild(el('main', {}, [
      buildHero(),
      buildFeaturesSection(),
      buildWorkflowSection()
    ]));
    container.appendChild(buildFooter());
    syncThemeLabel(document.documentElement.getAttribute('data-theme') || 'light');
    setupScrollReveal();
  }

  window.ExpiraLanding = {
    mount: mount,
    hydrate: hydrate,
    resetScrollReveal: resetScrollReveal,
    scrollToSection: smoothScrollTo,
    syncThemeLabel: syncThemeLabel
  };
})();
