import Meeting from '../models/Meeting.js';
import Message from '../models/Message.js';

const ROOM_ID_REGEX = /^[a-zA-Z0-9_-]{3,64}$/;

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Create a new meeting
// @route   POST /api/meetings
// @access  Private
export const createMeeting = async (req, res) => {
  const { roomId, title, waitingRoomEnabled } = req.body;

  try {
    if (typeof roomId !== 'string' || !ROOM_ID_REGEX.test(roomId.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Valid Room ID is required (3-64 alphanumeric characters, hyphens, or underscores)'
      });
    }

    const cleanRoomId = roomId.trim().toLowerCase();
    const cleanTitle =
      typeof title === 'string' && title.trim()
        ? title.trim().slice(0, 120)
        : `Meeting - ${cleanRoomId}`;

    let meeting = await Meeting.findOne({ roomId: cleanRoomId });
    if (meeting) {
      // Reactivate if ended, and ensure caller is in participants
      const updatedParticipants = meeting.participants.includes(req.user.username)
        ? meeting.participants
        : [...meeting.participants, req.user.username];

      await Meeting.updateOne(
        { roomId: cleanRoomId },
        {
          $set: {
            status: 'active',
            participants: updatedParticipants,
            startedAt: meeting.status === 'ended' ? new Date() : meeting.startedAt
          }
        }
      );

      meeting = await Meeting.findOne({ roomId: cleanRoomId });
      return res.status(200).json({
        success: true,
        message: 'Meeting room ready',
        meeting
      });
    }

    const useWaitingRoom =
      typeof waitingRoomEnabled === 'boolean'
        ? waitingRoomEnabled
        : Boolean(req.user.preferences?.waitingRoomEnabled);

    meeting = await Meeting.create({
      roomId: cleanRoomId,
      title: cleanTitle,
      creator: req.user.username,
      participants: [req.user.username],
      duration: 0,
      status: 'active',
      waitingRoomEnabled: useWaitingRoom,
      startedAt: new Date(),
      createdAt: new Date()
    });

    res.status(201).json({ success: true, meeting });
  } catch (error) {
    console.error('Create meeting error:', error.message);
    res.status(500).json({ success: false, message: 'Server error creating meeting' });
  }
};

// @desc    Validate & join an existing meeting
// @route   POST /api/meetings/:roomId/join
// @access  Private
export const joinMeeting = async (req, res) => {
  const cleanRoomId = String(req.params.roomId || '').trim().toLowerCase();

  try {
    if (!ROOM_ID_REGEX.test(cleanRoomId)) {
      return res.status(400).json({ success: false, message: 'Invalid meeting ID format' });
    }

    let meeting = await Meeting.findOne({ roomId: cleanRoomId });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found. Please check the meeting ID.' });
    }

    if (!meeting.participants.includes(req.user.username)) {
      await Meeting.updateOne(
        { roomId: cleanRoomId },
        { $set: { participants: [...meeting.participants, req.user.username], status: 'active' } }
      );
      meeting = await Meeting.findOne({ roomId: cleanRoomId });
    } else if (meeting.status === 'ended') {
      await Meeting.updateOne({ roomId: cleanRoomId }, { $set: { status: 'active' } });
      meeting = await Meeting.findOne({ roomId: cleanRoomId });
    }

    res.json({ success: true, meeting });
  } catch (error) {
    console.error('Join meeting error:', error.message);
    res.status(500).json({ success: false, message: 'Server error joining meeting' });
  }
};

// @desc    End a meeting (host only)
// @route   POST /api/meetings/:roomId/end
// @access  Private
export const endMeeting = async (req, res) => {
  const cleanRoomId = String(req.params.roomId || '').trim().toLowerCase();

  try {
    const meeting = await Meeting.findOne({ roomId: cleanRoomId });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting room not found' });
    }

    if (meeting.creator !== req.user.username) {
      return res.status(403).json({ success: false, message: 'Only the meeting host can end the meeting' });
    }

    const endedAt = new Date();
    const elapsedSeconds = Math.max(
      meeting.duration || 0,
      Math.floor((endedAt.getTime() - new Date(meeting.startedAt || meeting.createdAt).getTime()) / 1000)
    );

    await Meeting.updateOne(
      { roomId: cleanRoomId },
      { $set: { status: 'ended', endedAt, duration: elapsedSeconds } }
    );

    const updated = await Meeting.findOne({ roomId: cleanRoomId });
    res.json({ success: true, meeting: updated });
  } catch (error) {
    console.error('End meeting error:', error.message);
    res.status(500).json({ success: false, message: 'Server error ending meeting' });
  }
};

