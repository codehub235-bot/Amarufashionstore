import { useEffect, useState } from 'react';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type AuthModalMode = 'signup' | 'login';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
}

const SHOPPER_BENEFITS = [
  'Faster checkout with saved Rustenburg or courier address',
  'Track active orders and reorder past favourites in one click',
  'Save pieces to your cloud wishlist across all devices',
  'Chat directly with our Shop no 30 Rustenburg Mall stylists',
] as const;

export function AuthModal({ open, initialMode = 'signup', onClose }: AuthModalProps) {
  const { user, authLoading, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, open]);

  useEffect(() => {
    if (open && user) {
      onClose();
    }
  }, [open, user, onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isSignUp = mode === 'signup';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-[#F2F1EE] dark:border-[#222624]">
          <div>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">
              Amaru Fashion Store · Rustenburg Mall
            </p>
            <h2
              id="auth-modal-title"
              className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal leading-tight"
            >
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Interactive Sign Up / Log In switch */}
          <div
            role="tablist"
            aria-label="Account access mode"
            className="grid grid-cols-2 p-1 bg-[#F2F1EE] dark:bg-[#1D201E] gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              onClick={() => setMode('signup')}
              className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
                isSignUp
                  ? 'bg-white dark:bg-[#2B302D] text-[#111110] dark:text-[#F4F3EF] shadow-xs'
                  : 'text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
              }`}
            >
              New User · Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isSignUp}
              onClick={() => setMode('login')}
              className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
                !isSignUp
                  ? 'bg-white dark:bg-[#2B302D] text-[#111110] dark:text-[#F4F3EF] shadow-xs'
                  : 'text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
              }`}
            >
              Returning · Log In
            </button>
          </div>

          <p className="text-sm text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed">
            {isSignUp
              ? 'New shoppers can register in seconds with Google to complete online orders in South African rands (ZAR) and manage delivery preferences.'
              : 'Log in with your Google account to access your saved bag, wishlist, styling inquiries, and order history.'}
          </p>

          <ul className="space-y-2.5 text-xs text-[#4B4945] dark:text-[#C9C7C1]">
            {SHOPPER_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <Check className="w-3.5 h-3.5 text-[#1F3A32] dark:text-[#66B99C] shrink-0 mt-0.5" strokeWidth={2} />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="btn-smooth w-full py-3 px-4 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-55 flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.8 12.23c0-.7-.06-1.4-.19-2.06H12v3.9h5.5a4.71 4.71 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z"
              />
              <path
                fill="#FFFFFF"
                opacity="0.88"
                d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.92.62-2.09.99-3.46.99-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
              />
              <path
                fill="#FFFFFF"
                opacity="0.72"
                d="M6.28 13.75A6 6 0 0 1 5.96 12c0-.61.11-1.2.32-1.75V7.61H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.39l3.21-2.64Z"
              />
              <path
                fill="#FFFFFF"
                opacity="0.95"
                d="M12 6.04c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.61l3.41 2.64c.81-2.41 3.06-4.21 5.72-4.21Z"
              />
            </svg>
            <span>
              {authLoading
                ? 'Connecting to Google...'
                : isSignUp
                  ? 'Sign Up with Google'
                  : 'Log In with Google'}
            </span>
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#666460] dark:text-[#9E9B94] text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1F3A32] dark:text-[#66B99C] shrink-0" strokeWidth={1.5} />
            Secured with Google Sign-In · Your shopping bag is preserved
          </p>
        </div>
      </div>
    </div>
  );
}
