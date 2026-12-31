// Realty-inspired hostel look: white canvas, soft grey cards, 24px corners, near-black pill
// buttons and Plus Jakarta Sans throughout. Custom rules are scoped to `.ry`; the shared `tp-*`
// vocabulary comes from Wayfarer so forms, modals and overlays keep working. Greys are mixed from
// the text and background colours, so they follow whatever the owner picks in Theme Colours.

import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

export const REALTY_PALETTE = {
  bg: "#ffffff",
  text: "#2c2c2c",
  accent: "#2c2c2c",
};

export const REALTY_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

${WAYFARER_CSS}

.ry {
  --ry-card: color-mix(in srgb, var(--t-text) 9%, var(--t-bg));
  --ry-card-deep: color-mix(in srgb, var(--t-text) 18.5%, var(--t-bg));
  --ry-line: color-mix(in srgb, var(--t-text) 16%, var(--t-bg));
  --ry-gutter: max(20px, calc(50% - 640px));
  font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
  font-size: 16px;
  line-height: 1.5;
}
.ry h1, .ry h2, .ry h3, .ry h4, .ry .tp-display {
  font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
  font-weight: 500;
  letter-spacing: -0.02em;
  line-height: 1.3;
  overflow-wrap: break-word;
}
.ry-shell { width: min(100% - 40px, 1280px); margin-inline: auto; }
.ry-section { padding: 96px 0; }
.ry-h1 { font-size: clamp(36px, 3.8vw, 52px); }
.ry .ry-h1 { line-height: 1.25; }
.ry-h2 { font-size: clamp(32px, 3.5vw, 48px); }
.ry-h3 { font-size: clamp(30px, 3vw, 40px); }
.ry-h4 { font-size: clamp(24px, 2.4vw, 32px); }
.ry .ry-h4 { line-height: 1.5; }
.ry .ry-h5 { font-size: clamp(20px, 1.8vw, 24px); font-weight: 600; }
.ry .ry-h6 { font-size: 18px; font-weight: 600; }
.ry-lead { font-size: 18px; }
.ry-muted { color: var(--t-muted); }
.ry-center { max-width: 592px; margin-inline: auto; text-align: center; }
.ry-center p { margin-top: 16px; }
.ry-prose { display: grid; gap: 16px; }
.ry-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 32px; }
.ry-split { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: stretch; }

/* buttons */
.ry .ry-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 48px; padding: 12px 24px;
  border: 1px solid var(--t-accent); border-radius: 80px;
  background: var(--t-accent); color: var(--t-accent-text, #fff);
  font-size: 16px; line-height: 1.4; cursor: pointer; white-space: nowrap;
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
}
.ry .ry-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 24px -14px color-mix(in srgb, var(--t-text) 70%, transparent); }
.ry .ry-btn-ghost { background: var(--t-bg); border-color: var(--ry-line); color: var(--t-text); }
.ry .ry-btn-ghost:hover { border-color: var(--t-text); }
.ry .ry-btn-small { min-height: 44px; font-size: 14px; }
.ry-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
.ry-round {
  display: inline-grid; place-items: center; flex: none; width: 38px; height: 38px;
  border-radius: 50%; background: #fff; color: #2c2c2c; transition: transform .25s ease;
}
.ry-tile:hover .ry-round { transform: translateX(4px); }

/* shared primitives, re-skinned */
.ry .tp-wrap { max-width: 1320px; padding-inline: 20px; }
.ry .tp-section { padding-block: 96px; }
.ry .tp-h2 { font-size: clamp(24px, 2.4vw, 32px); }
.ry .tp-h3 { font-weight: 600; }
.ry .tp-eyebrow { color: var(--t-muted); font-size: 14px; font-weight: 500; letter-spacing: 0; text-transform: none; }
.ry .tp-card { border: 0; background: var(--ry-card); box-shadow: none; }
.ry .tp-soft { border-radius: 24px; background: color-mix(in srgb, var(--t-text) 4%, var(--t-bg)); }
.ry .tp-btn { min-height: 48px; border-radius: 80px; font-size: 16px; font-weight: 500; }
.ry .tp-btn-sm { min-height: 40px; font-size: 14px; }
.ry .tp-tab, .ry .tp-chip { border-radius: 80px; }
.ry .tp-label { padding-left: 4px; font-size: 13px; }
.ry .tp-input { min-height: 46px; padding: 11px 16px; border-color: var(--ry-line); border-radius: 32px; }
.ry textarea.tp-input { min-height: 112px; border-radius: 24px; }
.ry .tp-ph { background: var(--ry-card-deep); color: var(--t-muted); font-family: inherit; font-weight: 500; }

