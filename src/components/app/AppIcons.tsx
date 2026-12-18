import {
  Coins,
  Leaf,
  Receipt,
  ShoppingBag,
  Sprout,
  Users,
  Wheat,
} from 'lucide-react';
import type { TransactionIconKey } from '@/lib/demo-data';

export function TransactionIcon({
  iconKey,
  className = 'h-4 w-4',
}: {
  iconKey: TransactionIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'wheat':
      return <Wheat className={className} strokeWidth={2.25} aria-hidden="true" />;
    case 'chili':
      return <Leaf className={className} strokeWidth={2.25} aria-hidden="true" />;
    case 'fertilizer':
      return <ShoppingBag className={className} strokeWidth={2.25} aria-hidden="true" />;
    case 'labor':
      return <Users className={className} strokeWidth={2.25} aria-hidden="true" />;
    case 'receipt':
      return <Receipt className={className} strokeWidth={2.25} aria-hidden="true" />;
    case 'coins':
      return <Coins className={className} strokeWidth={2.25} aria-hidden="true" />;
    default:
      return <Sprout className={className} strokeWidth={2.25} aria-hidden="true" />;
  }
}

export function MethodBadge({
  label,
  tone,
}: {
  label: string;
  tone: 'green' | 'gold' | 'blue' | 'neutral' | 'red';
}) {
  const styles: Record<typeof tone, string> = {
    green: 'bg-brand-pale text-brand-dark',
    gold: 'border border-[#f0d48a] bg-gold-soft text-gold-ink',
    blue: 'border border-info-border bg-info-soft text-info',
    red: 'border border-danger-border bg-danger-soft text-danger',
    neutral: 'bg-[#eff3ee] text-muted',
  };

  return (
    <span
      className={`inline-flex items-center gap-[5px] rounded-full px-[10px] py-1 text-[11px] font-extrabold whitespace-nowrap ${styles[tone]}`}
    >
      {label}
    </span>
  );
}
