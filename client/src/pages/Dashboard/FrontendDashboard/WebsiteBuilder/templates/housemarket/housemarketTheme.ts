import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

/** White and charcoal. The photos bring the colour, so the accent only paints buttons and small marks. */
export const HOUSEMARKET_PALETTE = { bg: "#ffffff", text: "#212121", accent: "#212121" };

export const HOUSEMARKET_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600&display=swap');

${WAYFARER_CSS}

.hk {
  --hk-dark: #212121;
  --hk-soft: color-mix(in srgb, var(--t-text) 3.5%, var(--t-bg));
  --hk-chip: color-mix(in srgb, var(--t-text) 8%, var(--t-bg));
  --hk-line: color-mix(in srgb, currentColor 14%, transparent);
  --hk-quiet: color-mix(in srgb, currentColor 68%, transparent);
  --hk-ease: cubic-bezier(.22,1,.36,1);
  --hk-edge: 10px;
  --hk-r: 16px;
  position: relative;
  padding-bottom: var(--hk-edge);
  overflow-x: clip;
  font-family: 'Manrope', 'Helvetica Neue', Arial, sans-serif;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.55;
  letter-spacing: -.01em;
}
:where(.hk) :where(h1, h2, h3, h4, p) { margin: 0; }
.hk :is(h1, h2, h3, h4), .hk .tp-display, .hk :is(.hk-h1, .hk-h2, .hk-h3) { font-family: inherit; font-weight: 500; letter-spacing: -.035em; overflow-wrap: break-word; }
.hk .hk-h1 { font-size: clamp(36px, 4.3vw, 64px); line-height: 1.1; text-wrap: balance; }
.hk .hk-h2 { font-size: clamp(29px, 3.2vw, 46px); line-height: 1.2; text-wrap: balance; }
.hk .hk-h3 { font-size: clamp(20px, 1.7vw, 24px); line-height: 1.28; letter-spacing: -.025em; }
.hk label { font-family: inherit; font-weight: inherit; }
.hk :focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.hk-shell { width: min(100% - clamp(40px, 7vw, 100px), 1318px); margin-inline: auto; }
.hk-section { padding: clamp(64px, 8.4vw, 132px) 0; }
.hk-section.hk-tight { padding-top: 0; }
.hk-soft { margin-inline: var(--hk-edge); border-radius: var(--hk-r); background: var(--hk-soft); overflow: clip; }
.hk-soft > .hk-shell { width: min(100% - clamp(28px, 7vw, 82px), 1318px); }
.hk-soft + .hk-soft { margin-top: var(--hk-edge); }
.hk-head { max-width: 660px; margin-bottom: clamp(28px, 3vw, 44px); }
.hk-head > p, .hk-between > p { color: var(--hk-quiet); }
.hk-head > * + p { margin-top: 14px; white-space: pre-line; }
.hk-head > .hk-btn { margin-top: 26px; }
.hk-head[data-center="true"] { margin-inline: auto; text-align: center; }
.hk-between { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px 60px; margin-bottom: clamp(28px, 3vw, 44px); }
.hk-between > .hk-head { max-width: 640px; margin: 0; }
.hk-between > p { flex: 0 1 440px; }
.hk-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.hk-list { display: grid; gap: 10px; margin: 18px 0 0; padding: 0; list-style: none; }
.hk-list:empty { display: none; }
.hk-list li { display: flex; gap: 12px; }
.hk-list li::before { content: ""; flex: none; width: 7px; height: 7px; margin-top: .62em; border-radius: 50%; background: var(--t-accent-fg, currentColor); }

