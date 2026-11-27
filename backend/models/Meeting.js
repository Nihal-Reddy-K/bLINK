import mongoose from 'mongoose';
import { MemoryMeeting } from './memoryDb.js';

const meetingSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true
  },
  title: {
    type: String,
    default: 'Untitled Meeting',
    trim: true,
    maxlength: 120
  },
  creator: {
    type: String,
    required: true,
    index: true
  },
  participants: {
    type: [String],
    default: [],
    index: true
  },
  duration: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['active', 'ended'],
    default: 'active'
  },
  waitingRoomEnabled: {
    type: Boolean,
    default: false
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  endedAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

const MongooseMeeting = mongoose.models.Meeting || mongoose.model('Meeting', meetingSchema);

const Meeting = {
  findOne: async (query) => {
    if (global.dbConnected) {
      return await MongooseMeeting.findOne(query);
    }
    return await MemoryMeeting.findOne(query);
  },
  find: async (query = {}) => {
    if (global.dbConnected) {
      return await MongooseMeeting.find(query).sort({ createdAt: -1 });
    }
    return await MemoryMeeting.find(query);
  },
  create: async (meetingData) => {
    if (global.dbConnected) {
      return await MongooseMeeting.create(meetingData);
    }
    return await MemoryMeeting.create(meetingData);
  },
  updateOne: async (query, updateData) => {
    if (global.dbConnected) {
      return await MongooseMeeting.updateOne(query, updateData);
    }
    return await MemoryMeeting.updateOne(query, updateData);
  },
  deleteOne: async (query) => {
    if (global.dbConnected) {
      return await MongooseMeeting.deleteOne(query);
    }
    return await MemoryMeeting.deleteOne(query);
  },
  raw: MongooseMeeting
};

export default Meeting;
