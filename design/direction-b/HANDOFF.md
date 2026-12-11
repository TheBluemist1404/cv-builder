# CV Builder visual redesign: Direction B "Swiss Ledger" (approved)

Handoff from the Stage D2 visual exploration to Stage D3 (React/Tailwind translation) of the
"05 · UI Design System & Consistency Contract" in Notion. The owner approved **Direction B, Swiss Ledger**.

**This session is visual redesign and UI craft only.** All behaviour is already verified: autosave,
Typst escaping, thumbnails, pagination (`{ items, total, page, pageSize }`), the TanStack Router/Query
wiring, the `useCvEditorStore` Zustand store, Slate B/I/U and react-pdf. Keep every handler, route,
query, store call and aria contract as it is. Restyle and recompose the markup around them.

## Reference material in this folder

- `reference/index.html` is the interactive prototype. Open it in a browser. It starts on Direction B,
  with a screen switcher (Sign-in, Gallery, Library, Editor), a viewport switcher (1280 / 768) and
  state toggles. Directions A and C are still in it; ignore them.
- `screens/*.png` are pixel references at true size (1280×800 desktop, 768×1024 tablet) for the
  Stage D4 diff. They were captured without web fonts, so the text is in a fallback sans. The real face is Geist.
- **Do not paste the prototype's HTML/CSS/JS into `src/`** (contract hard guardrail). Rebuild it with
  Tailwind tokens. No raw `#hex` in JSX.

## 1. Voice

A precision instrument: a typesetter's grid with the honesty of a well-made spreadsheet.

- One grotesk family at several weights, with a mono companion for numbers, dates, counts and status.
- **No shadows** except floating menus. Hierarchy comes from 1px hairlines, alignment and an 8px rhythm.
- Nothing hides behind hover. Card actions are always visible in a footer strip; hover only darkens
  the border to `primary`.

## 2. Tokens

### Fonts

Replace Baloo Chettan 2 everywhere.

- `index.html`: load Geist and Geist Mono from Google Fonts:
  `https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&display=swap`
- `tailwind.config.cjs`:
  - `fontFamily.sans = ['Geist', 'Segoe UI', 'system-ui', 'sans-serif']`
  - `fontFamily.mono = ['"Geist Mono"', 'ui-monospace', 'monospace']`
- `src/index.css`: set the body font to the `sans` stack and add `font-feature-settings: "tnum"` to
  `.font-mono` uses where numbers align.

### Colours

Keep every existing token and hex. Add only these neutrals, derived from `primary-white` and `primary-lighter`:

| New token | Hex | Use |
|---|---|---|
| `ground` | `#F6F8FE` | App page background (Gallery, Library, editor chrome) |
| `desk` | `#E9EEFB` | PDF preview canvas; grid-paper lines on Sign-in |
| `line` | `#D5DCEF` | All 1px hairlines: card borders, dividers, section borders |
| `line-strong` | `#C3CCE6` | Input borders at rest |

Fix one config bug: `extend.colors.red` and `green` are plain strings, which probably replaces Tailwind's
red/green scales, so `red-50/200/600/700` in the Typst compile-error panel generate nothing. Change them to
`red: { DEFAULT: '#DB4437' }` and `green: { DEFAULT: '#0F9D58' }`. Extend deep-merges objects, so `bg-red`,
`text-red` and `bg-red/10` keep working. Alternatively, restyle that panel with `red` / `red/10` only.

### Contrast rules (WCAG AA, measured)

