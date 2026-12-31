# Happy New Year 2027

A personalized New Year 2027 wishing website with interactive champagne fireworks, a live midnight countdown, and a built-in **Auto Link Editor** for creating custom sharing URLs.

**Live site:** https://dev-ai-builder.github.io/new-year-2027/

## Custom Sharing URLs

Click **Personalize & Share** (or **Create link**) on the page to open the Auto Link Editor:

- **Clean path URLs** (powered by `404.html` + `history.replaceState`):
  `https://dev-ai-builder.github.io/new-year-2027/Priya-Sharma`
- **Query URLs** (direct HTTP 200 for messaging apps):
  `https://dev-ai-builder.github.io/new-year-2027/?to=Priya%20Sharma`
- **Optional sender & wish preset**:
  `https://dev-ai-builder.github.io/new-year-2027/Aarav?from=Dev&msg=1`
- **Hash URLs** are also supported:
  `https://dev-ai-builder.github.io/new-year-2027/#Rohan`
- **Batch link generator**: Paste multiple names (one per line) inside the editor to generate individual copyable links or copy them all at once.

## Features

- Interactive full-viewport fireworks canvas (tap/click anywhere in the sky to launch bursts)
- WCAG-compliant Pause/Play control and `prefers-reduced-motion` support
- Live countdown to January 1, 2027 (switches automatically to a celebratory welcome at midnight)
- Native `<dialog>` Auto Link Editor with live preview, message tone presets, WhatsApp sharing, and Web Share API support
- Zero dependencies — pure HTML, CSS, and JavaScript
