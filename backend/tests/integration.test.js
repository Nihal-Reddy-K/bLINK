import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as createSocketClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_integration_suite';

const { server } = await import('../server.js');
const { MemoryUser, MemoryMeeting, MemoryMessage } = await import('../models/memoryDb.js');

let baseUrl = '';
let hostToken = '';
let guestToken = '';
const roomId = 'test-room-101';

before(async () => {
  MemoryUser.clear();
  MemoryMeeting.clear();
  MemoryMessage.clear();

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const request = async (path, options = {}) => {
  const { headers = {}, ...restOptions } = options;
  const res = await fetch(`${baseUrl}${path}`, {
    ...restOptions,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  const data = await res.json();
  return { status: res.status, data };
};

test('Health check endpoint returns ok', async () => {
  const { status, data } = await request('/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
  assert.ok(data.timestamp);
});

test('Auth: register, duplicate rejection, NoSQL injection rejection, login, and protected routes', async () => {
  // Register host
  const regHost = await request('/api/users/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Alice Host', username: 'alice_host', password: 'password123' })
  });
  assert.equal(regHost.status, 201);
  assert.equal(regHost.data.success, true);
  assert.ok(regHost.data.token);
  assert.equal(regHost.data.password, undefined);
  hostToken = regHost.data.token;

  // Duplicate username rejected with 409
  const dup = await request('/api/users/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Alice Two', username: 'alice_host', password: 'password123' })
  });
  assert.equal(dup.status, 409);

  // NoSQL injection rejected with 400
  const nosql = await request('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ username: { $ne: '' }, password: 'password123' })
  });
  assert.equal(nosql.status, 400);

  // Register guest
  const regGuest = await request('/api/users/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Bob Guest', username: 'bob_guest', password: 'password123' })
  });
  assert.equal(regGuest.status, 201);
  guestToken = regGuest.data.token;

  // Wrong password rejected with 401
  const badLogin = await request('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'alice_host', password: 'wrongpassword' })
  });
  assert.equal(badLogin.status, 401);

  // Valid login
  const goodLogin = await request('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'alice_host', password: 'password123' })
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.data.token);
  hostToken = goodLogin.data.token;

  // Protected route without token -> 401
  const unauth = await request('/api/users/profile');
  assert.equal(unauth.status, 401);

  // Protected route with token -> 200 & profile update
  const profile = await request('/api/users/profile', {
    headers: { Authorization: `Bearer ${hostToken}` }
  });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.user.username, 'alice_host');

  const updated = await request('/api/users/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: JSON.stringify({
      name: 'Alice Updated',
      preferences: { defaultCameraOn: false, waitingRoomEnabled: false }
    })
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.user.name, 'Alice Updated');
  assert.equal(updated.data.user.preferences.defaultCameraOn, false);
});

test('Meetings: create, join, history, authorization on delete', async () => {
  // Create meeting
  const createRes = await request('/api/meetings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: JSON.stringify({ roomId, title: 'Architecture Review' })
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.data.meeting.roomId, roomId);

  // Non-existent meeting -> 404
  const missingRes = await request('/api/meetings/nonexistent-room-999/join', {
    method: 'POST',
    headers: { Authorization: `Bearer ${guestToken}` }
  });
  assert.equal(missingRes.status, 404);

  // Guest joins valid meeting
  const joinRes = await request(`/api/meetings/${roomId}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${guestToken}` }
  });
  assert.equal(joinRes.status, 200);
  assert.ok(joinRes.data.meeting.participants.includes('bob_guest'));

  // Non-creator cannot delete meeting -> 403
  const forbiddenDel = await request(`/api/meetings/${roomId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${guestToken}` }
  });
  assert.equal(forbiddenDel.status, 403);

  // History includes meeting
  const histRes = await request('/api/meetings/history?search=Architecture', {
    headers: { Authorization: `Bearer ${hostToken}` }
  });
  assert.equal(histRes.status, 200);
  assert.equal(histRes.data.history.length, 1);
});

test('Socket.io: rejects unauthenticated connections and relays signaling & persistent chat', async () => {
  // Unauthenticated socket should fail
  await assert.rejects(
    () =>
      new Promise((resolve, reject) => {
        const badSocket = createSocketClient(baseUrl, { transports: ['websocket'] });
        badSocket.on('connect', () => {
          badSocket.close();
          resolve();
        });
        badSocket.on('connect_error', (err) => {
          badSocket.close();
          reject(err);
        });
      })
  );

  // Connect authenticated host & guest
  const hostSocket = createSocketClient(baseUrl, {
    auth: { token: hostToken },
    transports: ['websocket']
  });
  const guestSocket = createSocketClient(baseUrl, {
    auth: { token: guestToken },
    transports: ['websocket']
  });

  await Promise.all([
    new Promise((res) => hostSocket.on('connect', res)),
    new Promise((res) => guestSocket.on('connect', res))
  ]);

  // Host joins room
  const hostAllPeers = new Promise((res) => hostSocket.once('all-peers', res));
  hostSocket.emit('join-room', { roomId });
  const initialPeers = await hostAllPeers;
  assert.equal(initialPeers.length, 0);

  // Guest joins room -> host gets peer-joined, guest gets all-peers
  const peerJoinedPromise = new Promise((res) => hostSocket.once('peer-joined', res));
  const guestAllPeersPromise = new Promise((res) => guestSocket.once('all-peers', res));
  guestSocket.emit('join-room', { roomId });

  const [joinedPeer, guestPeers] = await Promise.all([peerJoinedPromise, guestAllPeersPromise]);
  assert.equal(joinedPeer.username, 'bob_guest');
  assert.equal(guestPeers.length, 1);
  assert.equal(guestPeers[0].username, 'alice_host');

  // WebRTC signaling relay (offer)
  const offerReceived = new Promise((res) => hostSocket.once('receive-offer', res));
  guestSocket.emit('send-offer', {
    roomId,
    targetSocketId: hostSocket.id,
    offer: { type: 'offer', sdp: 'v=0-mock-sdp' }
  });
  const relayedOffer = await offerReceived;
  assert.equal(relayedOffer.senderSocketId, guestSocket.id);
  assert.equal(relayedOffer.offer.sdp, 'v=0-mock-sdp');

  // Chat message persistence
  const chatReceived = new Promise((res) => guestSocket.once('receive-chat-message', res));
  hostSocket.emit('send-chat-message', { roomId, text: 'Hello from integration test!' });
  const chatMsg = await chatReceived;
  assert.equal(chatMsg.text, 'Hello from integration test!');
  assert.equal(chatMsg.sender, 'alice_host');

  // Verify chat persisted in REST API
  const details = await request(`/api/meetings/${roomId}`, {
    headers: { Authorization: `Bearer ${guestToken}` }
  });
  assert.equal(details.status, 200);
  assert.equal(details.data.messages.length, 1);
  assert.equal(details.data.messages[0].text, 'Hello from integration test!');

  // Clean up sockets
  hostSocket.emit('leave-room', { roomId });
  guestSocket.emit('leave-room', { roomId });
  hostSocket.close();
  guestSocket.close();
});
