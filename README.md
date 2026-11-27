# bLINK — Real-Time Video Conferencing Platform

bLINK is a full-stack real-time video communication platform built with React, Material UI, Node.js, Express, Socket.io, WebRTC, and MongoDB.

## Features

- **Authentication**: Single-component sign-in and sign-up (`authentication.jsx`) with bcrypt password hashing, JWT tokens, and protected routes.
- **Dashboard & Meeting History**: Create instant meetings, join by code or invite link, search/filter past meetings, and view duration and chat logs.
- **Real-Time WebRTC Video & Audio**: Peer-to-peer mesh video/audio with pre-join device setup, live device switching, mute/unmute, camera toggle, speaking indicator, and graceful permission-denied fallbacks.
- **Screen Sharing**: One-click screen sharing with automatic track replacement and cleanup.
- **Persistent Room Chat**: Authenticated Socket.io messaging with typing indicators, unread badges, and MongoDB persistence.
- **Waiting Room**: Host-controlled admission queue for approved meeting entry.
- **Profile & Preferences**: Manage display name, preferred camera/microphone, and default room preferences.

## Architecture

```mermaid
flowchart LR
  Client[React + MUI + WebRTC Client] -->|REST API / JWT| API[Express API Server]
  Client <-->|Authenticated Socket.io| Signaling[Socket.io Signaling & Chat]
  Client <-->|P2P Media + STUN/TURN| Peer[Remote WebRTC Peers]
  API --> DB[(MongoDB / Mongoose)]
  Signaling --> DB
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed component and signaling flow documentation.

## Tech Stack

- **Frontend**: React 19, Vite, Material UI, React Router, Axios, Socket.io Client
- **Backend**: Node.js, Express, Socket.io, Helmet, Express Rate Limit, bcrypt, JSON Web Tokens
- **Database**: MongoDB with Mongoose (includes local in-memory fallback for development)

## Local Development Setup

### Prerequisites
- Node.js 20+
- MongoDB (local instance or MongoDB Atlas URI)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI and JWT_SECRET
npm install
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and connects to the backend on `http://localhost:5000`.

## Environment Variables

### Backend (`backend/.env.example`)
- `PORT`: Server port (default `5000`)
- `NODE_ENV`: `development` or `production`
- `MONGODB_URI`: MongoDB / MongoDB Atlas connection string
- `JWT_SECRET`: Secret key for signing JWT tokens (required in production)
- `CORS_ORIGIN`: Comma-separated allowed frontend origins

### Frontend (`frontend/.env.example`)
- `VITE_API_URL`: Backend REST API base URL (e.g. `https://your-backend.onrender.com/api`)
- `VITE_SOCKET_URL`: Backend Socket.io server URL (e.g. `https://your-backend.onrender.com`)
- `VITE_STUN_URLS`: Comma-separated STUN server URLs
- `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`: Optional TURN server credentials for restrictive NAT traversal

## Testing

### Backend Integration Tests
```bash
cd backend
npm test
```

### Frontend Build & Lint
```bash
cd frontend
npm run build
npm run lint
```

## Production Deployment (Render + MongoDB Atlas)

1. **MongoDB Atlas**: Create a cluster, configure network access, and copy your `MONGODB_URI`.
2. **Backend (Render Web Service)**:
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/health`
   - Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGIN` (your frontend Render URL).
3. **Frontend (Render Static Site)**:
   - Root directory: `frontend`
   - Build command: `npm install && npm run build`
   - Publish directory: `dist`
   - SPA fallback is configured via `frontend/public/_redirects` and `render.yaml`.
   - Set `VITE_API_URL`, `VITE_SOCKET_URL`, and `VITE_STUN_URLS` / TURN variables.
4. **Post-Deployment Verification**:
   - Verify `GET /health` returns `{ "status": "ok", "database": "connected" }`.
   - Register, log in, create a meeting, and test video/audio/chat across two browser sessions.

## Known Limitations

- WebRTC uses a peer-to-peer mesh topology, which is suited for small-to-medium group calls (2–6 participants) rather than large webinars (which would require an SFU).
- Restrictive corporate/symmetric NATs require a configured TURN server (`VITE_TURN_URL`) for reliable media relay.
