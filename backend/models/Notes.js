import mongoose from 'mongoose';

const notesSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  paperId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Paper',
    required: true
  },
  content: {
    type: String,
    default: ''
  },
  highlights: [{
    text: String,
    color: { type: String, default: '#FBBF24' },
    pageNumber: Number,
    position: {
      x: Number,
      y: Number,
      width: Number,
      height: Number
    },
    createdAt: { type: Date, default: Date.now }
  }],
  aiNotes: {
    content: String,
    generatedAt: Date
  }
}, { timestamps: true });

notesSchema.index({ userId: 1, paperId: 1 }, { unique: true });

export default mongoose.model('Notes', notesSchema);
