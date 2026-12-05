# meSticker

A tiny black-and-pink sticker studio for anime fans. Cut a character out of any
frame, drop it on your own photo, add manga text, export a PNG, and publish the
cutout to a local Discover shelf.

Everything runs in the browser. One local profile, no upload, no build step.

## What it does

- **Local profile** — a free on-device account (username, display name, bio,
  optional photo). Browsing stays open; the first "Make sticker" tap asks you to
  sign up, then carries on to the cutout. It is stored in `localStorage` and never
  leaves the browser; signing out deletes the profile but keeps your stickers.
- **Studio** — open a photo from your gallery, drop one on the canvas, paste one
  from the clipboard, place stickers, drag/pinch/rotate, undo/redo. Layers snap
  to the photo centre (with guides) and rotations snap to 90° steps. Stickers can
  get a white die-cut border. The inspector lists every layer top-down, can
  hide or lock individual layers, and reorders them by dragging the grip.
- **Brush** — doodle straight onto the photo from a compact rail on the left of
  the canvas. The palette pops open beside it with twelve colours (yellow, orange,
  pink, coral, purple, blue, tosca, green, cream, white, grey, black), three tips
  (round brush, chunky marker, glitter), a size slider and an eraser. Strokes live
  in their own layer, so they survive undo/redo, keep their colour in the export,
  and the eraser only eats the doodle, never the photo. Closing the palette keeps
  the brush armed; the colour chip reopens it.
- **Controls that stay out of the way** — a sticker drag hides the selection box
  and handles and does not pop the mobile inspector. Tap the sticker to bring
  them back and open the panel.
- **Make sticker** — three cutout paths:
  - *Quick cut*: a local flood-fill + chroma key with multi-ring background
    sampling, brightness-weighted colour matching, gradient-aware local
    background estimation, green/blue despill and a smoothed matte. Instant and
    offline. Two styles: **Remove background** clears white, green or any flat
    backdrop; **Keep outline** treats the line art as a wall, seals anti-aliased
    gaps and only clears outside it, so the inside of a frame cannot leak.
  - *AI cut*: `@imgly/background-removal` loaded from a CDN on first use (about
    40 MB, then cached by the browser). The result is polished locally (alpha
    contrast + edge decontamination) before trimming. Falls back to Quick cut
    when offline.
  - *No cut*: keep the picture exactly as it is and save it as a sticker. Pick
    Original, 1:1, 9:16, 4:5 or 16:9 and the picture is cropped to that ratio —
    nothing is erased, so photos, memes and screenshots work too. With a ratio
    picked, drag the frame to move it and pull a corner to make the crop bigger
    or smaller (arrow keys nudge it too); the crop is cut once, when you let go.
- **Tutorial** — an optional nine-step quick guide in the topbar. Each step shows
  the matching screenshot from the printed guide (`assets/tutorial/step-N.webp`)
  with a sticky note and a dashed ring over the exact control to tap; the note and
  the copy follow the current app language. Swipe or use the arrow keys. The last
  step is a dead end on purpose — it shows the X only, so the guide never jumps
  into the cutout.
- **Text layers** — eight fonts (scratch / bubble / clean / pixel / curl / story /
  fat / chic), any colour through the rainbow chip, optional outline, up to four
  lines, editable again by double-tapping the layer. The picture fonts
  (Silkscreen, Meow Script, Henny Penny, Bagel Fat One, Bodoni Moda) are
  self-hosted under the SIL Open Font License so they keep working offline.
- **Discover** — the starter pack plus anything you publish. Search, filter,
  like, preview, and place a sticker straight into the editor.
- **My stickers** — local drafts and published cutouts, stored in IndexedDB.
- **Export** — PNG download plus the Web Share sheet, at full size or scaled to
  2048 / 1080 px on the long edge, with an optional original / 1:1 / 9:16 / 4:5
  centre crop. On mobile, "Save image" in the share sheet writes to the gallery.
  A small house promo card appears after export and can be switched off in
  Settings.
- **Languages** — English (default), Indonesian, Japanese, Spanish, Portuguese.
  The language picker lives in Settings only.
- **Share** — copy the studio link or send it to friends with the Web Share API.
  Stickers stay local; only the link travels.
- **Feedback** — a star rating, a type (idea / bug / other), a message and an
  optional contact, opened from the topbar or Settings. Send hands the whole
  thing to your mail app as a prefilled `mailto:` with the app version and
  language attached; nothing is uploaded and nothing is sent until you press
  send there.
- **PWA** — installable, offline shell, full-screen on Android/iOS. The installed
  app is also a share target on Android: send an image from the gallery and it
  opens straight in Make sticker.

## Files

| File | Purpose |
|---|---|
| `index.html` | Markup, SVG sprite, dialogs, script tags. |
| `styles.css` | All styling: black zine UI, responsive sheet layout. |
| `app.js` | One IIFE: state, IndexedDB, canvas renderer, tools, export, boot. |
| `i18n.js` | Five language tables and the `t()` / `setLanguage()` layer. |
| `sw.js` | Cache-first service worker. **Bump `CACHE` on every deploy.** |
| `manifest.webmanifest` | PWA metadata, install icons, shortcuts. |
| `icon*.svg/png` | App icons (pink sticker + yellow star). |
| `assets/stickers/` | Sixteen starter cutouts — four Light, three Misa, nine Death Note / chibi (WebP, transparent) + thumbs. |
| `assets/fonts/` | Five self-hosted WOFF2 faces (SIL OFL, one `*-OFL.txt` each): Silkscreen, Meow Script, Henny Penny, Bagel Fat One, Bodoni Moda. |

## Run locally

Service workers and the manifest need a real origin, not `file://`:

```bash
python3 -m http.server 8099
# open http://localhost:8099/light/
```

## Deploy

The app is static and lives in its own Vercel project:
**https://mesticker-studio.vercel.app/**. Commit and push to `main`; the
`deploy-light.yml` GitHub Actions workflow deploys the `light/` directory with
the Vercel CLI. There is nothing to build. The old
`https://piepaintr.vercel.app/light/` path redirects here.

If the service worker changed, bump `CACHE` in `sw.js` first, otherwise returning
visitors keep the old shell.

## Android APK

No APK is checked in. The web app is a full PWA, so Chrome's "Install app" adds
it to the home screen and opens it full-screen, offline-capable. If a real APK
is needed later, wrap this folder with
[Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (Trusted Web
Activity) or Capacitor; both reuse the same static files and manifest.

## Credits

Starter art is unofficial *Death Note* fan art — Light Yagami, Misa Amane, Mello, Near
and L. *Death Note* belongs to its creators; this is a fan project. Fonts: Rock Salt,
Baloo 2 and Space Grotesk from Google Fonts, plus Silkscreen, Meow Script, Henny Penny,
Bagel Fat One and Bodoni Moda (SIL Open Font License) self-hosted in `assets/fonts/`.
Icons and vector stickers are drawn in-house.

Created by **Airen Hanaru**.
