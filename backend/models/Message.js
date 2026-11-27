import mongoose from 'mongoose';
import { MemoryMessage } from './memoryDb.js';

const messageSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },
  sender: {
    type: String,
    required: true
  },
  senderName: {
    type: String,
    default: ''
  },
  text: {
    type: String,
    required: true,
    maxlength: 2000
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

messageSchema.index({ roomId: 1, timestamp: 1 });

const MongooseMessage = mongoose.models.Message || mongoose.model('Message', messageSchema);

const Message = {
  find: async (query = {}) => {
    if (global.dbConnected) {
      return await MongooseMessage.find(query).sort({ timestamp: 1 });
    }
    return await MemoryMessage.find(query);
  },
  create: async (messageData) => {
    if (global.dbConnected) {
      return await MongooseMessage.create(messageData);
    }
    return await MemoryMessage.create(messageData);
  },
  deleteMany: async (query = {}) => {
    if (global.dbConnected) {
      return await MongooseMessage.deleteMany(query);
    }
    return await MemoryMessage.deleteMany(query);
  },
  raw: MongooseMessage
};

export default Message;
