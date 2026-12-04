# UX design

## Inputs

The owner's palette provides the Phase 0 tokens. The official product specification and supplied design prototype are pending source review. The root page is a smoke-test surface. Product views, copy, components, and interaction flows remain open.

| Palette role  | Value     |
| ------------- | --------- |
| Primary red   | `#D50202` |
| Accent red    | `#E10600` |
| Brand black   | `#0B0B0B` |
| Charcoal      | `#1D1D1F` |
| Light canvas  | `#F6F6F7` |
| White surface | `#FFFFFF` |
| Muted gray    | `#6B6B70` |
| Light border  | `#E4E4E7` |

## Tokens and primitives

`src/styles/tokens.css` maps palette colors to canvas, surface, foreground, muted text, border, brand text, action, action hover, on-action text, and focus. The system color preference selects the dark overrides. Dark mode uses `#A1A1AA` for muted text, `#3F3F46` for decorative borders, and `#FF7770` for brand text and focus. The global stylesheet exposes these roles through Tailwind and sets the shared system font stack, focus outlines, and selection colors.

Use native headings, landmarks, controls, and labels. Treat decorative borders as visual separators, and check the adjacent contrast of any border that identifies a control. The contrast suite covers 4.5:1 for text pairings and 3:1 for the focus color against canvas and surface. [WCAG 2.2 contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum) · [Non-text contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast)

When reviewing the prototype, capture the authorized revision, user roles and flows, layout states, and how the design works with keyboard input and narrow screens.

[Testing](TESTING.md) · [Source register](REQUIREMENTS.md)
