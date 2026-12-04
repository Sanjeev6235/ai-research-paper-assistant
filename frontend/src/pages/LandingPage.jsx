import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Brain, FileText, MessageSquare, Zap, ChevronRight, BookOpen, Sparkles, BarChart3 } from 'lucide-react';

const features = [
  { icon: Brain, title: 'AI-Powered Analysis', desc: 'Instantly extract key insights, contributions, and limitations from any research paper.' },
  { icon: MessageSquare, title: 'Chat with Papers', desc: 'Ask questions in natural language and get precise answers sourced directly from the paper.' },
  { icon: Zap, title: 'Lightning Fast', desc: 'Powered by Groq\'s ultra-fast inference engine for near-instant responses.' },
  { icon: BarChart3, title: 'Compare Papers', desc: 'Side-by-side semantic comparison of multiple research papers.' },
];

const stats = [
  { value: '10x', label: 'Faster comprehension' },
  { value: '95%', label: 'Accuracy rate' },
  { value: '∞', label: 'Papers supported' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface text-gray-100 overflow-hidden">
      {/* Ambient background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-brand-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-brand-800/8 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-900/5 rounded-full blur-3xl" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center shadow-glow">
            <Brain size={18} className="text-white" />
          </div>
          <span className="font-semibold text-white">ResearchAI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/auth" className="btn-ghost">Sign in</Link>
          <Link to="/auth" className="btn-primary text-sm">Get Started <ChevronRight size={15} /></Link>
        </div>
      </nav>

      {/* Hero */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 pt-20 pb-32">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-950 border border-brand-800/60 text-brand-400 text-xs font-medium mb-8">
            <Sparkles size={12} />
            Powered by Groq LLM · RAG Architecture
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white leading-[1.1] tracking-tight mb-6">
            Understand research
            <span className="block bg-gradient-to-r from-brand-400 to-brand-600 bg-clip-text text-transparent">
              papers instantly
            </span>
          </h1>

          <p className="text-lg text-gray-400 leading-relaxed mb-10 max-w-xl mx-auto">
            Upload any PDF research paper and chat with it using AI. Get summaries, extract insights,
            and ask questions — all powered by advanced language models.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/auth" className="btn-primary px-7 py-3 text-base">
              <FileText size={18} />
              Upload Your First Paper
            </Link>
            <Link to="/auth" className="btn-secondary px-7 py-3 text-base">
              <BookOpen size={18} />
              See How It Works
            </Link>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex items-center justify-center gap-12 mt-20 pt-12 border-t border-white/5"
        >
          {stats.map(({ value, label }) => (
            <div key={label} className="text-center">
              <div className="text-3xl font-bold text-white">{value}</div>
              <div className="text-sm text-gray-500 mt-1">{label}</div>
            </div>
          ))}
        </motion.div>

        {/* Mock UI Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-20 relative"
        >
          <div className="relative card border-white/10 rounded-2xl overflow-hidden shadow-2xl">
            {/* Window chrome */}
            <div className="flex items-center gap-2 px-4 py-3 bg-surface-100 border-b border-white/5">
              <div className="w-3 h-3 rounded-full bg-red-500/60" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <div className="w-3 h-3 rounded-full bg-green-500/60" />
              <span className="text-xs text-gray-500 ml-2 font-mono">ResearchAI — Attention Is All You Need.pdf</span>
            </div>
            <div className="grid grid-cols-5 h-80">
              {/* Sidebar */}
              <div className="col-span-2 bg-surface-50 border-r border-white/5 p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-3">Summary</div>
                <div className="space-y-2">
                  {[100, 80, 90, 70, 85].map((w, i) => (
                    <div key={i} className="skeleton h-2.5 rounded" style={{ width: `${w}%` }} />
                  ))}
                </div>
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-3 mt-5">Key Insights</div>
                <div className="space-y-2">
                  {[3, 3, 2].map((_, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 flex-shrink-0" />
                      <div className="skeleton h-2.5 rounded flex-1" />
                    </div>
                  ))}
                </div>
              </div>
              {/* Chat */}
              <div className="col-span-3 p-4 flex flex-col gap-3">
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-surface-200 flex-shrink-0 mt-0.5" />
                  <div className="skeleton h-16 rounded-lg flex-1" />
                </div>
                <div className="flex gap-3 flex-row-reverse">
                  <div className="w-6 h-6 rounded-full bg-brand-600 flex-shrink-0 mt-0.5" />
                  <div className="skeleton h-10 rounded-lg flex-1" />
                </div>
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-surface-200 flex-shrink-0 mt-0.5" />
                  <div className="skeleton h-20 rounded-lg flex-1" />
                </div>
                {/* Input */}
                <div className="mt-auto flex gap-2 items-center">
                  <div className="flex-1 h-9 bg-surface-200 rounded-lg border border-white/5" />
                  <div className="w-9 h-9 bg-brand-600 rounded-lg flex-shrink-0" />
                </div>
              </div>
            </div>
          </div>
          {/* Glow */}
          <div className="absolute inset-0 bg-brand-500/5 rounded-2xl blur-xl -z-10 scale-105" />
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-24"
        >
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card p-5 hover:border-brand-800/40 transition-colors">
              <div className="w-9 h-9 bg-brand-950 border border-brand-800/40 rounded-lg flex items-center justify-center mb-4">
                <Icon size={18} className="text-brand-400" />
              </div>
              <h3 className="font-semibold text-white mb-2">{title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 py-8">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-sm text-gray-500">
          <span>© 2025 ResearchAI. Built with Groq + MongoDB + React.</span>
          <Link to="/auth" className="text-brand-400 hover:text-brand-300">Get started →</Link>
        </div>
      </footer>
    </div>
  );
}
