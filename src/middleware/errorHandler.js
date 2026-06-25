const logger = require('../utils/logger');

// Attach socket.io instance to every request
function attachSocket(io) {
  return (req, _res, next) => {
    req.io = io;
    next();
  };
}

// Centralized error handler — must have 4 params for Express to treat as error middleware
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';

  logger.error(`${status} ${message}`, {
    method: req.method,
    url: req.originalUrl,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
  });

  res.status(status).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
}

// 404 for unmatched routes
function notFound(req, res) {
  res.status(404).json({ success: false, error: `Route ${req.originalUrl} not found` });
}

module.exports = { attachSocket, errorHandler, notFound };
