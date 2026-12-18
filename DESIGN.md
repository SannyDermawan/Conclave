# Conclave design system

Conclave is a quiet, near-black finance product. The product itself is the hero: a council table you can play with. Color is used once per screen. Motion explains what happens to a vote and does nothing else.

## 1. Principles

1. **Show the product, not an illustration.** The hero is a working council table, not artwork.
2. **One accent per screen.** BNB yellow `#F0B90B` marks the single primary action and the focus ring. Everything else is grayscale.
3. **Text first.** The headline and the primary button are readable at the first frame, within 0.5 s. Visuals may animate in after.
4. **Sealed means sealed.** Encrypted values are shown as slowly cycling mono ciphertext, never as fake numbers. A result never appears before `finalize` is confirmed on chain.
5. **No scroll hijacking, no custom cursor.** Native scroll everywhere. `prefers-reduced-motion` turns off moving smoke and the sticky scroll panel; all content stays.
6. **Plain words on the first screen.** No FHE jargon above the fold.

## 2. Tokens

### 2.1 Color

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#000000` | Page background |
| `surface-1` | `#0A0A0B` | Sections, header on scroll |
| `surface-2` | `#0E0E0F` | Cards, panels |
| `surface-3` | `#17171A` | Raised controls, inputs, hover fills |
| `border` | `rgba(255,255,255,0.08)` | Hairlines, card borders |
| `border-strong` | `rgba(255,255,255,0.14)` | Inputs, focused panels, dividers that must read |
| `text-1` | `#F5F5F4` | Primary text |
| `text-2` | `#8E8E93` | Secondary text, second tone of headlines |
| `text-3` | `#5E5E63` | Large text or decoration only (fails AA at body size) |
| `accent` | `#F0B90B` | One primary button per screen, focus ring |
| `on-accent` | `#0A0A0B` | Text on accent |
| `smoke-pass` | `#FFFFFF`, blurred | Approved result smoke |
| `smoke-fail` | `#3A3A3E`, blurred | Rejected result smoke |
| `danger` | `#FF6B6B` | Errors only, always with text |

Forbidden: cream, beige or off-white backgrounds; purple gradients; glow on everything; emoji as icons; cards inside cards.

### 2.2 Type

Fonts are self-hosted, both under the SIL Open Font License:

- **Inter Variable** for UI and headings.
- **Geist Mono** for addresses, handles and amounts.

| Style | Desktop | Mobile (390) |
| --- | --- | --- |
| H1 | 56/60, weight 500, tracking -2.4 px | 40/44, tracking -1.6 px |
| H2 | 32/40, weight 500, tracking -0.96 px | 28/34 |
| Card title | 24/28, weight 500, tracking -0.72 px | 20/26 |
| Lede | 20/28, tracking -0.4 px, `text-2` | 17/26 |
| Body | 16/24 | 16/24 |
| Small | 13/20 | 13/20 |
| Mono | Geist Mono 13/20, tracking 0 | same |

Headlines are two-tone: the first clause is `text-1`, the second is `text-2`. Example: "Decide together." in `text-1`, then "Vote alone." in `text-2`.

### 2.3 Space, radius and size

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Content width: 1200 max, 24 side padding on mobile, 48 on desktop.
- Section rhythm: 128 between sections on desktop, 80 on mobile.
- Radius: card 18, showcase panel 24, button 12, input 12, pill 999.
- Buttons: height 48 for primary and secondary, 40 for compact.
- Touch targets: 44 minimum.

### 2.4 Motion

| Token | Duration | Use |
| --- | --- | --- |
| `hover` | 150 ms | Color and background change only, no movement |
| `press` | 100 ms | Scale to 0.98 |
| `swap` | 220 ms | Content that changes in place (status, ciphertext swap) |
| `enter` | 600 ms | Elements entering, opacity plus 8 px rise |

Easing for all of them: `cubic-bezier(0.23, 1, 0.32, 1)`.

Rules:

- Every section has one main interaction that explains the product. Decorative animation is removed.
- Scroll-linked effects may follow the scroll position but never take it over.
- With reduced motion, the smoke becomes a static soft shape, the sticky panel becomes plain steps, and ciphertext stops cycling.

## 3. Components

