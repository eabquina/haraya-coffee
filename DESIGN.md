# Haraya Coffee Co. — Design system

Haraya Coffee Co. is a fictional company created for a BossLabs Cloud demonstration.
Tagline: *Brewed for what's next.* ("Haraya" is Tagalog for imagination, or a hope for what's ahead.)

The live reference is `/admin/design` (any signed-in role). This file is the written contract.

## Principles
1. **Warm, plain, specific.** Copy talks like a barista who knows the regulars: short sentences, real nouns, no filler.
2. **Tokens only.** Components use token class names (`bg-paper`, `text-roast`, `bg-primary`). Hex values live in
   `src/app/globals.css` and, for generated images only, `src/lib/brand-colors.ts`. `src/app/icon.svg` is a static file.
3. **Accessible by default.** Body text meets 4.5:1, focus rings meet 3:1, every control works by keyboard.
4. **Built for the counter and the phone.** Layouts work from 360 px to 1440 px; POS targets are at least 44 px.

## Colour tokens
| Token | Hex | Use |
|---|---|---|
| `roast` | #2A1C15 | Primary text, dark surfaces, the logo cup |
| `crema` | #F7F0E6 | Muted surfaces, text on roast |
| `paper` | #FFFCF7 | Page background |
| `terracotta` | #C4532F | Decorative accents only (4.46:1 on paper — not for text) |
| `terracotta-deep` | #A6431F | Primary buttons, links, focus ring (5.9:1 on paper) |
| `sunrise` / `sunrise-soft` | #E2A33C / #F8E3BD | The logo's sunrise, highlights, brand badges (decorative, never text on paper) |
| `leaf` / `leaf-soft` | #3F6B45 / #E1ECE0 | Success, "in stock", won deals |
| `ube` / `ube-soft` | #6B4E8C / #ECE5F3 | Catering, signature drinks |
| `bean` | #6B5A4E | Secondary text (6.4:1 on paper) |
| `line` | #E6DCCD | Borders and dividers |
| `danger`, `warning`, `info` (+ `-soft`) | #B42318, #8A5A00, #1F5F8B | Status; text colour on the matching soft background passes 4.5:1 |

Semantic roles map onto these: `background`=paper, `foreground`=roast, `primary`=terracotta-deep, `accent`=sunrise,
`muted`=crema, `border`=line, `ring`=terracotta-deep.

## Type
- **Fraunces** (variable, display): headings `h1–h3`, prices on product cards, big numbers.
- **Instrument Sans** (variable, UI): everything else. Numbers in tables use `tabular-nums`.
- Scale: 12 / 14 / 16 / 18 / 24 / 30 / 36 / 48 px. Body 16 px on the site, 14 px in admin.

## Logo
A cup whose steam rises into a **sunrise arc with three rays**, beside the wordmark **haraya** and **COFFEE CO.**
- `Logo` (lock-up) and `LogoMark` (mark only), each with `tone="light"` (on paper/crema) and `tone="dark"` (on roast).
- Clear space: the height of the cup on all sides. Minimum mark size 24 px.
- Never recolour the sunrise, stretch the mark, or set the wordmark in another face.
- Generated assets: `icon.svg`, `apple-icon` (180×180), `opengraph-image` (1200×630).

## Components
`src/components/ui`: `Button` (default, secondary, outline, ghost, danger, leaf, link; sizes sm–xl), `Input`, `Textarea`,
`Select`, `Field`, `Card`, `Badge` (neutral, brand, success, warning, danger, info, ube), `Table`, and the states:
`Skeleton`, `PageSkeleton`, `EmptyState`, `ErrorState`, `PageHeader`, `Stat`.

`ProductArt` draws every product from a small spec (shape, base token, accent token, pattern, garnish), so the menu has
consistent illustrations without photos.

## States
Every data view has a loading skeleton (`loading.tsx`), an empty state that says what to do next, and an error state
with a retry. Without a database the site shows "We're setting up — back in a moment" and `/admin` says the database
isn't connected.

## Voice
- Money: `₱1,234.50`. Times: Asia/Manila, e.g. "Dec 9, 2026, 8:15 AM".
- Say what happened and what to do: "Pick-up needs at least 15 minutes from now."
- No lorem ipsum, fake testimonials, awards, partnerships or certifications.
- Receipts say "Demo receipt — not an official receipt."
