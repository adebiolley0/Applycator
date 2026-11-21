# Applycator: Design

One look on iOS, Android and the web, owned by Applycator rather than borrowed from a platform kit. This page is the reference for anyone adding a screen. The implementation is one stylesheet, [`app/src/styles.css`](../app/src/styles.css), and a handful of components in [`app/src/ui/common.tsx`](../app/src/ui/common.tsx).

## The idea: paper and ink

The app is about documents: postings, CVs, letters. So it looks like a well-kept dossier.

- **Paper** for the ground, warm rather than white.
- **Ink** (near-black) for text and for the one main action on a screen.
- **Hairline rules** separate things. No drop shadows on content; only things that float above the page (sheets, the dock, toasts) cast one.
- **A highlighter** (yellow) marks what is current or needs you: the active dock item, the stage you are in, the count of things needing attention, an offer. It is used sparingly, never for decoration.
- **A serif** for titles and numbers, like the head of a page. **A plain sans** for everything you operate.

What it deliberately does not use: floating action buttons, pill-shaped filter chips, tonal coloured surfaces, ripple effects, elevation as hierarchy, or a platform's stock components.

## Colour

Defined once as CSS variables, with a dark set that follows the device setting.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#f5f1e8` | `#141311` | Page ground |
| `--sheet` | `#fffdf8` | `#1d1b18` | Cards, inputs, grouped lists |
| `--sheet-2` | `#ede7d9` | `#292622` | Insets: segmented tracks, counters, hover |
| `--ink` | `#1b1915` | `#f2eee4` | Text; primary buttons |
| `--ink-2` | `#4a463e` | `#c9c3b6` | Secondary text |
| `--ink-3` | `#6a6458` | `#9c9688` | Labels, meta (still passes 4.5:1 on paper and sheet) |
| `--rule` / `--rule-strong` | `#ddd6c6` / `#c7bfab` | `#35312b` / `#4b463e` | Hairlines between and around things you read |
| `--field` | `#857e6b` | `#7f786a` | The outline of things you type in or tick. Darker than a hairline on purpose: at least 3:1 against every ground, so the extent of a field is visible |
| `--mark` | `#ffd84a` | `#f2c83a` | The highlighter. Text on it is always ink |
| `--good` `--warn` `--bad` `--info` `--teal` `--violet` `--stone` (each with a `-soft` ground) | | | Meaning, and the status stamps |

Colour never carries meaning alone: stamps and badges always have a word.

**Status stamps** look like rubber stamps (small capitals, a border in the same colour): Saved (stone), Preparing (ochre), Applied (blue), Screening (teal), Interviewing (violet), Offer (highlighter), Accepted (green), Rejected (red); Withdrawn, Ghosted and Closed are dashed and grey.

## Type

