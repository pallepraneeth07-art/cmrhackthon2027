const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1');

export function getStoredToken() {
  return localStorage.getItem('greenmind_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('greenmind_token', token);
  } else {
    localStorage.removeItem('greenmind_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error('Cannot reach GREENMIND AI backend server. Ensure FastAPI is running on ' + API_BASE_URL);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const msg = typeof data === 'object' && data?.detail ? data.detail : `Request failed (${response.status})`;
    throw new Error(msg);
  }

  return data;
}

export async function downloadCsvReport(reportType, mode) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}/reports/export/csv?report_type=${reportType}&mode=${mode}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Failed to export CSV report.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `greenmind_${reportType}_${mode}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