/* buttons */
.hk .hk-btn { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 10px; max-width: 100%; min-height: 48px; padding: 11px 26px; border: 1px solid var(--t-accent); border-radius: 99px; background: var(--t-accent); color: var(--t-accent-text, #fff); font-size: 16px; font-weight: 500; line-height: 1.25; letter-spacing: -.02em; cursor: pointer; transition: transform .3s var(--hk-ease), background .2s ease, color .2s ease, border-color .2s ease; }
.hk .hk-btn:hover { transform: scale(.95); }
.hk .hk-btn-white { background: #fff; border-color: #fff; color: #212121; }
.hk .hk-btn-line { background: transparent; border-color: currentColor; color: inherit; }
.hk .hk-btn-line:hover { background: #fff; border-color: #fff; color: #212121; }
.hk .hk-link { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 16px; cursor: pointer; }
.hk-link svg { transition: transform .3s var(--hk-ease); }
.hk-link:hover svg { transform: translateX(5px); }
.hk-back svg { rotate: 180deg; }
.hk .hk-round { display: grid; flex: none; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid var(--hk-line); border-radius: 50%; background: transparent; color: inherit; transition: background .2s ease, color .2s ease, border-color .2s ease, opacity .2s ease; }
.hk button.hk-round { cursor: pointer; }
.hk :is(button.hk-round:hover:not(:disabled), button:not(.hk-big):hover > .hk-round, summary:hover > .hk-round, details[open] > summary > .hk-round) { background: var(--t-accent); border-color: var(--t-accent); color: var(--t-accent-text, #fff); }
.hk .hk-round:disabled { opacity: .35; cursor: default; }

/* the line that fills while the next photo, room or review is on its way */
.hk-dots { display: flex; gap: 2px; }
.hk .hk-dots button { position: relative; flex: 1; min-width: 28px; height: 28px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.hk-dots button::before, .hk-dots i { content: ""; position: absolute; top: 12px; right: 3px; left: 3px; height: 4px; border-radius: 4px; background: var(--hk-line); }
.hk-dots i { transform-origin: left; background: currentColor; transform: scaleX(0); }
.hk-dots button[aria-pressed="true"] i { transform: none; }

/* photos */
.hk .tp-ph { background: var(--hk-chip); color: var(--t-text); font-family: inherit; font-weight: 500; }
.hk-stack { position: absolute; inset: 0; overflow: hidden; border-radius: var(--hk-r); background: var(--hk-chip); }
.hk-stack > div { position: absolute; inset: 0; opacity: 0; transition: opacity .9s ease; }
.hk-stack > div[data-on="true"] { opacity: 1; }
.hk-stack :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; }

/* shared primitives, re-skinned */
.hk .tp-card { border: 0; border-radius: var(--hk-r); background: var(--t-raised); box-shadow: none; }
.hk .tp-btn { min-height: 48px; border-radius: 99px; font-size: 16px; font-weight: 500; letter-spacing: -.02em; }
.hk .tp-btn:hover { box-shadow: none; }
.hk .tp-btn-sm { min-height: 44px; }
.hk :is(.tp-chip, .tp-tab) { border-radius: 99px; }
.hk .tp-soft { border-radius: 14px; }
.hk .tp-eyebrow { font-size: 15px; font-weight: 500; letter-spacing: -.01em; text-transform: none; color: var(--t-muted); }
.hk .tp-h3 { font-size: clamp(22px, 2vw, 28px); }
.hk .tp-label { font-size: 15px; font-weight: 500; }
.hk .tp-input { min-height: 50px; padding: 11px 18px; border: 1px solid color-mix(in srgb, var(--t-text) 16%, var(--t-bg)); border-radius: 25px; background: var(--t-bg); color: var(--t-text); font: inherit; font-size: 16px; }
.hk .tp-input:focus { border-color: var(--t-text); }
.hk textarea.tp-input { min-height: 120px; border-radius: 18px; }

/* header and phone menu */
.hk-header { display: flex; align-items: center; gap: 14px; min-height: 86px; padding: 12px max(calc(clamp(40px, 7vw, 100px) / 2), calc(50vw - 659px)); }
.hk .hk-brand { display: flex; align-items: center; gap: 9px; min-width: 0; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 20px; font-weight: 500; letter-spacing: -.035em; text-align: left; cursor: pointer; }
.hk-brand svg { flex: none; }
.hk-brand span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hk-brand img { width: auto; max-width: 190px; max-height: 46px; object-fit: contain; }
.hk-header nav { display: flex; gap: clamp(14px, 1.9vw, 28px); margin: 0 auto 0 clamp(8px, 1.6vw, 26px); }
.hk .hk-header nav button { position: relative; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 16px; white-space: nowrap; cursor: pointer; }
.hk-header nav button::after { content: ""; position: absolute; right: 0; bottom: 9px; left: 0; height: 1.5px; background: currentColor; transform: scaleX(0); transform-origin: right; transition: transform .35s var(--hk-ease); }
.hk-header nav button:is(:hover, [aria-current="page"])::after { transform: none; transform-origin: left; }
.hk-header > .hk-btn { margin-left: auto; }
.hk .hk-burger { display: none; flex: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.hk-drawer { position: fixed; inset: 0 auto 0 0; width: min(350px, 88vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: var(--hk-edge); border: 0; overflow: visible; background: none; color: #fff; transform: translateX(-100%); transition: transform .4s var(--hk-ease), overlay .4s allow-discrete, display .4s allow-discrete; }
.hk-drawer[open] { transform: none; }
.hk-drawer::backdrop { background: rgba(20,20,20,.55); }
@starting-style { .hk-drawer[open] { transform: translateX(-100%); } }
html:has(.hk-drawer[open]) { overflow: hidden; }
.hk-drawer > div { display: flex; flex-direction: column; height: 100%; padding: 14px 20px 20px; border-radius: var(--hk-r); background: var(--hk-dark); overflow-y: auto; overscroll-behavior: contain; }
.hk-drawer > div > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.hk .hk-drawer .hk-burger { display: grid; margin: 0 -10px 0 0; }
.hk-drawer nav { display: grid; margin: 20px 0 32px; }
.hk .hk-drawer nav button { padding: 15px 0; border: 0; border-bottom: 1px solid rgba(255,255,255,.14); background: none; color: rgba(255,255,255,.76); font-size: 22px; letter-spacing: -.03em; text-align: left; cursor: pointer; }
.hk .hk-drawer nav button[aria-current="page"] { color: #fff; }
.hk .hk-drawer .hk-btn { width: 100%; margin-top: auto; background: #fff; border-color: #fff; color: #212121; }

/* hero */
.hk-hero { position: relative; margin: 0 var(--hk-edge); }
.hk-hero::before { content: ""; position: absolute; z-index: 1; inset: 0; border-radius: var(--hk-r); background: linear-gradient(180deg, color-mix(in srgb, var(--t-bg) 90%, transparent), color-mix(in srgb, var(--t-bg) 74%, transparent) 30%, transparent 60%); }
.hk-hero > .hk-shell { position: relative; z-index: 2; display: flex; flex-direction: column; width: min(100% - clamp(28px, 7vw, 82px), 1318px); min-height: clamp(620px, calc(100vh - 100px), 880px); padding: clamp(36px, 4.6vw, 70px) 0 clamp(28px, 4vw, 60px); }
.hk-hero-copy { max-width: 660px; }
.hk-hero-copy p { max-width: 520px; margin-top: 16px; font-size: 18px; }
.hk-peek { width: 300px; margin: auto 0 22px auto; padding: 10px 10px 4px; border-radius: 18px; background: color-mix(in srgb, var(--t-bg) 92%, transparent); backdrop-filter: blur(12px); }
.hk .hk-peek > button { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; align-items: center; gap: 12px; width: 100%; padding: 0 8px 0 0; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
.hk-peek > button > span:first-child { height: 74px; overflow: hidden; border-radius: 11px; }
.hk-peek img { width: 100%; height: 100%; object-fit: cover; }
.hk-peek :is(small, strong) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hk-peek small { color: var(--hk-quiet); font-size: 14px; }
.hk-peek strong { font-size: 17px; font-weight: 500; letter-spacing: -.025em; }
.hk-peek > button svg { transition: transform .3s var(--hk-ease); }
.hk-peek > button:hover svg { transform: translateX(4px); }

/* the top of the photo stays in view, because that is where the title needs calm sky */
.hk-hero > .hk-stack img { object-position: 50% 0; }

/* the search pill */
.hk-find { position: relative; z-index: 3; display: flex; align-items: center; align-self: center; width: min(1100px, 100%); min-height: 74px; margin-top: auto; padding: 12px 12px 12px 28px; border-radius: 99px; background: var(--t-bg); color: var(--t-text); box-shadow: 0 20px 50px rgba(0,0,0,.14); }
.hk-peek + .hk-find { margin-top: 0; }
.hk-find-text { position: relative; display: flex; flex: 1.5; align-items: center; gap: 10px; min-width: 0; }
.hk-find svg { flex: none; }
.hk .hk-find input[type="search"] { width: 100%; min-width: 0; height: 48px; padding: 0 10px 0 0; border: 0; background: none; color: inherit; font: inherit; font-size: 16px; outline: none; }
.hk-find-text:focus-within { border-radius: 8px; box-shadow: 0 2px 0 var(--t-text); }
.hk-find input[type="search"]::-webkit-search-cancel-button { filter: grayscale(1); cursor: pointer; }
.hk-find input::placeholder { color: var(--hk-quiet); opacity: 1; }
.hk-field { position: relative; flex: 1; min-width: 0; border-left: 1px solid var(--hk-line); }
.hk-field summary { display: flex; align-items: center; gap: 9px; min-height: 48px; padding: 0 13px; font-size: 16px; list-style: none; cursor: pointer; }
.hk-field summary::-webkit-details-marker { display: none; }
.hk-field summary span { flex: 1; min-width: 0; overflow: hidden; color: var(--hk-quiet); text-overflow: ellipsis; white-space: nowrap; }
.hk-field summary span[data-set="true"] { color: inherit; }
.hk-field summary svg:last-child { transition: rotate .25s ease; }
.hk-field[open] summary svg:last-child { rotate: 180deg; }
.hk-field > div, .hk-suggest { position: absolute; bottom: calc(100% + 22px); left: 0; width: max(100%, 270px); max-height: 330px; margin: 0; padding: 10px; overflow-y: auto; border-radius: var(--hk-r); background: var(--t-bg); box-shadow: 0 20px 60px rgba(0,0,0,.2); }
.hk-field:last-of-type > div { right: 0; left: auto; }
.hk-find ul { list-style: none; }
.hk-field ul { margin: 0; padding: 0; }
.hk .hk-find li button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 8px 14px; border: 0; border-radius: 10px; background: none; color: inherit; font-size: 16px; text-align: left; cursor: pointer; }
.hk .hk-find li button:is(:hover, [aria-pressed="true"]) { background: var(--hk-chip); }
.hk-suggest { left: -16px; width: min(400px, 86vw); }
.hk-suggest li:not(:has(button)) { padding: 12px 14px; color: var(--hk-quiet); }
.hk .hk-suggest li button { justify-content: flex-start; padding: 8px; }
.hk-suggest button > span { flex: none; width: 56px; height: 48px; overflow: hidden; border-radius: 9px; }
.hk-suggest img { width: 100%; height: 100%; object-fit: cover; }
.hk-suggest strong { min-width: 0; font-weight: 500; }
.hk-suggest small { margin-left: auto; padding-right: 6px; color: var(--hk-quiet); font-size: 14px; white-space: nowrap; }
.hk-range { display: grid; gap: 14px; padding: 12px 10px 8px; }
.hk-range strong { font-size: 18px; font-weight: 500; }
.hk-range > span { display: flex; justify-content: space-between; color: var(--hk-quiet); font-size: 14px; }
.hk-range small { font-size: 14px; }
.hk .hk-range input { width: 100%; height: 28px; margin: 0; background: none; appearance: none; cursor: pointer; }
.hk .hk-range input:focus-visible { border-radius: 99px; outline-offset: 2px; }
.hk-range input::-webkit-slider-runnable-track { height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--t-accent-fg, var(--t-text)) var(--hk-at), var(--hk-chip) 0); }
.hk-range input::-moz-range-track { height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--t-accent-fg, var(--t-text)) var(--hk-at), var(--hk-chip) 0); }
.hk-range input::-webkit-slider-thumb { width: 26px; height: 26px; margin-top: -10px; border: 6px solid var(--t-accent-fg, var(--t-text)); border-radius: 50%; background: var(--t-bg); appearance: none; }
.hk-range input::-moz-range-thumb { width: 14px; height: 14px; border: 6px solid var(--t-accent-fg, var(--t-text)); border-radius: 50%; background: var(--t-bg); }
.hk-find > .hk-btn { min-width: 158px; margin-left: 12px; }

/* fact card */
.hk-facts { display: flex; flex-wrap: wrap; margin: 0; padding: 8px 4px; border-radius: 14px; background: var(--t-bg); color: var(--t-text); font-size: 15px; line-height: 1.3; list-style: none; }
.hk-facts li { display: flex; align-items: center; gap: 8px; padding: 7px 14px; }
.hk-facts li + li { border-left: 1px solid var(--hk-line); }
.hk-facts strong { font-weight: 600; }
.hk-facts svg { flex: none; width: 18px; height: 18px; }
.hk-facts[data-short="true"] { flex-wrap: nowrap; max-width: 100%; padding: 2px; border-radius: 99px; }
.hk-facts[data-short="true"] li { flex: none; padding: 8px 12px; white-space: nowrap; }
.hk-facts[data-short="true"] li:last-child:not(:first-child) { flex: 0 1 auto; min-width: 0; overflow: hidden; }

/* steps */
.hk-steps { display: grid; grid-template-columns: minmax(0, 41fr) minmax(0, 55fr); gap: clamp(28px, 3.6vw, 48px); }
.hk-steps-photo { position: relative; min-height: 480px; }
.hk .hk-steps > div > button:not(.hk-btn) { position: relative; display: grid; grid-template-columns: 44px minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 20px 18px; width: 100%; padding: clamp(22px, 2.3vw, 32px) 0 clamp(30px, 3.6vw, 52px); border: 0; border-top: 1px solid var(--hk-line); background: none; color: inherit; font-size: 16px; text-align: left; cursor: pointer; }
.hk-steps button > i { position: absolute; top: -2px; left: 0; width: 100%; height: 3px; border-radius: 3px; background: var(--t-accent-fg, currentColor); transform: scaleX(0); transform-origin: left; }
.hk-steps button[aria-pressed="true"] > i { transform: none; }
.hk-steps small { grid-column: 1 / -1; color: var(--hk-quiet); font-size: 16px; }
.hk-steps button > span:last-child { color: var(--hk-quiet); }
.hk-disc { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--hk-chip); transition: background .3s ease, color .3s ease; }
.hk-steps button[aria-pressed="true"] .hk-disc { background: var(--t-accent); color: var(--t-accent-text, #fff); }
.hk-steps strong { padding-top: 6px; }

/* wide photo panels */
.hk-panel { position: relative; display: flex; margin: 0 var(--hk-edge); border-radius: var(--hk-r); background: var(--hk-dark); color: #fff; overflow: clip; }
.hk-panel > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hk-panel::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(20,20,20,.86), rgba(20,20,20,.52) 42%, rgba(20,20,20,.08)); }
.hk-panel > .hk-shell { position: relative; z-index: 1; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px 60px; width: min(100% - clamp(28px, 7vw, 82px), 1318px); padding: clamp(28px, 4.2vw, 62px) 0; }
.hk-story { min-height: clamp(520px, 52vw, 800px); }
.hk-story .hk-h2 { max-width: 620px; }
.hk-story .hk-shell > div { flex: 0 1 460px; }
.hk-story .hk-btn { margin-top: 24px; }
.hk-story p { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 5; }
.hk-banner { min-height: clamp(380px, 33vw, 480px); }
.hk-banner::after { background: linear-gradient(90deg, rgba(20,20,20,.84), rgba(20,20,20,.5) 60%, rgba(20,20,20,.3)); }
.hk-banner > .hk-shell { align-items: center; }
.hk-banner .hk-shell > div:first-child { max-width: 620px; }
.hk-banner p { margin-top: 12px; }
.hk-banner .hk-actions { flex: none; }

/* rooms */
.hk-bigs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(460px, 100%), 1fr)); gap: 24px; }
.hk .hk-big { position: relative; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 40px; height: clamp(480px, 46vw, 660px); padding: clamp(20px, 2.8vw, 40px); overflow: hidden; border: 0; border-radius: var(--hk-r); background: var(--hk-dark); color: #fff; font-size: 16px; text-align: left; cursor: pointer; }
.hk-big > :is(img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale 1s var(--hk-ease); }
.hk-big::after { content: ""; position: absolute; inset: 0 0 auto; height: 62%; background: linear-gradient(180deg, rgba(20,20,20,.82), rgba(20,20,20,.56) 42%, transparent); }
.hk-big:is(:hover, :focus-visible) > img { scale: 1.05; }
.hk-big > :is(.hk-big-top, .hk-facts, .hk-round) { position: relative; z-index: 1; }
.hk-big-top { display: grid; gap: 10px; max-width: min(460px, calc(100% - 60px)); }
.hk-big-top > span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.hk .hk-big > .hk-round { position: absolute; top: clamp(20px, 2.8vw, 40px); right: clamp(20px, 2.8vw, 40px); border: 0; background: #fff; color: #212121; rotate: -45deg; transition: rotate .4s var(--hk-ease); }
.hk .hk-big:hover > .hk-round { background: #fff; color: #212121; rotate: 0deg; }
.hk-big .hk-facts { max-width: 100%; transition: translate .5s var(--hk-ease); }
.hk-big:is(:hover, :focus-visible) .hk-facts { translate: 0 -8px; }
.hk .hk-big:focus-visible { outline-color: var(--t-text); }
.hk-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 26px; }
.hk .hk-tabs button { min-height: 44px; padding: 8px 20px; border: 1px solid var(--hk-line); border-radius: 99px; background: transparent; color: inherit; font-size: 16px; cursor: pointer; transition: background .2s ease, color .2s ease; }
.hk .hk-tabs button:hover { background: var(--hk-chip); }
.hk .hk-tabs button[aria-pressed="true"] { background: var(--t-accent); border-color: var(--t-accent); color: var(--t-accent-text, #fff); }
.hk-track { display: flex; gap: 24px; margin-right: calc((100% - 100vw) / 2); padding-right: calc((100vw - 100%) / 2); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.hk-track::-webkit-scrollbar { display: none; }
.hk-track > * { flex: none; width: min(534px, 78vw); scroll-snap-align: start; }
.hk-track-end { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 34px; padding-top: 30px; border-top: 1px solid var(--hk-line); }
.hk-track-end > .hk-round:first-child svg { rotate: 180deg; }
.hk-card { display: flex; flex-direction: column; align-items: flex-start; }
.hk .hk-card > button { position: relative; display: flex; align-items: flex-end; width: 100%; height: clamp(230px, 23vw, 320px); padding: 18px; overflow: hidden; border: 0; border-radius: var(--hk-r); background: var(--hk-chip); text-align: left; cursor: pointer; }
.hk-card > button > :is(img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale .9s var(--hk-ease); }
.hk-card > button:hover > img { scale: 1.05; }
.hk-card .hk-facts { position: relative; }
.hk-card > button > b { position: absolute; top: 18px; left: 18px; padding: 6px 14px; border-radius: 99px; background: var(--hk-dark); color: #fff; font-size: 14px; font-weight: 500; }
.hk-card > h3 { margin: 22px 0 8px; }
.hk-card > p { max-width: 460px; color: var(--hk-quiet); font-size: 16px; }
.hk-card > div { display: flex; align-items: center; gap: 22px; margin-top: auto; padding-top: 18px; }
.hk-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(460px, 100%), 1fr)); gap: clamp(40px, 4.4vw, 62px) 24px; }
.hk-cards .hk-card > button { height: clamp(250px, 27vw, 384px); }
.hk-found { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; margin-bottom: 26px; padding-bottom: 14px; border-bottom: 1px solid var(--hk-line); }
.hk .hk-found .hk-link { text-decoration: underline; text-underline-offset: 5px; }
#hk-results { scroll-margin-top: 0; padding-bottom: clamp(40px, 5vw, 70px); }

/* what is included */
.hk-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.hk-chips li { display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 12px 18px; border-radius: 12px; background: var(--hk-soft); line-height: 1.3; transition: background .25s ease, color .25s ease, translate .3s var(--hk-ease); }
.hk-chips li:hover { background: var(--hk-dark); color: #fff; translate: 0 -3px; }
.hk-chips svg { flex: none; width: 22px; height: 22px; }
.hk-chips span { min-width: 0; overflow-wrap: anywhere; }

/* photo grids */
.hk-mosaic { display: grid; grid-template-columns: 1fr 1fr 2fr; grid-template-rows: repeat(2, clamp(150px, 20vw, 290px)); gap: 20px; }
.hk :is(.hk-mosaic, .hk-gallery) button { padding: 0; overflow: hidden; border: 0; border-radius: var(--hk-r); background: var(--hk-chip); cursor: zoom-in; }
.hk :is(.hk-mosaic, .hk-gallery) :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; transition: scale .9s var(--hk-ease); }
.hk :is(.hk-mosaic, .hk-gallery) button:hover img { scale: 1.06; }
.hk-mosaic[data-count="5"] button:nth-child(3) { grid-area: 1 / 3 / 3 / 4; }
.hk-mosaic:not([data-count="5"]) { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); grid-template-rows: none; grid-auto-rows: clamp(220px, 27vw, 380px); }
.hk-gallery { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: clamp(150px, 20vw, 290px); grid-auto-flow: dense; gap: 20px; }
.hk-gallery button:nth-child(5n + 3) { grid-column: span 2; grid-row: span 2; }

/* reviews */
.hk-reviews .hk-shell { text-align: center; }
.hk-rating { display: grid; justify-items: center; gap: 12px; margin: 0 0 clamp(32px, 4vw, 56px); }
.hk-rating strong { font-size: clamp(96px, 11vw, 164px); font-weight: 500; letter-spacing: -.07em; line-height: .95; font-variant-numeric: tabular-nums; }
.hk-rating span { color: var(--hk-quiet); }
.hk-review { max-width: 980px; margin: 0 auto; padding: clamp(24px, 3.4vw, 48px); border-radius: var(--hk-r); background: var(--hk-soft); text-align: left; }
.hk-review figure { display: grid; grid-template-columns: minmax(0, 250px) minmax(0, 1fr); align-items: start; gap: 24px 36px; min-height: 180px; margin: 0; }
.hk-review figcaption { display: flex; align-items: center; gap: 16px; }
.hk-review :is(img, figcaption > i) { display: grid; flex: none; place-items: center; width: 64px; height: 64px; border-radius: 50%; object-fit: cover; background: var(--t-accent); color: var(--t-accent-text, #fff); font-size: 24px; font-style: normal; }
.hk-review :is(strong, small) { display: block; }
.hk-review strong { font-size: 19px; font-weight: 500; letter-spacing: -.025em; line-height: 1.3; }
.hk-review small { color: var(--hk-quiet); font-size: 15px; }
.hk-review blockquote { margin: 0; font-size: clamp(19px, 1.75vw, 24px); letter-spacing: -.025em; line-height: 1.45; }
.hk-review .hk-dots { max-width: 250px; margin-top: 20px; }
.hk-reviews .hk-shell > .hk-btn { margin-top: 32px; }

/* other services */
.hk-also { display: grid; grid-template-columns: minmax(0, 68fr) minmax(0, 29fr); gap: clamp(24px, 3vw, 40px); align-items: center; }
.hk .hk-also-photo { position: relative; display: flex; align-items: flex-end; height: clamp(360px, 34vw, 480px); padding: clamp(16px, 2.3vw, 32px); border: 0; background: none; color: inherit; font-size: 16px; text-align: left; cursor: pointer; }
.hk-also-photo > span { position: relative; display: grid; gap: 8px; width: min(440px, 100%); padding: 24px; border-radius: 14px; background: var(--t-bg); }
.hk-also-photo > span > span { color: var(--hk-quiet); }
.hk-also ul { margin: 0; padding: 0; list-style: none; }
.hk-also li + li { border-top: 1px solid var(--hk-line); }
.hk .hk-also li button { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 16px; width: 100%; padding: 24px 0; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; transition: padding .35s var(--hk-ease); }
.hk .hk-also li button[data-on="true"] { padding-left: 16px; box-shadow: inset 3px 0 var(--t-accent-fg, currentColor); }
.hk-also li small { grid-row: 2; color: var(--hk-quiet); font-size: 15px; }
.hk-also li svg { grid-area: 1 / 2 / 3; }

/* questions */
.hk-faq { display: grid; grid-template-columns: minmax(0, 32fr) minmax(0, 62fr); justify-content: space-between; gap: 10px clamp(28px, 6vw, 90px); align-items: start; }
.hk-faq details { border-top: 1px solid var(--hk-line); interpolate-size: allow-keywords; }
.hk-faq details:last-child { border-bottom: 1px solid var(--hk-line); }
.hk-faq summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 22px 0; font-size: clamp(18px, 1.7vw, 23px); letter-spacing: -.025em; line-height: 1.35; list-style: none; cursor: pointer; }
.hk-faq summary::-webkit-details-marker { display: none; }
.hk-faq summary svg { transition: rotate .3s ease; }
.hk-faq details[open] summary svg { rotate: 180deg; }
.hk-faq details p { max-width: 680px; padding: 0 60px 26px 0; color: var(--hk-quiet); white-space: pre-line; }
.hk-faq details::details-content { height: 0; overflow: clip; transition: height .35s ease, content-visibility .35s allow-discrete; }
.hk-faq details[open]::details-content { height: auto; }

/* find us */
.hk-visit { position: relative; display: flex; align-items: flex-end; min-height: clamp(480px, 44vw, 640px); padding: clamp(14px, 2.3vw, 32px); border-radius: var(--hk-r); overflow: hidden; background: var(--hk-chip); }
.hk-visit > :is(iframe, img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; object-fit: cover; }
.hk-visit > dl { position: relative; display: grid; width: min(430px, 100%); margin: 0; padding: 8px 26px; border-radius: 14px; background: var(--t-bg); box-shadow: 0 20px 50px rgba(0,0,0,.16); }
.hk-visit dl > div { padding: 18px 0; }
.hk-visit dl > div + div { border-top: 1px solid var(--hk-line); }
.hk-visit dt { display: flex; align-items: center; gap: 10px; color: var(--hk-quiet); font-size: 15px; }
.hk-visit dd { display: grid; gap: 4px; margin: 6px 0 0 30px; overflow-wrap: anywhere; }
.hk-visit a:hover { text-decoration: underline; text-underline-offset: 5px; }
.hk-visit-plain > .hk-soft { background: none; }

/* inner pages */
.hk-page-head { padding-top: clamp(28px, 4vw, 60px); }
.hk-page-head > .hk-head { max-width: 760px; }
.hk-page-head:has(.hk-gallery) { padding-bottom: clamp(64px, 8vw, 120px); }
.hk-hero-page::before { background: linear-gradient(180deg, rgba(20,20,20,.72), rgba(20,20,20,.46) 55%, rgba(20,20,20,.5)); }
.hk-hero-page > .hk-shell { min-height: clamp(460px, 44vw, 640px); color: #fff; }
.hk-hero-page .hk-between { align-items: flex-start; margin: 0 0 40px; }
.hk-hero-page .hk-h1 { max-width: 660px; }
.hk-hero-page .hk-between > p { flex: 0 1 430px; padding-top: 12px; color: #fff; }
.hk-item { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(32px, 4vw, 60px); align-items: start; padding-block: clamp(20px, 3vw, 44px) clamp(64px, 8vw, 120px); }
.hk-item > div:first-child { position: sticky; top: 24px; }
.hk-item > div:first-child > p { color: var(--hk-quiet); white-space: pre-line; }
.hk-item > div > .hk-h1 { margin: 10px 0 14px; }
.hk .hk-item .hk-price { margin-bottom: 18px; color: var(--t-text); font-size: clamp(22px, 2vw, 28px); letter-spacing: -.03em; }
.hk-item > div:first-child > section { margin-top: 34px; padding-top: 30px; border-top: 1px solid var(--hk-line); }
.hk-item section > .hk-h3 { margin-bottom: 18px; }
.hk-item .hk-chips { grid-template-columns: repeat(auto-fill, minmax(min(190px, 100%), 1fr)); }
.hk-item-photos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.hk .hk-item-photos > * { position: relative; display: flex; align-items: flex-end; height: clamp(150px, 15vw, 220px); padding: 0; overflow: hidden; border: 0; border-radius: var(--hk-r); background: var(--hk-chip); text-align: left; cursor: zoom-in; }
.hk .hk-item-photos > :first-child { grid-column: 1 / -1; height: clamp(340px, 42vw, 600px); padding: clamp(14px, 2vw, 28px); }
.hk-item-photos[data-count="2"] > :last-child { grid-column: 1 / -1; }
.hk-item-photos :is(img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale .9s var(--hk-ease); }
.hk-item-photos button:hover img { scale: 1.04; }
.hk-item-photos .hk-facts { position: relative; }
.hk-rows { margin: 0; }
.hk-rows > div { display: flex; justify-content: space-between; gap: 20px; padding: 12px 0; border-bottom: 1px solid var(--hk-line); }
.hk-rows dt { color: var(--hk-quiet); }
.hk-rows dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
.hk-rows + .hk-list, .hk-list + p { margin-top: 20px; }
.hk-form { padding: clamp(20px, 2.6vw, 38px); border-radius: var(--hk-r); background: var(--hk-soft); scroll-margin-top: 20px; }
.hk-item .hk-form { margin-top: 20px; }
.hk-form > h2 + p { margin: -6px 0 22px; color: var(--hk-quiet); }
.hk-form > h2 { margin-bottom: 20px; }
.hk .hk-form .tp-card { padding: 0; background: none; }
.hk .hk-form-page { padding: clamp(28px, 4vw, 60px) 0; }
.hk-form-page > .hk-shell { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(28px, 6vw, 90px); align-items: start; }
.hk-form-page > .hk-shell[data-form="true"] { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); }
.hk-form-page .hk-form { background: var(--t-bg); }
.hk-form-page .tp-input { background: var(--hk-soft); border-color: transparent; }
.hk-form-page .hk-h1 + p { margin-top: 16px; }
.hk-form-page .hk-shell > div > p { max-width: 520px; color: var(--hk-quiet); }
.hk-form-page p + p { margin-top: 10px; }
.hk-reach { max-width: 480px; margin-top: clamp(28px, 5vw, 76px); padding: 8px 26px; border-radius: var(--hk-r); background: var(--t-bg); }
.hk-reach a { display: flex; align-items: center; gap: 16px; padding: 18px 0; overflow-wrap: anywhere; }
.hk-reach a + a { border-top: 1px solid var(--hk-line); }
.hk-reach svg { flex: none; }
.hk-reach span { min-width: 0; }
.hk-reach small { display: block; color: var(--hk-quiet); font-size: 15px; }
.hk-about { display: grid; grid-template-columns: minmax(0, 33fr) minmax(0, 61fr); justify-content: space-between; gap: clamp(28px, 4vw, 60px); padding-block: clamp(24px, 3.4vw, 50px) clamp(64px, 8vw, 120px); }
.hk-about > div:first-child { display: flex; flex-direction: column; justify-content: space-between; gap: 28px; }
.hk-stats { display: grid; gap: 22px; margin: 0; padding: 0; list-style: none; }
.hk-stats strong { display: block; font-size: clamp(44px, 4.4vw, 64px); font-weight: 500; letter-spacing: -.05em; line-height: 1.1; }
.hk-stats li > span { color: var(--hk-quiet); }
.hk-trio { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.hk-trio > div { height: clamp(200px, 25vw, 370px); overflow: hidden; border-radius: var(--hk-r); }
.hk-trio > div:first-child { grid-column: 1 / -1; }
.hk :is(.hk-trio, .hk-values-photo, .hk-founder, .hk-team) :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; }
.hk-values { display: grid; gap: clamp(28px, 4vw, 56px); align-items: center; }
.hk-values[data-photo="true"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.hk-values-photo { align-self: stretch; min-height: 460px; max-height: 760px; overflow: hidden; border-radius: var(--hk-r); }
.hk-values .hk-head { margin-bottom: 18px; }
.hk-values p { color: var(--hk-quiet); white-space: pre-line; }
.hk-values p + p { margin-top: 12px; }
.hk-values ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(230px, 100%), 1fr)); gap: 30px 34px; margin: 34px 0 0; padding: 0; list-style: none; }
.hk-values ul:empty { display: none; }
.hk-values li h3 { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.hk-section:has(.hk-values) + .hk-panel { margin-top: var(--hk-edge); }
.hk-founder { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(24px, 4vw, 60px); align-items: center; }
.hk-founder + .hk-founder { margin-top: 48px; }
.hk-founder > div:first-child { aspect-ratio: 6 / 5; overflow: hidden; border-radius: var(--hk-r); }
.hk-founder small, .hk-founder p { display: block; margin-top: 10px; color: var(--hk-quiet); font-size: 17px; }
.hk-team { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr)); gap: 32px 24px; }
.hk-team figure { margin: 0; }
.hk-team figure > div { aspect-ratio: 1.05; overflow: hidden; border-radius: var(--hk-r); }
.hk-team img { transition: scale .9s var(--hk-ease); }
.hk-team figure:hover img { scale: 1.05; }
.hk-team figcaption { display: grid; gap: 2px; margin-top: 18px; }
.hk-team small { color: var(--hk-quiet); font-size: 16px; }
.hk-job { display: grid; justify-items: start; gap: 20px; max-width: 860px; padding-bottom: clamp(64px, 8vw, 110px); }
.hk-job > * { max-width: 100%; }
.hk-job .hk-form { width: 100%; }
.hk-careers { padding-bottom: clamp(64px, 8vw, 110px); }
.hk-careers section { margin-bottom: 44px; }
.hk-careers section > h2 { margin-bottom: 16px; }
.hk .hk-careers section > button { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 6px 28px; width: 100%; padding: 22px 0; border: 0; border-top: 1px solid var(--hk-line); background: none; color: inherit; font-size: 16px; text-align: left; cursor: pointer; }
.hk-careers section > button small { color: var(--hk-quiet); font-size: 16px; }
.hk-careers-end { padding-block: clamp(40px, 5vw, 76px); }
.hk-careers-end .hk-head { margin-bottom: 0; }

/* footer */
.hk-footer { margin: 0 var(--hk-edge); padding: clamp(36px, 4.6vw, 68px) 0 28px; border-radius: var(--hk-r); background: var(--hk-dark); color: #fff; }
.hk-footer > .hk-shell { width: min(100% - clamp(28px, 7vw, 82px), 1318px); }
.hk-footer-top { display: flex; align-items: center; justify-content: space-between; gap: 24px 40px; padding-bottom: clamp(32px, 4.4vw, 64px); border-bottom: 1px solid rgba(255,255,255,.16); }
.hk-footer-top .hk-h2 { max-width: 560px; }
.hk-footer-grid { display: grid; grid-template-columns: minmax(0, 1.9fr) repeat(auto-fit, minmax(150px, 1fr)); gap: 32px clamp(24px, 3vw, 44px); padding: clamp(32px, 4.4vw, 64px) 0; border-bottom: 1px solid rgba(255,255,255,.16); }
.hk-footer-card { display: flex; flex-direction: column; align-items: flex-start; min-height: 340px; padding: clamp(22px, 2.3vw, 32px); border-radius: 14px; background: #414141; }
.hk-footer-card p { max-width: 380px; margin: 10px 0 22px; }
.hk-footer-brand { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; width: 100%; margin-top: auto; padding-top: 32px; }
.hk-social { display: flex; flex-wrap: wrap; }
.hk-social > * { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; transition: background .2s ease; }
.hk-social a:hover { background: rgba(255,255,255,.16); }
.hk-footer-grid > div:not(.hk-footer-card) > h3 { margin-bottom: 14px; }
.hk .hk-footer-grid > div:not(.hk-footer-card) > :is(button, p) { display: block; padding: 6px 0; border: 0; background: none; color: rgba(255,255,255,.78); font-size: 16px; text-align: left; overflow-wrap: anywhere; }
.hk .hk-footer-grid > div:not(.hk-footer-card) > button { min-height: 36px; cursor: pointer; }
.hk .hk-footer-grid > div:not(.hk-footer-card) > button:hover { color: #fff; text-decoration: underline; text-underline-offset: 5px; }
.hk-footer .hk-shell > small { display: block; padding: 24px 64px 0; color: rgba(255,255,255,.78); font-size: 15px; text-align: center; }

@media (prefers-reduced-motion: no-preference) {
  .hk-dots button[aria-pressed="true"] i { animation: hkFill 6s linear; }
  .hk-steps button[aria-pressed="true"] > i { animation: hkFill 7s linear; }
  .hk :is(.hk-steps, .hk-peek, .hk-review):is(:hover, :focus-within) i { animation-play-state: paused; }
  .hk-hero > .hk-stack img { animation: hkSettle 2.6s var(--hk-ease) backwards; }
  .hk-hero-copy > *, .hk-hero .hk-between > *, .hk-page-head > .hk-head, .hk-about > *, .hk-item > *, .hk-form-page .hk-shell > * { animation: hkUp .9s var(--hk-ease) backwards; }
  :is(.hk-hero-copy > p, .hk-about > :last-child, .hk-item > :last-child, .hk-form-page .hk-shell > :last-child) { animation-delay: .12s; }
  .hk-hero > .hk-shell > :is(.hk-peek, .hk-find) { animation: hkUp .9s var(--hk-ease) .22s backwards; }
  .hk-field[open] > div, .hk-suggest { animation: hkUp .3s var(--hk-ease); }
  .hk-peek > button, .hk-review figure, .hk-also-photo > span, .hk-track > * { animation: hkUp .5s var(--hk-ease) backwards; }
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    /* the evening lights of each photo come on as it arrives */
    .hk-panel > img, :is(.hk-big, .hk-cards .hk-card > button, .hk-mosaic button, .hk-values-photo, .hk-founder > div, .hk-team figure > div) > img, .hk-steps-photo .hk-stack { animation: hkLights linear both; animation-timeline: view(); animation-range: entry 0% cover 34%; }
    /* wide panels open up from a smaller card */
    .hk-panel { animation: hkOpen linear both; animation-timeline: view(); animation-range: entry 0% entry 90%; }
    .hk-section :is(.hk-head, .hk-between > p), .hk-chips > li, .hk-bigs > *, .hk-cards > *, .hk-values li, .hk-faq details, .hk-rating, .hk-panel .hk-shell > *, .hk-footer-top > *, .hk-visit > dl { animation: hkUp ease-out both; animation-timeline: view(); animation-range: entry 0% entry 80%; }
  }
}
@keyframes hkFill { from { transform: scaleX(0); } }
@keyframes hkSettle { from { scale: 1.12; } }
@keyframes hkUp { from { opacity: 0; transform: translateY(28px); } }
@keyframes hkLights { from { filter: brightness(.34) saturate(.5); } }
@keyframes hkOpen { from { clip-path: inset(0 9% round 48px); } to { clip-path: inset(0 0 round 16px); } }

@media (max-width: 1100px) {
  .hk-header nav { display: none; }
  .hk .hk-burger { display: grid; }
  .hk-hero:not(.hk-hero-page) > .hk-shell { min-height: 680px; }
  /* too narrow for one line: the search pill becomes a card */
  .hk-find { flex-wrap: wrap; gap: 0 8px; padding: 14px 18px; border-radius: 20px; }
  .hk-find-text { flex: 1 1 100%; }
  .hk-field { border-left: 0; border-top: 1px solid var(--hk-line); }
  .hk-field summary { padding: 0 4px; min-height: 54px; }
  .hk-find > .hk-btn { order: 2; width: 100%; margin: 8px 0 0; }
  .hk-steps, .hk-also { grid-template-columns: minmax(0, 1fr); }
  .hk-steps-photo { min-height: clamp(260px, 52vw, 460px); }
  .hk-footer-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .hk-footer-card { grid-column: 1 / -1; min-height: 0; }
}
@media (max-width: 860px) {
  .hk-item, .hk-about, .hk-faq, .hk-founder, .hk-values[data-photo="true"], .hk-form-page > .hk-shell[data-form="true"] { grid-template-columns: minmax(0, 1fr); }
  /* title, photos, details, form: both columns join into one list */
  .hk-item { gap: 16px; }
  .hk-item > div { display: contents; }
  .hk-item > div > :is(.hk-back, .hk-h1, .hk-price) { order: -2; margin: 0; }
  .hk .hk-item .hk-price { margin: 0; }
  .hk-item-photos { order: -1; }
  .hk-between, .hk-footer-top, .hk-panel > .hk-shell { flex-direction: column; align-items: flex-start; }
  .hk-between > p, .hk-hero-page .hk-between > p, .hk-story .hk-shell > div { flex: none; }
  .hk-panel > .hk-shell { justify-content: flex-end; }
  .hk-values-photo { min-height: 0; height: 320px; }
  .hk-faq .hk-head { max-width: none; }
  .hk-gallery { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 42vw; gap: 10px; }
  .hk-mosaic[data-count="5"] { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: 42vw 62vw 42vw; gap: 10px; }
  .hk-mosaic[data-count="5"] button:nth-child(3) { grid-area: 2 / 1 / 3 / 3; }
  .hk-visit { flex-direction: column; align-items: stretch; min-height: 0; padding: 0; overflow: visible; background: none; }
  .hk-visit > :is(iframe, img, .tp-ph) { position: static; height: 340px; border-radius: var(--hk-r); }
  .hk-visit > dl { width: calc(100% - 24px); margin: -44px auto 0; }
}
@media (max-width: 640px) {
  .hk { font-size: 16px; }
  .hk-header { gap: 8px; min-height: 72px; }
  .hk .hk-header .hk-btn { min-height: 44px; padding: 8px 18px; font-size: 15px; }
  .hk .hk-header .hk-brand { font-size: 18px; }
  .hk-hero > .hk-shell { padding: 30px 0 14px; }
  .hk .hk-hero:not(.hk-hero-page) > .hk-shell { min-height: 0; }
  .hk-hero-copy p { font-size: 17px; }
  .hk-peek { width: 100%; margin: clamp(120px, 34vw, 170px) 0 10px; }
  .hk-hero-page > .hk-shell { min-height: 0; }
  /* lists open inside the card, where there is room for them */
  .hk-field { flex: 1 1 100%; }
  .hk-field > div, .hk-suggest { position: static; width: 100%; max-height: 260px; padding: 4px 0 12px; box-shadow: none; animation: none; }
  .hk-suggest { position: absolute; top: calc(100% + 4px); bottom: auto; left: 0; z-index: 2; padding: 8px; box-shadow: 0 20px 60px rgba(0,0,0,.2); }
  .hk .hk-steps > div > button:not(.hk-btn) { grid-template-columns: 44px minmax(0, 1fr); gap: 12px 16px; padding: 20px 0 26px; }
  .hk-steps button > span:last-child { grid-column: 2; }
  .hk-steps .hk-btn, .hk-track-end .hk-btn { flex: 1; }
  .hk-steps .hk-btn { width: 100%; }
  .hk-banner .hk-actions { width: 100%; flex-wrap: nowrap; }
  .hk .hk-banner .hk-actions .hk-btn, .hk .hk-footer-card .hk-btn { flex: 1; padding-inline: 12px; font-size: 15px; }
  .hk-footer-card .hk-actions { width: 100%; flex-wrap: nowrap; }
  .hk .hk-big { height: 520px; }
  .hk-facts li { padding: 6px 10px; }
  .hk-facts[data-short="true"] li { padding: 7px 9px; }
  .hk-facts { font-size: 14px; }
  /* the price and one fact fit on a phone card; the rest is on the room's page */
  .hk-facts[data-short="true"] li:nth-child(3) { display: none; }
  .hk-chips, .hk-item .hk-chips { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .hk-chips li { padding: 10px 12px; font-size: 15px; }
  .hk-chips li { gap: 9px; }
  .hk-track { gap: 16px; }
  .hk-review figure { grid-template-columns: minmax(0, 1fr); min-height: 236px; align-content: start; }
  .hk-also-photo > span { padding: 18px; }
  .hk-faq details p { padding-right: 0; }
  .hk-trio { gap: 10px; }
  .hk-team { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 12px; }
  .hk .hk-careers section > button { grid-template-columns: minmax(0, 1fr) auto; }
  .hk-careers section > button small { grid-row: 2; }
  .hk-careers section > button .hk-round { grid-area: 1 / 2 / 3; }
  .hk-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hk-footer .hk-shell > small { padding-inline: 50px; }
}
`;
