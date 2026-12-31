import { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  AlertCircle,
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  STORE_CONTACT,
  VALIDATION,
  type ChatMessage,
} from '../types';
import {
  getChatErrorMessage,
  getInstantStoreReply,
  logChatError,
  normalizeChatSenderName,
  QUICK_CHAT_QUESTIONS,
  sendChatMessage,
} from '../utils/chat';

interface FloatingChatWidgetProps {
  liftOnMobile?: boolean;
  onExpandFullChat: () => void;
}

export function FloatingChatWidget({
  liftOnMobile = false,
  onExpandFullChat,
}: FloatingChatWidgetProps) {
  const { authReady, user, profile, isAdmin, signInWithGoogle, authLoading, notify } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setChatError(null);
      setSendError(null);
      setLoadingMessages(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open || !authReady || !user || isAdmin) {
      setLoadingMessages(false);
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    setLoadingMessages(true);
    setChatError(null);
    const path = `chats/${user.uid}/messages`;

    void user
      .getIdToken()
      .then(() => {
        if (cancelled) return;
        const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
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
            logChatError('widget-list-messages', path, error);
            setLoadingMessages(false);
            setChatError(getChatErrorMessage(error));
          }
        );
      })
      .catch((error) => {
        if (cancelled) return;
        logChatError('widget-get-token', path, error);
        setLoadingMessages(false);
        setChatError(getChatErrorMessage(error));
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [open, authReady, user, isAdmin, retryKey]);

  useEffect(() => {
    if (open && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [open, messages.length]);

  const sendText = async (rawText: string) => {
    if (!user || isAdmin || sending) return;
    const text = rawText.trim().slice(0, VALIDATION.CHAT_MSG_MAX);
    if (!text) return;

    setSending(true);
    setSendError(null);
    const senderName = normalizeChatSenderName(
      profile?.displayName || user.displayName,
      user.email
    );

    try {
      await sendChatMessage({
        user,
        chatId: user.uid,
        senderName,
        senderRole: 'customer',
        text,
      });
      setDraft('');
      setChatError(null);
    } catch (error) {
      logChatError('widget-send-message', `chats/${user.uid}/messages`, error);
      const message = getChatErrorMessage(error);
      setSendError(message);
      notify(message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void sendText(draft);
  };

  const positionClass = liftOnMobile
    ? 'bottom-20 lg:bottom-5 left-3 right-3 sm:right-auto sm:left-5 max-h-[calc(100dvh-5.75rem)] lg:max-h-[calc(100dvh-2.25rem)]'
    : 'bottom-3 sm:bottom-5 left-3 right-3 sm:right-auto sm:left-5 max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.25rem)]';

  const canSend = Boolean(user && !isAdmin && user.emailVerified && !sending);

  return (
    <div
      className={`fixed ${positionClass} z-50 flex flex-col items-start pointer-events-none`}
    >
      {open && (
        <div
          role="dialog"
          aria-label="Amaru Live Chat"
          className="pointer-events-auto mb-2 sm:mb-3 w-full sm:w-[360px] flex-1 min-h-0 sm:flex-none sm:h-[480px] sm:max-h-[calc(100dvh-6rem)] bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] shadow-xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl leading-none tracking-[0.04em]">
                Amaru Live Chat
              </p>
              <p className="text-[11px] text-white/80 mt-0.5 truncate">
                {STORE_CONTACT.addressLine1}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Open full Live Chat page"
                onClick={() => {
                  setOpen(false);
                  onExpandFullChat();
                }}
                className="p-1.5 text-white/85 hover:text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="Close Live Chat widget"
                onClick={() => setOpen(false)}
                className="p-1.5 text-white/85 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Direct Store Contact Bar */}
          <div className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-[#F2F1EE] dark:bg-[#1D201E] border-b border-[#E6E5E1] dark:border-[#282C2A] flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] text-[#4B4945] dark:text-[#C9C7C1] shrink-0">
            <a
              href={STORE_CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors"
            >
              <Phone className="w-3 h-3" strokeWidth={1.5} />
              WhatsApp {STORE_CONTACT.phoneDisplay}
            </a>
            <a
              href={`mailto:${STORE_CONTACT.email}`}
              className="inline-flex items-center gap-1 hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors truncate"
            >
              <Mail className="w-3 h-3 shrink-0" strokeWidth={1.5} />
              Email us
            </a>
          </div>

          {/* Body */}
          {!user ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
              <p className="text-xs text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed">
                Chat live with the Amaru Fashion Store team for sizing, availability, and orders—or
                reach us directly at Rustenburg Mall.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle()}
                className="w-full py-2.5 bg-[#111110] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#1F3A32] dark:hover:bg-[#3A7F69] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google to Chat'}
              </button>
              <a
                href={STORE_CONTACT.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full py-2 text-center border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] transition-colors"
              >
                Message on WhatsApp
              </a>
              <div className="pt-2.5 border-t border-[#F2F1EE] dark:border-[#222624] text-[11px] text-[#666460] dark:text-[#9E9B94] space-y-1">
                <p className="flex items-start gap-1.5">
                  <MapPin
                    className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1F3A32] dark:text-[#66B99C]"
                    strokeWidth={1.5}
                  />
                  <span>{STORE_CONTACT.fullAddress}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Mail
                    className="w-3.5 h-3.5 shrink-0 text-[#1F3A32] dark:text-[#66B99C]"
                    strokeWidth={1.5}
                  />
                  <a href={`mailto:${STORE_CONTACT.email}`} className="hover:underline">
                    {STORE_CONTACT.email}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone
                    className="w-3.5 h-3.5 shrink-0 text-[#1F3A32] dark:text-[#66B99C]"
                    strokeWidth={1.5}
                  />
                  <a href={STORE_CONTACT.phoneHref} className="hover:underline">
                    {STORE_CONTACT.phoneDisplay}
                  </a>
                </p>
              </div>
            </div>
          ) : isAdmin ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
              <p className="text-xs text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed">
                You are signed in as store administrator. Open the full Live Chat Inbox to view and
                reply to all active customer conversations.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExpandFullChat();
                }}
                className="w-full py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer"
              >
                Open Admin Chat Inbox
              </button>
            </div>
          ) : (
            <>
              {!user.emailVerified && (
                <div className="px-3.5 py-2 bg-[#FEF3C7] dark:bg-[#3A2B11] border-b border-[#FDE68A] dark:border-[#6B4D18] text-[11px] text-[#92400E] dark:text-[#FCD34D] shrink-0">
                  Please verify your Google email to send live chat messages.
                </div>
              )}

              {(chatError || sendError) && (
                <div
                  role="alert"
                  className="px-3.5 py-2 bg-[#FEF2F2] dark:bg-[#2C1616] border-b border-[#FECACA] dark:border-[#5C2525] text-[11px] text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-2 shrink-0"
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{sendError || chatError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setChatError(null);
                      setSendError(null);
                      setRetryKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-[#FCA5A5] dark:border-[#7F3939] text-[10px] font-medium cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              )}

              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-2.5 bg-white dark:bg-[#151716]"
              >
                {loadingMessages ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-8 w-2/3 bg-[#F2F1EE] dark:bg-[#1D201E]" />
                    <div className="h-8 w-1/2 bg-[#F2F1EE] dark:bg-[#1D201E] ml-auto" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center px-2 py-3 space-y-3">
                    <div>
                      <p className="font-display text-lg text-[#111110] dark:text-[#F4F3EF] mb-0.5">
                        How may we assist you?
                      </p>
                      <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                        Ask below or tap a quick question for instant store info.
                      </p>
                    </div>
                    <div className="w-full space-y-1.5">
                      {QUICK_CHAT_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={!canSend}
                          onClick={() => void sendText(q)}
                          className="w-full text-left px-3 py-1.5 bg-[#FAFAFA] dark:bg-[#1D201E] border border-[#E6E5E1] dark:border-[#2E3330] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] text-[11px] text-[#111110] dark:text-[#F4F3EF] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === user.uid;
                    const instantReply =
                      msg.senderRole === 'customer' ? getInstantStoreReply(msg.text) : null;
                    const isLatest = idx === messages.length - 1;
                    const showPendingNotice =
                      isLatest && msg.senderRole === 'customer' && !instantReply;

                    return (
                      <div key={msg.id} className="space-y-2">
                        <div
                          className={`flex flex-col max-w-[85%] ${isMine ? 'ml-auto items-end' : 'items-start'}`}
                        >
                          <span className="text-[10px] text-[#8E8B85] dark:text-[#84817B] mb-0.5">
                            {msg.senderRole === 'admin' ? 'Amaru Atelier' : 'You'} ·{' '}
                            {formatDate(msg.createdAt, true)}
                          </span>
                          <div
                            className={`px-3 py-1.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              isMine
                                ? 'bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                                : 'bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF]'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>

                        {instantReply && (
                          <div className="flex flex-col max-w-[90%] items-start">
                            <span className="text-[10px] text-[#8E8B85] dark:text-[#84817B] mb-0.5">
                              Amaru Store · Instant Info
                            </span>
                            <div className="px-3 py-2 text-xs leading-relaxed bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF] border border-[#E6E5E1] dark:border-[#2E3330]">
                              {instantReply}
                            </div>
                          </div>
                        )}

                        {showPendingNotice && (
                          <p className="text-[10px] text-[#8E8B85] dark:text-[#9E9B94] leading-relaxed">
                            Sent to our Rustenburg Mall team. For an immediate reply,{' '}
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
                onSubmit={handleSend}
                className="p-2 sm:p-3 border-t border-[#E6E5E1] dark:border-[#282C2A] bg-[#FAFAFA] dark:bg-[#0D0E0D] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={!canSend}
                  maxLength={VALIDATION.CHAT_MSG_MAX}
                  placeholder={
                    !user.emailVerified ? 'Verify email to chat' : 'Write a message...'
                  }
                  className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-[#151716] border border-[#D4D2CC] dark:border-[#393F3C] text-xs text-[#111110] dark:text-[#F4F3EF] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81] disabled:bg-[#F2F1EE] dark:disabled:bg-[#1D201E]"
                />
                <button
                  type="submit"
                  disabled={!canSend || !draft.trim()}
                  aria-label="Send message"
                  className="p-2 bg-[#111110] dark:bg-[#2E6A57] text-white hover:bg-[#1F3A32] dark:hover:bg-[#3A7F69] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Minimize Live Chat' : 'Open Live Chat'}
        className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium shadow-md hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {open ? (
          <>
            <X className="w-4 h-4" strokeWidth={1.75} />
            Close Chat
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
            Live Chat
          </>
        )}
      </button>
    </div>
  );
}
