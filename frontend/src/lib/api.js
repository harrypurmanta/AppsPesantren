const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('sim_santri_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('sim_santri_token', token);
  } else {
    localStorage.removeItem('sim_santri_token');
  }
}

export async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    Accept: 'application/json',
    ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    body:
      options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401) {
      setToken(null);
    }
    let msg = data?.message || `Terjadi kesalahan (${response.status})`;
    if (data?.errors) {
      const firstErr = Object.values(data.errors).flat()[0];
      if (firstErr) msg = firstErr;
    }
    const err = new Error(msg);
    err.status = response.status;
    err.errors = data?.errors || null;
    throw err;
  }

  return data;
}

export async function apiDownload(endpoint, fallbackFilename = 'dokumen-sim-santri') {
  const token = getToken();
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'GET',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    let msg = `Gagal mengunduh berkas (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.message) msg = errJson.message;
    } catch {
      // ignore non-json
    }
    throw new Error(msg);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
