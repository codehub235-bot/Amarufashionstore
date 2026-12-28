import { useState } from 'react';
import { LogOut, Menu, Moon, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { AppView } from '../types';
import { getInitials } from '../types';
import type { AuthModalMode } from './AuthModal';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  bagCount: number;
  onOpenBag: () => void;
  onOpenAuth: (mode: AuthModalMode) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'shop', label: 'Shop' },
  { id: 'journal', label: 'Journal' },
  { id: 'chat', label: 'Live Chat' },
  { id: 'account', label: 'Account' },
  { id: 'admin', label: 'Admin' },
];

export function Header({ activeView, onNavigate, bagCount, onOpenBag, onOpenAuth }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, profile, isAdmin, signOutUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const visibleNavItems = NAV_ITEMS.filter((item) => item.id !== 'admin' || isAdmin);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayName = profile?.displayName || user?.displayName || 'Member';
  const firstName = displayName.split(' ')[0];

  return (
    <header className="sticky top-0 z-40 glass-nav transition-colors duration-150">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand logo mark + wordmark */}
        <button
          type="button"
          onClick={() => handleNav('shop')}
          className="inline-flex items-center gap-2.5 text-[#111110] dark:text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F3A32] dark:focus-visible:outline-[#4E9A81]"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.5"
              y="1.5"
              width="29"
              height="29"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M9 24L16 8L23 24"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <line
              x1="12"
              y1="19"
              x2="20"
              y2="19"
              stroke="#1F3A32"
              strokeWidth="1.75"
              className="dark:stroke-[#66B99C]"
            />
          </svg>
          <span className="font-display text-2xl font-semibold tracking-[0.14em] leading-none">
            AMARU
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {visibleNavItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`group relative py-1 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F3A32] dark:focus-visible:outline-[#4E9A81] ${
                  active
                    ? 'text-[#111110] dark:text-[#F4F3EF]'
                    : 'text-[#57544F] dark:text-[#A8A59E] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {item.label}
                <span
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#1F3A32] dark:bg-[#4E9A81] origin-left transition-transform duration-200 ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle + Sign Up / Log In + Bag */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="p-2 text-[#57544F] dark:text-[#C9C7C1] hover:text-[#111110] dark:hover:text-[#F4F3EF] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A32] dark:focus-visible:outline-[#4E9A81]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleNav('account')}
              title={`Signed in as ${displayName}`}
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 border border-[#D4D2CC] dark:border-[#393F3C] text-[13px] font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profile?.photoURL || user.photoURL ? (
                <img
                  src={profile?.photoURL || user.photoURL || ''}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-cover"
                />
              ) : (
                <span className="w-5 h-5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-[10px] flex items-center justify-center">
                  {getInitials(displayName)}
                </span>
              )}
              <span className="max-w-[90px] truncate">{firstName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-[13px] font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A32] dark:focus-visible:outline-[#4E9A81]"
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sign Up / Log In</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBag}
            className="btn-smooth flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#111110]/95 dark:bg-[#2E6A57] text-white hover:bg-[#1F3A32] dark:hover:bg-[#3A7F69] hover:shadow-md whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A32] dark:focus-visible:outline-[#4E9A81]"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">Bag ({bagCount})</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#111110] dark:text-[#F4F3EF] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-black/8 dark:border-white/10 bg-white/95 dark:bg-[#151716]/95 backdrop-blur-xl px-6 py-3 flex flex-col"
        >
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`py-3 text-left text-sm font-medium border-b border-black/5 dark:border-white/8 transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'text-[#1F3A32] dark:text-[#66B99C]'
                  : 'text-[#57544F] dark:text-[#A8A59E]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 pb-1">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleNav('account')}
                  className="text-sm font-medium text-[#111110] dark:text-[#F4F3EF] truncate cursor-pointer"
                >
                  {displayName}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOutUser();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('signup');
                }}
                className="w-full py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium cursor-pointer"
              >
                Sign Up / Log In
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