- **`primary-light` #6D7EAE is 4.0:1 on white and 3.5:1 on `primary-white`, so it fails as text.** Use
  `tertiary` (#3D4863, 9.1:1) for all secondary text, labels, metadata and inactive tabs.
  `primary-light` is only for icons, grips, borders and the contentEditable placeholder.
- **`green` (3.5:1) and `red` (4.3:1) fail as small text.** Use them for the status dot, icons and alert
  borders/tints only. Put the words in `default-text` or `tertiary`.
- `primary-lighter` stays decorative only, as the contract already says.
- Placeholder text: `#6B7591` (about 4.6:1). Add it as `placeholder` if needed.

### Shape and motion

- Radii: `rounded-md` (6px) for buttons, inputs, tabs and segmented items; `rounded-lg` (8px) for cards,
  panels and sections; `rounded-[10px]` for the sign-in card and menus; `rounded-full` for status pills,
  tag chips and avatars.
- Elevation: none. Menus get `shadow-lg` plus a `line` border. Remove the arbitrary header shadow, the
  `shadow-md` on `Button`, and the `shadow-sm` on cards.
- Motion: `transition-colors duration-150 ease-out`. No translate on hover.
- Focus: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`.
- Control heights: 40px (`h-10`) for inputs and primary buttons; 36px (`h-9`) for small buttons and
  icon buttons; 34px for card footer buttons.

### Type scale

| Role | Classes |
|---|---|
| Gallery hero `h1` | `text-[36px] leading-[1.05] font-semibold tracking-[-0.025em] text-primary max-w-[21ch]` |
| Page `h1` (Library) | `text-[32px] font-semibold tracking-[-0.025em] text-primary` |
| Section `h2` | `text-xl font-semibold text-primary` |
| Card / item `h3` | `text-base font-semibold text-primary` |
| Body | `text-[15px] text-default-text` |
| Label | `text-[13px] font-semibold text-tertiary` |
| Mono meta | `font-mono text-xs text-tertiary` (dates, counts, "page 1 / 1", autosave time) |

## 3. Shared components

- **`Button`** (`src/cv/components/button.tsx`). Variants:
  - `primary`: `bg-primary text-white hover:bg-primary-hover active:bg-primary-darken`; disabled
    `bg-[#C9D1E6] text-tertiary` (add as a token).
  - `secondary`: `bg-white border border-line text-primary hover:border-primary`.
  - `ghost`: `text-primary hover:bg-primary-white`.
  - `icon`: 36px square, `text-tertiary hover:bg-primary-white hover:text-primary`, with a `danger`
    modifier `hover:bg-red/10 hover:text-red`.

  Drop the JS `onMouseOver` icon swap: icons use `currentColor` (lucide). Keep the `<a download>` branch,
  but render it as an `<a>` styled as a button, never a button inside an `a`.
- **Icons**: standardise on lucide-react. Replace `<img>` SVGs that have a hard-coded `#0B2878` fill
  (`drag.svg`, `add-circle.svg`, `chevron-down.svg`, `bold/italic/underline.svg`) with lucide
  `GripVertical`, `Plus`, `ChevronDown`, or plain B / I / U glyphs.
- **Segmented control** (one component, reused three times: Gallery filter, editor mode, tablet view):
  - Track: `inline-flex rounded-lg border border-line bg-white p-[3px] gap-0.5`.
  - Item: `h-8 px-3 rounded-[5px] text-sm text-tertiary`.
  - Selected: `bg-primary text-white` (filter and tablet tabs) or `bg-white ring-1 ring-line text-primary
    font-semibold` on a `ground` track (editor mode).
  - Keep the existing `role=tablist/tab` + `aria-selected` (or `aria-pressed`) semantics.
- **Menus** (Gallery CTA, CV/Template More): `rounded-[10px] border border-line bg-white p-1.5 shadow-lg
  min-w-[184px]`. Items are `rounded-md px-2.5 py-2 text-sm` with `hover:bg-primary-white`. The destructive
  item uses `hover:bg-red/10 hover:text-red`. Escape and click-outside already work; after Escape, return
  focus to the trigger.
- **Pagination**: mono `Page 1 of 1 (5 items)` on the left; on the right, 36px icon buttons (Previous /
  Next with sr-only text) around the current page number (`border-primary text-primary`). The wrapper is
  `mt-7 pt-4 border-t border-line flex justify-between`. Still hidden when `total <= pageSize`.
- **Toasts**: theme react-toastify to match. White, `line` border, 8px radius, Geist 14px, coloured
  left icon only.

## 4. Screens

Shared container for every page: `max-w-[1184px] mx-auto px-12`, `px-7` below `lg`. **Delete every `mt-40`
and `mb-56`**: content starts right under the nav.

### Sign-in (`src/main.tsx`) · `screens/signin-*.png`

- The page is `ground` with a 24px grid-paper pattern of `desk` lines, content centred.
- Card: `max-w-sm w-full bg-white border border-line rounded-[10px] p-8`.
- `h1` "CV Builder" at `text-[26px] font-semibold text-primary`, then a lead line in `tertiary`:
  "Sign in to continue to your CVs."
- Labels are linked with `htmlFor`. Inputs are `h-10 rounded-md border border-line-strong px-3 text-base`,
  with `focus:border-primary focus:ring-[3px] focus:ring-primary-lighter/45`.
- Error alert (`role="alert"`): `flex gap-2.5 rounded-md border border-red/35 bg-red/[.08] px-3 py-2.5
  text-sm text-default-text`, plus a red `AlertCircle` icon. Set `aria-invalid` on the password field.
- Submit: full-width primary. While busy it is disabled with `aria-busy`, and shows a spinner plus
  "Signing in…".

### Global navigation (`src/ui.tsx`)

- `h-14 bg-white border-b border-line`, inside the shared container.
- Left: brand link to `/`. It is a 30px navy tile (`rounded-md bg-primary text-white font-mono
  text-[13px]`) reading "CV", followed by "CV Builder" (`text-base font-semibold text-primary`). This
  replaces the empty `w-24` spacer.
- Links "Home" and "My CVs" sit next to the brand (`gap-8`), not centred. Each is `h-[34px] px-2.5
  rounded-md text-tertiary hover:text-primary`. The active link (`aria-current="page"`) is
  `bg-primary-white text-primary font-semibold`.
- Right: ghost "Sign out".

### Gallery (`/`) · `screens/gallery-*.png`

- **Header row** (`pt-8 pb-5 flex flex-wrap items-end justify-between gap-6`):
  - Left: `h1` "Your job-winning CV, easy to build and ready for ATS" (the existing tagline, comma
    instead of semicolon), then `p` "Five A4 templates set in Typst. Fill in your details once, then
    switch designs at any time." (`text-[15px] text-tertiary mt-1.5`).
  - Right: the DropdownButton "Build CV now" + chevron (primary). Its menu items are "Choose a template"
    (scrolls to the grid) and "Search from library". Next to it, a secondary "Search from library"
    button with a search icon.
- **Toolbar row**: the filter as a segmented control with mono counts ("All Templates 5", "Modern 1",
  "Simple 3", "ATS 2", "Creative 1"), and on the right a mono `5 templates · page 1 of 1`.
- **Grid**: 5 columns at ≥1300px, 3 columns at 760–1299px, 2 columns below. `gap-7` (desktop) /
  `gap-[22px]`.
- **Template card**: `<article>` with `bg-white border border-line rounded-lg p-2.5 flex flex-col gap-2.5
  hover:border-primary focus-within:border-primary`.
  - A4 page: `aspect-[210/297] rounded-[3px] ring-1 ring-[#E6EAF6]` (add as a token), image `object-cover`,
    keep the `onError` fallback. **No mat.**
  - `h3` name, then the description clamped to 2 lines (`text-[13px] text-tertiary line-clamp-2`).
    **Strip the `[Category: …]` prefix** at render time, e.g. `description.replace(/^\[Category:[^\]]*\]\s*/, '')`.
  - Tag chips: `rounded-full border border-line px-2 text-xs text-tertiary`.
  - Footer (`border-t border-line -mx-2.5 -mb-2.5 px-2.5 pt-2 pb-2.5 flex gap-1.5`): primary "Use
    template" (`flex-1 h-[34px] text-[13px]`), then a 34px bordered icon button `Plus` with
    `aria-label="Add {name} to library"` and `title="Add to library"`. It is always visible, which also
    solves touch.
- **Empty filter state**: a dashed `primary-lighter` box with `h3` "No templates in “{tag}” yet", the line
  "Try another style, or browse everything." and a secondary "Show all templates" button.
- **Loading**: keep the Spinner.

### Library (`/my-cvs`) · `screens/library-*.png`

- **Head row** (`pt-10 pb-6 flex items-end justify-between`): `h1` "My CVs" plus a mono count line
  `{total} CVs · sorted by last edited`. On the right, primary `+ New CV`.
- **Grid**: 5 columns at xl and 3 at md. The first cell is a **New CV tile**: a dashed
  `border-[1.5px] border-primary-lighter rounded-lg` A4 box with a 44px `primary-white` circle holding
  `Plus`, and "New CV" below it. It hovers to `border-primary bg-primary-white`.
- **CV card**: same shell as the template card.
  - Page image (or an empty lined page reading "Empty CV" for CVs without a thumbnail).
  - Then a row: title (`h3`; fall back to "Untitled", never "(untitled)"), a mono `Edited 2 hours ago`
    (relative `updatedAt`), and the deferred description stub: italic `tertiary` "No description" plus a
    "Soon" chip.
  - Right: a 36px kebab icon button `aria-label="CV options"` opening Export PDF (`FileDown`) and Delete
    (`Trash2`, destructive hover). Keep "Exporting…".
  - The **whole card opens the editor** through a stretched link: an `<a>` inside the `h3` with an
    `after:absolute after:inset-0` overlay. The kebab sits above it with `relative z-10`. Do not nest
    buttons in links.
- **My Templates**: `h2` "My Templates" with a mono count (`{n} saved`), top margin `mt-11`. Cards use
  the template-card shell, and the footer has primary "Use template" plus a danger icon button `Trash2`
  (`aria-label="Delete {name} from library"`). Keep the existing confirm copy.
- **Empty states** (new):
  - My CVs: "You haven’t made a CV yet", "Start from the default Technical Precision template, or pick
    one from the gallery.", with primary `+ New CV` and secondary "Browse templates".
  - My Templates: "No saved templates", "Use “Add to library” in the gallery to keep favourites here.",
    and secondary "Open gallery".
- Pagination as in §3.

### Editor (`/editor/$cv-id`) · `screens/editor-*.png`

The shell stays `h-screen overflow-hidden flex flex-col`.

**Header** (`h-14 bg-white border-b border-line px-5 flex items-center gap-3`):

1. Back link: `ChevronLeft` + "My CVs" (`text-sm font-medium text-tertiary hover:text-primary
   hover:bg-primary-white rounded-md h-9 px-2`), then a `/` crumb in `tertiary`. Below 960px the text and
   the `/` hide, leaving a 36px icon link with `aria-label="Back to My CVs"`.
2. Title: the existing contentEditable (`role=textbox`, `aria-label="CV title"`,
   `data-placeholder="Untitled"`, Enter blurs). Style it `text-lg font-semibold text-primary h-[38px] px-2
   rounded-md border border-transparent hover:border-line focus:border-primary focus:ring-[3px]
   focus:ring-primary-lighter/45`, single line with `whitespace-nowrap overflow-hidden text-ellipsis`.
   It gets `flex-1 min-w-0` with `max-w-[440px]` on desktop and no max on tablet. **This is the 768px
   fix**: drop the `w-[30%]` columns.
3. Autosave pill, directly after the title (`flex-none`): `h-7 px-2.5 rounded-md border border-line
   font-mono text-xs text-tertiary inline-flex items-center gap-1.5` with an 8px dot.
   - Saved: green dot, `Saved` (append ` · HH:mm` if a last-saved time is available; otherwise omit it).
   - Saving: `primary-light` dot pulsing, `Saving...`.
   - Unsaved changes: `primary-light` dot, `Unsaved changes`.
   - Failed: red dot, `bg-red/10`, `Save failed` plus an underlined `Retry` text button. Keep the tooltip.
4. Right (`flex-none gap-2`):
   - Ghost "Share" with a `Share` icon and a "Soon" chip, `aria-disabled="true"` with
     `title="Sharing is coming soon"`. Below 960px it becomes icon-only.
   - Primary "Export PDF" with `Download`. It stays disabled until the PDF URL exists, and the filename
     logic is unchanged.

**Tablet / mobile (<960px)**: under the header, a full-width two-button segmented bar on `ground`
(`px-3 py-1.5 grid grid-cols-2 gap-1`). Each button is `h-9 rounded-md border border-line bg-white`;
active is `bg-primary text-white border-primary`. The labels are "Edit CV" and "Preview PDF". Keep
`role=tablist` and `aria-label="Editor workspace view"`. Only one pane shows.

**Body (≥960px)**: `grid grid-cols-2` with no outer padding or gap. The left pane is white with
`border-r border-line overflow-y-auto`; the right pane is a column on `desk`.

**Left pane: mode switcher.** Move the Fill/Custom toggle out of the preview pane into the top of the
left pane:

- A sticky bar `top-0 z-10 bg-white border-b border-line px-4 py-2.5`, holding the segmented control
  "Fill content" | "Choose template" on a `ground` track.
- The selected item is `bg-white ring-1 ring-line text-primary font-semibold`.
- It switches the existing store mode. Do not rename store values.

**Fill content**: `grid grid-cols-[176px_minmax(0,1fr)]` at ≥960px. A single column below that hides the rail.

- **Section rail** (`sticky top-[57px] self-start py-3.5 pl-4`): one link per section with the item count
  in mono on the right. The open section is highlighted `bg-white ring-1 ring-line text-primary
  font-semibold`. Clicking opens the section and scrolls it into view.
- **Sections** (`InfoBoxWrapper`): a stack `px-4 pt-3 pb-12 flex flex-col gap-2.5`. Each is
  `rounded-lg border border-line bg-white`.
  - The header is the existing full-width `button` (`aria-expanded`) inside the `h2`:
    `px-3.5 py-3 flex items-center gap-3`, mono index `01`–`08` (`w-5 text-xs text-tertiary`), the title
    `text-[17px] font-semibold text-primary flex-1`, the item count `text-[13px] text-tertiary`
    ("2 items"), and a `ChevronDown` that rotates when open.
  - Body: `border-t border-line px-3.5 pt-3.5 pb-4`.
  - Remove `pr-16` / `pl-10`; nothing floats outside any more.
  - Personal details and Work experience open by default (currently all collapsed).
- **Section order and names** (sentence case, normalised):
  1. Personal details
  2. Professional summary
  3. Work experience
  4. Education
  5. Website & social links
  6. Skills
  7. Projects
  8. Custom sections
- **Personal details**: the deferred **Upload photo** stub becomes a full-width dashed row at the top
  (`border-[1.5px] border-dashed border-primary-lighter rounded-lg p-4 flex items-center gap-3.5`).
  It holds a 56px `primary-white` avatar circle with a user icon, "Profile photo" with the mono line
  "Photo upload arrives in a later release.", and a disabled secondary "Upload photo" button. Below it
  is a 2-column field grid: Job title (full width), First name, Last name, Email, Phone number.
- **`InputField`**: a label above (`text-[13px] font-semibold text-tertiary`, **no trailing colon**,
  linked via `useId()` + `htmlFor`), then an input `h-10 rounded-md border border-line-strong bg-white
  px-3 text-base hover:border-primary-light focus:border-primary focus:ring-[3px]
  focus:ring-primary-lighter/45`. **Replace `h-8` and the `focus:bg-primary-lighter` fill.** Keep the
  controlled-value behaviour exactly.
  - Field rows: `grid grid-cols-2 gap-x-4 gap-y-4`. Address and Skill span both columns. Below 480px,
    use one column.
  - Add placeholders where helpful: "Current" on an empty End date, "e.g. Portfolio" on Label,
    `https://` on Link.
- **Professional summary**: helper line in `tertiary` ("Two to four short sentences: the role you want,
  what you did and the results that prove it."), then the rich text editor.
- **InfoCard** (reorderable): **no absolute positioning**.
  - Shell: `rounded-md border border-line bg-white mb-1.5`.
  - Header: `grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-1.5 p-2 pl-1.5`.
    - Col 1: the dnd-kit drag handle as a `button` (`GripVertical`, `text-primary-light hover:text-primary
      hover:bg-primary-white`, `aria-label="Reorder {header}"`).
    - Col 2: the `h3` containing the existing toggle `button` (`aria-expanded`, `aria-label` unchanged).
      Inside it, the title (`text-[15px] font-semibold text-default-text truncate`) over the subheader
      (`font-mono text-xs text-tertiary truncate`).
    - Col 3: a chevron indicator and a danger icon button `Trash2` (`aria-label="Delete {header}"`).
  - Body: `pl-10 pr-3.5 pb-3.5`.
  - Dragging: `border-primary` plus `shadow-lg`, the one allowed shadow, instead of opacity 0.6.
  - Subheaders must show **plain text**. Strip the `<!--rt-->` marker and tags from Skills and Custom
    section descriptions before display, and truncate to one line.
  - Date format stays "August 2022 - Current".
- **Add rows**: make them real `<button type="button">`s, `w-full h-[42px] rounded-lg border border-dashed
  border-primary-lighter text-primary font-semibold text-sm hover:bg-primary-white hover:border-primary`,
  with a `Plus` icon and the existing labels. Fix the copied "add work experience" alt text.
- **Rich text editor** (Slate):
  - Wrapper: `rounded-md border border-line-strong bg-white focus-within:border-primary
    focus-within:ring-[3px] focus-within:ring-primary-lighter/45`.
  - Toolbar: `flex gap-0.5 p-1 border-b border-line`, with 32×30 buttons showing bold "B", italic "I",
    underlined "U". `aria-pressed` reflects the active mark (`bg-primary-white text-primary`), and
    `aria-label`s are "Bold", "Italic", "Underline".
  - Editable area: `min-h-[76px] px-3 py-2.5 text-[15px] leading-relaxed`. The mark behaviour and Typst
    compile are unchanged.

**Choose template (Custom mode)**: `px-6 pt-5 pb-10`.

- `h2` "Choose a template" with the existing subtitle in mono `tertiary`.
- **Current template** panel: `grid grid-cols-[112px_1fr] gap-4 items-center p-3.5 rounded-lg border
  border-line bg-ground`. It holds an A4 thumb, the "In use" pill (`bg-primary text-white rounded-full
  text-xs` with a check icon), the `h3` name and the cleaned description.
- **Other templates**: an `h3` with a count chip (`bg-primary-white text-primary rounded-full`), the
  existing helper text, then `grid grid-cols-4 gap-4` of buttons (`aria-label="Use {name} template"`).
  Each button is the A4 thumb (`ring-1 ring-line`, hover outline `primary-lighter`, selected outline
  `primary` at 3px offset) with the name below.
- Use real `<button>`s, not `div role=button`. Keep the empty fallbacks.

**Right pane (preview)**:

- Toolbar: `h-12 bg-white border-b border-line px-4 flex items-center justify-between font-mono text-xs
  text-tertiary`.
  - Left: `A4 · page {n} / {total}`.
  - Centre: the **"Updating preview..." pill** (white, `ring-1 ring-line`, 12px spinner). It fades in
    while recompiling.
  - Right: zoom out / "Fit" / zoom in icon buttons. These are purely visual unless zoom already exists;
    otherwise ship "Fit" only.
- Canvas: `flex-1 overflow-auto bg-desk flex justify-center px-6 pt-2 pb-8`.
- **Fit the page**: measure the canvas with a ResizeObserver and pass `width` (or `height`) to react-pdf
  `<Page>` so the A4 fits the pane height on desktop and the pane width (max 620px) on tablet. The page
  gets `ring-1 ring-line rounded-[3px]`.
- Keep the last valid PDF mounted while recompiling (no white flash).
- The compile-error banner sits above the page: `rounded-md border border-red/35 bg-red/[.08] text-sm
  text-default-text`, with a red icon, "Preview compilation failed" and the message.

**Editor loading / error states**: keep the copy. Centre them on `ground` with the same type scale. The
error `h1` is "Unable to load CV", then primary "Retry" and secondary "Back to My CVs".

## 5. Out of scope (deferred stubs, keep tidy)

- Share: visual stub only (aria-disabled + "Soon").
- Upload photo: stub row only.
- CV description: "No description" + "Soon" chip.

Do not build these flows, and do not change the API, the store, autosave, Typst templates or pagination logic.

## 6. Suggested order

1. Tokens: fonts, colours, the red/green fix, `index.css`.
2. Primitives: Button, icon button, segmented control, menu, InputField, RichTextEditor toolbar, pagination.
3. Nav + Sign-in.
4. Gallery.
5. Library.
6. Editor header + tablet tabs.
7. Left pane: mode bar, rail, sections, InfoCard, Custom mode.
8. Preview pane.

Run the app after each step and compare against `screens/` at 1280×800 and 768×1024.

## 7. Done when (contract §4, plus these specifics)

- No `Baloo`, no `mt-40`, no `mb-56`, no `h-8` inputs, no `bg-primary-lighter` mats, no absolute
  `-translate-x-full` controls anywhere in `src/`.
- `grep -rn "#[0-9a-fA-F]\{6\}" src/` finds no matches in JSX (tokens only).
- One `h1` per route; the editor gets a visually hidden `h1` "Edit CV".
- AA contrast on all text, following the rules in §2.
- Full keyboard path on all three screens; Escape closes menus and returns focus.
- At 768px the editor header shows back icon, title, status pill, Share icon and Export PDF on one line
  with no overlap.
- Screens match `screens/*.png` in layout, spacing and hierarchy. Font rendering will differ, because
  the references were captured without web fonts.
