import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, CheckCircle2, AlertTriangle, Telescope, RefreshCw } from 'lucide-react';
import { aiService } from '../../services/paperService';
import { apiErrorMessage } from '../../services/api';
import { SkeletonInsights } from '../ui/Skeleton';

const sections = [
  { key: 'contributions', label: 'Key Contributions', icon: CheckCircle2, color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20' },
  { key: 'limitations', label: 'Limitations', icon: AlertTriangle, color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
  { key: 'futureWork', label: 'Future Work', icon: Telescope, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' }
];

export default function InsightsPanel({ paperId }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchInsights = async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await aiService.getInsights(paperId, refresh === true);
      setInsights(data.insights);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to extract insights'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paperId) fetchInsights();
  }, [paperId]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-brand-400" />
          <span className="text-sm font-semibold text-white">Key Insights</span>
        </div>
        <button
          onClick={() => fetchInsights(true)}
          disabled={loading}
          className="btn-ghost p-1.5"
          title="Regenerate"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading ? (
        <SkeletonInsights />
      ) : error ? (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
          {error}
          <button onClick={() => fetchInsights()} className="block text-red-300 mt-1 hover:underline">
            Retry
          </button>
        </div>
      ) : insights ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {sections.map(({ key, label, icon: Icon, color, bg, border }) => {
            const items = insights[key] || [];
            if (!items.length) return null;
            return (
              <div key={key} className={`p-3 rounded-lg border ${bg} ${border}`}>
                <div className={`flex items-center gap-1.5 text-xs font-semibold mb-2.5 ${color}`}>
                  <Icon size={12} />
                  {label}
                </div>
                <ul className="space-y-1.5">
                  {items.map((item, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="flex items-start gap-2 text-xs text-gray-300 leading-relaxed"
                    >
                      <span className={`w-1 h-1 rounded-full flex-shrink-0 mt-1.5 ${color.replace('text-', 'bg-')}`} />
                      {item}
                    </motion.li>
                  ))}
                </ul>
              </div>
            );
          })}
        </motion.div>
      ) : null}
    </div>
  );
}
