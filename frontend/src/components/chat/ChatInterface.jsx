import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send, Loader2, Bot, User, ChevronDown, Trash2,
  MessageSquare, Baby, Copy, Check, BookOpen, Square
} from 'lucide-react';
import { chatService } from '../../services/paperService';
import { getToken, handleUnauthorized } from '../../services/api';
import { createSSEParser } from '../../lib/sse';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';

function MessageBubble({ msg, isStreaming }) {
  const isUser = msg.role === 'user';
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 group ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {/* Avatar */}
      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
        isUser ? 'bg-brand-600' : 'bg-surface-200 border border-white/8'
      }`}>
        {isUser ? <User size={14} /> : <Bot size={14} className="text-brand-400" />}
      </div>

      <div className={`max-w-[80%] space-y-1 ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`relative px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? 'bg-brand-600 text-white rounded-tr-sm'
            : 'bg-surface-100 border border-white/5 text-gray-200 rounded-tl-sm'
        }`}>
          <div className={`ai-prose whitespace-pre-wrap ${isStreaming ? 'typing-cursor' : ''}`}>
            {msg.content}
          </div>
        </div>

        {/* Sources */}
        {!isUser && msg.sources?.length > 0 && !isStreaming && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {msg.sources.slice(0, 3).map((src, i) => (
              <span
                key={i}
                title={src.text}
                className="text-xs text-gray-500 bg-surface-200 border border-white/5 px-2 py-0.5 rounded-full cursor-help flex items-center gap-1"
              >
                <BookOpen size={9} />
                Source {src.chunkIndex + 1}
              </span>
            ))}
          </div>
        )}

        {/* Copy button */}
        {!isUser && !isStreaming && (
          <button
            onClick={copy}
            className="opacity-0 group-hover:opacity-100 transition-opacity btn-ghost p-1 ml-1 self-start"
          >
            {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function ChatInterface({ paperId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [chatId, setChatId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [showSessions, setShowSessions] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const controllerRef = useRef(null);
  const { user } = useAuthStore();
  const eli5 = user?.preferences?.eli5Mode;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  useEffect(() => {
    loadSessions();
  }, [paperId]);

  // Cancel an in-flight answer when the panel closes so tokens aren't wasted.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const loadSessions = async () => {
    try {
      const { data } = await chatService.getSessions(paperId);
      setSessions(data.chats || []);
    } catch {}
  };

  const loadSession = async (id) => {
    if (streaming) return;
    try {
      const { data } = await chatService.getById(id);
      setMessages(data.chat.messages);
      setChatId(id);
      setShowSessions(false);
    } catch {
      toast.error('Failed to load chat');
    }
  };

  const deleteSession = async (id) => {
    try {
      await chatService.delete(id);
      setSessions(prev => prev.filter(s => s._id !== id));
      if (chatId === id) {
        setMessages([]);
        setChatId(null);
      }
    } catch {
      toast.error('Failed to delete chat');
    }
  };

  const stopStreaming = () => controllerRef.current?.abort();

  const sendMessage = useCallback(async () => {
    const question = input.trim();
    if (!question || streaming) return;

    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setMessages(prev => [...prev, { role: 'user', content: question }]);
    setStreaming(true);
    setStreamingContent('');

    const controller = new AbortController();
    controllerRef.current = controller;
    let fullContent = '';
    let sources = [];
    let streamError = null;

    try {
      const response = await fetch(`/api/ai/${paperId}/chat`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({ question, chatId, eli5: !!eli5 })
      });

      if (!response.ok) {
        if (response.status === 401) handleUnauthorized();
        let message = `Request failed (${response.status})`;
        try { message = (await response.json()).error || message; } catch { /* non-JSON body */ }
        throw new Error(message);
      }

      const parser = createSSEParser((payload) => {
        if (payload.type === 'chatId') {
          setChatId(payload.chatId);
        } else if (payload.type === 'chunk') {
          fullContent += payload.content;
          setStreamingContent(fullContent);
        } else if (payload.type === 'done') {
          sources = payload.sources || [];
        } else if (payload.type === 'error') {
          streamError = payload.message || 'The AI could not answer';
        }
      });

      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parser.push(value);
      }
      parser.flush();

      if (streamError) throw new Error(streamError);
      if (!fullContent.trim()) throw new Error('The AI returned an empty answer');

      setMessages(prev => [...prev, { role: 'assistant', content: fullContent, sources }]);
    } catch (err) {
      // Nothing is saved server-side for failed/stopped answers, so roll the UI back and let the user retry.
      setMessages(prev => prev.slice(0, -1));
      setInput(question);
      if (err.name !== 'AbortError') toast.error(err.message || 'Failed to get a response');
    } finally {
      controllerRef.current = null;
      setStreaming(false);
      setStreamingContent('');
      loadSessions();
    }
  }, [input, streaming, paperId, chatId, eli5]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const newChat = () => {
    if (streaming) return;
    setMessages([]);
    setChatId(null);
    setShowSessions(false);
  };

  const suggestedQuestions = [
    'What is the main contribution of this paper?',
    'What methodology was used?',
    'What are the key limitations?',
    'How does this compare to prior work?',
    'Summarize the results in simple terms'
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Chat header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <MessageSquare size={15} className="text-brand-400" />
          <span className="text-sm font-semibold text-white">Chat with Paper</span>
          {eli5 && (
            <span className="flex items-center gap-1 text-xs text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-full">
              <Baby size={10} />
              ELI5
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={newChat} className="btn-ghost text-xs py-1">New chat</button>
          <button
            onClick={() => setShowSessions(!showSessions)}
            className="btn-ghost text-xs py-1 flex items-center gap-1"
          >
            History <ChevronDown size={12} className={`transition-transform ${showSessions ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sessions dropdown */}
      <AnimatePresence>
        {showSessions && sessions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-white/5 overflow-hidden"
          >
            <div className="p-2 space-y-0.5 max-h-36 overflow-y-auto">
              {sessions.map(session => (
                <div
                  key={session._id}
                  className="flex items-center justify-between group hover:bg-surface-100 rounded-lg px-2 py-1.5 cursor-pointer"
                >
                  <button
                    onClick={() => loadSession(session._id)}
                    className="flex-1 text-left text-xs text-gray-300 truncate"
                  >
                    {session.title || 'Chat session'}
                  </button>
                  <button
                    onClick={() => deleteSession(session._id)}
                    className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 p-1 transition-all"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 min-h-0">
        {messages.length === 0 && !streaming ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="w-12 h-12 bg-brand-950 border border-brand-800/40 rounded-2xl flex items-center justify-center mb-4">
              <Bot size={22} className="text-brand-400" />
            </div>
            <p className="text-gray-400 text-sm mb-1">Ask anything about this paper</p>
            <p className="text-gray-600 text-xs mb-6">Answers are grounded in the paper content</p>

            {/* Suggested questions */}
            <div className="space-y-2 w-full max-w-xs">
              {suggestedQuestions.slice(0, 4).map(q => (
                <button
                  key={q}
                  onClick={() => { setInput(q); textareaRef.current?.focus(); }}
                  className="w-full text-left text-xs px-3 py-2 bg-surface-100 hover:bg-surface-200 border border-white/5 rounded-lg text-gray-400 hover:text-gray-200 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => (
              <MessageBubble key={i} msg={msg} isStreaming={false} />
            ))}
            {streaming && streamingContent && (
              <MessageBubble
                msg={{ role: 'assistant', content: streamingContent }}
                isStreaming
              />
            )}
            {streaming && !streamingContent && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-surface-200 flex items-center justify-center">
                  <Bot size={14} className="text-brand-400" />
                </div>
                <div className="flex items-center gap-1.5 px-4 py-3 bg-surface-100 rounded-2xl rounded-tl-sm">
                  {[0, 1, 2].map(i => (
                    <div
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-gray-500 animate-bounce"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/5">
        <div className="flex items-end gap-2 bg-surface-100 border border-white/8 rounded-xl px-3 py-2 focus-within:border-brand-500/40 transition-colors">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about this paper..."
            rows={1}
            className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-600 resize-none focus:outline-none max-h-32 min-h-[24px] leading-6"
            style={{ height: 'auto' }}
            onInput={e => {
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
            }}
            disabled={streaming}
            aria-label="Ask a question about this paper"
          />
          <button
            onClick={streaming ? stopStreaming : sendMessage}
            disabled={!streaming && !input.trim()}
            aria-label={streaming ? 'Stop generating' : 'Send message'}
            className="w-8 h-8 bg-brand-600 hover:bg-brand-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg flex items-center justify-center flex-shrink-0 transition-all shadow-glow"
          >
            {streaming ? <Square size={13} /> : <Send size={14} />}
          </button>
        </div>
        <p className="text-xs text-gray-600 mt-1.5 text-center">
          Press Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
