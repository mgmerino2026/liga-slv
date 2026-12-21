import React from 'react';
import { Award, Shield } from 'lucide-react';
import { getDivisionMeta } from '../lib/divisions';

export function DivisionBadge({
  division,
  lang = 'en',
  isLight = false,
  size = 'sm', // 'xs' | 'sm'
  variant = 'default', // 'default' | 'hero'
  compact = false,
}) {
  const meta = getDivisionMeta(division, lang);
  if (!meta) return null;

  const isFirst = meta.value === '1';
  const Icon = isFirst ? Award : Shield;

  let toneClasses = '';
  if (variant === 'hero') {
    toneClasses = isFirst
      ? 'bg-amber-500/25 border-amber-300/50 text-amber-200'
      : 'bg-sky-500/25 border-sky-300/50 text-sky-100';
  } else if (isLight) {
    toneClasses = isFirst
      ? 'bg-amber-100 border-amber-300 text-amber-900'
      : 'bg-sky-100 border-sky-300 text-sky-900';
  } else {
    toneClasses = isFirst
      ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
      : 'bg-sky-500/15 border-sky-400/40 text-sky-300';
  }

  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-[1px] text-[10px] gap-0.5 rounded'
      : 'px-2 py-0.5 text-[11px] gap-1 rounded-md';

  const iconClasses = size === 'xs' ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0';

  return (
    <span
      title={meta.fullLabel}
      aria-label={meta.fullLabel}
      className={`inline-flex items-center border font-black uppercase tracking-wide whitespace-nowrap shrink-0 leading-tight ${toneClasses} ${sizeClasses}`}
    >
      <Icon className={iconClasses} aria-hidden="true" />
      <span>{compact ? meta.compactLabel : meta.shortLabel}</span>
    </span>
  );
}

export default DivisionBadge;