Both typefaces ship inside the app (no font is fetched from anyone's server).

- **Instrument Serif**: screen titles on the three home screens, application and sheet titles, big numbers, empty-state headlines, the wordmark.
- **Instrument Sans** (variable weight): everything else. 16px base; inputs are never smaller, which also stops iOS zooming into fields.
- **Section labels** are 11.5px small capitals with a rule running to the edge.

## Layout

| | Phones | Wide screens (960px and up) |
|---|---|---|
| Navigation | A floating **dock**: Applications, Vault, Settings, plus the screen's main action | A **sidebar** with the same places plus Search and Insights, and the account with its sync state at the foot |
| Main action | In the dock, short label ("New", "Add") | In the top bar, full label |
| Home | Pipeline, then what needs attention, then the list | Pipeline across the top; list on the left, agenda in a rail on the right |
| Dialogs | Sheets rising from the bottom, with a grabber | Centred panels |
| Writing workspace | Text full width; context in a sheet | Text with the context panel beside it |

Content sits in a column (640 / 880 / 1120px by kind of screen) and the top bar's title lines up with it. The notch and home indicator are respected everywhere (`env(safe-area-inset-*)`).

## Components

| Component | Rules |
|---|---|
| **Buttons** | Primary = solid ink, one per screen or sheet. Secondary = sheet with a border. Quiet = no border. Danger = red text with a red-tinted border, never solid red. 44px tall. The small size is 36px with a mouse and grows to 44px on touch screens. Icons come before the label |
| **Icons** | Line icons (Lucide), 1.75 stroke, 20px (16px inside buttons). Decorative ones are hidden from screen readers; icon-only buttons have a label |
| **Tabs** | Underlined for the sections of a screen. A segmented switch (inset track, lifted choice) for changing how the same things are shown |
| **Grouped rows** | Several rows on one sheet, separated by rules, for lists you pick from. Separate cards when each item has its own actions |
| **Fields** | Label above, hint or error below. Outline in `--field`; placeholder text in `--ink-3`. Focus = ink border with a highlighter halo |
| **Notices** | A coloured rule on the left and a tinted ground: warn, bad, info, good |
| **Confirmation** | The app's own dialog (`confirmDialog`), never the browser's. The confirming button says what happens ("Delete", "Sign out and discard"). If it destroys something, Enter lands on Cancel |
| **Empty states** | A dashed circle with an icon, a serif headline, one sentence, and the action that fixes the emptiness |
| **Monogram** | A company's initial on a tinted tile; the tint is fixed per name |
| **Pipeline** | One cell per stage with a serif count; a cell filters the list |
| **Stage track** | Six segments on an application: reached = ink, current = highlighter; pressing one moves the application |

## Words

Sentence case everywhere. Buttons say what they do. Errors say what happened and what to do next, in plain language ("Could not reach the server. Check your connection and try again."). Sync is described as states a person recognises: *In sync*, *Syncing…*, *Offline · 3 waiting*, *Sync problem*.

## Third-party marks

The "Continue with Google" button follows Google's own rules for it (their mark, unmodified, on a plain ground, with their wording). It is the only element that does not use the Applycator palette.

## Icon and splash

The mark is a serif **A** on an ink tile, underlined with the highlighter. `npm run icons` (in `app/`) redraws the app icon and splash screens for iOS, Android and the web from one definition in [`app/scripts/make-icons.mjs`](../app/scripts/make-icons.mjs).

## Accessibility

The rules, and how each is checked:

| Rule | Checked by |
|---|---|
| Text has a contrast of at least 4.5:1 on every ground it appears on, in both colour sets (the lowest pair, `--ink-3` on `--sheet-2`, is 4.8:1). Field outlines reach 3:1 | Computed from the tokens; the audit below checks rendered text |
| No WCAG 2.2 A/AA problem that can be detected automatically: names and labels, roles, headings in order (a screen's title is the `h1`, its sections `h2`), landmarks, contrast | `npm run a11y` |
| On touch screens every control reacts over at least 44 × 44px. Compact controls grow; the few inside a line of text or a tag (a remove cross, an inline link button) keep their look and get a larger touch area | `npm run a11y`, by hit-testing every control |
| Nothing scrolls sideways, down to a 320px wide screen | `npm run a11y` |
| Colour never carries meaning alone | By design: stamps, badges and notices always have a word |
| Everything works from the keyboard, with a visible focus ring (ink outline; highlighter halo on fields). A dialog takes the focus and keeps it, Escape closes the top one only, and the focus goes back to where it was. A question that deletes something starts on *Cancel* | `npm run a11y` (the dialog rules); the end-to-end tests drive the whole app through roles and labels |
| Motion is short and is switched off when the device asks for reduced motion | One rule in the stylesheet |

`npm run a11y` (in `app/`, after `npm run build`) opens every main screen and dialog on a phone, a 320px phone and a desktop, in light and dark, about 200 checks in all, and fails on any finding. It is part of `npm run e2e` and runs on every push.

**Not checked yet:** a pass with a real screen reader (VoiceOver, TalkBack), and text enlarged by the system's font-size setting on a phone. Automated checks find perhaps half of what such a pass would.