| Component | Spec |
| --- | --- |
| Header | 64 high, sticky, transparent at top and `surface-1` at 85% with a 20 px backdrop blur after 8 px of scroll. Wordmark left. Links: How it works, What leaks, GitHub. One accent button: Open app. |
| Primary button | `accent` fill, `on-accent` text, 48 high, radius 12, weight 500. Hover lightens 6%. Only one per screen. |
| Secondary button | Transparent with `border-strong`, `text-1`. Hover fills `surface-3`. |
| Card | `surface-2`, 1 px `border`, radius 18, padding 24, real UI inside. No nested card. |
| Signer card | Avatar initials, short address in mono, Approve and Reject buttons. After voting it becomes a sealed envelope with no color showing the choice. |
| Ciphertext | Mono `text-2`, 16 to 24 hex characters, one character changes every 120 ms. Static under reduced motion. Labelled for screen readers as "encrypted". |
| Status chip | Pill, `surface-3`, 13 px. States: Encrypting, Waiting for signature, Sent, Confirmed, Decrypting, Failed. Changes are announced through `aria-live="polite"`. |
| Result | Smoke plus an icon plus the word Approved or Rejected. Never color alone. Never a vote count. |
| Toggle | Segmented control, Public / Signer, 40 high, radius 12. |
| Table (What leaks) | Two columns: Sealed and Public. Hairline rows, 16/24. |

## 4. Landing

| # | Section | Content and main interaction |
| --- | --- | --- |
| 1 | Header | As above |
| 2 | Hero | Left: H1 "Decide together. Vote alone.", one sentence "Amounts sealed. Votes sealed. Only the result comes out.", primary button Try the council. Right: the council table. A proposal sits in the middle with the recipient visible and the amount sealed. Three signer cards have Approve and Reject buttons. A small chimney sits above. Below it, a "What BscScan sees" strip shows only handles and a voted mark. |
| 3 | Main moment | Voting turns a signer card into a sealed envelope. When all have voted, Count lights up, the tally runs on ciphertext, then white or gray smoke rises with Approved or Rejected. No score is ever shown. |
| 4 | Two views | Public / Signer toggle. Amount, your own vote and the balance appear only in Signer view. |
| 5 | How it works | Sticky panel with 5 steps that follows the scroll: Seal the amount, Seal the votes, Count in the dark, Reveal one bit, Pay privately. Plain steps on mobile. |
| 6 | Why secret votes | Three real situations: a DAO council, a startup finance team, a family office. One sentence each about the pressure that goes away. |
| 7 | What leaks | Honest table of what is sealed and what stays public. |
| 8 | Proof | Contract addresses, real proposal transactions, number of passing tests, code link. All taken from real results. |
| 9 | Close | Open app, GitHub, limitations. |

Desktop hero grid: text column spans 5 of 12 columns, table spans 7, and the table peeks into the fold edge. Mobile: H1, sentence and button first, then the table full width below, with the same interaction.

## 5. App (/app)

- **Modes:** Preview (local simulation, no wallet), Replay (real BSC testnet transactions replayed from recorded hashes), Live (wallet on BSC testnet). The current mode is always shown as a labelled chip in the header.
- **Layout:** council picker and create button. Then the balance card: sealed, with a Reveal button for signers. Then the proposal list with status. Proposal detail has a timeline (Proposed, Voting, Closed, Decrypting, Finalized), the vote modal and the result.
- **Temporary wallet:** testnet only, labelled "Testnet burner wallet" everywhere it appears.
- **Transaction states:** encrypting, waiting for signature, sent, confirmed, decrypting, failed. A result shows only after the finalize transaction is confirmed.

## 6. Accessibility and quality bar

- WCAG AA contrast for all text at its size, visible focus ring (2 px `accent`, 2 px offset), keyboard path through the whole council table.
- 44 px touch targets. Status changes are announced with `aria-live`.
- Lighthouse on mobile: Performance at least 90, Accessibility at least 95.
- The mobile layout is designed for 390 wide, not a squeezed desktop.
- Self-rejection checklist: looks like a template; the council table can't be played; mobile is only a narrowed desktop.

## 7. Reference research

The layout, proportion and motion values above were measured from recorded reference sites. Those notes and recordings are internal and are not part of this repository.
