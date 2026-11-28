# Notes Force

A mobile-first PWA that looks and behaves like the iOS Notes app. The spectator types any
number into a note; the pinned list note then shows your chosen force item at exactly that position.

```
npm install
npm run dev        # http://localhost:5191 (dashboard: /#magician)
npm test           # force-engine + performance lifecycle tests
npm run build      # production build in dist/ (static files, offline-capable)
```

## Performing

1. Open the dashboard (on the phone: **press and hold the large “Notes” title for ~1 s**; on a computer: `/#magician`).
2. Pick a performance (**Use**) or create one: list → force item → number range → arrangement method.
3. **Launch spectator mode** and hand over the phone.
4. Spectator opens “A Quick Thought” (or taps the compose button for a new note) and types their number.
5. They go back and open the pinned list note. Their number shows the force item.
6. **Reset** from the dashboard, or **press and hold the ••• button on the main screen for ~1.5 s** for a silent reset.

The number can be edited freely until the list note is first opened. From then on the list is locked
(reopening the note or editing the number shows the same list) until you reset.

**Reloading or relaunching the app also resets** (Settings → “Reset when the app reloads”, on by default).
Turn it off if a reload in the middle of a trick should keep the spectator's number.

## Installing on iPhone

The app must be served over HTTPS (e.g. GitHub Pages, Netlify, Cloudflare Pages: upload `dist/`).
Open the URL in Safari → Share → **Add to Home Screen**. It launches full-screen, works offline once
loaded, and keeps all data on the device (IndexedDB). Use **Settings → Export backup** before
clearing Safari data or changing phones.

## Architecture

| Folder | Responsibility |
| --- | --- |
| `src/engine` | Pure force engine: arrangement methods (pluggable registry), validation, number parsing. No UI. |
| `src/domain` | Data models, sample data, performance lifecycle (`awaiting → armed → revealed`), spectator scene builder. |
| `src/storage` | IndexedDB persistence (localStorage fallback). |
| `src/state` | App store and actions. |
| `src/magician` | Dashboard: lists, performances, settings, preview sandbox. |
| `src/spectator` | `types.ts` is the contract any spectator interface implements; `notes/` is the iOS Notes theme. |

Add an arrangement method with `registerMethod()` in `src/engine/methods.ts`; add a new spectator
interface by implementing a component that takes `SpectatorBindings`.

## Testing aids (dev only)

`?sat=47&sab=34` simulates iPhone safe areas, `?frame=390x844` pins the Notes view to an iPhone size,
`?open=list-note` / `?open=input-note` starts on that note.

## Known limits

- Safari may show its own small bar (arrows / ✓) above the keyboard; web apps can't remove it.
  Turn off the drawn formatting bar in Settings if the two look odd together.
- The status bar style is fixed at launch (`black-translucent`), so Dark appearance looks most native.
- Real-device checks still needed: keyboard behaviour, edge-swipe back, long-press gestures.
