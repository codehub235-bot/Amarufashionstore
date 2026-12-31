import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { AlertCircle, CheckCircle2, MessageSquare, RefreshCw, Send } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  getInitials,
  STORE_CONTACT,
  VALIDATION,
  type ChatMessage,
  type ChatThread,
} from '../types';
import {
  getChatErrorMessage,
  getInstantStoreReply,
  logChatError,
  normalizeChatSenderName,
  sendChatMessage,
} from '../utils/chat';

const QUICK_PROMPTS = [
  'Where are you located?',
  'How long does delivery take for local orders?',
  'Do you offer complimentary tailoring or sleeve adjustments?',
];

export function LiveChat() {
  const { authReady, user, profile, isAdmin, signInWithGoogle, authLoading, notify } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const activeChatId = isAdmin ? selectedChatId : user?.uid || '';

  // Clear local state cleanly on sign-out
  useEffect(() => {
    if (!user) {
      setThreads([]);
      setSelectedChatId('');
      setMessages([]);
      setChatError(null);
      setSendError(null);
      setLoadingMessages(false);
    }
  }, [user]);

  // Admin: subscribe to all customer threads after ID token is ready
  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    setChatError(null);

    void user
      .getIdToken()
      .then(() => {
        if (cancelled) return;
        const q = query(collection(db, 'chats'), orderBy('updatedAt', 'desc'), limit(40));
        unsubscribe = onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ChatThread, 'id'>),
            }));
            setThreads(list);
            setChatError(null);
            setSelectedChatId((prev) =>
              prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || ''
            );
          },
          (error) => {
            logChatError('admin-list-threads', 'chats', error);
            setChatError(getChatErrorMessage(error));
          }
        );
      })
      .catch((error) => {
        if (cancelled) return;
        logChatError('admin-get-token', 'chats', error);
        setChatError(getChatErrorMessage(error));
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [authReady, user, isAdmin, retryKey]);

  // Customer: subscribe to own thread document after ID token is ready
  useEffect(() => {
    if (!authReady || !user || isAdmin) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    setChatError(null);

    void user
      .getIdToken()
      .then(() => {
        if (cancelled) return;
        const ref = doc(db, 'chats', user.uid);
        unsubscribe = onSnapshot(
          ref,
          (snap) => {
            if (snap.exists()) {
              setThreads([{ id: snap.id, ...(snap.data() as Omit<ChatThread, 'id'>) }]);
            } else {
              setThreads([]);
            }
            setChatError(null);
          },
          (error) => {
            logChatError('customer-get-thread', `chats/${user.uid}`, error);
            setChatError(getChatErrorMessage(error));
          }
        );
      })
      .catch((error) => {
        if (cancelled) return;
        logChatError('customer-get-token', `chats/${user.uid}`, error);
        setChatError(getChatErrorMessage(error));
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [authReady, user, isAdmin, retryKey]);

  // Active thread messages real-time listener
  useEffect(() => {
    if (!authReady || !user || !activeChatId) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    setLoadingMessages(true);
    const path = `chats/${activeChatId}/messages`;

    void user
      .getIdToken()
      .then(() => {
        if (cancelled) return;
        const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
        unsubscribe = onSnapshot(
          q,
          (snap) => {
            setMessages(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
            );
            setLoadingMessages(false);
            setChatError(null);
          },
          (error) => {
            logChatError('list-messages', path, error);
            setLoadingMessages(false);
            setChatError(getChatErrorMessage(error));
          }
        );
      })
      .catch((error) => {
        if (cancelled) return;
        logChatError('messages-get-token', path, error);
        setLoadingMessages(false);
        setChatError(getChatErrorMessage(error));
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [authReady, user, activeChatId, retryKey]);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async (textToSend?: string) => {
    if (!user || !activeChatId || sending) return;
    const text = (textToSend ?? draft).trim().slice(0, VALIDATION.CHAT_MSG_MAX);
    if (!text) return;

    setSending(true);
    setSendError(null);
    const senderName = normalizeChatSenderName(
      profile?.displayName || user.displayName,
      user.email
    );
    const senderRole = isAdmin ? 'admin' : 'customer';

    try {
      await sendChatMessage({
        user,
        chatId: activeChatId,
        senderName,
        senderRole,
        text,
      });
      setDraft('');
      setChatError(null);
    } catch (error) {
      logChatError('send-message', `chats/${activeChatId}/messages`, error);
      const message = getChatErrorMessage(error);
      setSendError(message);
      notify(message, 'error');
    } finally {
      setSending(false);
    }
  };

  const toggleThreadStatus = async (thread: ChatThread) => {
    if (!isAdmin || !user) return;
    const nextStatus = thread.status === 'Open' ? 'Resolved' : 'Open';
    try {
      await user.getIdToken();
      await updateDoc(doc(db, 'chats', thread.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify(`Conversation marked ${nextStatus}.`, 'success');
    } catch (error) {
      logChatError('toggle-status', `chats/${thread.id}`, error);
      notify(getChatErrorMessage(error), 'error');
    }
  };

  if (!user) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh] py-16 px-6">
        <div className="max-w-xl mx-auto bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-10 text-center">
          <div className="w-12 h-12 mx-auto border border-[#D4D2CC] dark:border-[#393F3C] flex items-center justify-center mb-5">
            <MessageSquare className="w-5 h-5 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-3">
            Live Stylist Chat
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-8">
            Sign in with Google to open a private, real-time conversation with the Amaru Fashion
            Store team regarding sizing, fabric care, custom orders, or delivery updates.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void signInWithGoogle()}
              className="w-full sm:w-auto px-7 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {authLoading ? 'Signing in...' : 'Sign in with Google to Chat'}
            </button>
            <a
              href={STORE_CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-7 py-3 border border-[#D4D2CC] dark:border-[#393F3C] text-sm font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] transition-colors"
            >
              WhatsApp {STORE_CONTACT.phoneDisplay}
            </a>
          </div>

          <div className="mt-8 pt-6 border-t border-[#E6E5E1] dark:border-[#282C2A] text-xs text-[#666460] dark:text-[#9E9B94] space-y-1.5">
            <p>{STORE_CONTACT.fullAddress}</p>
            <p>
              <a
                href={`mailto:${STORE_CONTACT.email}`}
                className="hover:text-[#1F3A32] dark:hover:text-[#66B99C] underline"
              >
                {STORE_CONTACT.email}
              </a>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeThread = threads.find((t) => t.id === activeChatId);
  const canSend = Boolean(activeChatId && user.emailVerified && !sending);

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[78vh] py-10 px-6">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-[#E6E5E1] dark:border-[#282C2A]">
          <div>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">
              {isAdmin ? 'Admin Live Support Inbox' : 'Private Real-Time Thread'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal">
              Live Chat
            </h1>
          </div>
          <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
            Direct boutique support · Rustenburg Mall
          </p>
        </div>

        <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] grid lg:grid-cols-12 min-h-[540px]">
          {/* Sidebar */}
          {isAdmin ? (
            <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E6E5E1] dark:border-[#282C2A] flex flex-col">
              <div className="px-5 py-3.5 border-b border-[#E6E5E1] dark:border-[#282C2A] text-xs font-medium text-[#666460] dark:text-[#9E9B94]">
                Conversations ({threads.length})
              </div>
              {threads.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#666460] dark:text-[#9E9B94]">
                  No customer chats yet. New inquiries appear here in real time.
                </div>
              ) : (
                <div className="divide-y divide-[#F2F1EE] dark:divide-[#222624] overflow-y-auto max-h-[520px]">
                  {threads.map((thread) => {
                    const active = thread.id === activeChatId;
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => {
                          setSelectedChatId(thread.id);
                          setSendError(null);
                        }}
                        className={`w-full text-left p-4 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F2F1EE] dark:bg-[#1D201E]'
                            : 'hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] truncate">
                            {thread.customerName}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              thread.status === 'Open'
                                ? 'text-[#1F3A32] dark:text-[#66B99C]'
                                : 'text-[#8E8B85] dark:text-[#84817B]'
                            }`}
                          >
                            {thread.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#666460] dark:text-[#9E9B94] truncate mb-1">
                          {thread.lastSenderRole === 'admin' ? 'You: ' : ''}
                          {thread.lastMessage || 'Started a conversation'}
                        </p>
                        <p className="text-[11px] text-[#8E8B85] dark:text-[#84817B]">
                          {formatDate(thread.updatedAt, true)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>
          ) : (
            <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E6E5E1] dark:border-[#282C2A] p-6 bg-[#FAFAFA] dark:bg-[#0D0E0D] flex flex-col">
              <p className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-2">
                Amaru Client Services
              </p>
              <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-6">
                Our studio team responds to fit guidance, shipping timelines, and styling requests.
                Every message persists securely in your account history.
              </p>

              <p className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-2.5">
                Quick questions
              </p>
              <div className="space-y-2 mb-6">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    disabled={!canSend}
                    className="w-full text-left p-3 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] text-xs text-[#111110] dark:text-[#F4F3EF] leading-relaxed transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="mt-auto pt-4 border-t border-[#E6E5E1] dark:border-[#282C2A] text-xs text-[#666460] dark:text-[#9E9B94] space-y-1.5">
                <p className="font-medium text-[#111110] dark:text-[#F4F3EF]">
                  Direct Boutique Contact
                </p>
                <p>{STORE_CONTACT.addressLine1}</p>
                <p>{STORE_CONTACT.addressLine2}</p>
                <p>
                  <a
                    href={STORE_CONTACT.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#1F3A32] dark:hover:text-[#66B99C] underline"
                  >
                    WhatsApp: {STORE_CONTACT.phoneDisplay}
                  </a>
                </p>
                <p>
                  <a
                    href={`mailto:${STORE_CONTACT.email}`}
                    className="hover:text-[#1F3A32] dark:hover:text-[#66B99C] underline break-all"
                  >
                    {STORE_CONTACT.email}
                  </a>
                </p>
              </div>
            </aside>
          )}

          {/* Thread Panel */}
          <div className="lg:col-span-8 flex flex-col h-[540px]">
            <div className="px-6 py-3.5 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium flex items-center justify-center shrink-0">
                  {getInitials(isAdmin ? activeThread?.customerName || 'C' : 'Amaru')}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] truncate">
                    {isAdmin
                      ? activeThread?.customerName || 'Select a conversation'
                      : 'Amaru Atelier Concierge'}
                  </p>
                  <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                    {activeThread
                      ? `Thread status: ${activeThread.status}`
                      : 'Start a new conversation'}
                  </p>
                </div>
              </div>

              {isAdmin && activeThread && (
                <button
                  type="button"
                  onClick={() => void toggleThreadStatus(activeThread)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {activeThread.status === 'Open' ? 'Mark Resolved' : 'Reopen'}
                </button>
              )}
            </div>

            {!user.emailVerified && (
              <div className="px-6 py-2.5 bg-[#FEF3C7] dark:bg-[#3A2B11] border-b border-[#FDE68A] dark:border-[#6B4D18] text-xs text-[#92400E] dark:text-[#FCD34D] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Please verify your Google email address before sending messages. You can also reach
                  us on{' '}
                  <a
                    href={STORE_CONTACT.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium"
                  >
                    WhatsApp ({STORE_CONTACT.phoneDisplay})
                  </a>
                  .
                </span>
              </div>
            )}

            {(chatError || sendError) && (
              <div
                role="alert"
                className="px-6 py-3 bg-[#FEF2F2] dark:bg-[#2C1616] border-b border-[#FECACA] dark:border-[#5C2525] text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{sendError || chatError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChatError(null);
                    setSendError(null);
                    setRetryKey((k) => k + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#FCA5A5] dark:border-[#7F3939] text-[11px] font-medium hover:bg-white/60 dark:hover:bg-black/20 transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}

            <div
              ref={messagesContainerRef}
              className="flex-1 overflow-y-auto p-6 space-y-4 bg-white dark:bg-[#151716]"
            >
              {!activeChatId ? (
                <div className="h-full flex items-center justify-center text-sm text-[#666460] dark:text-[#9E9B94]">
                  Choose a customer conversation on the left to reply.
                </div>
              ) : loadingMessages ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-12 w-2/3 bg-[#F2F1EE] dark:bg-[#1D201E]" />
                  <div className="h-12 w-1/2 bg-[#F2F1EE] dark:bg-[#1D201E] ml-auto" />
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6">
                  <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-1">
                    How can we help today?
                  </p>
                  <p className="text-xs text-[#666460] dark:text-[#9E9B94] max-w-xs">
                    Send a message below or select a quick prompt to begin chatting with our team.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isMine = msg.senderId === user.uid;
                  const instantReply =
                    !isAdmin && msg.senderRole === 'customer'
                      ? getInstantStoreReply(msg.text)
                      : null;
                  const showPendingNotice =
                    !isAdmin &&
                    idx === messages.length - 1 &&
                    msg.senderRole === 'customer' &&
                    !instantReply;

                  return (
                    <div key={msg.id} className="space-y-3">
                      <div
                        className={`flex flex-col max-w-[82%] ${isMine ? 'ml-auto items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-2 text-[11px] text-[#8E8B85] dark:text-[#84817B] mb-1">
                          <span>
                            {msg.senderRole === 'admin'
                              ? `${msg.senderName} · Atelier`
                              : msg.senderName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(msg.createdAt, true)}</span>
                        </div>
                        <div
                          className={`px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                              : 'bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF]'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>

                      {instantReply && (
                        <div className="flex flex-col max-w-[85%] items-start">
                          <div className="text-[11px] text-[#8E8B85] dark:text-[#84817B] mb-1">
                            Amaru Store · Instant Info
                          </div>
                          <div className="px-4 py-2.5 text-sm leading-relaxed bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF] border border-[#E6E5E1] dark:border-[#2E3330]">
                            {instantReply}
                          </div>
                        </div>
                      )}

                      {showPendingNotice && (
                        <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
                          Message sent to our Rustenburg Mall team. For an immediate reply,{' '}
                          <a
                            href={STORE_CONTACT.whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline text-[#1F3A32] dark:text-[#66B99C]"
                          >
                            WhatsApp {STORE_CONTACT.phoneDisplay}
                          </a>
                          .
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-4 border-t border-[#E6E5E1] dark:border-[#282C2A] bg-[#FAFAFA] dark:bg-[#0D0E0D] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={!canSend}
                maxLength={VALIDATION.CHAT_MSG_MAX}
                placeholder={
                  !user.emailVerified
                    ? 'Verify your email to chat'
                    : activeChatId
                      ? 'Write a message...'
                      : 'Select a thread first'
                }
                className="flex-1 px-4 py-2.5 bg-white dark:bg-[#151716] border border-[#D4D2CC] dark:border-[#393F3C] text-sm text-[#111110] dark:text-[#F4F3EF] placeholder:text-[#8E8B85] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81] disabled:bg-[#F2F1EE] dark:disabled:bg-[#1D201E]"
              />
              <button
                type="submit"
                disabled={!canSend || !draft.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111110] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#1F3A32] dark:hover:bg-[#3A7F69] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
