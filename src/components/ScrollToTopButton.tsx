import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface ScrollToTopButtonProps {
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  variant?: 'storefront' | 'admin';
  threshold?: number;
}

export function ScrollToTopButton({
  scrollContainerRef,
  variant = 'storefront',
  threshold = 300,
}: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const targetEl = scrollContainerRef?.current;

    const handleScroll = () => {
      const top = targetEl ? targetEl.scrollTop : window.scrollY;
      setVisible(top > threshold);
    };

    handleScroll();

    if (targetEl) {
      targetEl.addEventListener('scroll', handleScroll, { passive: true });
      return () => targetEl.removeEventListener('scroll', handleScroll);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [scrollContainerRef, threshold]);

  const scrollToTop = () => {
    const targetEl = scrollContainerRef?.current;
    if (targetEl) {
      targetEl.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const styles =
    variant === 'admin'
      ? 'bottom-8 end-8 bg-[#12222B]/95 border border-[#1E3444] text-[#38BDF8] hover:bg-[#0284C7] hover:text-white hover:border-[#38BDF8]/60 shadow-[0_10px_28px_rgba(0,0,0,0.55)]'
      : 'bottom-6 end-6 bg-gradient-to-br from-[#0E3B22] to-[#1B6B3A] border border-[#2E7D4E]/50 text-white hover:from-[#082716] hover:to-[#14532C] shadow-[0_10px_25px_rgba(14,59,34,0.28)]';

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Go to top"
      title="Go to top"
      className={`fixed z-40 w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-sm transition-all duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#1B6B3A] ${styles} ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-4 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
