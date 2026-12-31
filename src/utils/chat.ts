import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  ABSA_BANK_DETAILS,
  EXPRESS_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  PAYMENT_METHODS,
  SIZES,
  STANDARD_SHIPPING_FEE,
  STORE_CONTACT,
  VALIDATION,
  WELCOME15_MIN_SUBTOTAL,
  formatCurrency,
} from '../types';

export const QUICK_CHAT_QUESTIONS = [
  'Where are you located?',
  'How long does shipping take?',
  'How can I contact you?',
] as const;

/**
 * Deterministic instant reply for common store questions using verified store data.
 * Never makes external API calls and never spoofs a human admin message in Firestore.
 */
export function getInstantStoreReply(text: string): string | null {
  const q = text.toLowerCase();

  if (
    /\b(where|locat\w*|address|shop|mall|rustenburg|find you|direction\w*|visit|pickup|pick up)\b/.test(q)
  ) {
    return `We are located at ${STORE_CONTACT.fullAddress}. Free Boutique Pickup is ready in 24 hours, or reach us on WhatsApp at ${STORE_CONTACT.phoneDisplay}.`;
  }

  if (
    /\b(phone|whatsapp|number\w*|call|email\w*|mail|contact\w*|reach|hour\w*|open)\b/.test(q)
  ) {
    return `Contact our Rustenburg Mall boutique on WhatsApp / phone at ${STORE_CONTACT.phoneDisplay} or email ${STORE_CONTACT.email}.`;
  }

  if (
    /\b(ship\w*|deliver\w*|courier\w*|postage|freight|fee\w*|cost\w*|how long|dispatch\w*|express)\b/.test(q)
  ) {
    return `Standard Atelier Courier (3–5 business days) is ${formatCurrency(STANDARD_SHIPPING_FEE)}, Express Air Delivery (1–2 business days) is ${formatCurrency(EXPRESS_SHIPPING_FEE)}, and Boutique Pickup is free (ready in 24 hours). Orders over ${formatCurrency(FREE_SHIPPING_THRESHOLD)} qualify for free standard shipping.`;
  }

  if (/\b(pay\w*|card\w*|cash|eft|bank\w*|absa|transfer|checkout|cod)\b/.test(q)) {
    return `We accept ${PAYMENT_METHODS.join(', ')}. For EFT transfers, we bank with ${ABSA_BANK_DETAILS.bankName} (Universal Branch Code ${ABSA_BANK_DETAILS.branchCode}) — select Bank Transfer at checkout for full instructions.`;
  }

  if (/\b(siz\w*|fit\w*|measur\w*|tailor\w*|alter\w*|sleeve\w*|length|xs|xl)\b/.test(q)) {
    return `Our pieces come in sizes ${SIZES.join(', ')}. For specific fit measurements or tailoring adjustments, leave your question here or WhatsApp ${STORE_CONTACT.phoneDisplay}.`;
  }

  if (/\b(promo\w*|discount\w*|code\w*|coupon\w*|voucher\w*|sale\w*|offer\w*|welcome15|amaru10|freeship)\b/.test(q)) {
    return `Active checkout codes: AMARU10 (10% off), WELCOME15 (15% off orders over ${formatCurrency(WELCOME15_MIN_SUBTOTAL)}), and FREESHIP (complimentary standard shipping).`;
  }

  return null;
}

export interface SendChatMessageParams {
  user: User;
  chatId: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  text: string;
}

export function normalizeChatSenderName(rawName?: string | null, email?: string | null): string {
  const trimmed = (rawName || '').trim();
  if (trimmed.length > 0) return trimmed.slice(0, VALIDATION.NAME_MAX);
  const emailPrefix = (email?.split('@')[0] || '').trim();
  if (emailPrefix.length > 0) return emailPrefix.slice(0, VALIDATION.NAME_MAX);
  return 'Member';
}

export function getChatErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Unable to access live chat right now. Please sign out, sign back in with a verified Google account, or retry.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'You appear to be offline. Check your connection and try again.';
  }
  if (lower.includes('not-found')) {
    return 'This conversation could not be found. Please retry sending your message.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Your session expired. Please sign in with Google to continue chatting.';
  }
  return 'Unable to sync live chat messages right now. Please try again.';
}

export function logChatError(context: string, path: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`LiveChat error [${context}] (${path}):`, message);
}

/**
 * Atomically sends a chat message and creates or updates the parent thread
 * based on live Firestore state rather than potentially stale React state.
 */
export async function sendChatMessage({
  user,
  chatId,
  senderName,
  senderRole,
  text,
}: SendChatMessageParams): Promise<{ createdThread: boolean }> {
  const cleanText = text.trim().slice(0, VALIDATION.CHAT_MSG_MAX);
  if (!cleanText) {
    return { createdThread: false };
  }

  if (!user.emailVerified) {
    throw new Error('Please verify your email address before sending live chat messages.');
  }

  // Ensure auth ID token is minted and attached before Firestore evaluates rules.
  await user.getIdToken();

  const safeName = normalizeChatSenderName(senderName, user.email);
  const chatRef = doc(db, 'chats', chatId);
  const msgRef = doc(collection(db, 'chats', chatId, 'messages'));

  const threadSnap = await getDoc(chatRef);
  const batch = writeBatch(db);
  const createdThread = !threadSnap.exists();

  if (createdThread) {
    if (senderRole !== 'customer') {
      throw new Error('This customer conversation does not exist yet.');
    }
    batch.set(chatRef, {
      userId: user.uid,
      customerName: safeName,
      lastMessage: cleanText.slice(0, 500),
      lastSenderRole: 'customer',
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    const updatePayload: Record<string, unknown> = {
      lastMessage: cleanText.slice(0, 500),
      lastSenderRole: senderRole,
      status: 'Open',
      updatedAt: serverTimestamp(),
    };
    if (senderRole === 'customer') {
      updatePayload.customerName = safeName;
    }
    batch.update(chatRef, updatePayload);
  }

  batch.set(msgRef, {
    chatId,
    senderId: user.uid,
    senderName: safeName,
    senderRole,
    text: cleanText,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return { createdThread };
}
