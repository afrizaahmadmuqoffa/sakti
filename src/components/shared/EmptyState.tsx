import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  compact = false,
  className = '',
}: {
  icon: ReactNode;
  title: string;
  description: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-line bg-[#fafcfa] text-center ${
        compact ? 'px-4 py-6' : 'px-5 py-9'
      } ${className}`}
    >
      <span
        className="mb-3 grid h-12 w-12 flex-none place-items-center rounded-2xl border-[1.5px] border-[#f0d48a] bg-gold-soft text-gold-ink"
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="m-0 text-[15px] font-black text-ink">{title}</h3>
      <p className="mt-1.5 mb-0 max-w-md text-[13px] leading-[1.55] font-bold text-muted">
        {description}
      </p>
    </div>
  );
}
