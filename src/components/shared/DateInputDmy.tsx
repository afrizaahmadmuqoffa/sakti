'use client';

import { useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatDateDmy, parseDmyToIso } from '@/lib/calculations';

function formatDigitsAsDmy(digits: string): string {
  const d = digits.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}-${d.slice(2)}`;
  return `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`;
}

export function DateInputDmy({
  id,
  value,
  onChange,
  className = '',
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (isoDate: string) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayValue = draft ?? formatDateDmy(value);

  const handleTextChange = (raw: string) => {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setDraft(null);
      onChange(trimmed);
      return;
    }

    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (!digits) {
      setDraft('');
      onChange('');
      return;
    }

    const formatted = formatDigitsAsDmy(digits);
    const iso = parseDmyToIso(formatted);
    if (iso) {
      setDraft(null);
      onChange(iso);
    } else {
      setDraft(formatted);
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={10}
        placeholder="dd-mm-yyyy"
        aria-label={ariaLabel}
        value={displayValue}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={() => {
          if (draft && !parseDmyToIso(draft)) {
            setDraft(null);
          }
        }}
        className={`${className} pr-10 tabular-nums`}
      />
      <div className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-brand-pale hover:text-brand-dark">
        <Calendar className="pointer-events-none h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
        <input
          type="date"
          tabIndex={-1}
          aria-label="Pilih tanggal dari kalender"
          value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
          onChange={(e) => {
            setDraft(null);
            onChange(e.target.value);
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
