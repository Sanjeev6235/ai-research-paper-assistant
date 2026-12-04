import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText, MessageSquare, Trash2, Tag,
  Clock, CheckCircle2, Loader2, AlertCircle, BookOpen
} from 'lucide-react';

const statusConfig = {
  ready: { icon: CheckCircle2, color: 'text-green-400', bg: 'bg-green-500/10', label: 'Ready' },
  processing: { icon: Loader2, color: 'text-yellow-400', bg: 'bg-yellow-500/10', label: 'Processing', spin: true },
  error: { icon: AlertCircle, color: 'text-red-400', bg: 'bg-red-500/10', label: 'Error' }
};

export default function PaperCard({ paper, onDelete, index = 0 }) {
  const status = statusConfig[paper.status] || statusConfig.processing;
  const StatusIcon = status.icon;

  const formatDate = (date) => {
    const d = new Date(date);
    const now = new Date();
    const diff = now - d;
    if (diff < 86400000) return 'Today';
    if (diff < 172800000) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className="card group hover:border-white/10 transition-all duration-200 hover:shadow-glow flex flex-col"
    >
      <div className="p-5 flex flex-col flex-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="w-10 h-10 bg-brand-950 border border-brand-800/40 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:border-brand-600/40 transition-colors">
            <FileText size={18} className="text-brand-400" />
          </div>
          <div
            title={paper.status === 'error' ? paper.processingError : undefined}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${status.bg} ${status.color}`}
          >
            <StatusIcon size={11} className={status.spin ? 'animate-spin' : ''} />
            {status.label}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-white text-sm leading-snug line-clamp-2 mb-2 flex-1">
          {paper.title}
        </h3>

        {/* Meta */}
        <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
          <span className="flex items-center gap-1">
            <Clock size={10} />
            {formatDate(paper.createdAt)}
          </span>
          {paper.pageCount && (
            <span className="flex items-center gap-1">
              <BookOpen size={10} />
              {paper.pageCount}p
            </span>
          )}
          {paper.fileSize && <span>{formatSize(paper.fileSize)}</span>}
        </div>

        {/* Tags */}
        {paper.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {paper.tags.slice(0, 3).map(tag => (
              <span key={tag} className="tag">
                <Tag size={9} className="mr-0.5" />
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 mt-auto pt-3 border-t border-white/5">
          <Link
            to={`/paper/${paper._id}`}
            className={`btn-primary flex-1 justify-center py-1.5 text-xs ${
              paper.status !== 'ready' ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <MessageSquare size={13} />
            Open & Chat
          </Link>
          <button
            onClick={() => onDelete(paper._id)}
            aria-label={`Delete ${paper.title}`}
            className="btn-ghost p-1.5 text-gray-500 hover:text-red-400 border border-white/5 rounded-lg"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
