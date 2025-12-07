const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['private', 'group'],
      required: true,
    },
    participants: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['member', 'admin', 'moderator'],
          default: 'member',
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
        lastReadMessage: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Message',
          default: null,
        },
        lastReadAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    name: {
      type: String,
      trim: true,
      maxlength: [100, 'Chat name cannot exceed 100 characters'],
      default: null, // For private chats, name is optional
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: null,
    },
    avatar: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    admins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    settings: {
      isPublic: {
        type: Boolean,
        default: false,
      },
      allowMemberInvites: {
        type: Boolean,
        default: true,
      },
      maxMembers: {
        type: Number,
        default: 1000,
      },
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for performance
chatSchema.index({ type: 1, 'participants.user': 1 });
chatSchema.index({ lastMessageAt: -1 });
chatSchema.index({ createdBy: 1 });
chatSchema.index({ isArchived: 1 });

// Method to check if user is participant
chatSchema.methods.isParticipant = function (userId) {
  return this.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
};

// Method to check if user is admin
chatSchema.methods.isAdmin = function (userId) {
  return (
    this.admins.some((admin) => admin.toString() === userId.toString()) ||
    this.createdBy.toString() === userId.toString()
  );
};

// Method to get participant info
chatSchema.methods.getParticipantInfo = function (userId) {
  return this.participants.find(
    (p) => p.user.toString() === userId.toString()
  );
};

module.exports = mongoose.model('Chat', chatSchema);

