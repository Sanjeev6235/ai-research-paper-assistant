import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GitCompare, Loader2, FileText, X, Sparkles, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { papersService, aiService } from '../services/paperService';

export default function ComparePage() {
  const [papers, setPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(true);
  const [selected, setSelected] = useState([null, null]);
  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPapers = async () => {
      try {
        const { data } = await papersService.getAll({ limit: 50 });
        setPapers(data.papers.filter(p => p.status === 'ready'));
      } catch {
        toast.error('Failed to load papers');
      } finally {
        setLoadingPapers(false);
      }
    };
    fetchPapers();
  }, []);

  const selectPaper = (idx, paperId) => {
    setSelected(prev => {
      const next = [...prev];
      next[idx] = paperId;
      return next;
    });
    setResult('');
  };

  const compare = async () => {
    if (!selected[0] || !selected[1]) {
      toast.error('Select two papers to compare');
      return;
    }
    if (selected[0] === selected[1]) {
      toast.error('Select two different papers');
      return;
    }
    setComparing(true);
    setError('');
    setResult('');
    try {
      const { data } = await aiService.compare(selected[0], selected[1]);
      setResult(data.comparison);
    } catch (err) {
      setError(err.response?.data?.error || 'Comparison failed');
    } finally {
      setComparing(false);
    }
  };

  const getPaper = (id) => papers.find(p => p._id === id);

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 bg-brand-950 border border-brand-800/40 rounded-xl flex items-center justify-center">
              <GitCompare size={18} className="text-brand-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Compare Papers</h1>
              <p className="text-sm text-gray-400">AI-powered side-by-side semantic comparison</p>
            </div>
          </div>
        </motion.div>

        {/* Paper selectors */}
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {[0, 1].map(idx => (
            <div key={idx}>
              <label className="block text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">
                Paper {idx + 1}
              </label>
              {loadingPapers ? (
                <div className="h-10 skeleton rounded-lg" />
              ) : (
                <div className="relative">
                  <select
                    value={selected[idx] || ''}
                    onChange={e => selectPaper(idx, e.target.value || null)}
                    className="input appearance-none pr-8"
                  >
                    <option value="">-- Select a paper --</option>
                    {papers.map(paper => (
                      <option key={paper._id} value={paper._id} disabled={selected[1 - idx] === paper._id}>
                        {paper.title.slice(0, 60)}{paper.title.length > 60 ? '...' : ''}
                      </option>
                    ))}
                  </select>
                  <FileText size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                </div>
              )}

              {/* Selected paper info */}
              {selected[idx] && getPaper(selected[idx]) && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 p-3 bg-surface-100 border border-white/5 rounded-lg flex items-start gap-2"
                >
                  <FileText size={14} className="text-brand-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white truncate">{getPaper(selected[idx]).title}</p>
                    {getPaper(selected[idx]).pageCount && (
                      <p className="text-xs text-gray-500">{getPaper(selected[idx]).pageCount} pages</p>
                    )}
                  </div>
                  <button
                    onClick={() => selectPaper(idx, null)}
                    className="text-gray-500 hover:text-gray-300 flex-shrink-0"
                  >
                    <X size={12} />
                  </button>
                </motion.div>
              )}
            </div>
          ))}
        </div>

        {/* No ready papers */}
        {!loadingPapers && papers.length === 0 && (
          <div className="text-center py-10">
            <p className="text-gray-400 text-sm">No ready papers found. Upload and process at least 2 papers first.</p>
          </div>
        )}

        {/* Compare button */}
        <div className="flex justify-center mb-8">
          <button
            onClick={compare}
            disabled={!selected[0] || !selected[1] || comparing || selected[0] === selected[1]}
            className="btn-primary px-8 py-2.5"
          >
            {comparing ? (
              <><Loader2 size={16} className="animate-spin" /> Comparing...</>
            ) : (
              <><Sparkles size={16} /> Compare with AI</>
            )}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm mb-6">
            <AlertCircle size={16} className="flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Result */}
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="card rounded-xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-6 py-4 border-b border-white/5 bg-surface-100">
              <Sparkles size={15} className="text-brand-400" />
              <span className="font-semibold text-white text-sm">AI Comparison Analysis</span>
            </div>
            <div className="p-6">
              <div className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap ai-prose">
                {result}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
