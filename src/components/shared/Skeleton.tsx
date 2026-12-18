import { Loader2 } from 'lucide-react';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-[#e4ebe3] ${className}`}
    />
  );
}

export function ButtonSpinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} strokeWidth={2.25} aria-hidden="true" />;
}
