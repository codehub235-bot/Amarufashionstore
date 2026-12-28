import { useState } from 'react';
import { Scissors } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackCategory?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackCategory,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-[#F2F1EE] via-[#E8E6E1] to-[#DCDAD4] dark:from-[#1A1D1B] dark:via-[#202422] dark:to-[#272C2A] text-[#4B4945] dark:text-[#C9C7C1] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 border border-[#C9C6BE] dark:border-[#393F3C] flex items-center justify-center mb-3 bg-white/50 dark:bg-black/25">
          <Scissors className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
        </div>
        {fallbackCategory && (
          <span className="text-[11px] tracking-[0.16em] uppercase text-[#666460] dark:text-[#9E9B94] mb-1">
            {fallbackCategory}
          </span>
        )}
        <span className="font-display text-lg leading-snug text-[#111110] dark:text-[#F4F3EF] max-w-[16ch]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
