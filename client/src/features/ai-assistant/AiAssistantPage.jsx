import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Plus,
  ShieldCheck,
  MessageSquare,
  Trash2,
  Loader2,
  Eraser,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Skeleton';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { aiService } from '../../services/insightsService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getCurrentPeriodKey } from '../../utils/formatters';

const STARTER_PROMPTS = [
  'How much did I spend this month?',
  'What is my largest expense category?',
  'Summarize my financial activity.',
  'Which budgets are close to their limits?',
  'How much do I need to save monthly for my goal?',
  'Compare my spending with last month.',
];

function formatMessageTime(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

const TONE_BORDER = {
  positive: 'var(--mm-success)',
  warning: 'var(--mm-warning)',
  danger: 'var(--mm-danger)',
  neutral: 'var(--mm-border-strong)',
};

export function AiAssistantPage() {
  const { user, isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const messagesEndRef = useRef(null);

  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [sendError, setSendError] = useState('');
  const [prompt, setPrompt] = useState('');
  const [inputError, setInputError] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const saveHistoryEnabled = user?.aiPrivacy?.saveHistory !== false;

  const loadThreads = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingThreads(true);
    setError(null);
    try {
      const list = await aiService.listThreads();
      setThreads(list);
      if (list.length && !activeThreadId) {
        setActiveThreadId(list[0]._id || list[0].id);
      }
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load AI conversations.');
      }
    } finally {
      setLoadingThreads(false);
    }
  }, [isAuthenticated, activeThreadId]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!isAuthenticated || !activeThreadId) return;
    setLoadingMessages(true);
    aiService
      .getThread(activeThreadId)
      .then((thread) => setMessages(thread?.messages || []))
      .catch(() => setMessages([]))
      .finally(() => setLoadingMessages(false));
  }, [isAuthenticated, activeThreadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleNewThread() {
    setSendError('');
    if (!saveHistoryEnabled) {
      setActiveThreadId(null);
      setMessages([]);
      return;
    }
    try {
      const created = await aiService.createThread();
      const id = created._id || created.id;
      if (id) {
        setThreads((prev) => [created, ...prev]);
        setActiveThreadId(id);
      }
      setMessages([]);
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not create conversation', description: err?.message });
    }
  }

  async function handleDeleteThread(id, e) {
    e.stopPropagation();
    try {
      await aiService.deleteThread(id);
      const remaining = threads.filter((t) => (t._id || t.id) !== id);
      setThreads(remaining);
      if (activeThreadId === id) {
        setActiveThreadId(remaining[0]?._id || remaining[0]?.id || null);
        setMessages([]);
      }
    } catch (err) {
      addToast({ variant: 'error', title: 'Delete failed', description: err?.message });
    }
  }

  async function handleClearAll() {
    setClearing(true);
    try {
      await aiService.clearAllThreads();
      setThreads([]);
      setActiveThreadId(null);
      setMessages([]);
      setClearConfirmOpen(false);
      addToast({ variant: 'success', title: 'Conversation history cleared' });
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not clear history', description: err?.message });
    } finally {
      setClearing(false);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setInputError('Enter a question for the AI Finance Assistant.');
      return;
    }
    if (trimmed.length > 2000) {
      setInputError('Prompt must be 2,000 characters or fewer.');
      return;
    }
    setInputError('');
    setSendError('');
    setSending(true);

    const optimisticUserMsg = {
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setPrompt('');

    try {
      const res = await aiService.sendMessage(saveHistoryEnabled ? activeThreadId : null, {
        prompt: trimmed,
        periodKey: getCurrentPeriodKey(),
      });

      if (res?.threadId && res.threadId !== activeThreadId) {
        setActiveThreadId(res.threadId);
        loadThreads();
      }
      if (res?.message) {
        setMessages((prev) => [...prev, res.message]);
      }
    } catch (err) {
      setSendError(err?.message || 'Unable to reach AI Finance Assistant.');
      addToast({ variant: 'error', title: 'Assistant request failed', description: err?.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Finance Assistant"
        description="Read-only financial advisor grounded strictly in your verified backend ledger calculations."
        actions={
          <>
            {threads.length ? (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={Eraser}
                onClick={() => setClearConfirmOpen(true)}
              >
                Clear History
              </Button>
            ) : null}
            <Button variant="outline" size="sm" leftIcon={Plus} onClick={handleNewThread}>
              New Conversation
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Chat History Sidebar */}
        <Card className="p-4 lg:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
              Chat History
            </p>
            {!saveHistoryEnabled ? (
              <Badge variant="warning">
                <Lock className="h-3 w-3" />
                Private
              </Badge>
            ) : null}
          </div>

          <div className="mt-3 space-y-1.5">
            {error ? (
              <ErrorState description={error} onRetry={loadThreads} />
            ) : loadingThreads ? (
              <Skeleton className="h-24 w-full" />
            ) : !threads.length ? (
              <EmptyState
                icon={MessageSquare}
                title={saveHistoryEnabled ? 'No saved threads' : 'History saving disabled'}
                description={
                  saveHistoryEnabled
                    ? 'Ask a financial question to start your first saved conversation.'
                    : 'Privacy mode is active in Settings; messages are not stored.'
                }
                className="py-8"
              />
            ) : (
              threads.map((t) => {
                const id = t._id || t.id;
                const active = id === activeThreadId;
                return (
                  <div
                    key={id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveThreadId(id)}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveThreadId(id)}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--mm-primary-soft)' : 'transparent',
                      color: active ? 'var(--mm-primary)' : 'var(--mm-text-secondary)',
                    }}
                  >
                    <span className="truncate">{t.title || 'Financial Chat'}</span>
                    <button
                      type="button"
                      aria-label="Delete conversation"
                      onClick={(e) => handleDeleteThread(id, e)}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Conversational Workspace */}
        <Card className="flex min-h-[560px] flex-col lg:col-span-3">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
            style={{ borderColor: 'var(--mm-border)' }}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--mm-secondary)' }} />
              <span className="text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
                MoneyMate Advisor
              </span>
            </div>
            <div className="flex items-center gap-2">
              {messages.length ? (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--mm-muted)' }}
                >
                  Clear View
                </button>
              ) : null}
              <Badge variant="indigo">
                <ShieldCheck className="h-3 w-3" />
                Read-Only • Verified Math
              </Badge>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {loadingMessages ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-2/3 ml-auto" />
                <Skeleton className="h-28 w-3/4" />
              </div>
            ) : !messages.length ? (
              <div className="flex h-full flex-col justify-center">
                <div className="mx-auto max-w-2xl text-center">
                  <div
                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'var(--mm-secondary-soft)', color: 'var(--mm-secondary)' }}
                  >
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h2 className="font-display text-lg font-bold" style={{ color: 'var(--mm-text)' }}>
                    Ask anything about your personal finances
                  </h2>
                  <p className="mt-1.5 text-xs leading-5" style={{ color: 'var(--mm-muted)' }}>
                    Every response distinguishes verified backend facts from suggestions, never modifies your
                    ledger, and falls back to deterministic summaries if no AI provider key is set.
                  </p>
                  <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {STARTER_PROMPTS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setPrompt(item);
                          setInputError('');
                        }}
                        className="rounded-xl border p-3 text-left text-xs font-medium transition-colors cursor-pointer hover:bg-[var(--mm-elevated)]"
                        style={{
                          borderColor: 'var(--mm-border)',
                          color: 'var(--mm-text-secondary)',
                        }}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                return (
                  <div key={msg._id || idx} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className="max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap"
                      style={{
                        backgroundColor: isUser ? 'var(--mm-primary)' : 'var(--mm-elevated)',
                        color: isUser ? '#FFFFFF' : 'var(--mm-text)',
                      }}
                    >
                      {!isUser ? (
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <Badge variant={msg.isAiGenerated ? 'indigo' : 'neutral'}>
                            {msg.isAiGenerated ? `AI • ${msg.model || 'LLM'}` : 'Verified Non-AI Summary'}
                          </Badge>
                          {msg.providerNotice ? (
                            <span className="text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                              {msg.providerNotice}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                      {msg.content}
                    </div>

                    {/* Financial Insight Cards */}
                    {!isUser && Array.isArray(msg.insightCards) && msg.insightCards.length > 0 ? (
                      <div className="mt-2.5 grid w-full max-w-[88%] grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {msg.insightCards.map((card, cIdx) => (
                          <div
                            key={cIdx}
                            className="rounded-xl border p-3"
                            style={{
                              backgroundColor: 'var(--mm-bg)',
                              borderColor: TONE_BORDER[card.tone] || 'var(--mm-border)',
                            }}
                          >
                            <p className="text-[11px] font-medium" style={{ color: 'var(--mm-muted)' }}>
                              {card.label}
                            </p>
                            <p className="mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--mm-text)' }}>
                              {card.value}
                            </p>
                            {card.detail ? (
                              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--mm-text-secondary)' }}>
                                {card.detail}
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <span className="mt-1 px-1 text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}

            {sending ? (
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--mm-muted)' }}>
                <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--mm-secondary)' }} />
                Computing verified figures &amp; generating insight...
              </div>
            ) : null}

            {sendError ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--mm-danger-soft)',
                  borderColor: 'var(--mm-danger)',
                  color: 'var(--mm-text)',
                }}
              >
                <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--mm-danger)' }} />
                <span>{sendError}</span>
              </div>
            ) : null}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="border-t p-4"
            style={{ borderColor: 'var(--mm-border)' }}
            noValidate
          >
            <div className="flex gap-2.5">
              <input
                type="text"
                aria-label="Ask AI Finance Assistant"
                placeholder="Ask about spending trends, budgets, or monthly goal targets..."
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (inputError) setInputError('');
                }}
                className="h-10 flex-1 rounded-xl border px-3.5 text-sm placeholder:text-[var(--mm-muted)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--mm-bg)',
                  borderColor: inputError ? 'var(--mm-danger)' : 'var(--mm-border-strong)',
                  color: 'var(--mm-text)',
                }}
              />
              <Button type="submit" loading={sending} rightIcon={Send}>
                Send
              </Button>
            </div>
            {inputError ? (
              <p role="alert" className="mt-1.5 text-xs" style={{ color: 'var(--mm-danger)' }}>
                {inputError}
              </p>
            ) : (
              <p className="mt-2 text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                Informational guidance only — not regulated financial, tax, or legal advice.
              </p>
            )}
          </form>
        </Card>
      </div>

      <ConfirmModal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleClearAll}
        loading={clearing}
        title="Clear All Conversations"
        message="Permanently delete all saved AI Assistant conversation threads from your account?"
        confirmLabel="Clear All"
      />
    </div>
  );
}
