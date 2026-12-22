function normalizeBaseUrl(value, fallback = '') {
  const raw = (value || '').trim() || fallback;
  if (!raw) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withScheme.replace(/\/+$/, '');
}

module.exports = { normalizeBaseUrl };
