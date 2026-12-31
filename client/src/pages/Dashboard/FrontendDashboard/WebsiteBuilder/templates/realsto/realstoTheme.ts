// Realsto-inspired hostel look: near-white canvas, navy pill buttons, lavender cards and Urbanist
// throughout. Custom rules are scoped to `.rs`; the shared `tp-*` vocabulary comes from Wayfarer so
// forms, modals and overlays keep working. The lavenders are derived from the accent colour, so they
// follow whatever the owner picks in Theme Colours; text on them stays dark because they stay light.

import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

export const REALSTO_PALETTE = {
  bg: "#fdfdfd",
  text: "#030303",
  accent: "#1a2767",
};

export const REALSTO_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700&display=swap');

${WAYFARER_CSS}

.rs {
  --rs-tint: color-mix(in srgb, var(--t-accent) 20%, #ffffff);
  --rs-tint-soft: color-mix(in srgb, var(--t-accent) 10%, #ffffff);
  --rs-on-tint: #0b0b12;
  --rs-line: color-mix(in srgb, var(--t-text) 16%, var(--t-bg));
  --rs-gutter: clamp(20px, 4.2vw, 60px);
  --rs-ease: cubic-bezier(.22,1,.36,1);
  font-family: 'Urbanist', ui-sans-serif, system-ui, sans-serif;
  font-size: clamp(16px, 1.3vw, 19px);
  line-height: 1.5;
}
@supports (color: oklch(from red l c h)) {
  .rs {
    --rs-tint: oklch(from var(--t-accent) .87 min(c, .055) calc(h + 12));
    --rs-tint-soft: oklch(from var(--t-accent) .94 min(c, .028) calc(h + 12));
  }
}
.rs h1, .rs h2, .rs h3, .rs h4, .rs .tp-display {
  font-family: 'Urbanist', ui-sans-serif, system-ui, sans-serif;
  font-weight: 500; letter-spacing: 0; line-height: 1.25; overflow-wrap: break-word;
}
.rs-shell { width: min(100% - 2 * var(--rs-gutter), 1320px); margin-inline: auto; }
.rs-section { position: relative; padding: clamp(64px, 9vw, 130px) 0; }
.rs-page { padding-top: clamp(24px, 3vw, 44px); }
.rs-soft { background: color-mix(in srgb, var(--rs-tint) 28%, var(--t-bg)); }
.rs .rs-h1 { font-size: clamp(38px, 5.3vw, 76px); font-weight: 600; line-height: 1.21; text-wrap: balance; }
.rs .rs-h2 { font-size: clamp(30px, 3.9vw, 56px); font-weight: 600; text-wrap: balance; }
.rs .rs-h3 { font-size: clamp(23px, 2.2vw, 32px); }
.rs .rs-h4 { margin-bottom: 20px; font-size: clamp(26px, 2.8vw, 40px); }
.rs .rs-h5 { font-size: clamp(19px, 1.7vw, 24px); }
.rs-muted { color: var(--t-muted); }
.rs-center { max-width: 850px; margin-inline: auto; text-align: center; }
.rs-section .rs-shell > .rs-center:not(:last-child) { margin-bottom: clamp(32px, 4.2vw, 60px); }
.rs-center > p { max-width: 680px; margin: 16px auto 0; }
.rs-head { display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-bottom: clamp(28px, 4.2vw, 60px); }
.rs-list { display: grid; gap: 12px; margin: 24px 0 0; padding: 0; list-style: none; }
.rs-list:empty { display: none; }
.rs-list li { display: flex; align-items: flex-start; gap: 10px; }
.rs-list svg { flex: none; margin-top: 5px; }

/* buttons */
.rs .rs-btn {
  display: inline-flex; flex: none; align-items: center; justify-content: center;
  min-height: 54px; padding: 14px 26px;
  border: 1px solid var(--t-accent); border-radius: 100px;
  background: var(--t-accent); color: var(--t-accent-text, #fff);
  font-size: 17px; font-weight: 500; line-height: 1.2; cursor: pointer; white-space: nowrap;
  transition: background .3s ease, border-color .3s ease, color .3s ease;
}
.rs .rs-btn:hover { background: color-mix(in srgb, var(--t-accent) 82%, var(--t-bg)); }
.rs .rs-btn-ghost { background: transparent; border-color: var(--rs-line); color: var(--t-text); }
.rs .rs-btn-ghost:hover { background: transparent; border-color: var(--t-text); }
.rs .rs-btn-light { background: #fff; border-color: #fff; color: #0b0b12; }
.rs .rs-btn-light:hover { background: #e9e9f4; }
.rs .rs-btn-outline { background: transparent; border-color: #fff; color: #fff; }
.rs .rs-btn-outline:hover { background: rgba(255,255,255,.16); }
.rs-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 36px; }
.rs-actions-center { justify-content: center; }
.rs .rs-back { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; margin-bottom: 8px; padding: 0; border: 0; background: none; color: inherit; font-size: 16px; cursor: pointer; }
.rs-back svg { transform: scaleX(-1); transition: translate .25s ease; }
.rs-back:hover svg { translate: -4px 0; }
.rs .rs-circle { display: inline-grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 1px solid currentColor; border-radius: 50%; background: none; color: inherit; transition: background .25s ease, color .25s ease; }
.rs button.rs-circle { cursor: pointer; }
.rs :is(a, button).rs-circle:hover { border-color: var(--t-accent); background: var(--t-accent); color: var(--t-accent-text, #fff); }
.rs-disc { display: inline-grid; flex: none; place-items: center; width: clamp(56px, 5.4vw, 78px); aspect-ratio: 1; border-radius: 50%; background: var(--t-accent); color: var(--t-accent-text, #fff); }
.rs-disc svg { width: 42%; height: 42%; }
.rs-dot { display: inline-grid; flex: none; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--rs-tint); color: var(--rs-on-tint); }
.rs-dot svg { width: 22px; height: 22px; }

/* photos */
.rs .rs-photo { position: relative; display: block; width: 100%; padding: 0; overflow: hidden; border: 0; border-radius: 16px; background: var(--rs-tint-soft); }
.rs button.rs-photo { cursor: pointer; }
.rs-photo > :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; transition: scale .9s var(--rs-ease); }
button.rs-photo:hover > img { scale: 1.05; }
.rs-wide { height: clamp(260px, 38vw, 540px); }

/* shared primitives, re-skinned */
.rs .tp-card { border: 0; background: var(--t-raised); box-shadow: none; }
.rs .tp-btn { min-height: 54px; border-radius: 100px; font-size: 17px; font-weight: 500; }
.rs .tp-btn-sm { min-height: 44px; font-size: 15px; }
.rs .tp-tab, .rs .tp-chip { border-radius: 100px; }
.rs .tp-eyebrow { font-size: 15px; font-weight: 500; letter-spacing: 0; text-transform: none; }
.rs .tp-h3 { font-size: clamp(24px, 2.2vw, 32px); }
.rs label { font-family: inherit; font-weight: inherit; }
.rs .tp-label { font-size: 15px; font-weight: 500; }
.rs .tp-input { min-height: 54px; padding: 12px 18px; border-color: var(--rs-line); border-radius: 8px; font-size: 16px; }
.rs textarea.tp-input { min-height: 130px; }
.rs .tp-ph { background: var(--rs-tint); color: var(--rs-on-tint); font-family: inherit; font-weight: 500; }

/* header */
.rs-header { display: flex; align-items: center; justify-content: space-between; gap: 24px; min-height: 104px; }
.rs .rs-brand { min-width: 0; max-width: 240px; padding: 0; overflow: hidden; border: 0; background: none; color: inherit; font-size: 26px; font-weight: 600; line-height: 1.4; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.rs-brand img { width: auto; max-height: 48px; object-fit: contain; }
.rs-nav { display: flex; gap: clamp(16px, 2.6vw, 38px); }
.rs .rs-navlink { padding: 10px 0; border: 0; background: none; color: inherit; font-size: 17px; white-space: nowrap; cursor: pointer; transition: color .25s ease; }
.rs .rs-navlink:hover, .rs .rs-navlink[aria-current="page"] { color: color-mix(in srgb, var(--t-accent-fg) 72%, var(--rs-tint)); }
.rs .rs-burger { display: none; flex: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
/* phone menu: slides in from the left, over the page */
.rs-drawer { position: fixed; inset: 0 auto 0 0; width: min(320px, 84vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--t-bg); color: var(--t-text); transform: translateX(-100%); transition: transform .35s var(--rs-ease), overlay .35s allow-discrete, display .35s allow-discrete; }
.rs-drawer[open] { transform: none; }
.rs-drawer::backdrop { background: rgba(0,0,0,.5); opacity: 0; transition: opacity .35s ease, overlay .35s allow-discrete, display .35s allow-discrete; }
.rs-drawer[open]::backdrop { opacity: 1; }
@starting-style {
  .rs-drawer[open] { transform: translateX(-100%); }
  .rs-drawer[open]::backdrop { opacity: 0; }
}
html:has(.rs-drawer[open]) { overflow: hidden; }
.rs-drawer-inner { min-height: 100%; padding: 16px 20px 32px; }
.rs-drawer-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; font-size: 22px; }
.rs-drawer-head strong { min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.rs .rs-drawer-head button { display: grid; flex: none; place-items: center; width: 44px; height: 44px; margin-right: -10px; border: 0; background: none; color: inherit; cursor: pointer; }
.rs-drawer nav { display: grid; }
.rs .rs-drawer nav button { padding: 15px 0; border: 0; border-bottom: 1px solid var(--rs-line); background: none; color: inherit; font-size: 19px; text-align: left; cursor: pointer; }
.rs .rs-drawer nav button[aria-current="page"] { font-weight: 700; }

/* hero and room finder */
.rs-hero { padding: clamp(20px, 2.8vw, 40px) 0 0; }
.rs-hero-head { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 24px 80px; align-items: end; margin-bottom: clamp(28px, 4vw, 58px); }
.rs-hero-head p { padding-bottom: 12px; }
.rs .rs-hero-photo { height: clamp(260px, 51vw, 760px); }
.rs-finder { position: relative; z-index: 1; display: flex; align-items: center; gap: 16px; width: min(91%, 1200px); margin: -75px auto 0; padding: 30px; border-radius: 100px; background: var(--t-bg); box-shadow: 0 6px 24px rgba(10,14,50,.12); }
.rs-select { position: relative; display: flex; flex: 1; align-items: center; min-width: 0; height: 60px; border: 1px solid var(--rs-line); border-radius: 100px; transition: border-color .25s ease; }
.rs-select:hover { border-color: var(--t-text); }
.rs-select > svg { position: absolute; right: 24px; pointer-events: none; }
.rs-select > svg:first-child { right: auto; left: 22px; }
.rs .rs-select select { width: 100%; height: 100%; padding: 0 48px 0 54px; border: 0; border-radius: inherit; background: transparent; color: inherit; font: inherit; text-overflow: ellipsis; appearance: none; cursor: pointer; }
.rs-select option { background: var(--t-bg); color: var(--t-text); }
.rs-finder .rs-btn { min-height: 60px; }
.rs-finder > p { min-width: 120px; text-align: center; font-size: 16px; }
.rs-wide + .rs-finder { margin-bottom: 64px; }
.rs-page-head + .rs-finder { margin-block: 0 56px; }

/* about and figures */
.rs-about, .rs-lead-in { display: grid; grid-template-columns: minmax(0, 562fr) minmax(0, 646fr); gap: clamp(32px, 7.8vw, 112px); align-items: stretch; }
.rs .rs-about-photo { height: 100%; min-height: clamp(360px, 53vw, 766px); }
.rs-about-copy { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 40px; }
.rs-lead-in { grid-template-columns: 1fr 1fr; align-items: center; }
.rs-lead-in p { margin-top: 24px; }
.rs-lead-in .rs-about-photo { min-height: clamp(340px, 42vw, 600px); }
.rs-stats { display: grid; width: 100%; margin: 0; padding: 0; list-style: none; }
.rs-stats li { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 28px 0; }
.rs-stats li > span { max-width: 260px; text-align: right; }
.rs-stats li > i { position: absolute; inset: auto 0 0; height: 1px; background: var(--rs-line); transform-origin: left; }
.rs-stats strong { font-size: clamp(36px, 3.2vw, 46px); font-weight: 500; line-height: 1.2; }
.rs-stats[data-row="true"] { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 30px; }
.rs-lead-in + .rs-stats { margin-top: clamp(40px, 6vw, 88px); }
.rs-stats[data-row="true"] li { flex-direction: column; align-items: flex-start; gap: 0; }
.rs-stats[data-row="true"] li > span { max-width: none; text-align: left; }
.rs-odo { display: inline-flex; font-variant-numeric: tabular-nums; }
.rs-odo-digit { display: block; height: 1.2em; overflow: hidden; }
.rs-odo-digit > span { display: block; }
.rs-odo-digit i { display: block; height: 1.2em; font-style: normal; }

/* moving strips */
.rs-strip { padding: clamp(28px, 4.6vw, 64px) 0; background: var(--rs-tint); color: var(--rs-on-tint); }
.rs-ticker { font-size: clamp(30px, 4vw, 58px); font-weight: 600; line-height: 1.25; white-space: nowrap; }
.rs-ticker span { display: inline-flex; align-items: center; gap: 18px; }
.rs-ticker svg { width: 1em; height: 1em; }

/* rooms */
.rs-rooms { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(36px, 4.6vw, 66px) clamp(20px, 4.2vw, 60px); }
.rs .rs-room-media { aspect-ratio: 630 / 580; }
.rs-badge { position: absolute; top: 20px; left: 20px; padding: 8px 16px; border-radius: 100px; background: #fff; color: #0b0b12; font-size: 15px; font-weight: 500; }
.rs-room-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px; margin-top: 20px; }
.rs-room-foot p { font-size: 17px; font-weight: 500; white-space: pre-wrap; }
.rs-specs { display: flex; flex-wrap: wrap; gap: 10px 20px; margin: 16px 0 0; padding: 0; list-style: none; }
.rs-specs li { display: inline-flex; align-items: center; gap: 8px; }

/* lavender cards */
.rs-features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 30px; }
.rs-features-two { grid-template-columns: 1fr 1fr; }
.rs-feature { display: flex; flex-direction: column; align-items: flex-start; height: 100%; padding: clamp(24px, 2.8vw, 40px); border-radius: 16px; background: var(--rs-tint); color: var(--rs-on-tint); }
.rs .rs-feature h3 { margin: 28px 0 clamp(20px, 4.2vw, 60px); }
.rs-feature p { margin-top: auto; white-space: pre-line; }

/* steps: the photo holds still while the card travels over it */
.rs-steps { position: relative; overflow: clip; padding: clamp(60px, 9vw, 130px) 0; background: #14141a; }
.rs-steps-backdrop { position: absolute; inset: 0; }
.rs-steps-backdrop img { position: sticky; top: 0; width: 100%; height: 100vh; object-fit: cover; }
.rs-steps-backdrop::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgba(0,0,0,.12), rgba(0,0,0,.78)); }
.rs-steps .rs-shell { position: relative; }
.rs-steps-card { max-width: 675px; padding: clamp(20px, 4.2vw, 60px); border-radius: 16px; background: var(--t-bg); }
.rs-steps-card > img { width: 100%; height: clamp(160px, 14.2vw, 204px); margin-bottom: 44px; border-radius: 8px; object-fit: cover; }
.rs-accordion > div { padding: 22px 0; border-bottom: 1px solid var(--rs-line); }
.rs-accordion[data-numbered="true"] { margin-top: 32px; }
.rs .rs-accordion h3 { font-size: clamp(19px, 1.7vw, 24px); }
.rs .rs-accordion button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.rs-accordion .rs-dot svg { transition: rotate .35s var(--rs-ease); }
.rs-accordion [data-open="true"] .rs-dot svg { rotate: 45deg; }
.rs-answer { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .4s var(--rs-ease), padding .4s var(--rs-ease); }
.rs-answer p { min-height: 0; overflow: hidden; white-space: pre-line; }
[data-open="true"] > .rs-answer { grid-template-rows: 1fr; padding-top: 16px; }

/* reviews */
.rs-arrows { display: flex; gap: 16px; }
.rs-arrows button:first-child svg { transform: scaleX(-1); }
.rs-rating { display: grid; justify-items: center; gap: 10px; margin-bottom: clamp(32px, 4.2vw, 60px); text-align: center; }
.rs-rating strong { font-size: clamp(72px, 8vw, 112px); font-weight: 600; line-height: 1; }
.rs-review-track { --rs-edge: max(var(--rs-gutter), calc(50% - 660px)); display: flex; gap: 30px; padding: 4px var(--rs-edge); scroll-padding-inline: var(--rs-edge); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.rs-review-track::-webkit-scrollbar { display: none; }
.rs-review { display: flex; flex: none; flex-direction: column; width: min(528px, 82%); padding: clamp(24px, 4.2vw, 60px); border-radius: 16px; background: var(--rs-tint-soft); color: var(--rs-on-tint); scroll-snap-align: start; }
.rs-face { width: 72px; height: 72px; overflow: hidden; border-radius: 50%; }
.rs-face > * { width: 100%; height: 100%; object-fit: cover; }
.rs-review blockquote { margin: 28px 0 36px; }
.rs-review footer { margin-top: auto; }

/* amenities */
.rs-amenities:not(.rs-soft) { background: #14141a; }
.rs-amenities > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.rs-amenities:not(.rs-soft)::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgba(10,14,45,.45), rgba(0,0,0,.6)); }
.rs-amenities .rs-shell { position: relative; z-index: 1; }
.rs .rs-amenities:not(.rs-soft) h2 { color: #fff; }
.rs-amenity-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: clamp(12px, 2.1vw, 30px); }
.rs-amenity-two, .rs-amenity-grid:has(> :nth-child(4):last-child) { grid-template-columns: 1fr 1fr; }
.rs-amenity { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 100%; min-height: clamp(76px, 7.6vw, 108px); padding: 14px clamp(16px, 2.1vw, 30px); border-radius: 8px; background: var(--t-bg); font-size: clamp(17px, 1.6vw, 22px); font-weight: 500; }
.rs-amenity .rs-dot { width: 48px; height: 48px; }
.rs-amenity .rs-dot svg { width: 26px; height: 26px; }
.rs-detail .rs-amenity { border: 1px solid var(--rs-line); }

/* questions */
.rs-faq { display: grid; grid-template-columns: 620fr 640fr; gap: clamp(28px, 4.2vw, 60px); align-items: start; }
.rs .rs-faq-photo { aspect-ratio: 620 / 680; }
.rs-faq .rs-accordion > div:first-child { padding-top: 0; }

/* closing photo */
.rs-closing { position: relative; display: flex; flex-direction: column; justify-content: flex-end; gap: clamp(36px, 5vw, 72px); min-height: clamp(480px, 50vw, 720px); overflow: hidden; padding: 72px 0 clamp(40px, 6.5vw, 94px); background: #000; color: #fff; }
.rs-closing > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.rs-closing::before { content: ""; position: absolute; inset: 0; z-index: 1; background: linear-gradient(rgba(0,0,0,.25), rgba(0,0,0,.62) 55%, #000); }
.rs-closing > :is(.rs-shell, .rs-ticker) { position: relative; z-index: 2; text-align: center; }
.rs-ticker b { margin-left: 22px; font-size: .5em; }
.rs-closing :focus-visible { outline-color: #fff; }

/* gallery */
.rs-gallery-pair { display: grid; grid-template-columns: repeat(6, 1fr); gap: 30px; }
.rs-gallery-pair > * { grid-column: span 2; }
.rs-gallery-pair > :nth-child(-n+2) { grid-column: span 3; }
.rs .rs-gallery-pair .rs-photo { aspect-ratio: 645 / 420; }
.rs-gallery { columns: 3; column-gap: 30px; }
.rs-gallery > * { margin-bottom: 30px; break-inside: avoid; }

/* inner pages */
.rs-page-head { padding-block: 8px; }
.rs-collage { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; }
.rs-collage .rs-photo { aspect-ratio: 645 / 335; }
.rs-collage[data-full="false"] { grid-template-columns: 1fr; }
.rs-collage[data-full="true"] .rs-photo:first-child { grid-row: span 2; height: 100%; aspect-ratio: auto; }
.rs-founder { display: grid; grid-template-columns: 220px 1fr; gap: 30px; align-items: start; }
.rs .rs-founder .rs-photo { aspect-ratio: 4 / 5; }
.rs .rs-founder h3 { margin-bottom: 4px; font-size: clamp(23px, 2.2vw, 32px); }
.rs-founder p + p { margin-top: 16px; }
.rs-team { display: grid; grid-template-columns: repeat(3, 1fr); gap: 44px 30px; }
.rs .rs-team .rs-photo { aspect-ratio: 420 / 460; }
.rs-team .rs-photo > img { filter: saturate(.92); }
.rs .rs-team h3 { margin-top: 20px; }
.rs-panel { padding: clamp(28px, 4.2vw, 60px); border-radius: 16px; background: color-mix(in srgb, var(--rs-tint) 38%, var(--t-bg)); }
.rs-panel.rs-center .rs-btn { margin-top: 28px; }
.rs-panel > p { margin-bottom: 20px; }
.rs-narrow { max-width: 760px; margin-inline: auto; }
.rs-detail { display: grid; grid-template-columns: minmax(0, 870fr) minmax(0, 420fr); gap: clamp(28px, 3.4vw, 48px); align-items: start; margin-top: 60px; }
.rs-detail-copy { display: grid; gap: clamp(40px, 5vw, 68px); }
.rs-detail-copy > div { min-width: 0; }
.rs-detail-copy p { white-space: pre-line; }
.rs-request { position: sticky; top: 24px; padding: clamp(24px, 2.4vw, 34px); border: 1px solid var(--rs-line); border-radius: 8px; box-shadow: 0 2px 4px rgba(10,14,50,.08); }
.rs-narrow .rs-request { position: static; }
.rs-facts { margin: 0; }
.rs-facts > div { display: flex; justify-content: space-between; gap: 24px; padding: 20px 0; border-bottom: 1px solid var(--rs-line); }
.rs-facts dd { margin: 0; text-align: right; }
.rs-thumbs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.rs .rs-thumbs .rs-photo { aspect-ratio: 3 / 2; }
.rs-contact-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 24px 40px; padding: 30px; border-radius: 16px; background: var(--t-bg); }
.rs-contact-bar > div { display: flex; align-items: center; gap: 16px; min-width: 0; max-width: 400px; }
.rs-contact-bar .rs-disc { width: 56px; }
.rs-contact-bar :is(a, p) { font-size: 17px; overflow-wrap: anywhere; }
.rs-contact-bar a:hover, .rs-footer-list a:hover { text-decoration: underline; }
.rs-contact-top .rs-contact-bar { position: relative; width: calc(100% - 2 * var(--rs-gutter)); margin: -170px auto 0; box-shadow: 0 6px 24px rgba(10,14,50,.12); }
.rs-contact-body { display: grid; grid-template-columns: 1fr 1.1fr; gap: 60px; }
.rs-contact-top + * { margin-top: 110px; }
.rs-map { display: flex; flex-direction: column; overflow: hidden; padding: 0; }
.rs-map > :not(iframe) { margin-inline: clamp(22px, 2.8vw, 40px); }
.rs .rs-map > h2 { margin-block: clamp(24px, 2.6vw, 36px) 8px; }
.rs-map iframe { display: block; flex: 1 0 clamp(340px, 34vw, 460px); width: 100%; border: 0; background: #e5e3df; }
.rs-jobs { display: grid; gap: 48px; margin-bottom: 60px; }
.rs .rs-jobs button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 22px 0; border: 0; border-bottom: 1px solid var(--rs-line); background: none; color: inherit; text-align: left; cursor: pointer; }
.rs-jobs strong { display: block; font-size: clamp(19px, 1.7vw, 24px); font-weight: 500; }
.rs-jobs small { color: var(--t-muted); font-size: 16px; }

/* footer */
.rs-footer { padding: clamp(56px, 9vw, 130px) 0 28px; }
.rs-footer-grid { display: grid; grid-template-columns: 1.9fr 1fr 1.4fr 1.1fr; gap: 40px clamp(24px, 4vw, 60px); }
.rs-footer-brand { font-size: 32px; font-weight: 600; }
.rs-footer-logo { width: auto; max-height: 52px; object-fit: contain; }
.rs-footer-tag { max-width: 350px; margin-top: 12px; }
.rs-social { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 44px; }
.rs .rs-social .rs-circle { width: 44px; height: 44px; }
.rs-footer-list { display: grid; justify-items: start; margin-top: 14px; }
.rs .rs-footer-list > * { padding: 6px 0; border: 0; background: none; color: inherit; font-size: 17px; text-align: left; overflow-wrap: anywhere; }
.rs-footer-list button { cursor: pointer; }
.rs .rs-footer-list button:hover { text-decoration: underline; }
.rs-bigname { display: flex; justify-content: center; margin-top: clamp(48px, 7vw, 96px); overflow: hidden; color: color-mix(in srgb, var(--t-text) 7%, var(--t-bg)); font-size: min(260px, calc(min(100vw - 2 * var(--rs-gutter), 1320px) / var(--rs-letters) * 1.6)); font-weight: 700; line-height: 1.15; white-space: pre; }
.rs-bigname span { display: block; }
.rs-footer-bottom { padding-top: 28px; border-top: 1px solid var(--rs-line); text-align: center; font-size: 17px; }

/* The header is there from the first frame; the rest of the page fades up behind it. */
@media (prefers-reduced-motion: no-preference) {
  .rs-hero-head > *, .rs-hero-photo, .rs-hero .rs-finder, .rs-enter { animation: rsRise .9s ease-out .35s backwards; }
  .rs-hero-head > p { animation-delay: .5s; }
  .rs-hero-photo, .rs-page-head + .rs-enter { animation-delay: .6s; }
  .rs-hero .rs-finder { animation-delay: .9s; }
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .rs-steps-backdrop::after { animation: rsDim linear both; animation-timeline: view(); animation-range: entry 60% exit 40%; }
    .rs-closing > img { animation: rsDrift linear both; animation-timeline: view(); }
  }
}
@keyframes rsRise { from { opacity: 0; transform: translateY(24px); } }
@keyframes rsDim { from { opacity: .35; } }
@keyframes rsDrift { from { scale: 1.14; translate: 0 -5%; } to { scale: 1.14; translate: 0 5%; } }

@media (max-width: 1100px) {
  .rs-finder { padding: 20px; gap: 10px; }
  .rs-footer-grid { grid-template-columns: 1fr 1fr; }
  .rs-founder { grid-template-columns: 1fr; }
  .rs .rs-founder .rs-photo { max-width: 260px; }
}
@media (max-width: 991px) {
  .rs-nav { display: none; }
  .rs .rs-burger { display: grid; }
  .rs-header { min-height: 80px; gap: 10px; }
  .rs-brand { flex: 1; }
  .rs .rs-header-cta { min-height: 46px; padding: 10px 20px; font-size: 16px; }
  .rs-hero-head, .rs-about, .rs-lead-in, .rs-faq, .rs-detail, .rs-contact-body { grid-template-columns: minmax(0, 1fr); }
  .rs-hero-head p { padding: 0; }
  .rs .rs-about-photo { min-height: 0; aspect-ratio: 5 / 4; height: auto; }
  .rs .rs-faq-photo { aspect-ratio: 3 / 2; }
  .rs-features, .rs-amenity-grid, .rs-team { grid-template-columns: 1fr 1fr; }
  .rs-request { position: static; }
  .rs-finder { display: grid; grid-template-columns: 1fr 1fr; width: 100%; margin-top: 16px; border-radius: 16px; }
  .rs-contact-top .rs-contact-bar { width: 100%; margin-top: 16px; }
  .rs-contact-top + * { margin-top: 56px; }
}
@media (max-width: 640px) {
  .rs-rooms, .rs-features, .rs-features-two, .rs-amenity-grid, .rs-amenity-grid:has(> :nth-child(4):last-child), .rs-collage, .rs-finder { grid-template-columns: minmax(0, 1fr); }
  .rs .rs-hero-photo { height: auto; aspect-ratio: 335 / 230; }
  .rs-finder .rs-btn, .rs-finder .rs-select { min-height: 0; height: 52px; }
  .rs-features, .rs-features-two, .rs-gallery-pair { gap: 16px; }
  .rs-review-track, .rs-team { gap: 16px; }
  .rs-review { width: 88%; }
  .rs-head:not(:has(.rs-arrows)) { flex-direction: column; align-items: flex-start; }
  .rs-head:has(.rs-arrows) { gap: 12px; }
  .rs-arrows { gap: 8px; }
  .rs .rs-arrows .rs-circle { width: 44px; height: 44px; }
  .rs-gallery-pair > *, .rs-gallery-pair > :nth-child(-n+2) { grid-column: span 3; }
  .rs-gallery-pair > :first-child { grid-column: span 6; }
  .rs-gallery-pair > :nth-child(2):last-child { grid-column: span 6; }
  .rs-gallery { columns: 2; column-gap: 12px; }
  .rs-gallery > * { margin-bottom: 12px; }
  .rs-collage[data-full="true"] .rs-photo:first-child { aspect-ratio: 1; }
  .rs-stats[data-row="true"] { gap: 0; }
  .rs-steps-card > img { margin-bottom: 28px; }
  /* two buttons share one line on phones */
  .rs-actions:has(> :nth-child(2)) { flex-wrap: nowrap; gap: 8px; }
  .rs .rs-actions > .rs-btn:not(:only-child) { flex: 1 1 auto; min-width: 0; padding-inline: 10px; font-size: 16px; }
  .rs-thumbs { gap: 12px; }
}
@media (max-width: 480px) {
  .rs-footer-grid { grid-template-columns: minmax(0, 1fr); }
}
`;
