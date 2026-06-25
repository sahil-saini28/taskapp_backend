const express = require('express');
const cors = require('cors');

const loggingMiddleware = require('./middleware/logging');
const rateLimiter = require('./middleware/rateLimiter');
const { attachSocket, errorHandler, notFound } = require('./middleware/errorHandler');
const taskRoutes = require('./routes/taskRoutes');

function createApp(io) {
  const app = express();

  // Core middleware
  app.use(cors({ origin: '*' }));
  app.use(express.json());
  app.use(loggingMiddleware);
  app.use(rateLimiter);

  // Make socket.io available in controllers via req.io
  app.use(attachSocket(io));

  // Routes
  app.use('/api/tasks', taskRoutes);

  // Health check
  app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

  // 404 + error handler (order matters)
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