/* header */
.ry-header { position: sticky; top: 0; z-index: 50; background: var(--t-bg); }
.ry-header-inner { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 20px; min-height: 77px; }
.ry .ry-brand { justify-self: start; max-width: min(200px, 100%); overflow: hidden; border: 0; background: none; color: inherit; cursor: pointer; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; text-align: left; text-overflow: ellipsis; white-space: nowrap; }
.ry-brand img { width: auto; max-height: 44px; object-fit: contain; }
.ry-nav { display: flex; }
.ry .ry-navlink { padding: 8px 16px; border: 0; background: none; color: inherit; cursor: pointer; font-size: 14px; white-space: nowrap; text-underline-offset: 6px; }
.ry .ry-navlink:hover, .ry .ry-navlink[aria-current="page"] { text-decoration: underline; }
.ry .ry-navlink[aria-current="page"] { font-weight: 600; }
.ry-header-actions { display: flex; justify-content: flex-end; }
.ry .ry-burger { display: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; border: 0; background: none; color: inherit; cursor: pointer; }
/* phone menu: slides in from the left, over the page */
.ry-drawer { position: fixed; inset: 0 auto 0 0; width: min(320px, 84vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--t-bg); color: var(--t-text); transform: translateX(-100%); transition: transform .35s cubic-bezier(.22,1,.36,1), overlay .35s allow-discrete, display .35s allow-discrete; }
.ry-drawer[open] { transform: none; }
.ry-drawer::backdrop { background: rgba(0,0,0,.5); opacity: 0; transition: opacity .35s ease, overlay .35s allow-discrete, display .35s allow-discrete; }
.ry-drawer[open]::backdrop { opacity: 1; }
@starting-style {
  .ry-drawer[open] { transform: translateX(-100%); }
  .ry-drawer[open]::backdrop { opacity: 0; }
}
html:has(.ry-drawer[open]) { overflow: hidden; }
.ry-drawer-inner { min-height: 100%; padding: 16px 20px 32px; }
.ry-drawer-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; font-size: 19px; letter-spacing: -0.02em; }
.ry-drawer-head strong { min-width: 0; overflow-wrap: anywhere; }
.ry .ry-drawer-head button { display: grid; flex: none; place-items: center; width: 44px; height: 44px; margin-right: -10px; border: 0; background: none; color: inherit; cursor: pointer; }
.ry-drawer nav { display: grid; }
.ry .ry-drawer nav button { padding: 14px 0; border: 0; border-bottom: 1px solid var(--ry-line); background: none; color: inherit; font-size: 18px; text-align: left; cursor: pointer; }
.ry .ry-drawer nav button[aria-current="page"] { font-weight: 600; }

