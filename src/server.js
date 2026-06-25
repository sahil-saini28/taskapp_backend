require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');
const createApp = require('./app');
const logger = require('./utils/logger');

const PORT = parseInt(process.env.PORT, 10) || 3001;

// Create HTTP server first so Socket.IO can attach to it
const httpServer = http.createServer();

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// Build Express app (needs io for req.io injection)
const app = createApp(io);
httpServer.on('request', app);

// Socket.IO connection handling
io.on('connection', (socket) => {
  logger.info('WebSocket client connected', { id: socket.id });

  socket.on('disconnect', () => {
    logger.info('WebSocket client disconnected', { id: socket.id });
  });
});

httpServer.listen(PORT, () => {
  logger.info(`TaskFlow API running on port ${PORT}`, { env: process.env.NODE_ENV });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received — shutting down gracefully');
  httpServer.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});
