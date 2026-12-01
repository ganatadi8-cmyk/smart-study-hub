let app;
let startupError;

try {
  app = require('../backend/server');
} catch (error) {
  startupError = error;
}

function restoreApiUrl(req) {
  if (!req.url || !req.url.includes('__api_path=')) return;
  const parsed = new URL(req.url, 'http://localhost');
  const apiPath = parsed.searchParams.get('__api_path');
  if (apiPath === null) return;
  parsed.searchParams.delete('__api_path');
  const qs = parsed.searchParams.toString();
  const normalizedPath = apiPath.replace(/^\/+/, '');
  req.url = `/api${normalizedPath ? `/${normalizedPath}` : ''}${qs ? `?${qs}` : ''}`;
}

module.exports = (req, res) => {
  restoreApiUrl(req);
  if (startupError) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'API is not configured on this deployment.',
        details: startupError.message,
      })
    );
    return;
  }
  return app(req, res);
};
