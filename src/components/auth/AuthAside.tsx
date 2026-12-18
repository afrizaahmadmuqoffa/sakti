import Link from 'next/link';
import Image from 'next/image';
import '@/styles/landing.css';

interface AuthAsideProps {
  ariaLabel: string;
  heading: string;
  description: string;
  mascotSrc: string;
  mascotAlt: string;
  minHeightClass?: string;
}

export function AuthAside({
  ariaLabel,
  heading,
  description,
  mascotSrc,
  mascotAlt,
  minHeightClass = 'min-h-[540px]',
}: AuthAsideProps) {
  return (
    <aside
      className={`relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-brand-deep px-[34px] pt-8 text-white max-[960px]:hidden ${minHeightClass}`}
      aria-label={ariaLabel}
    >
      <svg
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
        viewBox="0 0 600 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 495C160 445 330 410 600 440V600H0z" fill="#258346" />
      </svg>

      <div className="relative z-[2]">
        <Link href="/" className="mb-[22px] inline-flex w-fit items-center gap-[10px]" aria-label="Beranda Sakti">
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
        </Link>

        <h2 className="mb-3 text-[clamp(27px,3vw,36px)] leading-[1.15] font-black tracking-[-1.3px] text-white">
          {heading}
        </h2>
        <p className="m-0 max-w-[390px] text-[15px] leading-[1.7] text-white/80">{description}</p>
      </div>

      <div className="relative z-[1] mt-2 flex min-h-[300px] items-end justify-center pb-6">
        <div
          className="mascot-halo-glass absolute bottom-8 left-1/2 h-[268px] w-[268px] -translate-x-1/2 rounded-full"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-[22px] left-1/2 h-[22px] w-[195px] -translate-x-1/2 rounded-full bg-[rgba(8,36,18,0.34)] blur-[8px]"
          aria-hidden="true"
        />
        <Image
          src={mascotSrc}
          alt={mascotAlt}
          width={278}
          height={295}
          preload
          fetchPriority="high"
          className="relative z-[2] h-[290px] w-[274px] object-contain drop-shadow-[0_14px_14px_rgba(6,35,17,0.22)]"
        />
      </div>
    </aside>
  );
}
