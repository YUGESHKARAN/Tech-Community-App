# BytesBase Events: UI Context

Read this file for any screen with visual work. It lists the existing components to reuse and the visual rules that keep new screens consistent. Read the component files themselves before copying from them, because this file can drift.

## Design tokens

| Token | Value | Use |
|---|---|---|
| Page background | `bg-[#0f1216]` | Page and layout background |
| Card background | `bg-[#13161b]` | Cards, toolbars, panels |
| Border | `border-white/[0.07]` | Card, section, and divider borders |
| Accent | `emerald-400`, `emerald-500`, `emerald-300` text | Primary action, active state, XP |
| Muted text | `text-zinc-400`, `text-zinc-500` | Secondary text, labels |
| Body text | `text-zinc-100`, `text-zinc-300` | Titles, body |
| Hint (amber) | `border-amber-500/20 bg-amber-500/5 text-amber-200` | Notices such as theme reveal hint |
| Error | `text-red-300`, `role="alert"` | Errors |
| Pill (active) | `border-emerald-500/40 bg-emerald-500/15 text-emerald-300` | Selected tab or filter |
| Pill (inactive) | `border-white/10 text-zinc-300 hover:bg-white/5` | Unselected tab or filter |
| Amount chip | `bg-amber-400/15 text-amber-200` | Prize amounts |

Badge tones come from `BADGE_TONES` in `utils/event/eventUtils.js`. Use them for status chips; do not write new tone colours.

## Typography

- Page title (hero): `text-3xl font-black leading-tight tracking-tight md:text-5xl`.
- Section label: `text-[11px] font-semibold uppercase tracking-widest text-zinc-500`.
- Card title: `text-sm font-semibold text-zinc-100`.
- Body: `text-sm leading-relaxed text-zinc-300`, or `text-xs text-zinc-400` for supporting text.
- Meta chips: `rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300`, with a `tb` icon in `text-zinc-400`.

## Shapes and spacing

- Cards: `rounded-2xl`. Chips and pills: `rounded-lg` or `rounded-full`. Badges: `rounded-md`.
- Section gap: `space-y-6`. Card internal gap: `space-y-4`.
- Two-column detail layout: `grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]`.
- Page gutter: `px-3 md:px-4`. Page top padding: `py-2`. Bottom padding on pages with the sticky bar: `pb-28 lg:pb-2`.

## Existing components to reuse

| Component | File | Purpose |
|---|---|---|
| EventsShell | `components/event/EventsShell.jsx` | Page wrapper: NavBar, sidebar, mobile drawer, footer |
| EventSidebar | `components/event/EventSidebar.jsx` | Sidebar sections and links |
| EventsHero | `components/event/EventsHero.jsx` | Browse hero: heading, search form, featured carousel |
| EventsToolbar | `components/event/EventsToolbar.jsx` | Tabs, sort, filter panel, mobile dropdown (`TabSelect`), `FilterGroup` |
| EventCard | `components/event/EventCard.jsx` | Event card with 16:9 poster |
| EventSectionTabs | `components/event/EventSectionTabs.jsx` | Sticky section tab bar and `buildSections` |
| EventInfo | `components/event/EventInfo.jsx` | Detail sections; local `Section` wrapper |
| EventStatsCard | `components/event/EventStatsCard.jsx` | Right-hand stats card |
| EventWinners | `components/event/EventWinners.jsx` | Winners list |
| EventActionPanel | `components/event/EventActionPanel.jsx` | Register, withdraw, next steps |
| TeamPanel | `components/event/TeamPanel.jsx` | Team section within the action panel |
| EventStickyBar | `components/event/EventStickyBar.jsx` | Mobile bottom action bar |
| EventsSectionPage | `pages/events/EventsSectionPage.jsx` | Placeholder page with title and description |

Motion: `utils/event/motion.js` exports `fadeUpProps`, `revealProps`, `staggerContainer`, `staggerItem`, `EASE`, `DURATION`. Use them; do not write new variants.

## Gaps (no event pattern yet)

These have no existing event component. Before building them, read the matching code in `CreateCommunity.jsx` and `EditCommunity.jsx`, then propose the event version and wait for approval.

- **Form inputs:** text input, textarea, select, number input, checkbox. The browse search input is the closest pattern. Propose one shared input class set in `components/event/manage/`.
- **Field error text:** inline, below the field, `text-xs text-red-300`.
- **File upload with preview:** the poster upload needs a dropzone and a 16:9 preview.
- **Stepper:** step indicator for the create wizard.
- **Confirmation dialog:** for destructive actions (withdraw, disband team, cancel event).
- **Data table:** for submissions, judges, and results (manage pages). Use a list on mobile.

## Rules for every screen

- Reuse a component before writing a new one. If you write a new one, say why in the report.
- Use only the tokens above. Do not add new colours.
- Every interactive element: visible focus state, keyboard support, a text label or `aria-label`.
- Check the layout at 375px width and at 1280px width before reporting. Describe what you checked; do not claim browser verification unless you ran it.
- No horizontal scroll at phone width. Tab rows scroll with the scrollbar hidden.
- Use `react-icons/tb` names that exist. Verify first.
