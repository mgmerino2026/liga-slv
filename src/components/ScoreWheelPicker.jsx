import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const ITEM_HEIGHT = 44;

export function ScoreWheelPicker({
  value = 0,
  onChange,
  max = 25,
  maxTyped = 99,
  label = 'Score',
  isLight = false,
  mutedText = 'text-slate-400',
  lang = 'en',
}) {
  const safeValue = Math.min(maxTyped, Math.max(0, Math.round(Number(value) || 0)));
  const effectiveMax = Math.max(max, safeValue);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const isProgrammaticScrollRef = useRef(false);
  const isUserScrollingRef = useRef(false);
  const lastExternalValueRef = useRef(safeValue);

  const [isTyping, setIsTyping] = useState(false);
  const [draftText, setDraftText] = useState('');

  // Keep wheel aligned whenever value changes externally (e.g. AI OCR, swap sides, fixture reset)
  useEffect(() => {
    const el = listRef.current;
    if (!el || isTyping || isUserScrollingRef.current) return;
    const targetTop = safeValue * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticScrollRef.current = true;
      el.scrollTo({
        top: targetTop,
        behavior: Math.abs(lastExternalValueRef.current - safeValue) <= 6 ? 'smooth' : 'auto',
      });
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 220);
    }
    lastExternalValueRef.current = safeValue;
  }, [safeValue, isTyping]);

  // Focus & select inline numeric input when entering tap-to-type mode
  useEffect(() => {
    if (isTyping && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isTyping]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const commitScore = (nextVal) => {
    const clamped = Math.min(maxTyped, Math.max(0, Math.round(Number(nextVal) || 0)));
    lastExternalValueRef.current = clamped;
    if (clamped !== safeValue) {
      onChange?.(clamped);
    }
  };

  const scrollToScore = (nextVal) => {
    const clamped = Math.min(maxTyped, Math.max(0, Math.round(Number(nextVal) || 0)));
    isUserScrollingRef.current = false;
    commitScore(clamped);
    const el = listRef.current;
    if (el) {
      isProgrammaticScrollRef.current = true;
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 220);
    }
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el || isProgrammaticScrollRef.current) return;

    isUserScrollingRef.current = true;
    const rawIndex = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clamped = Math.min(effectiveMax, Math.max(0, rawIndex));
    if (clamped !== safeValue) {
      lastExternalValueRef.current = clamped;
      onChange?.(clamped);
    }

    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
      if (!listRef.current) return;
      const settledIndex = Math.min(
        effectiveMax,
        Math.max(0, Math.round(listRef.current.scrollTop / ITEM_HEIGHT))
      );
      const alignedTop = settledIndex * ITEM_HEIGHT;
      if (Math.abs(listRef.current.scrollTop - alignedTop) > 1) {
        isProgrammaticScrollRef.current = true;
        listRef.current.scrollTo({ top: alignedTop, behavior: 'smooth' });
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false;
        }, 160);
      }
      if (settledIndex !== safeValue) {
        lastExternalValueRef.current = settledIndex;
        onChange?.(settledIndex);
      }
    }, 120);
  };

  const startTyping = () => {
    // Start blank if currently 0 so typing "2" produces "2" (never "02" or "20")
    setDraftText(safeValue === 0 ? '' : String(safeValue));
    setIsTyping(true);
  };

  const finishTyping = () => {
    const cleaned = draftText.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const parsed = cleaned === '' ? 0 : Math.min(maxTyped, Math.max(0, Number(cleaned)));
    setIsTyping(false);
    scrollToScore(parsed);
  };

  const handleDraftChange = (e) => {
    // Digits only, strip any leading zero before another digit, max 2 digits
    const digitsOnly = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 2);
    setDraftText(digitsOnly);
  };

  const numbers = Array.from({ length: effectiveMax + 1 }, (_, i) => i);

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      {/* Up chevron (quick -1 / scroll up) */}
      <button
        type="button"
        onClick={() => scrollToScore(Math.max(0, safeValue - 1))}
        disabled={safeValue <= 0}
        aria-label={`Decrease ${label}`}
        className={`w-16 h-6 rounded-lg flex items-center justify-center transition-colors disabled:opacity-25 ${
          isLight
            ? 'bg-slate-200/70 hover:bg-slate-200 text-slate-700'
            : 'bg-slate-800/70 hover:bg-slate-800 text-slate-300'
        }`}
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      {/* iOS-style Wheel Drum */}
      <div
        className={`relative w-24 h-[132px] rounded-2xl border overflow-hidden ${
          isLight
            ? 'bg-white border-slate-300 shadow-inner'
            : 'bg-slate-950 border-slate-700/80 shadow-inner'
        }`}
      >
        {/* Center selection highlight lens */}
        <div
          className={`pointer-events-none absolute inset-x-1.5 top-[44px] h-[44px] rounded-xl border ${
            isLight
              ? 'bg-emerald-500/10 border-emerald-500/40'
              : 'bg-emerald-500/15 border-emerald-500/40'
          }`}
        />

        {/* Top & Bottom wheel depth fade overlays */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-10 z-10 bg-gradient-to-b ${
            isLight
              ? 'from-white via-white/80 to-transparent'
              : 'from-slate-950 via-slate-950/80 to-transparent'
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 z-10 bg-gradient-to-t ${
            isLight
              ? 'from-white via-white/80 to-transparent'
              : 'from-slate-950 via-slate-950/80 to-transparent'
          }`}
        />

        {isTyping ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center px-2">
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={draftText}
              placeholder="0"
              aria-label={label}
              onChange={handleDraftChange}
              onBlur={finishTyping}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishTyping();
                } else if (e.key === 'Escape') {
                  setIsTyping(false);
                }
              }}
              className={`w-full h-[44px] rounded-xl border-2 border-emerald-500 text-center text-2xl font-black outline-none ${
                isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'
              }`}
            />
          </div>
        ) : (
          <div
            ref={listRef}
            onScroll={handleScroll}
            role="listbox"
            aria-label={label}
            className="h-full w-full overflow-y-auto snap-y snap-mandatory touch-pan-y py-[44px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {numbers.map((num) => {
              const isSelected = num === safeValue;
              const distance = Math.abs(num - safeValue);
              return (
                <button
                  key={num}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    if (isSelected) {
                      startTyping();
                    } else {
                      scrollToScore(num);
                    }
                  }}
                  className={`w-full h-[44px] snap-center flex items-center justify-center transition-all duration-150 ${
                    isSelected
                      ? 'text-2xl font-black text-emerald-400 scale-105'
                      : distance === 1
                        ? isLight
                          ? 'text-base font-bold text-slate-500 opacity-75'
                          : 'text-base font-bold text-slate-400 opacity-70'
                        : 'text-sm font-semibold text-slate-500 opacity-40'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Down chevron (quick +1 / scroll down) */}
      <button
        type="button"
        onClick={() => scrollToScore(Math.min(maxTyped, safeValue + 1))}
        disabled={safeValue >= maxTyped}
        aria-label={`Increase ${label}`}
        className={`w-16 h-6 rounded-lg flex items-center justify-center transition-colors disabled:opacity-25 ${
          isLight
            ? 'bg-slate-200/70 hover:bg-slate-200 text-slate-700'
            : 'bg-slate-800/70 hover:bg-slate-800 text-slate-300'
        }`}
      >
        <ChevronDown className="w-4 h-4" />
      </button>

      <span className={`text-[10px] font-medium ${mutedText}`}>
        {isTyping
          ? lang === 'es'
            ? 'Escribe y pulsa Enter'
            : 'Type score'
          : lang === 'es'
            ? 'Desliza o toca el #'
            : 'Scroll or tap #'}
      </span>
    </div>
  );
}

export default ScoreWheelPicker;
