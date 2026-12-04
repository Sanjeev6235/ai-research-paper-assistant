import mongoose from 'mongoose';

const paperSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 300 },
  fileName: { type: String, required: true },
  storedName: { type: String, required: true }, // name on disk, never exposed to clients
  fileSize: Number,
  pageCount: Number,
  extractedText: { type: String, default: '', select: false },
  summary: { short: String, detailed: String, generatedAt: Date },
  summaryEli5: { short: String, detailed: String, generatedAt: Date },
  insights: {
    contributions: [String],
    limitations: [String],
    futureWork: [String],
    generatedAt: Date
  },
  tags: [{ type: String, trim: true, maxlength: 30 }],
  status: { type: String, enum: ['processing', 'ready', 'error'], default: 'processing' },
  processingError: String
}, {
  timestamps: true,
  toJSON: {
    virtuals: false,
    transform: (doc, ret) => {
      ret.id = String(ret._id);
      ret.fileUrl = `/api/papers/${ret._id}/file`;
      delete ret.storedName;
      delete ret.extractedText;
      delete ret.__v;
      return ret;
    }
  }
});

paperSchema.index({ userId: 1, createdAt: -1 });
paperSchema.index({ userId: 1, status: 1 });

export default mongoose.model('Paper', paperSchema);
