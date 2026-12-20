/**
 * Klien HTTP internal ke API PHP (/api/*).
 * Tidak ada API key OmniRoute di kode browser.
 */
async function request(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = { Accept: 'application/json' };
  const init = {
    method,
    credentials: 'same-origin',
    headers,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const res = await fetch(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = { status: 'error', error: `Server mengembalikan respons non-JSON (HTTP ${res.status}).` };
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Permintaan gagal (HTTP ${res.status}).`);
    err.status = res.status;
    err.fields = data?.fields || null;
    err.fallbackManual = Boolean(data?.fallback_manual);
    throw err;
  }

  return data;
}

export const api = {
  // Autentikasi petugas
  me: () => request('api/auth/me'),
  login: (username, password) =>
    request('api/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('api/auth/logout', { method: 'POST' }),

  // Pasien hewan & riwayat
  listHewan: (q = '') => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request(`api/hewan${qs}`);
  },
  createHewan: (payload) =>
    request('api/hewan', { method: 'POST', body: payload }),
  getHewanDetail: (id) => request(`api/hewan/${id}`),

  // AI OmniRoute (ringkas keluhan & usul urgensi)
  ringkasKeluhanAi: (payload) =>
    request('api/ai/ringkas', { method: 'POST', body: payload }),

  // Antrean & kunjungan
  listAntrean: () => request('api/antrean'),
  createKunjungan: (payload) =>
    request('api/kunjungan', { method: 'POST', body: payload }),
  updateStatusKunjungan: (id, status) =>
    request(`api/kunjungan/${id}/status`, { method: 'PATCH', body: { status } }),
};

export function formatWaktu(mysqlDatetime) {
  if (!mysqlDatetime) return '-';
  const iso = mysqlDatetime.replace(' ', 'T');
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return mysqlDatetime;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

export function formatJam(mysqlDatetime) {
  if (!mysqlDatetime) return '-';
  const iso = mysqlDatetime.replace(' ', 'T');
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return mysqlDatetime;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}
