'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Menu, X } from 'lucide-react';

export function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="landing-header sticky top-0 z-20 border-b border-[rgba(220,239,222,0.16)]">
      <div className="mx-auto flex h-[82px] w-[min(1180px,calc(100%-48px))] items-center justify-between gap-7 max-[760px]:h-[70px] max-[760px]:w-[min(calc(100%-36px),560px)] max-[390px]:w-[calc(100%-30px)]">
        <a className="inline-flex flex-none items-center gap-[10px]" href="#beranda" aria-label="Sakti, beranda">
          <span className="brand-mark-3d grid h-[39px] w-[39px] place-items-center rounded-[13px] bg-brand p-0.5">
            <Image
              src="/images/icon.webp"
              alt=""
              width={39}
              height={39}
              className="block h-full w-full rounded-[10px] object-contain"
            />
          </span>
          <span className="text-[22px] font-black tracking-[-1.2px] text-white">
            sakti<span className="text-[#f5c85d]">.</span>
          </span>
        </a>

        <nav
          className="ml-auto hidden items-center gap-[34px] min-[761px]:flex max-[980px]:gap-[19px]"
          aria-label="Navigasi utama"
        >
          <a
            href="#masalah"
            className="landing-nav-link text-[13px] font-bold text-[#c9ddd0] transition-colors hover:text-white max-[980px]:text-[12px]"
          >
            Masalah
          </a>
          <a
            href="#solusi"
            className="landing-nav-link text-[13px] font-bold text-[#c9ddd0] transition-colors hover:text-white max-[980px]:text-[12px]"
          >
            Solusi
          </a>
          <a
            href="#cara-kerja"
            className="landing-nav-link text-[13px] font-bold text-[#c9ddd0] transition-colors hover:text-white max-[980px]:text-[12px]"
          >
            Cara Kerja
          </a>
          <a
            href="#faq"
            className="landing-nav-link text-[13px] font-bold text-[#c9ddd0] transition-colors hover:text-white max-[980px]:text-[12px]"
          >
            FAQ
          </a>
        </nav>

        <div className="hidden items-center gap-[10px] min-[761px]:flex">
          <Link href="/daftar" className="btn-tactile btn-tactile-primary min-h-[47px] px-5 text-[13px]">
            Mulai Gratis <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl border border-[rgba(220,239,222,0.22)] bg-white/10 text-white min-[761px]:hidden"
          aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? (
            <X className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          className="absolute inset-x-0 top-[70px] grid border-b border-[rgba(220,239,222,0.16)] bg-[rgba(23,61,37,0.98)] px-[18px] pt-3 pb-[18px] shadow-[0_18px_24px_rgba(10,30,15,0.22)] min-[761px]:hidden"
          aria-label="Navigasi mobile"
        >
          {[
            { href: '#masalah', label: 'Masalah' },
            { href: '#solusi', label: 'Solusi' },
            { href: '#cara-kerja', label: 'Cara Kerja' },
            { href: '#faq', label: 'FAQ' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="border-b border-[rgba(220,239,222,0.12)] px-[7px] py-[13px] text-[14px] font-bold text-[#e8f1e9]"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/daftar"
            onClick={() => setMenuOpen(false)}
            className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-[18px] py-[14px] text-center text-[14px] font-extrabold text-white"
          >
            Mulai Gratis <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </nav>
      )}
    </header>
  );
}

export function LandingRevealController() {
  useEffect(() => {
    // Stagger sibling reveals for natural section pacing
    document.querySelectorAll('.problem-list, .solution-grid, .workflow-track').forEach((group) => {
      Array.from(group.querySelectorAll<HTMLElement>(':scope > .reveal')).forEach((item, index) => {
        item.style.transitionDelay = `${Math.min(index * 85, 255)}ms`;
      });
    });

    const items = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -35px 0px' }
      );
      items.forEach((el) => observer.observe(el));
      return () => observer.disconnect();
    }

    items.forEach((el) => el.classList.add('is-visible'));
    return undefined;
  }, []);

  return null;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function LandingFaqAccordion({ items }: { items: FaqEntry[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="reveal border-t border-[#dfe7dc]">
      {items.map((item, idx) => (
        <details
          key={item.question}
          className="faq-item border-b border-[#dfe7dc]"
          open={openIndex === idx}
          onToggle={(e) => {
            const target = e.currentTarget;
            if (target.open) {
              setOpenIndex(idx);
            } else if (openIndex === idx) {
              setOpenIndex(null);
            }
          }}
        >
          <summary className="relative py-[22px] pr-[42px] text-[15px] font-extrabold text-ink max-[760px]:py-[19px] max-[760px]:pr-10 max-[760px]:text-[14px]">
            {item.question}
          </summary>
          <p className="m-0 pr-[38px] pb-[21px] text-[14px] leading-[1.85] text-muted max-[760px]:text-[13px]">
            {item.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
