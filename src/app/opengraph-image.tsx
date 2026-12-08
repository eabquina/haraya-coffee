import { ImageResponse } from "next/og";
import { StaticMark } from "@/components/brand/mark-static";
import { BRAND_HEX as H } from "@/lib/brand-colors";

export const alt = "Haraya Coffee Co. — Brewed for what's next.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: H.roast, color: H.crema }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", background: H.crema, borderRadius: 28, padding: 16 }}>
            <StaticMark size={96} />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2 }}>haraya</div>
            <div style={{ fontSize: 22, letterSpacing: 8, color: H.sunrise }}>COFFEE CO.</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 64, fontWeight: 700 }}>Brewed for what&apos;s next.</div>
          <div style={{ fontSize: 26, color: H.crema, opacity: 0.8 }}>Seven branches from Quezon City to Cebu · Order ahead for pickup or delivery</div>
        </div>
        <div style={{ display: "flex", height: 10, width: "100%", background: `linear-gradient(90deg, ${H.terracotta}, ${H.sunrise}, ${H.leaf}, ${H.ube})`, borderRadius: 5 }} />
      </div>
    ),
    size,
  );
}
