import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Plus, Search, SlidersHorizontal, FileText, X, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import PaperCard from '../components/dashboard/PaperCard';
import UploadModal from '../components/dashboard/UploadModal';
import { SkeletonCard } from '../components/ui/Skeleton';
import { papersService } from '../services/paperService';
import { useDebounce } from '../hooks/useDebounce';

export default function DashboardPage() {
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const debouncedSearch = useDebounce(search, 400);

  const fetchPapers = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await papersService.getAll({
        search: debouncedSearch || undefined,
        page,
        limit: 12
      });
      setPapers(data.papers);
      setPagination(data.pagination);
    } catch {
      toast.error('Failed to load papers');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  // Poll for processing papers
  useEffect(() => {
    const processing = papers.filter(p => p.status === 'processing');
    if (!processing.length) return;
    const interval = setInterval(async () => {
      for (const paper of processing) {
        try {
          const { data } = await papersService.getStatus(paper._id);
          if (data.status !== 'processing') {
            setPapers(prev =>
              prev.map(p => p._id === paper._id
                ? { ...p, status: data.status, pageCount: data.pageCount }
                : p
              )
            );
          }
        } catch {}
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [papers]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this paper? This cannot be undone.')) return;
    try {
      await papersService.delete(id);
      setPapers(prev => prev.filter(p => p._id !== id));
      toast.success('Paper deleted');
    } catch {
      toast.error('Failed to delete paper');
    }
  };

  const handleUploadSuccess = (paper) => {
    setPapers(prev => [paper, ...prev]);
    fetchPapers();
  };

  const sortedPapers = [...papers].sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
    if (sortBy === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    if (sortBy === 'name') return a.title.localeCompare(b.title);
    return 0;
  });

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Page header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"
        >
          <div>
            <h1 className="text-2xl font-bold text-white">My Papers</h1>
            <p className="text-gray-400 text-sm mt-0.5">
              {pagination ? `${pagination.total} paper${pagination.total !== 1 ? 's' : ''}` : 'Loading...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchPapers}
              className="btn-ghost p-2 border border-white/5 rounded-lg"
              title="Refresh"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => setShowUpload(true)}
              className="btn-primary"
            >
              <Plus size={16} />
              Upload Paper
            </button>
          </div>
        </motion.div>

        {/* Search & Filter bar */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col sm:flex-row gap-3 mb-6"
        >
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search papers..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="input pl-9"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-secondary gap-1.5 ${showFilters ? 'border-brand-500/40 text-brand-400' : ''}`}
            >
              <SlidersHorizontal size={14} />
              Filter
            </button>
          </div>
        </motion.div>

        {/* Filters */}
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-5 p-4 card rounded-xl flex flex-wrap gap-4"
          >
            <div>
              <label className="text-xs text-gray-400 block mb-2">Sort by</label>
              <div className="flex gap-1">
                {[
                  { value: 'newest', label: 'Newest' },
                  { value: 'oldest', label: 'Oldest' },
                  { value: 'name', label: 'Name A–Z' }
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSortBy(opt.value)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                      sortBy === opt.value
                        ? 'bg-brand-600/20 text-brand-400 border border-brand-600/30'
                        : 'text-gray-400 hover:text-gray-200 border border-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Papers Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : sortedPapers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-24 text-center"
          >
            <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mb-5">
              <FileText size={28} className="text-gray-600" />
            </div>
            <h3 className="text-white font-semibold mb-2">
              {search ? 'No papers found' : 'No papers yet'}
            </h3>
            <p className="text-gray-500 text-sm max-w-xs mb-6">
              {search
                ? `No papers matching "${search}". Try a different search.`
                : 'Upload your first research paper to get started with AI analysis.'}
            </p>
            {!search && (
              <button onClick={() => setShowUpload(true)} className="btn-primary">
                <Plus size={16} />
                Upload Your First Paper
              </button>
            )}
          </motion.div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {sortedPapers.map((paper, i) => (
                <PaperCard
                  key={paper._id}
                  paper={paper}
                  onDelete={handleDelete}
                  index={i}
                />
              ))}
            </div>

            {/* Pagination */}
            {pagination && pagination.pages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-10">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="btn-secondary px-3 py-1.5 text-sm disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-gray-400 text-sm px-3">
                  Page {page} of {pagination.pages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                  disabled={page === pagination.pages}
                  className="btn-secondary px-3 py-1.5 text-sm disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onSuccess={handleUploadSuccess}
        />
      )}
    </div>
  );
}
