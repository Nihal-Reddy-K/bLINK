import Meeting from '../models/Meeting.js';
import Message from '../models/Message.js';
import { verifyTokenAndFetchUser } from '../middlewares/auth.js';

// In-memory store for active meeting rooms
const activeRooms = {};

const ALLOWED_MEDIA_TYPES = new Set(['audio', 'video', 'screenShare', 'handRaised']);

export default function socketHandler(io) {
  // Authenticate every Socket.io connection using JWT
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      const token = socket.handshake.auth?.token || bearerToken;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const user = await verifyTokenAndFetchUser(token);
      if (!user) {
        return next(new Error('Invalid or expired token'));
      }

      socket.user = {
        _id: String(user._id),
        username: user.username,
        name: user.name,
        avatar: user.avatar || 'avatar1'
      };
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const { username, name, avatar } = socket.user;

    // User joins a room
    socket.on('join-room', async ({ roomId } = {}) => {
      if (typeof roomId !== 'string' || !roomId.trim()) {
        socket.emit('room-error', { message: 'Invalid room ID' });
        return;
      }

      const cleanRoomId = roomId.trim().toLowerCase();

      // Lookup meeting in DB
      let meeting = null;
      try {
        meeting = await Meeting.findOne({ roomId: cleanRoomId });
      } catch (err) {
        console.error('Error fetching meeting for socket room:', err.message);
      }

      if (!meeting) {
        socket.emit('room-error', { message: 'Meeting room not found' });
        return;
      }

      if (!activeRooms[cleanRoomId]) {
        activeRooms[cleanRoomId] = {
          creatorUsername: meeting.creator,
          startTime: Date.now(),
          participants: {},
          waitingList: {}
        };
      }

      const room = activeRooms[cleanRoomId];

      // Prevent duplicate participant entries if the same user refreshes/reconnects
      for (const existingSocketId of Object.keys(room.participants)) {
        if (
          room.participants[existingSocketId].username === username &&
          existingSocketId !== socket.id
        ) {
          delete room.participants[existingSocketId];
          socket.to(cleanRoomId).emit('peer-left', {
            socketId: existingSocketId,
            username,
            name
          });
        }
      }

      socket.join(cleanRoomId);

      // Add authenticated user to participants list
      room.participants[socket.id] = {
        socketId: socket.id,
        username,
        name,
        avatar,
        audio: true,
        video: true,
        screenShare: false,
        handRaised: false,
        networkQuality: 'excellent',
        joinedAt: Date.now()
      };

      const participantList = Object.values(room.participants);

      // Persist participant in Meeting record (both MongoDB and memoryDb)
      try {
        if (!meeting.participants.includes(username)) {
          await Meeting.updateOne(
            { roomId: cleanRoomId },
            {
              $set: {
                participants: [...meeting.participants, username],
                status: 'active'
              }
            }
          );
        } else if (meeting.status === 'ended') {
          await Meeting.updateOne({ roomId: cleanRoomId }, { $set: { status: 'active' } });
        }
      } catch (err) {
        console.error('Error updating meeting participants in DB:', err.message);
      }

      // 1. Tell the joining user who else is in the room
      const otherPeers = participantList.filter((p) => p.socketId !== socket.id);
      socket.emit('all-peers', otherPeers);

      // 2. Broadcast to other users in the room that this user joined
      socket.to(cleanRoomId).emit('peer-joined', room.participants[socket.id]);

      // 3. Update room participant count
      io.to(cleanRoomId).emit('room-info', {
        roomId: cleanRoomId,
        participantCount: participantList.length,
        participants: participantList
      });
    });

    // WebRTC Signaling: SDP Offer
    socket.on('send-offer', ({ roomId, targetSocketId, offer } = {}) => {
      if (!targetSocketId || !offer) return;
      if (roomId && activeRooms[roomId]) {
        const room = activeRooms[roomId];
        if (!room.participants[socket.id] || !room.participants[targetSocketId]) return;
      }
      io.to(targetSocketId).emit('receive-offer', {
        senderSocketId: socket.id,
        offer
      });
    });

    // WebRTC Signaling: SDP Answer
    socket.on('send-answer', ({ roomId, targetSocketId, answer } = {}) => {
      if (!targetSocketId || !answer) return;
      if (roomId && activeRooms[roomId]) {
        const room = activeRooms[roomId];
        if (!room.participants[socket.id] || !room.participants[targetSocketId]) return;
      }
      io.to(targetSocketId).emit('receive-answer', {
        senderSocketId: socket.id,
        answer
      });
    });

    // WebRTC Signaling: ICE Candidate
    socket.on('send-ice-candidate', ({ roomId, targetSocketId, candidate } = {}) => {
      if (!targetSocketId || !candidate) return;
      if (roomId && activeRooms[roomId]) {
        const room = activeRooms[roomId];
        if (!room.participants[socket.id] || !room.participants[targetSocketId]) return;
      }
      io.to(targetSocketId).emit('receive-ice-candidate', {
        senderSocketId: socket.id,
        candidate
      });
    });

    // Media and status toggles
    socket.on('toggle-media', ({ roomId, type, status } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      if (!ALLOWED_MEDIA_TYPES.has(type) || typeof status !== 'boolean') return;

      const room = activeRooms[cleanRoomId];
      if (room && room.participants[socket.id]) {
        room.participants[socket.id][type] = status;

        socket.to(cleanRoomId).emit('peer-media-toggled', {
          socketId: socket.id,
          type,
          status
        });

        io.to(cleanRoomId).emit('room-info', {
          roomId: cleanRoomId,
          participantCount: Object.keys(room.participants).length,
          participants: Object.values(room.participants)
        });
      }
    });

    // Network quality update
    socket.on('update-network-quality', ({ roomId, quality } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (room && room.participants[socket.id] && typeof quality === 'string') {
        room.participants[socket.id].networkQuality = quality;
        socket.to(cleanRoomId).emit('peer-network-updated', {
          socketId: socket.id,
          quality
        });
      }
    });

    // Active Speaker update
    socket.on('active-speaker', ({ roomId, isSpeaking } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (room && room.participants[socket.id]) {
        socket.to(cleanRoomId).emit('peer-speaking', {
          socketId: socket.id,
          isSpeaking: Boolean(isSpeaking)
        });
      }
    });

    // Send emoji reaction
    socket.on('send-reaction', ({ roomId, emoji } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (room && room.participants[socket.id] && typeof emoji === 'string' && emoji.length <= 8) {
        io.to(cleanRoomId).emit('receive-reaction', {
          socketId: socket.id,
          senderName: name,
          emoji
        });
      }
    });

    // Real-time Chat message
    socket.on('send-chat-message', async ({ roomId, text } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (!room || !room.participants[socket.id]) return;

      if (typeof text !== 'string') return;
      const cleanText = text.trim();
      if (!cleanText || cleanText.length > 2000) return;

      try {
        const message = await Message.create({
          roomId: cleanRoomId,
          sender: username,
          senderName: name,
          text: cleanText,
          timestamp: new Date()
        });

        io.to(cleanRoomId).emit('receive-chat-message', {
          _id: message._id,
          roomId: cleanRoomId,
          sender: username,
          senderName: name,
          text: message.text,
          timestamp: message.timestamp
        });
      } catch (err) {
        console.error('Error saving chat message:', err.message);
        socket.emit('chat-error', { message: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('typing', ({ roomId, isTyping } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (room && room.participants[socket.id]) {
        socket.to(cleanRoomId).emit('peer-typing', {
          socketId: socket.id,
          username,
          name,
          isTyping: Boolean(isTyping)
        });
      }
    });

    // --- WAITING ROOM LOGIC ---

    socket.on('join-waiting-room', async ({ roomId } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      if (!cleanRoomId) return;

      let meeting = null;
      try {
        meeting = await Meeting.findOne({ roomId: cleanRoomId });
      } catch (err) {
        console.error('Error checking meeting for waiting room:', err.message);
      }

      if (!meeting) {
        socket.emit('room-error', { message: 'Meeting room not found' });
        return;
      }

      socket.join(`${cleanRoomId}-waiting`);

      if (!activeRooms[cleanRoomId]) {
        activeRooms[cleanRoomId] = {
          creatorUsername: meeting.creator,
          startTime: Date.now(),
          participants: {},
          waitingList: {}
        };
      }

      activeRooms[cleanRoomId].waitingList[socket.id] = {
        socketId: socket.id,
        username,
        name,
        avatar
      };

      io.to(cleanRoomId).emit('waiting-room-update', {
        waitingList: Object.values(activeRooms[cleanRoomId].waitingList)
      });

      socket.emit('waiting-room-status', { status: 'waiting' });
    });

    // Creator fetches waiting list
    socket.on('get-waiting-list', ({ roomId } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (room && room.creatorUsername === username) {
        socket.emit('waiting-room-update', {
          waitingList: Object.values(room.waitingList)
        });
      }
    });

    // Action on waiting user (host only)
    socket.on('waiting-room-action', ({ roomId, targetSocketId, action } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      const room = activeRooms[cleanRoomId];
      if (!room || room.creatorUsername !== username) return;

      if (room.waitingList[targetSocketId]) {
        delete room.waitingList[targetSocketId];

        io.to(cleanRoomId).emit('waiting-room-update', {
          waitingList: Object.values(room.waitingList)
        });

        if (action === 'approve') {
          io.to(targetSocketId).emit('waiting-room-status', { status: 'approved' });
        } else {
          io.to(targetSocketId).emit('waiting-room-status', { status: 'denied' });
        }
      }
    });

    // Leaving the room manually
    socket.on('leave-room', ({ roomId } = {}) => {
      const cleanRoomId = typeof roomId === 'string' ? roomId.trim().toLowerCase() : '';
      if (!cleanRoomId) return;
      handleRoomCleanup(socket, cleanRoomId, io);
      socket.leave(cleanRoomId);
    });

    // Disconnection
    socket.on('disconnect', () => {
      for (const roomId of Object.keys(activeRooms)) {
        if (activeRooms[roomId].participants[socket.id]) {
          handleRoomCleanup(socket, roomId, io);
        }
        if (activeRooms[roomId]?.waitingList[socket.id]) {
          delete activeRooms[roomId].waitingList[socket.id];
          io.to(roomId).emit('waiting-room-update', {
            waitingList: Object.values(activeRooms[roomId].waitingList)
          });
        }
      }
    });
  });
}

async function handleRoomCleanup(socket, roomId, io) {
  const room = activeRooms[roomId];
  if (!room) return;

  const participant = room.participants[socket.id];
  if (!participant) return;

  delete room.participants[socket.id];

  socket.to(roomId).emit('peer-left', {
    socketId: socket.id,
    username: participant.username,
    name: participant.name
  });

  const remainingParticipants = Object.values(room.participants);

  io.to(roomId).emit('room-info', {
    roomId,
    participantCount: remainingParticipants.length,
    participants: remainingParticipants
  });

  if (remainingParticipants.length === 0) {
    const elapsedSeconds = Math.max(1, Math.floor((Date.now() - room.startTime) / 1000));
    try {
      const existing = await Meeting.findOne({ roomId });
      const totalDuration = (existing?.duration || 0) + elapsedSeconds;
      await Meeting.updateOne(
        { roomId },
        {
          $set: {
            duration: totalDuration,
            status: 'ended',
            endedAt: new Date()
          }
        }
      );
    } catch (err) {
      console.error('Error updating meeting duration:', err.message);
    }

    delete activeRooms[roomId];
  }
}
