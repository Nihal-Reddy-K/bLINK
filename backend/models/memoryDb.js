// In-memory Database Mock for fallback when MongoDB is not running

const memoryDb = {
  users: [],
  meetings: [],
  messages: []
};

const generateId = () =>
  Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

export const MemoryUser = {
  findOne: async (query) => {
    return (
      memoryDb.users.find((u) => {
        if (query.username) return u.username.toLowerCase() === String(query.username).toLowerCase();
        if (query.token) return u.token === query.token;
        if (query._id) return u._id === query._id;
        return false;
      }) || null
    );
  },
  findById: async (id) => {
    return memoryDb.users.find((u) => u._id === id) || null;
  },
  create: async (userData) => {
    const newUser = {
      _id: generateId(),
      name: userData.name,
      username: String(userData.username).toLowerCase(),
      password: userData.password,
      token: userData.token || '',
      avatar: userData.avatar || 'avatar1',
      preferences: {
        defaultCameraOn: true,
        defaultMicOn: true,
        waitingRoomEnabled: false,
        notificationsEnabled: true,
        preferredVideoDevice: '',
        preferredAudioDevice: '',
        ...(userData.preferences || {})
      },
      createdAt: new Date(),
      ...userData,
      username: String(userData.username).toLowerCase()
    };
    memoryDb.users.push(newUser);
    return newUser;
  },
  findByIdAndUpdate: async (id, updateData) => {
    const index = memoryDb.users.findIndex((u) => u._id === id);
    if (index === -1) return null;

    const actualUpdates = updateData.$set ? updateData.$set : updateData;
    const current = memoryDb.users[index];

    memoryDb.users[index] = {
      ...current,
      ...actualUpdates,
      preferences: actualUpdates.preferences
        ? { ...(current.preferences || {}), ...actualUpdates.preferences }
        : current.preferences
    };
    return memoryDb.users[index];
  },
  clear: () => {
    memoryDb.users = [];
  }
};

export const MemoryMeeting = {
  findOne: async (query) => {
    return (
      memoryDb.meetings.find((m) => {
        if (query.roomId) return m.roomId === query.roomId;
        if (query._id) return m._id === query._id;
        return false;
      }) || null
    );
  },
  find: async (query = {}) => {
    let filtered = [...memoryDb.meetings];

    if (query.$or) {
      filtered = filtered.filter((m) =>
        query.$or.some((subQuery) => {
          if (subQuery.creator) return m.creator === subQuery.creator;
          if (subQuery.participants) return m.participants.includes(subQuery.participants);
          return false;
        })
      );
    }

    if (query.$and) {
      filtered = filtered.filter((m) =>
        query.$and.every((cond) => {
          if (cond.$or) {
            return cond.$or.some((sub) => {
              if (sub.title?.$regex) {
                return new RegExp(sub.title.$regex, sub.title.$options || 'i').test(m.title);
              }
              if (sub.roomId?.$regex) {
                return new RegExp(sub.roomId.$regex, sub.roomId.$options || 'i').test(m.roomId);
              }
              return false;
            });
          }
          if (cond.createdAt) {
            const created = new Date(m.createdAt).getTime();
            const gte = cond.createdAt.$gte ? new Date(cond.createdAt.$gte).getTime() : -Infinity;
            const lte = cond.createdAt.$lte ? new Date(cond.createdAt.$lte).getTime() : Infinity;
            return created >= gte && created <= lte;
          }
          return true;
        })
      );
    }

    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return filtered;
  },
  create: async (meetingData) => {
    const newMeeting = {
      _id: generateId(),
      roomId: meetingData.roomId,
      title: meetingData.title || 'Untitled Meeting',
      creator: meetingData.creator,
      participants: meetingData.participants || [],
      duration: meetingData.duration || 0,
      status: meetingData.status || 'active',
      waitingRoomEnabled: Boolean(meetingData.waitingRoomEnabled),
      startedAt: meetingData.startedAt || new Date(),
      endedAt: meetingData.endedAt || null,
      createdAt: new Date(),
      ...meetingData
    };
    memoryDb.meetings.push(newMeeting);
    return newMeeting;
  },
  updateOne: async (query, updateData) => {
    const index = memoryDb.meetings.findIndex((m) => {
      if (query.roomId) return m.roomId === query.roomId;
      if (query._id) return m._id === query._id;
      return false;
    });
    if (index === -1) return { matchedCount: 0, modifiedCount: 0 };

    const actualUpdates = updateData.$set ? updateData.$set : updateData;
    memoryDb.meetings[index] = {
      ...memoryDb.meetings[index],
      ...actualUpdates
    };
    if (updateData.$addToSet?.participants) {
      const p = updateData.$addToSet.participants;
      if (!memoryDb.meetings[index].participants.includes(p)) {
        memoryDb.meetings[index].participants.push(p);
      }
    }
    return { matchedCount: 1, modifiedCount: 1 };
  },
  deleteOne: async (query) => {
    const initialLength = memoryDb.meetings.length;
    memoryDb.meetings = memoryDb.meetings.filter((m) => {
      if (query.roomId) return m.roomId !== query.roomId;
      if (query._id) return m._id !== query._id;
      return true;
    });
    return { deletedCount: initialLength - memoryDb.meetings.length };
  },
  clear: () => {
    memoryDb.meetings = [];
  }
};

export const MemoryMessage = {
  find: async (query = {}) => {
    let filtered = [...memoryDb.messages];
    if (query.roomId) {
      filtered = filtered.filter((msg) => msg.roomId === query.roomId);
    }
    filtered.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    return filtered;
  },
  create: async (messageData) => {
    const newMessage = {
      _id: generateId(),
      roomId: messageData.roomId,
      sender: messageData.sender,
      senderName: messageData.senderName || messageData.sender,
      text: messageData.text,
      timestamp: new Date(),
      ...messageData
    };
    memoryDb.messages.push(newMessage);
    return newMessage;
  },
  deleteMany: async (query = {}) => {
    const initialLength = memoryDb.messages.length;
    if (query.roomId) {
      memoryDb.messages = memoryDb.messages.filter((msg) => msg.roomId !== query.roomId);
    } else {
      memoryDb.messages = [];
    }
    return { deletedCount: initialLength - memoryDb.messages.length };
  },
  clear: () => {
    memoryDb.messages = [];
  }
};
