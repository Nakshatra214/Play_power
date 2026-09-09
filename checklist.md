# Playpower Labs — Airbnb Clone: Verification Checklist

**Reference (source of truth):** https://airbnb-clone-umber-two.vercel.app
**Stack:** Next.js · TypeScript · Tailwind CSS · shadcn/ui · Lucide React · Supabase · Drizzle ORM · TanStack Query · Supabase Auth · Supabase Storage · Mapbox · React Hook Form · Zod · date-fns
**Scope:** Desktop only. No mobile breakpoints required.

Use this file as a running audit. Check items off only after comparing side-by-side with the reference in the browser (not from memory of the design).

---

## 0. Setup Sanity
- [ ] Reference site loads and has been screen-recorded/screenshotted for offline comparison (hover states, scroll behavior)
- [ ] Repo scaffolded with Next.js (App Router) + TS + Tailwind + shadcn/ui installed
- [ ] Supabase project created; env vars in `.env.local`, not committed
- [ ] Drizzle schema + migration pipeline runs cleanly (`drizzle-kit generate` / `push`)
- [ ] Project **not** pushed to a public GitHub repo (per assignment instructions)

---

## 1. Listing Page — Visual Design
- [ ] Page title / listing name — exact copy, font size, weight, line-height
- [ ] Header bar: back/share/save icons — position, spacing, hover states match
- [ ] Photo grid: exact 5-tile layout (1 large + 4 small), gap, border-radius, "Show all photos" pill — position, icon, hover
- [ ] Listing subtitle line (type + location), stats line (guests · bedrooms · beds · baths) — exact separators, spacing
- [ ] Host section (avatar, name, "Entire X hosted by Y") — sizing, spacing
- [ ] Amenities / highlights icons row — icon set matches Lucide/Airbnb equivalents, spacing, copy
- [ ] Description block — truncation + "Show more" behavior, line-clamp value matches
- [ ] Amenities list section — grid columns, icon-label pairs, "Show all amenities" button
- [ ] Calendar / date picker section — layout, styling (if present in reference)
- [ ] Booking card (sticky sidebar): price, date fields, guest selector, "Reserve" button — exact spacing, border, shadow, sticky offset
- [ ] Map/location section (Mapbox) — pin style, zoom level, section copy
- [ ] Reviews section (if present) — rating summary, review cards layout
- [ ] Footer (if present) — matches reference
- [ ] Colour tokens (backgrounds, text, borders, Airbnb pink/red accent) match exactly — pull hex values via devtools, not approximation
- [ ] Typography: font family, all heading/body sizes, weights, letter-spacing match
- [ ] Spacing system: section padding/margins match at pixel level (use devtools ruler)
- [ ] All icons match reference (same icon, same stroke width) — swap Lucide icon if visually different
- [ ] All images/assets replicated (same crop/aspect ratio if originals unavailable, placeholder quality acceptable but composition matches)

## 2. Listing Page — Behavior & Interaction
- [ ] Photo grid tile hover states (dim/zoom overlay) match reference exactly
- [ ] "Show all photos" and clicking any hero image both open Photo Tour
- [ ] Share button — opens same style menu/modal as reference (or documented as visual-only if reference has no real share target)
- [ ] Save (heart) button — toggle state + animation matches
- [ ] "Show more" description toggle — expand/collapse animation matches (height transition, easing)
- [ ] Guest counter (+/-) in booking card — increments, disables at min/max, matches reference states
- [ ] Date picker interactions (open/close, select range) match reference
- [ ] Reserve button hover/active/disabled states match
- [ ] Scroll-linked behavior (e.g., sticky booking card sticks/unsticks at correct scroll offset, header shrink-on-scroll if present)
- [ ] All hover transitions use the same duration/easing as reference (check via devtools performance/animation inspector)

## 3. Photo Tour (full-screen gallery)
- [ ] Opens from "Show all photos" AND from clicking any hero grid image
- [ ] Layout: masonry/column grid of all photos, section grouping by room (e.g., "Living room", "Bedroom") matches reference labels and order
- [ ] Header of Photo Tour (close button, share/save if present) matches position/style
- [ ] Each photo's caption/sub-label (e.g., "Sofa, Air conditioning, Ceiling fan, TV") matches format
- [ ] Scroll behavior inside the overlay matches (independent scroll container, body scroll locked)
- [ ] Close (X) returns to exact prior scroll position on Listing Page
- [ ] Clicking any photo in the tour opens the Lightbox at that photo
- [ ] Entry/exit transition/animation matches reference (fade/scale, duration)

## 4. Lightbox (single-photo viewer)
- [ ] Opens directly from a Listing Page hero photo AND from a Photo Tour photo, always landing on the correct image
- [ ] Prev/Next arrow buttons — position, icon, hover state match
- [ ] Keyboard navigation: `←`/`→` moves photos, `Esc` closes — verified working, not just mouse
- [ ] Focus is trapped inside the lightbox while open (Tab cycles only within it)
- [ ] Wraps or stops correctly at first/last photo (matches reference — check both edge behaviors)
- [ ] Image transition on next/prev matches reference (crossfade/slide, duration/easing)
- [ ] Closing returns focus to the element that opened it (a11y requirement) and to the correct underlying view (Photo Tour or Listing Page, whichever it was opened from)
- [ ] Background dim/backdrop matches opacity and blur (if any) of reference

## 5. Accessibility
- [ ] All interactive elements reachable via Tab in a logical order
- [ ] Visible focus rings on every focusable element (buttons, links, form inputs)
- [ ] Modals (Photo Tour, Lightbox) trap focus and restore it on close
- [ ] `Esc` closes both overlays; verified
- [ ] Images have meaningful `alt` text
- [ ] Buttons/icon-only controls have `aria-label`
- [ ] Color contrast checked (esp. text over images, price text, muted copy)
- [ ] Screen-reader smoke test on the three views (VoiceOver/NVDA) — at minimum, headings and interactive controls announce correctly

## 6. Data / Backend
- [ ] Listing data modeled in Drizzle schema (Supabase Postgres) — not hardcoded JSON, unless deliberately descoped and noted in architecture.md
- [ ] Photos stored/served via Supabase Storage (or documented fallback)
- [ ] TanStack Query used for data fetching with sensible loading/error states on the Listing Page
- [ ] Forms (guest selector / any input) validated with Zod via React Hook Form
- [ ] date-fns used consistently for any date formatting/logic (no mixed date libraries)

## 7. AI Workflow Deliverables (explicitly graded)
- [ ] Sub-agent / skill config files included in the submission (not just used locally and discarded)
- [ ] Full prompt sequence used for AI-assisted development saved (chronological, unedited enough to be credible)
- [ ] No direct lift-and-shift of reference site's compiled code/assets — implementation is your own build, verified by diffing your source against any inspected reference bundle

## 8. Architecture Diagram Deliverable
- [ ] Separate diagram (image/PDF) for a **production-scale** vacation-rental marketplace (not just this clone)
- [ ] Diagram covers: frontend scaling, backend scaling, storage strategy, search strategy, deployment/CI-CD
- [ ] Diagram is exported as image or PDF and included in the submission zip

## 9. Submission Packaging
- [ ] Code + architecture diagram zipped together
- [ ] Prompt log included/ready to share
- [ ] No public GitHub push
- [ ] Final pass: reference vs. clone side-by-side screenshot diff for Listing Page, Photo Tour, Lightbox
