import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  STORE_CONTACT,
  VALIDATION,
  type ChatMessage,
} from '../types';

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
  const [hasThread, setHasThread] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !authReady || !user || isAdmin) return;
    const ref = doc(db, 'chats', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => setHasThread(snap.exists()),
      (error) => {
        handleFirestoreError(error, OperationType.GET, `chats/${user.uid}`);
      }
    );
    return unsub;
  }, [open, authReady, user, isAdmin]);

  useEffect(() => {
    if (!open || !authReady || !user || isAdmin) {
      setMessages([]);
      return;
    }
    const path = `chats/${user.uid}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [open, authReady, user, isAdmin]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isAdmin) return;
    const text = draft.trim().slice(0, VALIDATION.CHAT_MSG_MAX);
    if (!text) return;

    setSending(true);
    const senderName = (
      profile?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Member'
    ).slice(0, 120);
    const chatRef = doc(db, 'chats', user.uid);

    try {
      if (!hasThread) {
        const msgRef = doc(collection(db, 'chats', user.uid, 'messages'));
        const batch = writeBatch(db);
        batch.set(chatRef, {
          userId: user.uid,
          customerName: senderName,
          lastMessage: text.slice(0, 500),
          lastSenderRole: 'customer',
          status: 'Open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(msgRef, {
          chatId: user.uid,
          senderId: user.uid,
          senderName,
          senderRole: 'customer',
          text,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        setHasThread(true);
      } else {
        await addDoc(collection(db, 'chats', user.uid, 'messages'), {
          chatId: user.uid,
          senderId: user.uid,
          senderName,
          senderRole: 'customer',
          text,
          createdAt: serverTimestamp(),
        });
        await updateDoc(chatRef, {
          lastMessage: text.slice(0, 500),
          lastSenderRole: 'customer',
          status: 'Open',
          updatedAt: serverTimestamp(),
        });
      }
      setDraft('');
    } catch (error) {
      notify('Could not send message. Please try again.', 'error');
      handleFirestoreError(error, OperationType.WRITE, `chats/${user.uid}/messages`);
    } finally {
      setSending(false);
    }
  };

  const positionClass = liftOnMobile ? 'bottom-20 lg:bottom-5 left-5' : 'bottom-5 left-5';

  return (
    <div className={`fixed ${positionClass} z-40 flex flex-col items-start`}>
      {open && (
        <div
          role="dialog"
          aria-label="Amaru Live Chat"
          className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[360px] bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] shadow-lg flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-xl leading-none tracking-[0.04em]">
                Amaru Live Chat
              </p>
              <p className="text-[11px] text-white/80 mt-1 truncate">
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
                className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="Close Live Chat widget"
                onClick={() => setOpen(false)}
                className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Direct Store Contact Bar */}
          <div className="px-4 py-2.5 bg-[#F2F1EE] dark:bg-[#1D201E] border-b border-[#E6E5E1] dark:border-[#282C2A] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#4B4945] dark:text-[#C9C7C1]">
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
            <div className="p-5 space-y-4">
              <p className="text-xs text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed">
                Chat live with the Amaru Fashion Store team for sizing, availability, and orders—or
                reach us directly at Rustenburg Mall.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle()}
                className="w-full py-2.5 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium hover:bg-[#1F3A32] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google to Chat'}
              </button>
              <div className="pt-3 border-t border-[#F2F1EE] dark:border-[#222624] text-[11px] text-[#666460] dark:text-[#9E9B94] space-y-1.5">
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
                  <span>{STORE_CONTACT.fullAddress}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
                  <a href={`mailto:${STORE_CONTACT.email}`} className="hover:underline">
                    {STORE_CONTACT.email}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
                  <a href={STORE_CONTACT.phoneHref} className="hover:underline">
                    {STORE_CONTACT.phoneDisplay}
                  </a>
                </p>
              </div>
            </div>
          ) : isAdmin ? (
            <div className="p-5 space-y-4">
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
              <div className="h-64 overflow-y-auto p-4 space-y-3 bg-white dark:bg-[#151716]">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-3">
                    <p className="font-display text-xl text-[#111110] dark:text-[#F4F3EF] mb-1">
                      How may we assist you?
                    </p>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
                      Send a message below for sizing, styling, or Rustenburg Mall pickup inquiries.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === user.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[85%] ${isMine ? 'ml-auto items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] text-[#8E8B85] dark:text-[#84817B] mb-0.5">
                          {msg.senderRole === 'admin' ? 'Amaru Atelier' : 'You'} ·{' '}
                          {formatDate(msg.createdAt, true)}
                        </span>
                        <div
                          className={`px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                              : 'bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF]'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={(e) => void handleSend(e)}
                className="p-3 border-t border-[#E6E5E1] dark:border-[#282C2A] bg-[#FAFAFA] dark:bg-[#0D0E0D] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                  maxLength={VALIDATION.CHAT_MSG_MAX}
                  placeholder="Write a message..."
                  className="flex-1 px-3 py-2 bg-white dark:bg-[#151716] border border-[#D4D2CC] dark:border-[#393F3C] text-xs text-[#111110] dark:text-[#F4F3EF] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="p-2 bg-[#111110] dark:bg-[#2B2E2C] text-white hover:bg-[#1F3A32] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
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
        className="inline-flex items-center gap-2 px-4 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium shadow-md hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
