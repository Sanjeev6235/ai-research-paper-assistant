import { useState, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, FileText, ChevronLeft, ChevronRight,
  ZoomIn, ZoomOut, Sidebar, MessageSquare,
  Sparkles, StickyNote, Baby, ExternalLink, Loader2, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import SummaryPanel from '../components/paper/SummaryPanel';
import InsightsPanel from '../components/paper/InsightsPanel';
import NotesPanel from '../components/paper/NotesPanel';
import ChatInterface from '../components/chat/ChatInterface';
import { papersService } from '../services/paperService';
import { apiErrorMessage } from '../services/api';
import { useAuthStore } from '../context/authStore';

// Lazy load PDF viewer
const PDFViewer = lazy(() => import('../components/paper/PDFViewer'));

const tabs = [
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'insights', label: 'Insights', icon: Sparkles },
  { id: 'notes', label: 'Notes', icon: StickyNote }
];

export default function PaperViewerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [paper, setPaper] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarTab, setSidebarTab] = useState('summary');
  const [showChat, setShowChat] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user, updatePreferences } = useAuthStore();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    papersService.getById(id)
      .then(({ data }) => { if (!cancelled) setPaper(data.paper); })
      .catch((err) => {
        if (cancelled) return;
        toast.error(err.response?.status === 404 ? 'Paper not found' : apiErrorMessage(err, 'Could not load paper'));
        navigate('/dashboard');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, navigate]);

  // Text extraction runs in the background after upload — poll until it finishes (or fails).
  useEffect(() => {
    if (paper?.status !== 'processing') return undefined;
    const timer = setInterval(async () => {
      try {
        const { data } = await papersService.getStatus(id);
        if (data.status !== 'processing') {
          const full = await papersService.getById(id);
          setPaper(full.data.paper);
          if (data.status === 'ready') toast.success('Paper is ready');
        }
      } catch { /* transient — try again on the next tick */ }
    }, 2500);
    return () => clearInterval(timer);
  }, [paper?.status, id]);

  const openPdf = async () => {
    try {
      const { data } = await papersService.getFile(id);
      const url = URL.createObjectURL(data);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not open the PDF'));
    }
  };

  const toggleELI5 = async () => {
    const newVal = !user?.preferences?.eli5Mode;
    const ok = await updatePreferences({ ...user?.preferences, eli5Mode: newVal });
    if (ok) toast(newVal ? '🧒 ELI5 mode on' : '🎓 Normal mode on');
    else toast.error('Could not update ELI5 mode');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />
        <div className="flex items-center justify-center h-[80vh]">
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={28} className="animate-spin text-brand-400" />
            <p className="text-gray-400 text-sm">Loading paper...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!paper) return null;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <Navbar />

      {/* Sub-header */}
      <div className="border-b border-white/5 bg-surface/80 backdrop-blur-sm sticky top-14 z-40">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost p-1.5 flex-shrink-0">
            <ArrowLeft size={16} />
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-semibold text-white truncate">{paper.title}</h1>
            <p className="text-xs text-gray-500">
              {paper.pageCount ? `${paper.pageCount} pages · ` : ''}
              {paper.status === 'ready' ? 'Ready' : paper.status === 'error' ? 'Failed' : 'Processing...'}
            </p>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {/* ELI5 toggle */}
            <button
              onClick={toggleELI5}
              title="Explain Like I'm 5 mode"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                user?.preferences?.eli5Mode
                  ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                  : 'btn-ghost'
              }`}
            >
              <Baby size={13} />
              <span className="hidden sm:inline">ELI5</span>
            </button>

            {/* Open PDF externally */}
            <button onClick={openPdf} className="btn-ghost p-1.5" title="Open PDF in a new tab">
              <ExternalLink size={14} />
            </button>

            {/* Toggle sidebar */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`btn-ghost p-1.5 ${sidebarOpen ? 'text-brand-400' : ''}`}
            >
              <Sidebar size={14} />
            </button>

            {/* Chat toggle */}
            <button
              onClick={() => setShowChat(!showChat)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                showChat
                  ? 'bg-brand-600/20 text-brand-400 border border-brand-600/30'
                  : 'btn-ghost'
              }`}
            >
              <MessageSquare size={13} />
              <span className="hidden sm:inline">Chat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden h-[calc(100vh-7.5rem)]">
        {/* Left sidebar - Analysis */}
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 300, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="w-[300px] flex-shrink-0 border-r border-white/5 bg-surface-50 flex flex-col overflow-hidden"
          >
            {/* Tab bar */}
            <div className="flex border-b border-white/5 p-2 gap-1">
              {tabs.map(({ id: tabId, label, icon: Icon }) => (
                <button
                  key={tabId}
                  onClick={() => setSidebarTab(tabId)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    sidebarTab === tabId
                      ? 'bg-surface-200 text-white'
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <Icon size={12} />
                  {label}
                </button>
              ))}
            </div>

            {/* Panel content */}
            <div className="flex-1 overflow-y-auto p-4">
              {paper.status === 'error' ? (
                <div className="flex flex-col items-center py-10 text-center gap-3">
                  <AlertCircle size={20} className="text-red-400" />
                  <p className="text-xs text-red-400">{paper.processingError || 'This paper could not be processed.'}</p>
                </div>
              ) : paper.status !== 'ready' ? (
                <div className="flex flex-col items-center py-10 text-center gap-3">
                  <Loader2 size={20} className="animate-spin text-brand-400" />
                  <p className="text-xs text-gray-500">Analyzing paper...<br />This may take a moment.</p>
                </div>
              ) : sidebarTab === 'summary' ? (
                <SummaryPanel paperId={id} />
              ) : sidebarTab === 'insights' ? (
                <InsightsPanel paperId={id} />
              ) : (
                <NotesPanel paperId={id} />
              )}
            </div>
          </motion.aside>
        )}

        {/* Center - PDF Viewer */}
        <div className={`flex-1 overflow-hidden bg-surface flex flex-col min-w-0 ${showChat ? 'hidden lg:flex' : 'flex'}`}>
          {paper.status === 'ready' ? (
            <Suspense fallback={
              <div className="flex items-center justify-center flex-1">
                <Loader2 size={24} className="animate-spin text-brand-400" />
              </div>
            }>
              <PDFViewer fileUrl={paper.fileUrl} />
            </Suspense>
          ) : paper.status === 'error' ? (
            <div className="flex flex-col items-center justify-center flex-1 gap-3 text-center px-6">
              <AlertCircle size={32} className="text-red-400" />
              <p className="text-gray-300 font-medium">We couldn't process this PDF</p>
              <p className="text-gray-500 text-sm max-w-sm">{paper.processingError}</p>
              <button onClick={() => navigate('/dashboard')} className="btn-primary text-sm">Back to dashboard</button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center flex-1 gap-4">
              <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center">
                <FileText size={28} className="text-gray-500" />
              </div>
              <div className="text-center">
                <p className="text-gray-300 font-medium mb-1">Processing your paper</p>
                <p className="text-gray-500 text-sm">Extracting text and preparing for AI analysis...</p>
              </div>
              <div className="flex gap-1.5">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-brand-500 animate-bounce"
                    style={{ animationDelay: `${i * 200}ms` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right - Chat */}
        {showChat && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 380, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="w-[380px] flex-shrink-0 border-l border-white/5 bg-surface-50 flex flex-col overflow-hidden lg:flex"
          >
            {paper.status === 'ready' ? (
              <ChatInterface key={id} paperId={id} />
            ) : (
              <div className="flex flex-col items-center justify-center flex-1 gap-3 p-6 text-center">
                <MessageSquare size={24} className="text-gray-600" />
                <p className="text-xs text-gray-500">Chat available once paper is processed</p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
