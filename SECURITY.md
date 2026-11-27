# Security Policy & Practices

## Implemented Protections

- **Password Hashing**: Passwords are hashed with `bcrypt` (10 salt rounds) before storage and are never returned in API responses.
- **JWT Authentication**: Protected REST endpoints and Socket.io connections require a valid signed JWT. In production, `JWT_SECRET` must be provided via environment variables.
- **Rate Limiting**: Authentication endpoints (`/api/users/login` and `/api/users/register`) are rate-limited to mitigate brute-force attempts.
- **Input Validation & NoSQL Injection Protection**: Request payloads are validated for types and lengths, regex search inputs are escaped, and keys starting with `$` or containing `.` are rejected.
- **Access Control**:
  - Only the meeting creator can delete a meeting record or end a meeting.
  - Only the meeting creator can view or act on waiting room admission requests.
  - Chat history is only returned to authenticated participants/creators of the meeting.
  - WebRTC signaling events verify room membership before relaying.
- **HTTP Security Headers & CORS**: `helmet` is enabled and CORS origins are restricted via `CORS_ORIGIN` / `FRONTEND_URL`.

## Reporting a Vulnerability

If you discover a security issue, please avoid opening a public issue with exploit details. Contact the repository maintainer directly with reproduction steps.
