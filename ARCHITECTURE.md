# Architecture Overview

## Directory Structure

- `frontend/`: React + Vite SPA using Material UI.
  - `src/pages/authentication.jsx`: Combined Sign In / Sign Up component and state management.
  - `src/pages/Dashboard.jsx`: Meeting creation, join-by-code/link, and searchable meeting history.
  - `src/pages/VideoMeet.jsx`: Pre-join device setup, WebRTC mesh peer connections, screen sharing, waiting room, and persistent chat.
  - `src/pages/Profile.jsx`: Profile editing, meeting statistics, and persisted user preferences.
  - `src/contexts/AuthContext.jsx`: Auth state, JWT persistence, and theme management.
  - `src/services/api.js`: Axios instance with JWT interceptor and environment-based URL resolution.
- `backend/`: Node.js + Express + Socket.io server.
  - `server.js`: Express app, Helmet security headers, CORS, health check, and graceful shutdown.
  - `config/db.js`: MongoDB connection with in-memory fallback (`models/memoryDb.js`) when MongoDB is unavailable.
  - `models/`: `User`, `Meeting`, and `Message` Mongoose schemas with indexes.
  - `controllers/` & `routes/`: REST endpoints for users and meetings with input validation and rate limiting.
  - `middlewares/`: JWT verification (`auth.js`) and NoSQL injection sanitization + centralized error handling (`errorHandler.js`).
  - `socket/socketHandler.js`: JWT-authenticated Socket.io signaling, room management, waiting room, and chat persistence.

## Real-Time Signaling & Media Flow

1. Client authenticates via `/api/users/login` or `/api/users/register` and receives a JWT.
2. Client creates or joins a meeting via `/api/meetings` or `/api/meetings/:roomId/join`.
3. Client connects to Socket.io with `{ auth: { token } }`.
4. Server verifies the JWT in `io.use(...)` and attaches `socket.user`.
5. Client emits `join-room`; server sends `all-peers` to the new peer and `peer-joined` to existing peers.
6. New peer creates `RTCPeerConnection` instances for each existing peer, adds local tracks, and exchanges SDP `offer`/`answer` and `ice-candidate` events via Socket.io.
7. When the last participant leaves, `handleRoomCleanup` records the elapsed meeting duration and marks the meeting `ended` in MongoDB.
