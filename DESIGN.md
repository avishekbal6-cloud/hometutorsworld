# HomeTutorsWorld — Design Tokens (v0.3: violet + amber)

Visual design canvas: https://claude.ai/artifact/TXampYdwKNi87Qnk69M3mF (landing page and brand board).
This file is the source of truth for code. The Tailwind theme and CSS variables are generated from it in phase 3.

## Logo
- Official black-and-white "H" mark (from the Tutor T&C PDF). **Needed: a high-resolution PNG or SVG.**
- Use it in violet `#6B2FA0` on light grounds and white on dark grounds. Next to it: the wordmark **HOMETUTORSWORLD** with the tagline **THE LEARNING ENHANCER**, letter-spaced.

## Colour (violet + amber)

| Token | Hex | Use |
|---|---|---|
| `primary` | `#6B2FA0` | brand, links, primary buttons (white text) |
| `primary-hover` | `#4A1F72` | hover / pressed |
| `night` | `#2A1446` | hero, footer, dark panels |
| `night-2` | `#3E2263` | shapes on night |
| `night-chip` | `#4A2C72` | chips on night |
| `accent` | `#F2A93B` | amber: main call to action (always with `night` text) |
| `lavender` | `#F4EEFB` | tinted sections, icon tiles |
| `ink` | `#1F1A2E` | body text |
| `muted` | `#5E5872` | secondary text (passes 4.5:1 on white) |
| `on-night` | `#D9C8F0` | body text on night |
| `line` | `#ECE7F3` | borders, dividers |
| `line-strong` | `#DCD3EA` | input borders, chips |
| `paper` | `#FCFBFE` | page background |
| `success` | `#1E7A4C` | verified / paid |
| `live` | `#E5484D` | "LIVE" badge only |

## Type
- **Headings:** Plus Jakarta Sans 700–800, tracking −0.02em. Sizes: display 64 (40 on mobile), section 44 (32 on mobile), card titles 26 and 22.
- **Body:** Inter 400–600. Sizes: lead 19, body 16–17, small 14; line height 1.55–1.6.
- **Eyebrow labels:** Inter 600–700, 13–14 px, uppercase, tracking 0.1em, primary.

## Shape and spacing
- Buttons: pill-shaped (fully rounded), at least 48 px tall.
- Cards: 20–24 px radius, 1 px `line` border, no heavy shadows. Panels: 28–32 px radius.
- Content max width 1200 px, 24 px side padding; sections 96 px vertical (64 px on mobile).
- Icons: 1.6 px stroke line icons (Lucide), never emoji.
- Illustrations: soft "clay 3D" style. Rounded shapes, gentle gradients for volume, a soft ground shadow, palette colours only.

## Motion
- **Hero, 3D objects:** a graduation cap, a stack of books and a pencil float slowly (±8 px, 5 s, staggered). On desktop they follow the mouse a little (−36 / −24 / +30 px depth, 250 ms ease). Hidden below 900 px wide.
- **Hero match scene:** parent and child at home on the left, a verified tutor on the right, and the amber "We match" hub in the middle. Dashed lines flow parent → hub → tutor and the hub sends out pulse rings. Subject, class and area chips float above.
- **How it works:** 3 clay-3D cards (parent → teacher → student), joined by flowing dashed arrows. They rise in one after another (24 px, 0.7 s, 150 ms stagger) as they scroll into view.
- **Service scenes:** home tuition shows a tutor and child at the family table with a parent in the doorway; online shows a laptop class with a blinking "LIVE" badge.
- **Sections:** fade up 24 px on entering, 0.6 s, ease-out; card groups stagger 80 ms.
- **Hover:** cards lift 4 px with a slight CSS 3D tilt (max 6°); buttons scale to 1.03; 150–200 ms.
- **Reduced motion:** turn everything off for users with `prefers-reduced-motion: reduce`.

## Animation technology

| Technology | Use here | Decision |
|---|---|---|
| **Framer Motion** | scroll reveals (`whileInView`), staggered cards, page and dashboard transitions, mouse-follow for the hero | ✅ Main tool |
| **CSS 3D transforms** | card tilt, subtle perspective on hover | ✅ Use, no library needed |
| **SVG (inline)** | the clay-3D illustrations, match scene, floating objects | ✅ Phase 3 default: crisp, tiny, fast on phones |
| **GSAP + ScrollTrigger** | only if a scroll sequence needs scrubbing (e.g. the How-it-works line drawing with scroll) | Optional |
| **Spline** | real 3D models for the hero objects (cap, books, pencil) | ⏳ Optional upgrade. Its runtime is heavy (~0.5–1 MB), so load it only on desktop, after the page shows, with the SVG version as the fallback |
| **Three.js / React Three Fiber** | complex interactive 3D scenes | ❌ Not needed for this site |

Performance rule: the landing page must stay fast on a mid-range phone on 4G. No 3D engine in the first screen load.
