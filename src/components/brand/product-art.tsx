import type { ArtSpec } from "@/db/schema";
import { cn } from "@/lib/utils";

const TOKENS = new Set(["roast", "crema", "terracotta", "sunrise", "leaf", "ube", "paper", "bean", "terracotta-deep"]);
const c = (name: string) => `var(--${TOKENS.has(name) ? name : "roast"})`;

function Pattern({ id, kind, color }: { id: string; kind?: ArtSpec["pattern"]; color: string }) {
  if (!kind || kind === "none") return null;
  return (
    <defs>
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        {kind === "stripes" && <rect width="8" height="3" fill={color} opacity="0.35" />}
        {kind === "dots" && <circle cx="4" cy="4" r="1.4" fill={color} opacity="0.45" />}
        {kind === "swirl" && <path d="M0 6c2-3 6-3 8 0" stroke={color} strokeWidth="1.2" fill="none" opacity="0.5" />}
        {kind === "rays" && <path d="M4 0v8M0 4h8" stroke={color} strokeWidth="1" opacity="0.3" />}
      </pattern>
    </defs>
  );
}

/** Draws a product from its art spec: shape, base and accent token, optional pattern and garnish. */
export function ProductArt({ art, className, label }: { art: ArtSpec; className?: string; label?: string }) {
  const base = c(art.base);
  const accent = c(art.accent);
  const pid = `p-${art.shape}-${art.base}-${art.accent}-${art.pattern ?? "n"}`;
  const fillPat = art.pattern && art.pattern !== "none" ? `url(#${pid})` : "none";
  const body = (() => {
    switch (art.shape) {
      case "cup":
      case "mug":
        return (
          <>
            <path d="M26 44h44l-4 36a8 8 0 0 1-8 7H38a8 8 0 0 1-8-7z" fill={art.shape === "mug" ? accent : "var(--paper)"} stroke="var(--roast)" strokeWidth="2.5" />
            <path d="M70 52h5a9 9 0 0 1 0 18h-7" fill="none" stroke="var(--roast)" strokeWidth="3" />
            <ellipse cx="48" cy="46" rx="21" ry="5" fill={base} />
            <path d="M28 56h40l-1 9H29z" fill={art.shape === "mug" ? base : accent} />
            <path d="M28 56h40l-1 9H29z" fill={fillPat} />
          </>
        );
      case "iced":
      case "tumbler":
        return (
          <>
            <path d="M30 30h36l-5 56H35z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
            <path d="M31.5 48h33l-1.6 20H33.1z" fill={accent} />
            <path d="M30 30h36l-5 56H35z" fill={fillPat} />
            <rect x="27" y="24" width="42" height="7" rx="3" fill={art.shape === "tumbler" ? accent : "var(--paper)"} stroke="var(--roast)" strokeWidth="2.5" />
            <path d="M54 24l6-14" stroke="var(--roast)" strokeWidth="3" strokeLinecap="round" />
          </>
        );
      case "bottle":
        return (
          <>
            <path d="M40 14h16v12l6 8v50a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4V34l6-8z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
            <rect x="38" y="46" width="20" height="22" rx="2" fill="var(--paper)" />
            <rect x="41" y="52" width="14" height="10" rx="1" fill={accent} />
          </>
        );
      case "pastry":
        return (
          <>
            <ellipse cx="48" cy="76" rx="34" ry="6" fill="var(--crema)" />
            <path d="M18 70c0-20 14-34 30-34s30 14 30 34z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
            <path d="M30 54c6-6 12-8 18-8M50 48c8 0 14 4 18 10" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M18 70c0-20 14-34 30-34s30 14 30 34z" fill={fillPat} />
          </>
        );
      case "bowl":
        return (
          <>
            <path d="M14 50h68a34 30 0 0 1-68 0z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
            <ellipse cx="48" cy="50" rx="34" ry="7" fill={accent} stroke="var(--roast)" strokeWidth="2.5" />
            <circle cx="38" cy="48" r="4" fill="var(--paper)" />
            <circle cx="56" cy="47" r="5" fill="var(--sunrise)" />
            <path d="M14 50h68a34 30 0 0 1-68 0z" fill={fillPat} />
          </>
        );
      case "sandwich":
        return (
          <>
            <path d="M16 58c0-16 14-24 32-24s32 8 32 24z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
            <rect x="14" y="58" width="68" height="6" rx="3" fill="var(--leaf)" />
            <rect x="16" y="64" width="64" height="6" rx="2" fill={accent} />
            <path d="M16 70h64v4a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" fill={base} stroke="var(--roast)" strokeWidth="2.5" />
          </>
        );
      case "slice":
        return (
          <>
            <path d="M16 74L48 24l32 50z" fill={base} stroke="var(--roast)" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M16 74h64v8H16z" fill={accent} stroke="var(--roast)" strokeWidth="2.5" />
            <path d="M16 74L48 24l32 50z" fill={fillPat} />
          </>
        );
      case "tee":
        return (
          <>
            <path d="M34 18l-20 10 6 16 8-4v44h40V40l8 4 6-16-20-10c-2 6-8 9-14 9s-12-3-14-9z" fill={base} stroke="var(--roast)" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M34 18l-20 10 6 16 8-4v44h40V40l8 4 6-16-20-10c-2 6-8 9-14 9s-12-3-14-9z" fill={fillPat} />
            <path d="M40 56a8 8 0 0 1 16 0" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M48 42v4M40 45l2 2M56 45l-2 2" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          </>
        );
      case "tote":
        return (
          <>
            <path d="M36 34v-6a12 12 0 0 1 24 0v6" stroke="var(--roast)" strokeWidth="3" fill="none" />
            <path d="M22 34h52l-4 52H26z" fill={base} stroke="var(--roast)" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M22 34h52l-4 52H26z" fill={fillPat} />
            <path d="M38 64a10 10 0 0 1 20 0" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        );
      case "bag":
        return (
          <>
            <path d="M28 20h40l4 66H24z" fill={base} stroke="var(--roast)" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M28 20l4 8h32l4-8" fill="none" stroke="var(--roast)" strokeWidth="2" />
            <rect x="34" y="44" width="28" height="24" rx="2" fill="var(--paper)" />
            <ellipse cx="48" cy="56" rx="6" ry="8" fill={accent} />
            <path d="M48 49c-2 4-2 10 0 14" stroke="var(--paper)" strokeWidth="1.5" fill="none" />
          </>
        );
    }
  })();
  const garnish = (() => {
    switch (art.garnish) {
      case "steam":
        return <path d="M40 36c-4-6 4-8 0-14M50 36c-4-6 4-8 0-14" stroke="var(--bean)" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />;
      case "foam":
        return <path d="M30 44c4-5 8-5 12 0 4-5 8-5 12 0 4-5 8-5 12 0" stroke="var(--paper)" strokeWidth="3" fill="none" strokeLinecap="round" />;
      case "ice":
        return (
          <>
            <rect x="36" y="36" width="9" height="9" rx="2" fill="var(--paper)" opacity="0.8" transform="rotate(12 40 40)" />
            <rect x="50" y="40" width="9" height="9" rx="2" fill="var(--paper)" opacity="0.8" transform="rotate(-10 54 44)" />
          </>
        );
      case "leaf":
        return <path d="M58 30c8-8 18-6 18-6s-2 10-12 12c-3 .6-6-1-6-6z" fill="var(--leaf)" />;
      case "drizzle":
        return <path d="M30 42c6 4 10-2 16 2s10-2 16 2" stroke="var(--sunrise)" strokeWidth="3" fill="none" strokeLinecap="round" />;
      default:
        return null;
    }
  })();
  return (
    <svg viewBox="0 0 96 96" className={cn("size-full", className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Pattern id={pid} kind={art.pattern} color="var(--paper)" />
      <circle cx="48" cy="52" r="44" fill={c(art.base === "crema" || art.base === "paper" ? "sunrise" : "crema")} opacity="0.35" />
      {body}
      {garnish}
    </svg>
  );
}
