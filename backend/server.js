import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import userRoutes from './routes/userRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import socketHandler from './socket/socketHandler.js';
import { notFound, errorHandler, sanitizeNoSql } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Build allowed CORS origins from env (supports comma-separated list)
const getAllowedOrigins = () => {
  const configured = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '';
  const origins = configured
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV !== 'production') {
    origins.push('http://localhost:5173', 'http://127.0.0.1:5173');
  }
  return origins;
};

const corsOriginValidator = (origin, callback) => {
  const allowed = getAllowedOrigins();
  // Allow requests with no origin (mobile apps, curl, server-to-server) or when no origin restriction is set in dev
  if (!origin || allowed.length === 0 || allowed.includes(origin)) {
    callback(null, true);
  } else {
    callback(new Error('Not allowed by CORS'));
  }
};

const io = new Server(server, {
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Security & parsing middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: corsOriginValidator, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(sanitizeNoSql);

// Global DB connection state
global.dbConnected = false;

if (process.env.NODE_ENV !== 'test') {
  connectDB();
}

// API Routes
app.use('/api/users', userRoutes);
app.use('/api/meetings', meetingRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    database: global.dbConnected ? 'connected' : 'fallback_memory_mode',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

app.get('/', (req, res) => {
  res.json({ name: 'bLINK Video Conferencing API', status: 'running' });
});

// Error handling
app.use(notFound);
app.use(errorHandler);

// Bind Socket.io events
socketHandler(io);

// Start server when not imported by tests
const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`bLINK Backend Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`${signal} received. Closing bLINK server gracefully...`);
  io.close();
  server.close(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export { app, server, io };
