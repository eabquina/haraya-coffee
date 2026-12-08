import { cn } from "@/lib/utils";

type Tone = "light" | "dark";

/** The mark: a cup whose steam rises as a sunrise arc with three rays. */
export function LogoMark({ className, tone = "light", title = "Haraya Coffee Co." }: { className?: string; tone?: Tone; title?: string }) {
  const cup = tone === "light" ? "var(--roast)" : "var(--crema)";
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} role="img" aria-label={title}>
      <path d="M15.5 21a8.5 8.5 0 0 1 17 0" fill="none" stroke="var(--sunrise)" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 6.5v4.5M13.6 10.8l2.9 3M34.4 10.8l-2.9 3" stroke="var(--sunrise)" strokeWidth="3" strokeLinecap="round" />
      <path d="M8.5 24h27v4.5c0 7.5-6 13.5-13.5 13.5S8.5 36 8.5 28.5V24z" fill={cup} />
      <path d="M35.5 26.5h2.2a4.3 4.3 0 0 1 0 8.6h-3" fill="none" stroke={cup} strokeWidth="3" strokeLinecap="round" />
      <path d="M13 29.5c3 1.6 6 1.6 9 0s6-1.6 9 0" fill="none" stroke="var(--terracotta)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Full lock-up: mark + "haraya" wordmark + "COFFEE CO." */
export function Logo({ className, tone = "light", compact = false }: { className?: string; tone?: Tone; compact?: boolean }) {
  const ink = tone === "light" ? "text-roast" : "text-crema";
  return (
    <span className={cn("inline-flex items-center gap-2.5", ink, className)}>
      <LogoMark tone={tone} className={compact ? "size-8" : "size-10"} title="" />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display font-semibold tracking-tight", compact ? "text-xl" : "text-2xl")}>haraya</span>
        <span className={cn("mt-0.5 font-sans font-semibold tracking-[0.28em]", compact ? "text-[8px]" : "text-[9px]", tone === "light" ? "text-terracotta-deep" : "text-sunrise")}>COFFEE CO.</span>
      </span>
      <span className="sr-only">Haraya Coffee Co.</span>
    </span>
  );
}

export const FICTION_NOTICE = "Haraya Coffee Co. is a fictional company created for a BossLabs Cloud demonstration.";
export const TAGLINE = "Brewed for what's next.";