// @desc    Get user's meeting history
// @route   GET /api/meetings/history
// @access  Private
export const getMeetingHistory = async (req, res) => {
  const { search, date } = req.query;

  try {
    const username = req.user.username;

    const query = {
      $or: [{ creator: username }, { participants: username }]
    };

    if (typeof search === 'string' && search.trim()) {
      const safeSearch = escapeRegex(search.trim().slice(0, 80));
      query.$and = [
        {
          $or: [
            { title: { $regex: safeSearch, $options: 'i' } },
            { roomId: { $regex: safeSearch, $options: 'i' } }
          ]
        }
      ];
    }

    if (typeof date === 'string' && date.trim()) {
      const parsedDate = new Date(date);
      if (!isNaN(parsedDate.getTime())) {
        const startOfDay = new Date(parsedDate);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date(parsedDate);
        endOfDay.setHours(23, 59, 59, 999);

        if (!query.$and) query.$and = [];
        query.$and.push({
          createdAt: {
            $gte: startOfDay,
            $lte: endOfDay
          }
        });
      }
    }

    const meetings = await Meeting.find(query);

    const enrichedHistory = await Promise.all(
      meetings.map(async (meeting) => {
        const messages = await Message.find({ roomId: meeting.roomId });
        const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;

        const rawMeeting = JSON.parse(JSON.stringify(meeting));
        return {
          ...rawMeeting,
          messageCount: messages.length,
          lastMessage: lastMessage
            ? {
                sender: lastMessage.sender,
                senderName: lastMessage.senderName || lastMessage.sender,
                text: lastMessage.text,
                timestamp: lastMessage.timestamp
              }
            : null
        };
      })
    );

    res.json({ success: true, history: enrichedHistory });
  } catch (error) {
    console.error('Get history error:', error.message);
    res.status(500).json({ success: false, message: 'Server error retrieving history' });
  }
};

// @desc    Get details and chat history of a single meeting room
// @route   GET /api/meetings/:roomId
// @access  Private
export const getMeetingDetails = async (req, res) => {
  const cleanRoomId = String(req.params.roomId || '').trim().toLowerCase();

  try {
    if (!ROOM_ID_REGEX.test(cleanRoomId)) {
      return res.status(400).json({ success: false, message: 'Invalid meeting ID format' });
    }

    const meeting = await Meeting.findOne({ roomId: cleanRoomId });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting room not found' });
    }

    const isAuthorizedForChat =
      meeting.creator === req.user.username || meeting.participants.includes(req.user.username);

    const messages = isAuthorizedForChat ? await Message.find({ roomId: cleanRoomId }) : [];

    res.json({
      success: true,
      meeting,
      messages
    });
  } catch (error) {
    console.error('Get meeting details error:', error.message);
    res.status(500).json({ success: false, message: 'Server error retrieving meeting details' });
  }
};

// @desc    Delete a meeting history item (host only)
// @route   DELETE /api/meetings/:roomId
// @access  Private
export const deleteMeetingHistory = async (req, res) => {
  const cleanRoomId = String(req.params.roomId || '').trim().toLowerCase();

  try {
    const meeting = await Meeting.findOne({ roomId: cleanRoomId });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting room not found' });
    }

    if (meeting.creator !== req.user.username) {
      return res.status(403).json({
        success: false,
        message: 'Only the meeting host can delete this meeting record'
      });
    }

    await Meeting.deleteOne({ roomId: cleanRoomId });
    await Message.deleteMany({ roomId: cleanRoomId });

    res.json({ success: true, message: 'Meeting history item deleted successfully' });
  } catch (error) {
    console.error('Delete history error:', error.message);
    res.status(500).json({ success: false, message: 'Server error deleting history item' });
  }
};
