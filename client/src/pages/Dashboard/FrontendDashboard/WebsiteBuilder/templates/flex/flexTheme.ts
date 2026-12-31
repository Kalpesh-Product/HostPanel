// Flex by Grosvenor-inspired meeting room look: white page, light high-contrast serif headings,
// terracotta buttons, clay bands and a mustard quote panel. Custom rules are scoped to `.fx`; the
// shared `tp-*` vocabulary comes from Wayfarer so forms, modals and overlays keep working. Clay and
// mustard are derived from the accent colour, so they follow whatever the owner picks in Theme
// Colours; they always stay light, which is why the text on them is always dark.

import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

export const FLEX_PALETTE = {
  bg: "#ffffff",
  text: "#111111",
  accent: "#dd7659",
};

export const FLEX_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;1,6..72,300&display=swap');

${WAYFARER_CSS}

.fx {
  --fx-clay: color-mix(in srgb, var(--t-accent) 34%, #f1ece9);
  --fx-clay-soft: color-mix(in srgb, var(--t-accent) 16%, #f8f5f3);
  --fx-mustard: color-mix(in srgb, var(--t-accent) 30%, #ffe2a8);
  --fx-on-tint: #111111;
  --fx-line: color-mix(in srgb, var(--t-text) 22%, var(--t-bg));
  --fx-gutter: clamp(20px, 7vw, 102px);
  --fx-serif: 'Newsreader', 'Source Serif 4', Georgia, serif;
  position: relative;
  font-family: 'Libre Franklin', ui-sans-serif, system-ui, sans-serif;
  font-size: clamp(16px, 1.25vw, 18px);
  line-height: 1.6;
}
@supports (color: oklch(from red l c h)) {
  .fx {
    --fx-clay: oklch(from var(--t-accent) .84 min(c, .045) h);
    --fx-clay-soft: oklch(from var(--t-accent) .93 min(c, .022) h);
    --fx-mustard: oklch(from var(--t-accent) .87 min(c, .1) calc(h + 40));
  }
}
.fx h1, .fx h2, .fx h3, .fx h4, .fx .tp-display {
  font-family: var(--fx-serif); font-weight: 300; letter-spacing: -.01em; line-height: 1.18; overflow-wrap: break-word;
}
.fx .fx-h1, .fx .fx-h2, .fx .fx-h3, .fx .fx-h4 { font-family: var(--fx-serif); font-weight: 300; letter-spacing: -.01em; line-height: 1.18; }
.fx .fx-h1 { font-size: clamp(34px, 3.9vw, 56px); text-wrap: balance; }
.fx .fx-h2 { font-size: clamp(30px, 3.2vw, 46px); text-wrap: balance; }
.fx .fx-h3 { font-size: clamp(25px, 2.4vw, 34px); line-height: 1.28; }
.fx .fx-h4 { font-size: clamp(22px, 1.9vw, 27px); line-height: 1.28; }
.fx label { font-family: inherit; font-weight: inherit; }
.fx-shell { width: min(100% - 2 * var(--fx-gutter), 1236px); margin-inline: auto; }
.fx-section { padding: clamp(48px, 5.6vw, 80px) 0; }
.fx-section > .fx-shell:not(.fx-split) > :first-child:not(:last-child):has(> h2) { margin-bottom: clamp(24px, 2.8vw, 40px); }
.fx-center { text-align: center; }
.fx-muted, .fx-note { color: var(--t-muted); }
.fx-note { margin-top: 20px; }
.fx-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; }
.fx-clay { background: var(--fx-clay); color: var(--fx-on-tint); }
.fx-split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(32px, 6vw, 88px); align-items: start; }
.fx-split p { white-space: pre-line; }
.fx-split h2 + p, .fx-split p + p { margin-top: 18px; }
.fx-list { display: grid; gap: 10px; margin: 20px 0 0; padding: 0; list-style: none; }
.fx-list:empty { display: none; }
.fx-list li { position: relative; padding-left: 22px; }
.fx-list li::before { content: ""; position: absolute; top: .72em; left: 2px; width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .75; }

/* buttons and links */
.fx .fx-btn {
  display: inline-flex; flex: none; align-items: center; justify-content: center;
  min-height: 52px; padding: 12px 24px; border: 1px solid var(--t-accent); border-radius: 5px;
  background: var(--t-accent); color: var(--t-accent-text, #111);
  font-size: 17px; line-height: 1.25; cursor: pointer; white-space: nowrap;
  transition: background .2s ease, border-color .2s ease, color .2s ease;
}
.fx .fx-btn:hover { background: color-mix(in srgb, var(--t-accent) 84%, #000); border-color: color-mix(in srgb, var(--t-accent) 84%, #000); }
.fx .fx-btn-line { background: transparent; border-color: currentColor; color: inherit; }
.fx .fx-btn-line:hover { background: color-mix(in srgb, currentColor 10%, transparent); border-color: currentColor; }
.fx .fx-btn-white { background: #fff; border-color: #fff; color: #111; }
.fx .fx-btn-white:hover { background: #f1ece9; border-color: #f1ece9; }
.fx .fx-link { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 6px; cursor: pointer; }
.fx .fx-link:hover { text-decoration-thickness: 2px; }
.fx .fx-link svg { rotate: 90deg; }
.fx .fx-round { display: grid; place-items: center; width: 52px; height: 52px; padding: 0; border: 0; border-radius: 50%; background: rgba(17,17,17,.78); color: #fff; cursor: pointer; transition: background .2s ease; }
.fx .fx-round:hover { background: #111; }
.fx-round svg { rotate: -90deg; }
.fx-round[aria-label^="Previous"] svg, .fx-round[aria-label^="Earlier"] svg { rotate: 90deg; }
.fx-actions { display: flex; flex-wrap: wrap; gap: 12px; }

/* photos */
.fx .fx-photo { position: relative; display: block; width: 100%; padding: 0; overflow: hidden; border: 0; border-radius: 5px; background: var(--fx-clay-soft); }
.fx button.fx-photo { cursor: pointer; }
.fx-photo > :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; transition: scale .3s ease; }
.fx :is(button.fx-photo, button.fx-room):hover :is(img) { scale: 1.04; }
.fx-photo > b { z-index: 1; position: absolute; top: 14px; left: 14px; padding: 5px 12px; border-radius: 5px; background: var(--fx-mustard); color: var(--fx-on-tint); font-size: 14px; font-weight: 500; }
.fx .fx-wide { aspect-ratio: 1236 / 560; }

/* shared primitives, re-skinned */
.fx .tp-card { border: 0; border-radius: 5px; background: var(--t-raised); box-shadow: none; }
.fx [class*="rounded-[32px]"] { border-radius: 5px; }
.fx .tp-btn { min-height: 52px; border-radius: 5px; font-size: 17px; font-weight: 400; }
.fx .tp-btn:hover { box-shadow: none; }
.fx .tp-btn-sm { min-height: 44px; font-size: 15px; }
.fx .tp-tab, .fx .tp-chip { border-radius: 5px; }
.fx .tp-eyebrow { font-size: 15px; font-weight: 500; letter-spacing: 0; text-transform: none; }
.fx .tp-h3 { font-size: clamp(25px, 2.4vw, 34px); }
.fx .tp-label { font-size: 15px; font-weight: 500; }
.fx .tp-input, .fx-fields :is(input, select) { min-height: 52px; padding: 10px 14px; border: 1px solid var(--fx-line); border-radius: 5px; background: var(--t-bg); color: var(--t-text); font: inherit; font-size: 16px; }
.fx textarea.tp-input { min-height: 130px; }
.fx .tp-ph { background: var(--fx-clay); color: var(--fx-on-tint); font-family: var(--fx-serif); font-weight: 300; }

/* header */
.fx-header { position: relative; z-index: 20; background: var(--t-bg); }
.fx-header[data-over="true"] { position: absolute; inset: 0 0 auto; background: linear-gradient(rgba(0,0,0,.45), transparent); color: #fff; }
.fx-header .fx-shell { display: flex; align-items: center; gap: 14px; min-height: 104px; }
.fx .fx-brand { min-width: 0; max-width: 240px; margin-right: auto; padding: 0; overflow: hidden; border: 0; background: none; color: inherit; font-family: var(--fx-serif); font-size: 30px; font-weight: 400; line-height: 1.3; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.fx-brand img { width: auto; max-height: 50px; object-fit: contain; }
.fx-header nav { display: flex; gap: clamp(16px, 2.1vw, 30px); margin-right: 14px; }
.fx .fx-header nav button { min-height: 44px; padding: 0; border: 0; border-bottom: 1px solid transparent; background: none; color: inherit; font-size: 17px; white-space: nowrap; cursor: pointer; }
.fx .fx-header nav button:is(:hover, [aria-current="page"]) { border-color: currentColor; }
.fx .fx-header[data-over="true"] .fx-btn-line { background: #fff; border-color: #fff; color: #111; }
.fx .fx-header[data-over="true"] .fx-btn-line:hover { background: #f1ece9; }
.fx .fx-burger { display: none; flex: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }

/* phone menu: slides in from the left, over the page */
.fx-drawer { position: fixed; inset: 0 auto 0 0; width: min(330px, 86vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--t-bg); color: var(--t-text); transform: translateX(-100%); transition: transform .3s ease-out, overlay .3s allow-discrete, display .3s allow-discrete; }
.fx-drawer[open] { transform: none; }
:is(.fx-drawer, .fx-finder)::backdrop { background: rgba(17,17,17,.55); opacity: 0; transition: opacity .3s ease, overlay .3s allow-discrete, display .3s allow-discrete; }
:is(.fx-drawer, .fx-finder)[open]::backdrop { opacity: 1; }
@starting-style {
  .fx-drawer[open] { transform: translateX(-100%); }
  :is(.fx-drawer, .fx-finder)[open]::backdrop { opacity: 0; }
}
html:has(:is(.fx-drawer, .fx-finder)[open]) { overflow: hidden; }
.fx-drawer > div { min-height: 100%; padding: 16px 20px 32px; }
.fx-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.fx-drawer-head strong { min-width: 0; font-family: var(--fx-serif); font-size: 26px; font-weight: 400; overflow-wrap: anywhere; }
.fx .fx-drawer-head button { display: grid; flex: none; place-items: center; width: 44px; height: 44px; margin-right: -10px; border: 0; background: none; color: inherit; cursor: pointer; }
.fx-drawer nav { display: grid; margin-bottom: 24px; }
.fx .fx-drawer nav button { padding: 14px 0; border: 0; border-bottom: 1px solid var(--fx-line); background: none; color: inherit; font-family: var(--fx-serif); font-size: 23px; font-weight: 300; text-align: left; cursor: pointer; }
.fx .fx-drawer nav button[aria-current="page"] { font-weight: 400; }
.fx .fx-drawer .fx-btn { width: 100%; }

/* search pop-up and search fields */
.fx-finder { width: min(440px, 100vw - 40px); max-height: calc(100dvh - 60px); margin: auto; padding: 0; border: 0; border-radius: 5px; overflow: visible; background: var(--t-bg); color: var(--t-text); }
.fx-finder form { display: grid; gap: 22px; max-height: calc(100dvh - 60px); padding: 30px; overflow-y: auto; }
.fx .fx-finder-close { position: absolute; top: -18px; right: -14px; z-index: 1; display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: var(--t-accent); color: var(--t-accent-text, #111); cursor: pointer; }
.fx-fields { display: grid; gap: 16px; }
.fx-fields :is(label, [role="group"]) { display: grid; gap: 6px; min-width: 0; font-size: 15px; font-weight: 500; }
.fx-fields :is(input, select) { width: 100%; min-width: 0; font-weight: 400; }
.fx-fields-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fx-stepper { display: flex; align-items: center; justify-content: space-between; min-height: 52px; border: 1px solid var(--fx-line); border-radius: 5px; font-size: 16px; font-weight: 400; }
.fx .fx-stepper button { display: grid; place-items: center; width: 52px; height: 50px; padding: 0; border: 0; background: none; color: inherit; font-size: 22px; cursor: pointer; }
.fx .fx-stepper button:hover:not(:disabled) { background: var(--fx-clay-soft); color: var(--fx-on-tint); }
.fx .fx-stepper button:disabled { opacity: .35; cursor: default; }

/* hero */
.fx-hero { position: relative; display: grid; place-items: center; min-height: clamp(520px, 50vw, 720px); overflow: hidden; background: #26211f; color: #fff; text-align: center; }
.fx-hero > :is(img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
/* darkest behind the words, so white text holds up on a bright photo too */
.fx-hero::after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse 70% 62% at 50% 50%, rgba(17,14,12,.52), transparent), linear-gradient(rgba(17,14,12,.5), rgba(17,14,12,.36) 45%, rgba(17,14,12,.62)); }
.fx-hero .fx-shell { position: relative; z-index: 1; padding: 120px 0 64px; }
.fx .fx-hero h1 { max-width: 13em; margin-inline: auto; color: #fff; font-size: clamp(44px, 6.3vw, 94px); letter-spacing: -.025em; line-height: 1; text-wrap: balance; }
.fx .fx-hero h1[data-long="true"] { font-size: clamp(38px, 4.6vw, 68px); }
.fx-hero h1 em { display: block; padding-bottom: .08em; color: var(--fx-mustard); font-style: italic; }
.fx-hero h1 span { display: inline-block; }
.fx-hero p { max-width: 620px; margin: 22px auto 0; font-size: clamp(17px, 1.5vw, 21px); line-height: 1.55; text-wrap: balance; }

/* the search written as a sentence */
.fx .fx-hero .fx-actions { justify-content: center; margin-top: 32px; }
.fx-sentence { display: inline-flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 8px 12px; margin-top: clamp(28px, 3vw, 44px); padding: 18px 20px 18px 28px; border: 1px solid rgba(255,255,255,.35); border-radius: 5px; background: rgba(17,17,17,.5); backdrop-filter: blur(10px); font-family: var(--fx-serif); font-size: clamp(21px, 1.9vw, 27px); font-weight: 300; }
.fx-sentence input { padding: 2px 0; border: 0; border-bottom: 1px solid currentColor; border-radius: 0; background: none; color: #fff; color-scheme: dark; font: inherit; }
.fx-sentence input:hover { border-bottom-width: 2px; padding-bottom: 1px; }
.fx-sentence input[type="number"] { width: 2.4em; text-align: center; }
.fx .fx-sentence .fx-btn { gap: 8px; margin-left: 8px; font-family: 'Libre Franklin', sans-serif; }
.fx-sentence .fx-btn svg { transition: translate .2s ease; }
.fx-sentence .fx-btn:hover svg { translate: 4px 0; }

/* opening text */
.fx-intro .fx-h4 { margin-bottom: 18px; color: color-mix(in srgb, var(--t-accent) 70%, var(--t-text)); }
.fx-fill { max-width: 1120px; view-timeline: --fx-fill; text-wrap: pretty; }
.fx-intro-foot { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 32px clamp(32px, 6vw, 88px); align-items: end; margin-top: clamp(32px, 4.4vw, 64px); }
.fx-intro-foot > :only-child { grid-column: 1 / -1; }
.fx-figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 20px; margin: 0; padding: 0; list-style: none; }
.fx-figures li { padding-top: 16px; border-top: 1px solid var(--fx-line); }
.fx-figures :is(strong, span) { display: block; }
.fx-figures strong { font-family: var(--fx-serif); font-size: clamp(44px, 4.6vw, 66px); font-weight: 300; line-height: 1.1; font-variant-numeric: lining-nums tabular-nums; }
.fx-figures strong span { display: inline; }
.fx-figures li > span { color: var(--t-muted); font-size: 16px; line-height: 1.4; }

/* photos that change places */
.fx-stack > div { position: absolute; inset: 0; opacity: 0; scale: 1.06; transition: opacity .45s ease, scale .9s cubic-bezier(.22,1,.36,1); }
.fx-stack > div[data-on="true"] { opacity: 1; scale: 1; }
.fx-stack > div > * { width: 100%; height: 100%; object-fit: cover; }

/* people slider */
.fx-match { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); overflow: hidden; border-radius: 5px; background: var(--fx-clay-soft); color: var(--fx-on-tint); }
.fx-match > div:first-child { display: flex; flex-direction: column; padding: clamp(24px, 3.6vw, 52px); }
.fx .fx-match .fx-stack { min-height: clamp(280px, 42vw, 580px); border-radius: 0; }
.fx-match-count { margin-top: 6px; font-family: var(--fx-serif); font-size: clamp(76px, 8.4vw, 122px); font-weight: 300; line-height: 1; font-variant-numeric: lining-nums tabular-nums; }
.fx-match-count small { font-size: .28em; }
.fx-match input[type="range"] { width: 100%; height: 44px; margin: 6px 0 22px; background: none; appearance: none; cursor: grab; }
.fx-match input[type="range"]:active { cursor: grabbing; }
.fx-match input[type="range"]::-webkit-slider-runnable-track { height: 4px; border-radius: 4px; background: linear-gradient(90deg, var(--t-accent) var(--fx-at), rgba(17,17,17,.2) var(--fx-at)); }
.fx-match input[type="range"]::-moz-range-track { height: 4px; border-radius: 4px; background: linear-gradient(90deg, var(--t-accent) var(--fx-at), rgba(17,17,17,.2) var(--fx-at)); }
.fx-match input[type="range"]::-webkit-slider-thumb { width: 32px; height: 32px; margin-top: -14px; border: 9px solid var(--t-accent); border-radius: 50%; background: #fff; appearance: none; transition: scale .2s ease; }
.fx-match input[type="range"]::-moz-range-thumb { width: 14px; height: 14px; border: 9px solid var(--t-accent); border-radius: 50%; background: #fff; }
.fx-match input[type="range"]:hover::-webkit-slider-thumb { scale: 1.12; }
.fx-match-room { min-height: 9.4em; padding-top: 20px; border-top: 1px solid rgba(17,17,17,.25); }
.fx-match-room p + p { margin-top: 8px; }
.fx-match .fx-actions { margin-top: auto; padding-top: 18px; }
.fx-ask { margin-top: 28px; }

/* titles that open and bring their photo forward */
.fx-picker { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(28px, 5vw, 72px); align-items: center; }
.fx .fx-picker .fx-stack { aspect-ratio: 1; }
.fx-picker [data-open] { border-bottom: 1px solid color-mix(in srgb, currentColor 30%, transparent); }
.fx .fx-picker h3 button { width: 100%; padding: 22px 0; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; opacity: .55; transition: opacity .25s ease, translate .35s cubic-bezier(.22,1,.36,1); }
.fx .fx-picker [data-open="true"] h3 button { opacity: 1; translate: 10px 0; }
.fx-picker .fx-answer { padding-left: 10px; transition: grid-template-rows .3s ease, padding .3s ease; }
.fx-picker .fx-answer > div { min-height: 0; overflow: hidden; }

/* panels that slide over each other */
.fx-pile { display: grid; gap: 28px; }
.fx-pile article { position: sticky; top: calc(24px + var(--fx-i) * 18px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: min(520px, 74vh); overflow: hidden; border-radius: 5px; background: var(--fx-clay); color: var(--fx-on-tint); }
.fx-pile article:nth-child(3n + 2) { background: var(--fx-mustard); }
.fx-pile article:nth-child(3n) { background: var(--fx-clay-soft); }
.fx-pile article > div:first-child { display: flex; flex-direction: column; justify-content: space-between; gap: 28px; padding: clamp(26px, 4vw, 60px); }
.fx-pile article p { max-width: 420px; }
.fx .fx-pile .fx-photo { border-radius: 0; }
.fx .fx-pile .fx-photo > * { position: absolute; inset: 0; }

/* room filters */
.fx-filters { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.fx .fx-filters button { flex: none; min-height: 46px; padding: 8px 18px; border: 1px solid var(--fx-line); border-radius: 5px; background: none; color: inherit; font-size: 16px; cursor: pointer; transition: background .2s ease, border-color .2s ease; }
.fx .fx-filters button:hover { border-color: currentColor; }
.fx .fx-filters button[aria-pressed="true"] { background: var(--t-text); border-color: var(--t-text); color: var(--t-bg); }
.fx-filters small { margin-left: 4px; opacity: .7; font-size: 13px; }
.fx-rooms-head { margin-bottom: clamp(24px, 2.8vw, 40px); }
.fx-rooms-foot { margin-top: clamp(28px, 3vw, 44px); }
.fx-photo > i { position: absolute; right: 14px; bottom: 14px; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: var(--t-accent); color: var(--t-accent-text, #111); opacity: 0; translate: 0 10px; transition: opacity .25s ease, translate .25s ease; }
.fx .fx-photo > .fx-second { position: absolute; inset: 0; opacity: 0; transition: opacity .4s ease, scale .3s ease; }
.fx button.fx-room:is(:hover, :focus-visible) :is(.fx-second, i) { opacity: 1; translate: none; }
.fx-choose a { text-decoration: underline; text-underline-offset: 4px; overflow-wrap: anywhere; }
.fx-choose strong { font-weight: 600; }

/* room cards */
.fx-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(28px, 3vw, 44px) clamp(18px, 1.7vw, 24px); }
.fx-grid-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fx .fx-room { display: flex; flex-direction: column; width: 100%; height: 100%; padding: 0 0 18px; border: 0; border-bottom: 1px solid var(--fx-line); border-radius: 0; background: none; color: inherit; font-size: inherit; text-align: left; }
.fx button.fx-room { cursor: pointer; }
.fx .fx-room .fx-photo { flex: none; margin-bottom: 18px; aspect-ratio: 4 / 3; }
.fx-room-meta { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-top: 10px; }
.fx-room-type { margin-top: 6px; color: var(--t-muted); }
.fx-room-type:empty { display: none; }
.fx-people { display: inline-flex; flex: none; align-items: center; gap: 7px; }
.fx .fx-room-large { border-bottom: 0; }
.fx .fx-room-large .fx-photo { aspect-ratio: 1; }
.fx-room-large > span:last-child { margin-top: 6px; }

/* clay band */
.fx-band { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 32px clamp(18px, 1.7vw, 24px); }
.fx .fx-band .fx-photo { margin-bottom: 20px; aspect-ratio: 1; }
.fx-band p { margin-top: 10px; white-space: pre-line; }

/* benefits */
.fx-benefits { display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(32px, 4vw, 56px) 24px; }
.fx-benefits > * { width: calc(20% - 20px); }
.fx-benefits > * > div { display: grid; justify-items: center; gap: 14px; text-align: center; }
.fx-benefits > * > div { height: 100%; padding: 20px 10px; border-radius: 5px; transition: background .25s ease, color .25s ease; }
.fx-benefits > * > div:hover { background: var(--fx-clay); color: var(--fx-on-tint); }
.fx-benefits svg { width: 52px; height: 52px; stroke-width: 1.2; transition: translate .25s ease; }
.fx-benefits > * > div:hover svg { translate: 0 -5px; }

/* reviews */
.fx-rating { display: grid; justify-items: center; gap: 10px; margin-bottom: clamp(28px, 3.4vw, 48px); text-align: center; }
.fx-rating strong { font-family: var(--fx-serif); font-size: clamp(76px, 8vw, 116px); font-weight: 300; line-height: 1; }
.fx-quote { position: relative; padding: clamp(36px, 5.4vw, 78px) 0 clamp(28px, 3vw, 44px); border-radius: 5px; background: var(--fx-mustard); color: var(--fx-on-tint); }
.fx-quote-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.fx-quote-track::-webkit-scrollbar { display: none; }
.fx-quote figure { display: flex; flex: 0 0 100%; flex-direction: column; justify-content: center; margin: 0; padding: 0 clamp(24px, 11vw, 160px); scroll-snap-align: start; text-align: center; }
.fx .fx-quote blockquote { margin: 0; padding: clamp(22px, 2.6vw, 38px) 0; border-block: 1px solid rgba(17,17,17,.55); text-wrap: balance; }
.fx-quote figcaption { margin-top: 20px; }
.fx .fx-quote .fx-round { position: absolute; top: 50%; left: clamp(14px, 2.4vw, 34px); translate: 0 -50%; }
.fx .fx-quote .fx-round + .fx-round { right: clamp(14px, 2.4vw, 34px); left: auto; }
.fx-quote-lines { display: flex; justify-content: center; gap: 8px; margin-top: 28px; }
.fx-quote-lines i { width: 34px; height: 3px; background: rgba(17,17,17,.28); transition: background .2s ease; }
.fx-quote-lines i[data-on="true"] { background: #111; }
.fx-quote-write { margin-top: 32px; }

/* photo strip */
.fx-strip { position: relative; }
.fx-strip > div { display: flex; gap: 16px; overflow-x: auto; scroll-snap-type: x proximity; scrollbar-width: none; }
.fx-strip > div::-webkit-scrollbar { display: none; }
.fx .fx-strip .fx-photo { flex: none; width: auto; height: clamp(230px, 33vw, 460px); aspect-ratio: 4 / 3; scroll-snap-align: start; }
.fx .fx-strip > div > .fx-photo:only-child { width: 100%; height: auto; aspect-ratio: 1236 / 560; }
.fx .fx-strip .fx-round { position: absolute; top: 50%; left: 16px; translate: 0 -50%; }
.fx .fx-strip .fx-round + .fx-round { right: 16px; left: auto; }

/* questions */
.fx-faq > [data-open] { border-bottom: 1px solid var(--fx-line); }
.fx .fx-faq h3 button { display: flex; align-items: flex-start; gap: 16px; width: 100%; padding: 22px 0; border: 0; background: none; color: inherit; font: inherit; font-size: clamp(21px, 2.1vw, 30px); text-align: left; cursor: pointer; }
.fx-faq h3 svg { flex: none; margin-top: .3em; transition: rotate .2s ease; }
.fx-faq [data-open="true"] h3 svg { rotate: 180deg; }
.fx-answer { display: grid; grid-template-rows: 0fr; padding-left: 38px; transition: grid-template-rows .2s ease; }
.fx-answer p { min-height: 0; max-width: 820px; overflow: hidden; white-space: pre-line; }
[data-open="true"] > .fx-answer { grid-template-rows: 1fr; padding-bottom: 26px; }

/* location */
.fx-location { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); min-height: 440px; overflow: hidden; border-radius: 5px; }
.fx-location > :only-child { grid-column: 1 / -1; }
.fx-terra { background: var(--t-accent); color: var(--t-accent-text, #111); }
.fx-location .fx-terra { display: flex; flex-direction: column; justify-content: center; gap: 22px; padding: clamp(26px, 3.6vw, 52px); }
.fx-location .fx-terra > div:not(.fx-actions) { display: flex; gap: 14px; overflow-wrap: anywhere; }
.fx-terra > div > svg { flex: none; margin-top: 3px; }
.fx-terra p span { display: block; }
.fx-terra a:hover { text-decoration: underline; }
.fx-location .fx-actions { margin-top: 10px; }
.fx-location iframe { display: block; width: 100%; height: 100%; min-height: 340px; border: 0; background: #e5e3df; }
.fx .fx-location .fx-photo { border-radius: 0; }
.fx .fx-callout { padding: clamp(28px, 5vw, 72px); border-radius: 5px; }
.fx-callout p { max-width: 640px; margin: 14px 0 26px; }

/* inner page heads */
.fx-page-head { padding-block: clamp(28px, 4vw, 60px) clamp(30px, 3.6vw, 52px); }
.fx-page-head p { max-width: 760px; margin-top: 16px; white-space: pre-line; }
.fx-after-head { padding-top: 0; }

/* room board: the photo holds still while the list scrolls over it */
.fx-board { position: relative; padding: clamp(24px, 4.2vw, 60px) 0; background: #2b2623; }
.fx-board-photo { position: absolute; inset: 0; }
.fx-board-photo img { position: sticky; top: 0; width: 100%; height: 100vh; max-height: 100%; object-fit: cover; }
.fx-board-photo::after { content: ""; position: absolute; inset: 0; background: rgba(17,17,17,.5); }
.fx-board .fx-shell { position: relative; }
.fx-board .fx-shell[data-panel="true"] { display: grid; grid-template-columns: 330px minmax(0, 1fr); gap: 24px; align-items: start; }
.fx-panel { display: grid; gap: 18px; padding: 26px; border-radius: 5px; background: var(--t-bg); color: var(--t-text); }
.fx-panel small { color: var(--t-muted); font-size: 14px; line-height: 1.5; }
.fx .fx-panel .fx-link { justify-self: start; min-height: 32px; }
.fx-empty { justify-items: start; padding: clamp(28px, 4vw, 56px); }
aside.fx-panel { position: sticky; top: 20px; }
.fx-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
[data-panel="false"] .fx-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.fx-card { display: flex; flex-direction: column; overflow: hidden; border-radius: 5px; background: var(--t-bg); color: var(--t-text); }
.fx .fx-card .fx-photo { flex: none; border-radius: 0; aspect-ratio: 3 / 2; }
.fx-card-body { display: flex; flex: 1; flex-direction: column; gap: 12px; padding: 20px; }
.fx-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.fx-card-head .fx-people { padding: 4px 11px; border-radius: 5px; background: var(--fx-clay); color: var(--fx-on-tint); font-size: 15px; }
.fx-card-body > p { color: var(--t-muted); font-size: 16px; }
.fx-card-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-top: auto; padding-top: 8px; }
.fx-card-foot strong { font-weight: 500; }

/* room page */
.fx-item { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding-block: clamp(12px, 1.6vw, 24px) clamp(32px, 4vw, 56px); }
.fx-item > .fx-link { justify-self: start; }
.fx-item-meta { display: flex; flex-wrap: wrap; gap: 6px 20px; }
.fx-item .fx-strip { margin-top: 14px; }
.fx-anchors { position: sticky; top: 0; z-index: 10; background: var(--t-accent); color: var(--t-accent-text, #111); }
.fx-anchors .fx-shell { display: flex; gap: clamp(20px, 3vw, 44px); overflow-x: auto; scrollbar-width: none; }
.fx .fx-anchors button { flex: none; min-height: 58px; padding: 0; border: 0; background: none; color: inherit; font-size: 17px; cursor: pointer; }
.fx .fx-anchors button:hover { text-decoration: underline; text-underline-offset: 6px; }
.fx [id^="fx-"] { scroll-margin-top: 58px; }
.fx-key { padding: clamp(24px, 3vw, 42px); border-radius: 5px; background: var(--fx-clay-soft); color: var(--fx-on-tint); }
/* the app sets one font on every table heading with !important, so this has to answer in kind */
.fx .fx-table thead th { font-family: inherit !important; font-weight: 500 !important; }
.fx-table { width: 100%; border-collapse: collapse; text-align: left; }
.fx-table caption { margin-bottom: clamp(20px, 2.4vw, 34px); text-align: left; }
.fx .fx-table :is(th, td) { width: 50%; font-family: inherit; padding: 16px 20px; border-bottom: 1px solid var(--fx-line); font-weight: 400; vertical-align: top; overflow-wrap: anywhere; }
.fx .fx-table thead th { border: 0; background: var(--fx-mustard); color: var(--fx-on-tint); }

/* people, gallery, forms, jobs */
.fx-founders { display: grid; gap: clamp(36px, 4.4vw, 64px); }
.fx-founders article { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(20px, 4vw, 60px); align-items: center; }
.fx .fx-founders .fx-photo { aspect-ratio: 1; }
.fx-founders p { margin-top: 10px; }
.fx .fx-team .fx-photo { aspect-ratio: 1; }
.fx-gallery { columns: 3; column-gap: 20px; padding-bottom: 24px; }
.fx-gallery > * { margin-bottom: 20px; break-inside: avoid; }
.fx-form { max-width: 820px; padding-bottom: clamp(24px, 3vw, 44px); }
.fx-form > :is(h2, p) { margin-bottom: 22px; }
.fx-item > .fx-form { margin: 16px 0 0; }
.fx-job { margin-top: 16px; }
.fx-job aside > h2, .fx-form aside > h2 { margin-bottom: 20px; }
.fx-jobs { display: grid; gap: 44px; padding-bottom: 24px; }
.fx .fx-jobs button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 22px 0; border: 0; border-bottom: 1px solid var(--fx-line); background: none; color: inherit; text-align: left; cursor: pointer; }
.fx-jobs :is(strong, small) { display: block; }
.fx-jobs small { margin-top: 4px; color: var(--t-muted); font-size: 16px; }

/* footer */
.fx-footer { margin-top: clamp(24px, 3vw, 44px); padding: clamp(44px, 5vw, 72px) 0 36px; background: color-mix(in srgb, var(--t-text) 8%, var(--t-bg)); }
.fx-footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 36px clamp(24px, 3vw, 44px); }
.fx-footer-grid > div { display: grid; align-content: start; justify-items: start; }
.fx .fx-footer h2 { margin-bottom: 12px; font-size: 25px; }
.fx .fx-footer-grid :is(button, a, p) { padding: 5px 0; border: 0; background: none; color: inherit; font-size: 16px; text-align: left; overflow-wrap: anywhere; }
.fx-footer-grid button { cursor: pointer; }
.fx .fx-footer-grid :is(button, a):hover { text-decoration: underline; text-underline-offset: 4px; }
.fx-footer-end { display: grid; justify-items: center; gap: 14px; margin-top: clamp(44px, 5vw, 72px); text-align: center; }
.fx-footer-end strong { font-family: var(--fx-serif); font-size: clamp(34px, 3.6vw, 50px); font-weight: 300; line-height: 1.2; }
.fx-footer-end img { width: auto; max-height: 56px; object-fit: contain; }
.fx-footer-end small { color: var(--t-muted); font-size: 15px; }
.fx-social { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.fx-social > * { display: grid; place-items: center; width: 44px; height: 44px; }

@media (prefers-reduced-motion: no-preference) {
  .fx-hero > img { animation: fxSettle 1.6s cubic-bezier(.22,1,.36,1); }
  .fx-hero h1 span { animation: fxRise .8s cubic-bezier(.22,1,.36,1) calc(.15s + var(--fx-i) * .07s) backwards; }
  .fx-hero .fx-shell > * + *, .fx-enter { animation: fxRise .8s ease-out .15s backwards; }
  .fx-hero .fx-shell > * + * { animation-delay: .7s; }
  .fx-page-head + .fx-enter { animation-delay: .3s; }
}
@media (prefers-reduced-motion: no-preference) {
  .fx-match-room { animation: fxRise .4s ease-out; }
}
/* only where the browser can tie motion to scrolling; elsewhere the text and photo are simply there */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .fx-fill span { animation: fxInk linear both; animation-timeline: --fx-fill; animation-range: cover calc(14% + 30% * var(--fx-w)) cover calc(22% + 30% * var(--fx-w)); }
    .fx-hero > img { animation: fxSettle 1.6s cubic-bezier(.22,1,.36,1), fxDrift linear both; animation-timeline: auto, view(); animation-range: normal, exit; }
    .fx-pile .fx-photo > img { animation: fxZoom linear both; animation-timeline: view(); animation-range: entry; }
  }
}
@keyframes fxInk { from { opacity: .22; } }
@keyframes fxDrift { to { translate: 0 14%; } }
@keyframes fxZoom { from { scale: 1.18; } }
@keyframes fxRise { from { opacity: 0; transform: translateY(20px); } }
@keyframes fxSettle { from { scale: 1.07; } }

/* two rooms, or four people, fill the row instead of leaving a gap */
@media (min-width: 861px) {
  .fx-grid:has(> :nth-child(2):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fx-team:has(> :nth-child(4):last-child) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 1100px) {
  .fx-header nav { display: none; }
  .fx .fx-burger { display: grid; }
  .fx-header .fx-shell { min-height: 84px; gap: 10px; }
  .fx-board .fx-shell[data-panel="true"] { grid-template-columns: 290px minmax(0, 1fr); }
  .fx-cards, [data-panel="false"] .fx-cards { grid-template-columns: minmax(0, 1fr); }
  .fx-benefits > * { width: calc(33.33% - 20px); }
}
@media (max-width: 860px) {
  .fx-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fx-split, .fx-location, .fx-board .fx-shell[data-panel="true"] { grid-template-columns: minmax(0, 1fr); }
  .fx-intro-foot, .fx-match, .fx-picker { grid-template-columns: minmax(0, 1fr); }
  .fx-match .fx-stack, .fx-picker .fx-stack { order: -1; }
  .fx .fx-picker .fx-stack { aspect-ratio: 4 / 3; }
  .fx .fx-match .fx-stack { min-height: 0; aspect-ratio: 4 / 3; }
  .fx-gallery { columns: 2; column-gap: 12px; }
  .fx-gallery > * { margin-bottom: 12px; }
  aside.fx-panel { position: static; }
  .fx-board .fx-shell { width: calc(100% - 32px); }
  /* the clay cards slide sideways */
  .fx-band { display: flex; gap: 16px; margin-inline: calc(-1 * var(--fx-gutter)); padding-inline: var(--fx-gutter); scroll-padding-inline: var(--fx-gutter); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .fx-band::-webkit-scrollbar { display: none; }
  .fx-band > * { flex: 0 0 min(78%, 340px); scroll-snap-align: start; }
}
@media (max-width: 640px) {
  .fx-grid { grid-template-columns: minmax(0, 1fr); }
  .fx .fx-header-enquire { display: none; }
  .fx .fx-header .fx-btn { min-height: 46px; padding: 10px 16px; font-size: 16px; }
  .fx .fx-brand { font-size: 26px; }
  .fx-hero { min-height: 620px; }
  .fx-sentence { gap: 12px 10px; padding: 20px 16px; }
  .fx .fx-sentence .fx-btn { width: 100%; margin: 6px 0 0; }
  .fx-figures { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .fx-figures li > span { font-size: 14px; }
  .fx-pile article { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; min-height: 470px; top: calc(16px + var(--fx-i) * 12px); }
  .fx-filters { margin-inline: calc(-1 * var(--fx-gutter)); padding-inline: var(--fx-gutter); max-width: 100vw; }
  .fx-benefits { gap: 34px 16px; }
  .fx-benefits > * { width: calc(50% - 8px); }
  .fx-quote figure { padding-inline: 22px; }
  .fx-quote { padding-bottom: 92px; }
  .fx .fx-quote .fx-round { top: auto; bottom: 22px; left: 22px; translate: none; }
  .fx .fx-quote .fx-round + .fx-round { right: 22px; }
  .fx-quote-lines { position: absolute; inset: auto 80px 46px; margin: 0; gap: 5px; }
  .fx-quote-lines i { flex: 0 1 26px; }
  .fx .fx-strip .fx-photo { height: auto; width: 84%; }
  .fx-founders article { grid-template-columns: minmax(0, 1fr); }
  .fx .fx-table :is(th, td) { padding: 13px 12px; }
  .fx-anchors .fx-shell { gap: 16px; justify-content: space-between; }
  .fx .fx-anchors button { font-size: 15px; }
  .fx-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  /* two buttons share one line on phones */
  .fx-actions:has(> :nth-child(2)) { flex-wrap: nowrap; gap: 8px; }
  .fx .fx-actions > .fx-btn:not(:only-child) { flex: 1 1 auto; min-width: 0; padding-inline: 10px; font-size: 16px; }
}
`;
