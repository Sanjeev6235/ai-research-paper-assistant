import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileText, RefreshCw, ChevronDown, ChevronUp, Loader2, Baby } from 'lucide-react';
import { aiService } from '../../services/paperService';
import { apiErrorMessage } from '../../services/api';
import { SkeletonText } from '../ui/Skeleton';
import { useAuthStore } from '../../context/authStore';

export default function SummaryPanel({ paperId }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const eli5 = user?.preferences?.eli5Mode;

  const requestId = useRef(0);

  const fetchSummary = async ({ refresh = false } = {}) => {
    const mine = ++requestId.current; // ignore stale responses if the user toggles ELI5 quickly
    setLoading(true);
    setError('');
    try {
      const { data } = await aiService.getSummary(paperId, !!eli5, refresh);
      if (mine === requestId.current) setSummary(data.summary);
    } catch (err) {
      if (mine === requestId.current) setError(apiErrorMessage(err, 'Failed to generate summary'));
    } finally {
      if (mine === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (paperId) fetchSummary();
    return () => { requestId.current += 1; };
  }, [paperId, eli5]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText size={14} className="text-brand-400" />
          <span className="text-sm font-semibold text-white">Summary</span>
          {eli5 && (
            <span className="flex items-center gap-1 text-xs text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-full">
              <Baby size={10} />
              ELI5
            </span>
          )}
        </div>
        <button
          onClick={() => fetchSummary({ refresh: true })}
          disabled={loading}
          className="btn-ghost p-1.5"
          title="Regenerate"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading ? (
        <SkeletonText lines={4} />
      ) : error ? (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
          {error}
          <button onClick={() => fetchSummary()} className="block text-red-300 mt-1 hover:underline">
            Retry
          </button>
        </div>
      ) : summary ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
          {/* TL;DR */}
          <div className="p-3 bg-brand-950/50 border border-brand-800/30 rounded-lg">
            <span className="text-xs font-bold text-brand-400 uppercase tracking-wider">TL;DR</span>
            <p className="text-xs text-gray-300 mt-1.5 leading-relaxed">{summary.short}</p>
          </div>

          {/* Detailed */}
          <div>
            <div className={`text-xs text-gray-400 leading-relaxed overflow-hidden transition-all duration-300 ${
              expanded ? '' : 'max-h-28'
            }`}>
              {summary.detailed}
            </div>
            {summary.detailed?.length > 300 && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 mt-1.5 transition-colors"
              >
                {expanded ? (
                  <><ChevronUp size={12} /> Show less</>
                ) : (
                  <><ChevronDown size={12} /> Read more</>
                )}
              </button>
            )}
          </div>
        </motion.div>
      ) : null}
    </div>
  );
}
