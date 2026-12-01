let app;
let startupError;

try {
  app = require('../backend/server');
} catch (error) {
  startupError = error;
}

module.exports = (req, res) => {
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
