import { useState, useEffect, useRef } from 'react';
import { StickyNote, Wand2, Loader2, Save, Check } from 'lucide-react';
import { notesService, aiService } from '../../services/paperService';
import toast from 'react-hot-toast';

export default function NotesPanel({ paperId }) {
  const [notes, setNotes] = useState('');
  const [aiNotes, setAiNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [tab, setTab] = useState('my'); // 'my' | 'ai'
  const autoSaveRef = useRef(null);
  const latestNotes = useRef('');
  const dirty = useRef(false);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const { data } = await notesService.get(paperId);
        if (data.notes) {
          setNotes(data.notes.content || '');
          latestNotes.current = data.notes.content || '';
          setAiNotes(data.notes.aiNotes?.content || '');
        }
      } catch {}
    };
    if (paperId) fetchNotes();
  }, [paperId]);

  // Don't lose the last second of typing when the user switches tabs or leaves the page.
  useEffect(() => () => {
    clearTimeout(autoSaveRef.current);
    if (dirty.current) notesService.save(paperId, latestNotes.current).catch(() => {});
  }, [paperId]);

  const handleNotesChange = (value) => {
    setNotes(value);
    latestNotes.current = value;
    dirty.current = true;
    setSaved(false);
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => saveNotes(value), 1500);
  };

  const saveNotes = async (content = notes) => {
    setSaving(true);
    try {
      await notesService.save(paperId, content);
      if (latestNotes.current === content) dirty.current = false;
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      toast.error('Failed to save notes');
    } finally {
      setSaving(false);
    }
  };

  const generateAI = async () => {
    setGenerating(true);
    try {
      const { data } = await aiService.generateNotes(paperId);
      setAiNotes(data.aiNotes);
      setTab('ai');
      toast.success('AI notes generated!');
    } catch {
      toast.error('Failed to generate AI notes');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-3 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote size={14} className="text-brand-400" />
          <span className="text-sm font-semibold text-white">Notes</span>
        </div>
        <button
          onClick={generateAI}
          disabled={generating}
          className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 transition-colors"
        >
          {generating ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
          AI Notes
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-100 rounded-lg p-0.5">
        {[{ id: 'my', label: 'My Notes' }, { id: 'ai', label: 'AI Notes' }].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-1.5 text-xs rounded-md font-medium transition-all ${
              tab === t.id ? 'bg-surface-200 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'my' ? (
        <div className="flex flex-col flex-1 min-h-0">
          <textarea
            value={notes}
            onChange={e => handleNotesChange(e.target.value)}
            placeholder="Take notes about this paper... (auto-saved)"
            className="flex-1 min-h-[200px] w-full bg-surface-100 border border-white/8 rounded-lg p-3 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:border-brand-500/40 resize-none leading-relaxed transition-colors"
          />
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-gray-600">{notes.length} chars</span>
            <button
              onClick={() => saveNotes()}
              disabled={saving}
              className={`flex items-center gap-1 text-xs transition-colors ${
                saved ? 'text-green-400' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {saving ? (
                <><Loader2 size={11} className="animate-spin" /> Saving...</>
              ) : saved ? (
                <><Check size={11} /> Saved</>
              ) : (
                <><Save size={11} /> Save</>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1">
          {aiNotes ? (
            <div className="bg-surface-100 border border-white/5 rounded-lg p-3 text-xs text-gray-300 leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto ai-prose">
              {aiNotes}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="w-10 h-10 bg-purple-500/10 rounded-xl flex items-center justify-center mb-3">
                <Wand2 size={18} className="text-purple-400" />
              </div>
              <p className="text-xs text-gray-500 mb-3">No AI notes yet</p>
              <button onClick={generateAI} disabled={generating} className="btn-primary text-xs py-1.5">
                {generating ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                Generate AI Notes
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
