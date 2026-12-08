import { BRAND_HEX as H } from "@/lib/brand-colors";

/** LogoMark with literal colours, for ImageResponse routes. */
export function StaticMark({ size, cup = H.roast }: { size: number; cup?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <path d="M15.5 21a8.5 8.5 0 0 1 17 0" fill="none" stroke={H.sunrise} strokeWidth="3" strokeLinecap="round" />
      <path d="M24 6.5v4.5M13.6 10.8l2.9 3M34.4 10.8l-2.9 3" stroke={H.sunrise} strokeWidth="3" strokeLinecap="round" />
      <path d="M8.5 24h27v4.5c0 7.5-6 13.5-13.5 13.5S8.5 36 8.5 28.5V24z" fill={cup} />
      <path d="M35.5 26.5h2.2a4.3 4.3 0 0 1 0 8.6h-3" fill="none" stroke={cup} strokeWidth="3" strokeLinecap="round" />
      <path d="M13 29.5c3 1.6 6 1.6 9 0s6-1.6 9 0" fill="none" stroke={H.terracotta} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