/* hero */
.ry-hero { padding: 72px 0 0; }
.ry-hero-head { display: grid; grid-template-columns: 1fr 1fr; gap: 24px 192px; align-items: start; margin-bottom: 48px; }
.ry-hero-grid { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(2, minmax(clamp(236px, 23vw, 308px), auto)); gap: 16px; }
.ry .ry-tile { position: relative; display: block; min-width: 0; overflow: clip; padding: 0; border: 0; border-radius: 24px; background: var(--ry-card); color: inherit; text-align: left; cursor: pointer; }
.ry-tile > img, .ry-tile > .tp-ph, .ry-slide { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ry-tile > img { transition: transform .8s cubic-bezier(.22,1,.36,1); }
.ry-tile:hover > img { transform: scale(1.04); }
.ry-tile-main { grid-column: span 2; grid-row: span 2; }
.ry .ry-tile-slider { grid-column: span 2; cursor: default; }
.ry-tile-shade { position: absolute; inset: 45% 0 0; background: linear-gradient(transparent, rgba(0,0,0,.66)); }
.ry-badge { position: absolute; top: 32px; left: 32px; display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 80px; background: #fff; color: #2c2c2c; font-size: 12px; text-transform: uppercase; }
.ry-tile-caption { position: absolute; inset: auto 32px 28px; display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; color: #fff; }
.ry-tile-caption strong { display: block; font-size: clamp(24px, 2.2vw, 32px); font-weight: 500; line-height: 1.3; }
.ry-tile-caption small { display: block; margin-top: 4px; font-size: 14px; text-transform: uppercase; }
.ry .ry-slide { opacity: 0; transform: none; transition: opacity .6s ease; }
.ry .ry-slide[data-active="true"] { opacity: 1; }
.ry .ry-slide-btn { position: absolute; top: calc(50% - 32px); display: grid; place-items: center; width: 40px; height: 64px; border: 0; background: rgba(0,0,0,.42); color: #fff; cursor: pointer; }
.ry .ry-slide-btn:hover { background: rgba(0,0,0,.65); }
.ry .ry-slide-btn:focus-visible { outline-offset: -4px; outline-color: #fff; }
.ry-slide-prev { left: 0; border-radius: 0 80px 80px 0; }
.ry-slide-prev svg { transform: rotate(90deg); }
.ry-slide-next { right: 0; border-radius: 80px 0 0 80px; }
.ry-slide-next svg { transform: rotate(-90deg); }
.ry-slide-dots { position: absolute; inset: auto 0 14px; display: flex; justify-content: center; gap: 4px; pointer-events: none; }
.ry-slide-dots i { width: 16px; height: 3px; border-radius: 3px; background: rgba(255,255,255,.45); }
.ry-slide-dots i[data-active="true"] { background: #fff; }
.ry .ry-tile-stat { display: flex; flex-direction: column; align-items: flex-start; padding: clamp(20px, 2.2vw, 32px); background: var(--ry-card-deep); }
.ry-tile-stat strong { font-size: clamp(36px, 3.6vw, 48px); font-weight: 500; letter-spacing: -0.03em; line-height: 1.2; }
.ry-tile-stat b { font-size: 15px; font-weight: 400; text-transform: uppercase; }
.ry-tile-stat small { margin: 16px 0; font-size: 14px; line-height: 1.5; }
.ry-tile-stat .ry-round { align-self: flex-end; margin-top: auto; }
.ry-tile-count { position: absolute; right: 16px; bottom: 16px; padding: 8px 14px; border-radius: 80px; background: #fff; color: #2c2c2c; font-size: 13px; }

/* numbered points and pills */
.ry-points { display: grid; grid-template-columns: repeat(3, 1fr); gap: 40px 48px; margin-top: 56px; }
.ry-point span { font-size: 20px; }
.ry .ry-point h3 { margin: 6px 0 28px; font-size: 16px; font-weight: 400; letter-spacing: 0; text-transform: uppercase; }
.ry-point p { max-width: 390px; white-space: pre-line; }
.ry-pills { display: flex; flex-wrap: wrap; gap: 8px; }
.ry .ry-pill { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 4px 14px; border: 1px solid var(--ry-line); border-radius: 80px; background: transparent; color: inherit; font-size: 15px; }
.ry .ry-pill svg { width: 22px; height: 22px; }
.ry button.ry-pill { cursor: pointer; transition: background .2s, color .2s, border-color .2s; }
.ry button.ry-pill:hover:not(:disabled) { border-color: var(--t-text); }
.ry button.ry-pill[aria-pressed="true"] { border-color: var(--t-accent); background: var(--t-accent); color: var(--t-accent-text, #fff); }
.ry button.ry-pill:disabled { opacity: .4; cursor: not-allowed; }
.ry-amenities { margin-top: 64px; padding-top: 32px; border-top: 1px solid var(--ry-line); }
.ry .ry-amenities h3 { margin-bottom: 20px; }

/* photo panel with centred text; the photo narrows from full width as it scrolls in */
.ry-about { position: relative; min-height: clamp(640px, 72vw, 1000px); padding: 112px 20px 0; }
.ry-about-media { position: absolute; inset: 0; clip-path: inset(0 var(--ry-gutter) round 24px); }
.ry-about-media img { width: 100%; height: 100%; object-fit: cover; }
.ry-about-media::after { content: ""; position: absolute; inset: 0; background: linear-gradient(color-mix(in srgb, var(--t-bg) 90%, transparent) 0 34%, transparent 74%); }
.ry-about-copy { position: relative; max-width: 592px; margin-inline: auto; padding-inline: 16px; text-align: center; }
.ry-about-copy p { margin: 24px 0 32px; }
.ry-about-plain { min-height: 0; padding-block: 112px; }
.ry-about-plain .ry-about-media { background: var(--ry-card); }
.ry-about-plain .ry-about-media::after { content: none; }

/* rooms */
.ry-rooms { display: grid; grid-template-columns: repeat(var(--ry-cols, 4), 1fr); gap: 32px 16px; }
.ry-room { min-width: 0; }
.ry .ry-room-media { width: 100%; aspect-ratio: 1; }
.ry-rooms[data-wide="true"] .ry-room-media { aspect-ratio: 4 / 3; }
.ry-plus { position: absolute; top: 16px; right: 16px; z-index: 2; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: rgba(20,20,20,.38); color: #fff; transition: transform .3s ease; }
.ry-room-media:hover .ry-plus { transform: rotate(90deg); }
.ry-room-badge { position: absolute; top: 18px; left: 16px; z-index: 2; padding: 7px 12px; border-radius: 80px; background: #fff; color: #2c2c2c; font-size: 12px; }
.ry-room-over { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; padding: 24px; background: rgba(20,20,20,.62); color: #fff; font-size: 14px; opacity: 0; transition: opacity .3s ease; }
.ry-room-media:hover .ry-room-over, .ry-room-media:focus-visible .ry-room-over { opacity: 1; }
@media (hover: none) { .ry-room-over { display: none; } }
.ry-room-foot { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 12px; margin-top: 12px; }
.ry .ry-room-foot h3 { font-size: 16px; font-weight: 500; letter-spacing: 0; }
.ry-room-foot strong { font-size: 16px; font-weight: 600; }
.ry-room-specs { margin-top: 4px; color: var(--t-muted); font-size: 14px; }

/* reviews: speech cards notched around the guest photo */
.ry-reviews { display: grid; grid-template-columns: 1fr 1fr; gap: 48px 88px; align-items: start; }
.ry-reviews-intro { position: sticky; top: 120px; }
.ry-reviews-intro > p { margin-top: 24px; }
.ry-rating { display: grid; justify-items: center; gap: 12px; margin-top: 40px; text-align: center; }
.ry-rating strong { font-size: clamp(72px, 8vw, 104px); font-weight: 500; line-height: 1; letter-spacing: -0.04em; }
.ry-reviews-intro .ry-actions { justify-content: center; }
.ry-review-list { display: grid; gap: 32px; }
.ry-review { --ry-face: 132px; position: relative; min-height: calc(var(--ry-face) + 74px); margin-left: calc(var(--ry-face) + 16px); padding: 28px 36px; border-radius: 24px; background: var(--ry-card); }
.ry-review-face { position: absolute; top: 0; left: calc(-1 * var(--ry-face) - 16px); width: var(--ry-face); height: var(--ry-face); overflow: hidden; border-radius: 24px; }
.ry-review-face img { width: 100%; height: 100%; object-fit: cover; }
.ry-review::before { content: ""; position: absolute; bottom: 0; left: -74px; width: 100px; height: 58px; border-radius: 24px 0 0 24px; background: var(--ry-card); }
.ry-review::after { content: ""; position: absolute; bottom: 58px; left: -24px; width: 24px; height: 24px; background: radial-gradient(circle at 0 0, transparent 23.5px, var(--ry-card) 24px); }
.ry-review > * { position: relative; z-index: 1; }
.ry-review > .ry-review-face { position: absolute; }
.ry-review:nth-child(even) { margin-right: calc(var(--ry-face) + 16px); margin-left: 0; }
.ry-review:nth-child(even) .ry-review-face { right: calc(-1 * var(--ry-face) - 16px); left: auto; }
.ry-review:nth-child(even)::before { right: -74px; left: auto; border-radius: 0 24px 24px 0; }
.ry-review:nth-child(even)::after { right: -24px; left: auto; background: radial-gradient(circle at 100% 0, transparent 23.5px, var(--ry-card) 24px); }
.ry-review blockquote { margin: 12px 0 0; color: var(--t-muted); }
.ry-review-meta { margin: 2px 0 8px; color: var(--t-muted); font-size: 14px; }

/* story: one large card, the rest as rows */
.ry .ry-story { width: 100%; padding: 0; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
.ry-story-photo { position: relative; display: block; overflow: clip; border-radius: 24px; }
.ry-story-photo img { width: 100%; height: 100%; object-fit: cover; transition: transform .8s cubic-bezier(.22,1,.36,1); }
.ry-story:hover .ry-story-photo img { transform: scale(1.04); }
.ry-story-main .ry-story-photo { aspect-ratio: 632 / 417; margin-bottom: 16px; }
.ry-story-rows { display: grid; gap: 16px; align-content: start; }
.ry .ry-story-row { display: grid; grid-template-columns: 205px 1fr; gap: 16px; align-items: center; }
.ry-story-row .ry-story-photo { height: 168px; }
.ry-story-text { display: -webkit-box; margin-top: 6px; overflow: hidden; color: var(--t-muted); -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.ry-story-main .ry-story-text { -webkit-line-clamp: 2; }

/* galleries */
.ry-mosaic { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.ry-mosaic .ry-tile { aspect-ratio: 1; }
.ry-mosaic[data-full="true"] .ry-tile:first-child { grid-area: 1 / 3 / 3 / 5; }
.ry-gallery { columns: 3; column-gap: 16px; }
.ry .ry-gallery-item { display: block; width: 100%; margin-bottom: 16px; padding: 0; overflow: hidden; border: 0; border-radius: 24px; background: var(--ry-card); break-inside: avoid; cursor: zoom-in; }
.ry-gallery-item img { width: 100%; transition: transform .8s cubic-bezier(.22,1,.36,1); }
.ry-gallery-item:hover img { transform: scale(1.03); }
.ry-collage { display: grid; grid-template-columns: 1fr 1fr 1.5fr 1fr 1fr; gap: 20px; align-items: center; width: 120%; margin: 56px 0 0 -10%; }
.ry-collage-clip { overflow-x: clip; }
.ry-collage > div { display: grid; gap: 20px; }
.ry-collage img { width: 100%; aspect-ratio: 1; border-radius: 24px; object-fit: cover; }
.ry-collage .ry-short { aspect-ratio: 300 / 210; }
.ry-wide { width: 100%; aspect-ratio: 1280 / 640; border-radius: 24px; object-fit: cover; }

/* cards, panels */
.ry-card { padding: 40px; border-radius: 24px; background: var(--ry-card); }
.ry-cta-card { display: flex; flex-direction: column; justify-content: center; padding: clamp(32px, 5vw, 64px) clamp(24px, 3.1vw, 40px); border-radius: 40px; background: var(--ry-card); }
.ry-cta-card > p { margin-top: 24px; }
.ry-cta-center { text-align: center; }
.ry-cta-center .ry-actions { justify-content: center; }
.ry-cta-photo { position: relative; min-height: clamp(320px, 49vw, 632px); overflow: clip; border-radius: 40px; background: var(--ry-card); }
.ry-cta-photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ry-form { margin-top: 24px; }
.ry-contact-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-bottom: 16px; }
.ry-contact-card { padding: 32px 40px; border-radius: 24px; background: var(--ry-card); }
.ry-contact-card h2 { display: flex; align-items: center; gap: 8px; }
.ry-contact-card a, .ry-contact-card p { display: block; margin-top: 12px; overflow-wrap: anywhere; font-size: 14px; }
.ry-contact-card a:hover { text-decoration: underline; }
.ry-contact-top, .ry-departments { margin-top: 56px; }
.ry-map { overflow: hidden; border-radius: 24px; }
.ry-map iframe { display: block; width: 100%; height: clamp(320px, 34vw, 440px); border: 0; }
.ry-list { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.ry-list li { display: flex; align-items: flex-start; gap: 10px; }
.ry-list svg { flex: none; margin-top: 4px; }
.ry-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 20px; margin: 24px 0; }
.ry-facts dt { color: var(--t-muted); font-size: 14px; }
.ry-facts dd { margin: 2px 0 0; font-weight: 600; }

/* service page */
.ry-listing { display: grid; grid-template-columns: 242px 1fr; gap: 40px 78px; align-items: start; }
.ry-listing[data-filters="false"] { grid-template-columns: 1fr; }
.ry-filters { position: sticky; top: 100px; }
.ry-filters-head { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
.ry .ry-reset { padding: 4px 0; border: 0; background: none; color: inherit; font-size: 15px; cursor: pointer; }
.ry .ry-reset:hover { text-decoration: underline; }
.ry-filter-group { margin: 20px 0 0; padding: 20px 0 0; border: 0; border-top: 1px solid var(--ry-line); }
.ry-filter-group legend { float: left; width: 100%; margin-bottom: 16px; padding: 0; }
.ry-filter-group .ry-pills { clear: both; }
.ry .ry-filter-toggle { display: none; width: 100%; }

.ry-listing { margin-top: 56px; }
.ry-service-photo { width: 100%; height: clamp(240px, 30vw, 420px); margin-top: 56px; border-radius: 24px; object-fit: cover; }

/* detail page */
.ry-list-two { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
.ry .ry-detail-hero { width: 100%; height: clamp(280px, 36vw, 512px); }
.ry-see-all { position: absolute; right: 32px; bottom: 32px; display: inline-flex; align-items: center; min-height: 48px; padding: 12px 20px; border-radius: 80px; background: #fff; color: #2c2c2c; font-size: 14px; }
.ry-crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; font-size: 14px; }
.ry .ry-crumbs button { padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.ry .ry-crumbs button:hover { text-decoration: underline; }
.ry-crumbs [aria-current] { font-weight: 600; }
.ry-crumbs svg { transform: rotate(-90deg); }
.ry-detail { display: grid; grid-template-columns: minmax(0, 768px) minmax(0, 464px); gap: 48px; justify-content: space-between; align-items: start; margin-top: 32px; }
.ry-detail > div { min-width: 0; }
.ry-detail-price { margin: 12px 0 20px; font-size: 24px; font-weight: 600; }
.ry-detail-copy { margin: 32px 0; white-space: pre-line; }
.ry-thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 40px; }
.ry .ry-thumbs .ry-tile { aspect-ratio: 5 / 4; border-radius: 16px; }
.ry-sticky { position: sticky; top: 100px; padding: 32px; }

/* about page */
.ry-statement { font-size: clamp(22px, 2.4vw, 32px); font-weight: 500; line-height: 1.5; white-space: pre-line; }
.ry-team { display: grid; grid-template-columns: repeat(4, 1fr); gap: 32px 16px; margin-top: 56px; }
.ry-team > * { text-align: center; }
.ry-team > *:nth-child(even) { padding-top: 32px; }
.ry-team-photo { aspect-ratio: 308 / 370; margin-bottom: 16px; overflow: hidden; border-radius: 24px; background: var(--ry-card); }
.ry-team-photo img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(1); transition: filter .4s ease; }
.ry-team-photo:hover img { filter: none; }
.ry-founder { display: grid; grid-template-columns: 180px 1fr; gap: 28px; height: 100%; }
.ry-founder-photo { height: 216px; overflow: clip; border-radius: 24px; }
.ry-founder-photo img { width: 100%; height: 100%; object-fit: cover; }

/* careers */
.ry-jobs { display: grid; margin: 16px 0 0; padding: 0; list-style: none; }
.ry .ry-jobs button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 16px 0; border: 0; border-top: 1px solid var(--ry-line); background: none; color: inherit; text-align: left; cursor: pointer; }
.ry-jobs button:hover strong { text-decoration: underline; }
.ry-jobs strong { display: block; font-weight: 600; }
.ry-jobs small { color: var(--t-muted); font-size: 14px; }

/* footer */
.ry-footer { margin: 0 24px 24px; padding: 48px clamp(24px, 6vw, 84px); border-radius: 32px; background: var(--t-ink); color: var(--t-on-ink); font-size: 14px; }
.ry-footer-grid { display: grid; grid-template-columns: 1.8fr repeat(4, 1fr); gap: 40px 32px; }
.ry-footer-brand { font-size: 20px; font-weight: 600; }
.ry-footer-logo { display: inline-block; padding: 8px 12px; border-radius: 12px; background: #fff; }
.ry-footer-logo img { width: auto; max-height: 40px; object-fit: contain; }
.ry-footer-tag { max-width: 360px; margin-top: 16px; }
.ry .ry-footer h3 { margin-bottom: 12px; font-size: 16px; letter-spacing: 0; }
.ry-footer-list { display: grid; justify-items: start; color: color-mix(in srgb, var(--t-on-ink) 72%, var(--t-ink)); }
.ry .ry-footer-list > * { padding: 7px 0; border: 0; background: none; color: inherit; font-size: 14px; text-align: left; overflow-wrap: anywhere; }
.ry-footer-list button { cursor: pointer; text-transform: none; }
.ry-footer-list :is(a, button):hover { color: var(--t-on-ink); }
.ry-footer-bottom { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; margin-top: 48px; color: color-mix(in srgb, var(--t-on-ink) 72%, var(--t-ink)); }
.ry-footer :focus-visible { outline-color: var(--t-on-ink); }

/* entrances: first visit waits for the loader to open (--ry-intro), later pages start at once.
   "backwards" lets go of each element when it lands, so hover effects still work. */
@media (prefers-reduced-motion: no-preference) {
  .ry-header { animation: ryDrop .8s cubic-bezier(.22,1,.36,1) calc(var(--ry-intro, 0s) + .25s) backwards; }
  .ry-enter { animation: ryRise .9s cubic-bezier(.22,1,.36,1) calc(var(--ry-intro, 0s) + .1s) backwards; }
  .ry-hero-head > *, .ry-hero-grid > * { animation: ryRise 1s cubic-bezier(.22,1,.36,1) calc(var(--ry-intro, 0s) + var(--ry-step, 0s)) backwards; }
  .ry-hero-head > :nth-child(1) { --ry-step: .1s; }
  .ry-hero-head > :nth-child(2) { --ry-step: .2s; }
  .ry-hero-grid > :nth-child(1) { --ry-step: .25s; }
  .ry-hero-grid > :nth-child(2) { --ry-step: .35s; }
  .ry-hero-grid > :nth-child(3) { --ry-step: .45s; }
  .ry-hero-grid > :nth-child(4) { --ry-step: .55s; }
  .ry-hero-grid > .ry-tile > img:not(.ry-slide) { animation: ryZoom 1.6s cubic-bezier(.22,1,.36,1) calc(var(--ry-intro, 0s) + .25s) backwards; }
}

/* The photo frames below use "overflow: clip": "hidden" would make the frame itself the scroller
   that view() listens to, and the photo inside would never move. */
/* scroll-driven effects; browsers without support simply show the finished state.
   Photos move with "translate" and "scale" because their hover effect owns "transform". */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .ry-about-media { animation: ryNarrow linear both; animation-timeline: view(); animation-range: cover 16% cover 34%; }
    .ry-about-media img, .ry-cta-photo img, .ry-room-media > img, .ry-story-photo img, .ry-founder-photo img {
      scale: 1.14; animation: ryDrift linear both; animation-timeline: view();
    }
    .ry-statement {
      background: linear-gradient(var(--t-text) 50%, color-mix(in srgb, var(--t-text) 28%, transparent) 50%) 0 100% / 100% 200% no-repeat;
      -webkit-background-clip: text; background-clip: text; color: transparent;
      animation: ryReveal linear both; animation-timeline: view(); animation-range: entry 40% cover 50%;
    }
    .ry-mosaic .ry-tile, .ry-gallery-item, .ry-thumbs .ry-tile, .ry-service-photo, .ry-map {
      animation: ryGrow ease-out both; animation-timeline: view(); animation-range: entry 0% entry 85%;
    }
    .ry-collage > :nth-child(even) { animation: rySlideUp linear both; animation-timeline: view(); }
    .ry-collage > :nth-child(odd):not(:nth-child(3)) { animation: rySlideDown linear both; animation-timeline: view(); }
    /* arrives edge to edge, then tightens into the rounded card; the shadow fills the margins */
    .ry-footer { animation: ryDock linear both; animation-timeline: view(); animation-range: entry 55% entry 100%; }
  }
  /* The section holds still under the header while the photo after it slides over the top.
     Moved with "translate" rather than sticky, so text taller than the screen can still be read to its end. */
  @media (prefers-reduced-motion: no-preference) and (min-width: 1025px) {
    .ry-about, .ry-cover { position: relative; z-index: 1; }
    .ry-section:has(+ .ry-about), .ry-section:has(+ .ry-cover) {
      animation: ryHold linear both; animation-timeline: view(block 77px 0px); animation-range: exit 0% exit 100%;
    }
  }
}
@keyframes ryDrop { from { opacity: 0; transform: translateY(-100%); } }
@keyframes ryRise { from { opacity: 0; transform: translateY(56px); } }
@keyframes ryZoom { from { transform: scale(1.18); } }
@keyframes ryDrift { from { translate: 0 -5%; } to { translate: 0 5%; } }
@keyframes ryGrow { from { opacity: .2; translate: 0 40px; scale: .94; } }
@keyframes rySlideUp { from { translate: 0 48px; } to { translate: 0 -48px; } }
@keyframes rySlideDown { from { translate: 0 -32px; } to { translate: 0 32px; } }
@keyframes ryDock { from { border-radius: 0; box-shadow: 0 0 0 24px var(--t-ink); } to { box-shadow: 0 0 0 0 var(--t-ink); } }
@keyframes ryHold {
  85% { opacity: 1; }
  to { opacity: 0; translate: 0 min(100%, calc(100vh - 77px)); }
}
@keyframes ryNarrow { from { clip-path: inset(0 0 round 0); } }
@keyframes ryReveal { to { background-position: 0 0; } }

@media (max-width: 1100px) {
  .ry .ry-navlink { padding-inline: 10px; }
  .ry-reviews { column-gap: 48px; }
  .ry-listing { gap: 40px; }
  .ry-founder { grid-template-columns: 130px 1fr; }
  .ry-founder-photo { height: 160px; }
}
@media (max-width: 991px) {
  .ry-section { padding: 72px 0; }
  .ry .tp-section { padding-block: 72px; }
  .ry-nav { display: none; }
  .ry-header-inner { grid-template-columns: auto minmax(0, 1fr) auto; }
  .ry .ry-burger { display: grid; }
  .ry-hero { padding-top: 48px; }
  .ry-hero-head { column-gap: 48px; }
  .ry-hero-grid { grid-template-columns: 1fr 1fr; grid-template-rows: none; }
  .ry-tile-main { grid-row: auto; min-height: 420px; }
  .ry-tile-slider { min-height: 320px; }
  .ry-tile-photo, .ry-tile-stat { min-height: 250px; }
  .ry-points { grid-template-columns: 1fr 1fr; }
  .ry-rooms { --ry-cols: 2 !important; }
  .ry-reviews { grid-template-columns: 1fr; }
  .ry-reviews-intro { position: static; }
  .ry-story-layout, .ry-listing, .ry-detail { grid-template-columns: 1fr; }
  .ry-filters { position: static; }
  .ry .ry-filter-toggle { display: inline-flex; }
  .ry-filter-body[data-open="false"] { display: none; }
  .ry-filter-body { margin-top: 20px; }
  .ry-sticky { position: static; }
  .ry-team { grid-template-columns: 1fr 1fr; }
  .ry-gallery { columns: 2; }
  .ry-footer-grid { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 767px) {
  .ry-hero-head, .ry-split { grid-template-columns: 1fr; }
  .ry-lead { font-size: 16px; }
  .ry-about { padding-top: 72px; }
  .ry-mosaic { grid-template-columns: 1fr 1fr; }
  .ry-mosaic[data-full="true"] .ry-tile:first-child { grid-area: auto / span 2; }
  .ry-collage { grid-template-columns: 1fr 1.4fr 1fr; gap: 12px; }
  .ry-collage > div { gap: 12px; }
  .ry-collage-edge { display: none !important; }
  .ry-collage img { border-radius: 16px; }
  .ry-wide { aspect-ratio: 4 / 3; }
  .ry-card, .ry-sticky { padding: 28px 24px; }
  .ry-cta-card, .ry-cta-photo { border-radius: 28px; }
  .ry-contact-card { padding: 24px; }
}
@media (max-width: 575px) {
  .ry-header-inner { gap: 8px; }
  /* two buttons share one line on phones */
  .ry-actions:has(> :nth-child(2)) { flex-wrap: nowrap; gap: 8px; }
  .ry .ry-actions > .ry-btn:not(:only-child) { flex: 1 1 auto; min-width: 0; padding-inline: 10px; font-size: 15px; }
  .ry-hero-grid, .ry-points, .ry-footer-grid { grid-template-columns: 1fr; }
  .ry-tile-main, .ry .ry-tile-slider { grid-column: auto; }
  .ry-tile-main { min-height: 340px; }
  .ry-tile-slider { min-height: 240px; }
  .ry-tile-caption { inset-inline: 24px; bottom: 24px; }
  .ry-badge { top: 24px; left: 24px; }
  .ry-rooms { --ry-cols: 1 !important; }
  .ry .ry-room-media, .ry-rooms[data-wide="true"] .ry-room-media { aspect-ratio: 3 / 2; }
  .ry-review { --ry-face: 72px; padding: 22px 20px; }
  .ry-review::before { left: -44px; }
  .ry-review:nth-child(even)::before { right: -44px; }
  .ry .ry-story-row { grid-template-columns: 116px 1fr; }
  .ry-story-row .ry-story-photo { height: 116px; }
  .ry-thumbs { grid-template-columns: 1fr 1fr; gap: 10px; }
  .ry-see-all { right: 16px; bottom: 16px; }
  .ry-founder { grid-template-columns: 1fr; }
  .ry-founder-photo { width: 160px; }
  .ry-footer { margin: 0 12px 12px; padding: 36px 24px; }
}
`;
