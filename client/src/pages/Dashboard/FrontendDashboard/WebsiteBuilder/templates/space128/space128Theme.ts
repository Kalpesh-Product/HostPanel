import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

/** Orange squares on black, sand and grey. The accent colours the squares; the blocks keep their own dark and light text. */
export const SPACE128_PALETTE = { bg: "#ffffff", text: "#0b0b0b", accent: "#ff8000" };

const CELL = 64;
/** A mask of 3 by 3 squares whose nine places fill in this order as --sq-p goes from 0 to 9. */
const SQUARES = [4, 0, 7, 2, 5, 3, 8, 1, 6]
  .map((place, wave) => `conic-gradient(from 90deg at 66.67% 66.67%, rgb(0 0 0 / calc(var(--sq-p) - ${wave})) 25%, #0000 0) ${(place % 3) * CELL}px ${Math.floor(place / 3) * CELL}px / ${CELL * 3}px ${CELL * 3}px`)
  .join(", ");

export const SPACE128_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600&display=swap');

${WAYFARER_CSS}

@property --sq-p { syntax: "<number>"; inherits: false; initial-value: 9; }

.sq {
  --sq-black: #0b0b0b;
  --sq-sand: color-mix(in srgb, var(--t-accent) 7%, #e6e3df);
  --sq-grey: #c6c6c6;
  --sq-line: color-mix(in srgb, currentColor 24%, transparent);
  --sq-on: var(--t-accent-text, #111111);
  --sq-gutter: max(clamp(20px, calc(12vw - 40px), 136px), calc(50vw - 620px));
  position: relative;
  font-family: 'Albert Sans', 'Helvetica Neue', Arial, sans-serif;
  font-size: 17px;
  line-height: 1.55;
}
.sq :is(h1, h2, h3, h4), .sq .tp-display, .sq :is(.sq-h1, .sq-h2, .sq-h3) { font-family: inherit; font-weight: 500; line-height: 1.12; letter-spacing: .01em; overflow-wrap: break-word; }
.sq :is(.sq-h1, .sq-h2) { text-transform: uppercase; text-wrap: balance; }
.sq .sq-h1 { font-size: clamp(34px, 4.2vw, 62px); }
.sq .sq-h2 { font-size: clamp(29px, 3.3vw, 48px); }
.sq .sq-h3 { font-size: clamp(20px, 1.6vw, 24px); line-height: 1.25; }
.sq label { font-family: inherit; font-weight: inherit; }
.sq :focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.sq-shell { width: min(100% - 2 * var(--sq-gutter), 1240px); margin-inline: auto; }
.sq-section { padding: clamp(52px, 6.6vw, 104px) 0; }
.sq-black { background: var(--sq-black); color: #fff; }
.sq-sand { background: var(--sq-sand); color: #111; }
.sq-muted { margin-top: 14px; color: var(--t-muted); }
.sq .sq-tag { display: flex; align-items: center; gap: 14px; margin: 0; font-size: 15px; font-weight: 400; letter-spacing: .02em; line-height: 1.4; text-transform: none; }
.sq-tag::before { content: ""; flex: none; width: 16px; height: 16px; background: var(--t-accent); }
.sq-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 22px 40px; margin-bottom: clamp(26px, 3.2vw, 48px); }
.sq-head > :first-child { flex: 1 1 520px; min-width: 0; max-width: 800px; }
.sq-head .sq-tag + * { margin-top: 14px; }
.sq-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.sq-list { display: grid; gap: 10px; margin: 18px 0 0; padding: 0; list-style: none; }
.sq-list:empty { display: none; }
.sq-list li { display: flex; gap: 12px; }
.sq-list li::before { content: ""; flex: none; width: 8px; height: 8px; margin-top: .6em; background: var(--t-accent); }

/* buttons */
.sq .sq-btn { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 14px; max-width: 100%; min-height: 50px; padding: 12px 24px; border: 1px solid var(--t-text); border-radius: 0; background: var(--t-text); color: var(--t-bg); font-size: 15px; font-weight: 500; letter-spacing: .04em; line-height: 1.25; text-transform: uppercase; cursor: pointer; transition: background .2s ease, color .2s ease, border-color .2s ease; }
.sq .sq-btn-line { background: transparent; color: inherit; border-color: currentColor; }
.sq .sq-btn:hover, .sq-black .sq-btn { background: var(--t-accent); border-color: var(--t-accent); color: var(--sq-on); }
.sq .sq-black .sq-btn:hover { background: #fff; border-color: #fff; color: #111; }
.sq-btn svg { flex: none; transition: transform .25s ease; }
.sq :is(.sq-btn, .sq-block, .sq-panel, .sq-go):hover svg { transform: translate(3px, 3px); }
.sq .sq-back { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.sq-back svg { rotate: 180deg; }
.sq .sq-back:hover { text-decoration: underline; text-underline-offset: 5px; }
.sq .sq-block { display: flex; flex: none; flex-direction: column; justify-content: space-between; align-items: flex-start; width: clamp(138px, 11.5vw, 168px); aspect-ratio: 1; padding: 20px; border: 0; background: var(--t-accent); color: var(--sq-on); font-size: 18px; font-weight: 500; letter-spacing: .02em; line-height: 1.25; text-align: left; text-transform: uppercase; cursor: pointer; transition: background .2s ease, color .2s ease; }
.sq .sq-block:hover { background: var(--sq-black); color: #fff; }
.sq-block svg { align-self: flex-end; transition: transform .25s ease; }
/* the numbered squares that change a photo */
.sq-dots { position: absolute; z-index: 2; right: 0; bottom: 0; display: flex; }
.sq .sq-dots button { width: 48px; height: 48px; padding: 0; border: 0; background: var(--sq-black); color: #fff; font-size: 15px; cursor: pointer; transition: background .2s ease; }
.sq .sq-dots button:hover { background: #3a3a3a; }
.sq .sq-dots button[aria-pressed="true"] { background: var(--t-accent); color: var(--sq-on); }
.sq .sq-dots button:focus-visible { outline-offset: -5px; }

/* photos */
.sq-photo { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--sq-sand); }
.sq-photo > :is(img, .tp-ph) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.sq .tp-ph { background: var(--sq-sand); color: #111; font-family: inherit; font-weight: 500; }
.sq-wide { aspect-ratio: 21 / 9; min-height: 260px; }

/* shared primitives, re-skinned */
.sq .tp-card { border: 0; border-radius: 0; background: var(--t-raised); box-shadow: none; }
.sq .tp-btn { min-height: 50px; border-radius: 0; font-size: 15px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; }
.sq .tp-btn:hover { box-shadow: none; }
.sq .tp-btn-primary { background: var(--sq-black); color: #fff; }
.sq .tp-btn-primary:hover { background: var(--t-accent); color: var(--sq-on); }
.sq .tp-btn-sm { min-height: 44px; }
.sq :is(.tp-tab, .tp-chip, .tp-soft) { border-radius: 0; }
.sq .tp-eyebrow { font-size: 15px; font-weight: 400; letter-spacing: .02em; text-transform: none; color: var(--t-muted); }
.sq .tp-h3 { font-size: clamp(22px, 2vw, 28px); text-transform: uppercase; }
.sq .tp-label { font-size: 15px; font-weight: 400; }
.sq .tp-input { min-height: 50px; padding: 10px 14px; border: 1px solid color-mix(in srgb, var(--t-text) 28%, var(--t-bg)); border-radius: 0; background: var(--t-bg); color: var(--t-text); font: inherit; font-size: 16px; }
.sq .tp-input:focus { border-color: var(--t-text); }
.sq textarea.tp-input { min-height: 120px; }
.sq [class*="rounded-["], .sq .rounded-full { border-radius: 0; }

/* top bar, header and phone menu */
.sq-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 42px; padding: 0 var(--sq-gutter); background: var(--sq-black); color: #fff; font-size: 14px; }
.sq-top p { display: flex; gap: 28px; margin: 0; }
.sq-top a:hover { color: var(--t-accent); }
.sq-social { display: flex; flex-wrap: wrap; margin-left: -12px; }
.sq-social > * { display: grid; place-items: center; width: 42px; height: 42px; transition: color .2s ease; }
.sq .sq-social a:hover { color: var(--t-accent); }
.sq-header { display: flex; align-items: center; gap: 14px; min-height: 78px; padding: 10px var(--sq-gutter); border-bottom: 1px solid var(--sq-line); }
.sq .sq-brand { min-width: 0; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 23px; font-weight: 600; letter-spacing: -.02em; text-align: left; cursor: pointer; }
.sq-brand span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sq-brand span::after { content: ""; display: inline-block; width: 9px; height: 9px; margin-left: 5px; background: var(--t-accent); }
.sq-brand img { width: auto; max-width: 200px; max-height: 46px; object-fit: contain; }
.sq-header .sq-brand { flex: 0 1 auto; max-width: 280px; }
@media (min-width: 1181px) { .sq-header .sq-brand { flex-shrink: 0; } }
.sq-header nav { display: flex; gap: clamp(14px, 1.9vw, 30px); margin: 0 auto 0 clamp(14px, 2.6vw, 40px); }
.sq .sq-header nav button { min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 14px; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; cursor: pointer; }
.sq-header nav span { position: relative; display: block; overflow: hidden; line-height: 1.5; }
.sq-header nav span::before { content: ""; position: absolute; inset: 0; background: var(--t-accent); transform: translateY(101%); transition: transform .3s cubic-bezier(.22,1,.36,1); }
.sq-header nav span::after { content: attr(data-text); position: absolute; inset: 0; color: var(--sq-on); text-align: center; transform: translateY(101%); transition: transform .3s cubic-bezier(.22,1,.36,1); }
.sq-header nav button:is(:hover, :focus-visible) span:is(::before, ::after) { transform: none; }
.sq-header nav button:is(:hover, :focus-visible) span::before, .sq-header nav button:is(:hover, :focus-visible) span::after { transform: none; }
.sq .sq-header nav button[aria-current="page"] { font-weight: 600; box-shadow: inset 0 -3px var(--t-accent); }
.sq-header > .sq-btn { margin-left: auto; }
.sq .sq-burger { display: none; flex: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.sq-drawer { position: fixed; inset: 0 auto 0 0; width: min(340px, 86vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--sq-black); color: #fff; transform: translateX(-100%); transition: transform .35s cubic-bezier(.22,1,.36,1), overlay .35s allow-discrete, display .35s allow-discrete; }
.sq-drawer[open] { transform: none; }
.sq-drawer::backdrop { background: rgba(0,0,0,.6); }
@starting-style { .sq-drawer[open] { transform: translateX(-100%); } }
html:has(.sq-drawer[open]) { overflow: hidden; }
.sq-drawer > div { display: flex; flex-direction: column; min-height: 100%; padding: 16px 22px 28px; }
.sq .sq-drawer .sq-burger { display: grid; }
.sq-drawer nav { display: grid; margin: 14px 0 32px; }
.sq .sq-drawer nav button { padding: 15px 0; border: 0; border-bottom: 1px solid rgba(255,255,255,.2); background: none; color: inherit; font-size: 20px; letter-spacing: .02em; text-align: left; text-transform: uppercase; cursor: pointer; }
.sq .sq-drawer nav button[aria-current="page"] { color: var(--t-accent); }
.sq .sq-drawer .sq-btn { width: 100%; margin-top: auto; background: var(--t-accent); border-color: var(--t-accent); color: var(--sq-on); }

/* hero */
.sq-hero { padding: clamp(28px, 4.6vw, 72px) 0 0; }
.sq-hero-top { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px 40px; }
.sq-hero-top > div { max-width: 980px; }
.sq-hero-top .sq-tag { margin-bottom: 16px; }
.sq .sq-hero .sq-h1 { font-size: clamp(38px, 4.9vw, 74px); line-height: 1.06; }
.sq-hero-photo { position: relative; margin-top: 28px; }
.sq-hero-photo > .sq-photo { height: clamp(420px, 42vw, 620px); }
.sq .sq-note { position: absolute; top: clamp(24px, 3vw, 44px); bottom: clamp(24px, 3vw, 44px); left: clamp(24px, 5.6vw, 84px); display: flow-root; width: min(430px, 44%); margin: 0; padding: clamp(24px, 3.2vw, 48px); overflow: auto; background: rgba(11,11,11,.86); color: #fff; font-size: clamp(18px, 1.75vw, 25px); line-height: 1.34; text-transform: uppercase; }
.sq-note b { color: var(--t-accent); font-weight: 500; }
.sq-note::after { content: ""; position: absolute; right: 0; bottom: 0; width: 20px; height: 20px; background: var(--t-accent); }

/* three panels */
.sq-panels { display: flex; }
.sq .sq-panel { display: flex; flex: 1 1 0; flex-direction: column; align-items: flex-start; min-width: 0; min-height: 300px; margin: 0; padding: clamp(24px, 2.8vw, 40px); border: 0; background: var(--sq-sand); color: #111; font-size: inherit; text-align: left; }
.sq .sq-panel:nth-child(3n + 2) { background: var(--sq-grey); }
.sq .sq-panel:nth-child(3n) { background: var(--sq-black); color: #fff; }
.sq .sq-panel h3 { font-size: clamp(20px, 1.6vw, 24px); text-transform: uppercase; }
.sq-panel p { margin: 14px 0 0; white-space: pre-line; }
.sq-more { display: flex; align-items: center; justify-content: space-between; width: 100%; margin-top: auto; padding-top: 28px; font-weight: 500; text-transform: uppercase; }
.sq-more svg { transition: transform .25s ease; }
.sq button.sq-panel { cursor: pointer; transition: flex-grow .45s cubic-bezier(.22,1,.36,1), background .25s ease, color .25s ease; }
.sq button.sq-panel:is(:hover, :focus-visible) { flex-grow: 1.4; background: var(--t-accent); color: var(--sq-on); }
.sq .sq-solo { min-height: 0; padding-block: clamp(36px, 5vw, 72px); }
.sq-solo .sq-btn { margin-top: 24px; }
.sq-careers-end { padding-bottom: clamp(52px, 6.6vw, 104px); }

/* marked sentence */
.sq-statement mark { padding: 0 .12em; background: linear-gradient(var(--t-accent) 0 0) 0 / 100% 100% no-repeat; color: var(--sq-on); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.sq .sq-statement .sq-h2 { max-width: 1060px; line-height: 1.24; text-wrap: balance; }
.sq-statement-row { display: flex; align-items: center; justify-content: space-between; gap: 20px 60px; margin: 32px 0 40px; }
.sq-statement-row p { max-width: 640px; margin: 0; }
.sq-statement-row a { flex: none; font-size: clamp(24px, 2.5vw, 36px); font-weight: 600; }
.sq-statement-row a:hover { color: var(--t-accent); }
.sq-statement-photo { position: relative; min-height: 168px; }
.sq-statement-photo .sq-photo { height: clamp(300px, 34vw, 480px); }
.sq-statement-photo .sq-block { position: absolute; right: 16px; bottom: 16px; }
.sq .sq-statement-photo .sq-block:hover { background: #fff; color: #111; }

/* what is included */
.sq-icons { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px 24px; margin: 0; padding: 0; list-style: none; }
.sq-icons li { display: flex; align-items: center; gap: 16px; min-height: 92px; padding: 14px 18px; border-left: 1px solid #111; background: linear-gradient(var(--sq-black) 0 0) 0 100% / 100% 0 no-repeat; font-weight: 500; line-height: 1.25; text-transform: uppercase; transition: background-size .3s cubic-bezier(.22,1,.36,1), color .2s ease; }
.sq-icons li:hover { background-size: 100% 100%; color: #fff; }
.sq-icons svg { flex: none; width: 38px; height: 38px; }
.sq-icons span { min-width: 0; font-size: 15px; letter-spacing: .02em; overflow-wrap: anywhere; }

/* photos with a black name tab */
.sq-tiles { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 20px; }
.sq .sq-tiles > button { position: relative; grid-column: span 5; height: clamp(300px, 33vw, 460px); padding: 0; overflow: hidden; border: 0; background: none; text-align: left; cursor: pointer; }
/* odd lists open with one full-width photo; after that the wide one swaps sides on each row */
.sq .sq-tiles[data-pairs="false"] > button:first-child { grid-column: 1 / -1; }
.sq .sq-tiles[data-pairs="false"] > button:is(:nth-child(4n + 2), :nth-child(4n + 5):not(:first-child)), .sq .sq-tiles[data-pairs="true"] > button:is(:nth-child(4n + 1), :nth-child(4n + 4)) { grid-column: span 7; }
.sq-tiles .sq-photo > img { transition: transform .7s cubic-bezier(.22,1,.36,1); }
.sq-tiles > button:hover .sq-photo > img { transform: scale(1.04); }
.sq :is(.sq-tiles, .sq-rows) button > b { position: absolute; z-index: 1; top: 0; right: 0; padding: 8px 14px; background: var(--t-accent); color: var(--sq-on); font-size: 14px; font-weight: 500; }
.sq-tab { position: absolute; bottom: 0; left: 0; display: grid; grid-template-rows: auto 0fr; width: min(330px, 78%); padding: 24px 46px 24px 26px; background: var(--sq-black); color: #fff; transition: grid-template-rows .35s cubic-bezier(.22,1,.36,1); }
.sq-tab strong { font-size: 19px; font-weight: 500; letter-spacing: .02em; line-height: 1.25; text-transform: uppercase; }
.sq-tab small { min-height: 0; overflow: hidden; font-size: 15px; line-height: 1.6; }
.sq-tab::after { content: ""; position: absolute; right: 0; bottom: 0; width: 26px; height: 26px; background: var(--t-accent); transition: width .35s cubic-bezier(.22,1,.36,1), height .35s cubic-bezier(.22,1,.36,1); }
.sq-tiles > button:is(:hover, :focus-visible) .sq-tab { grid-template-rows: auto 1fr; }
.sq-tiles > button:is(:hover, :focus-visible) .sq-tab::after { width: 38px; height: 38px; }
.sq .sq-tiles > button:focus-visible { outline: 3px solid var(--t-accent); }

/* prices */
.sq-length { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; margin-bottom: 26px; }
.sq-length p { margin: 0; }
.sq-length > div { display: flex; flex-wrap: wrap; gap: 6px; }
.sq .sq-length button { width: 44px; height: 44px; padding: 0; border: 1px solid currentColor; background: transparent; color: inherit; font-size: 15px; cursor: pointer; transition: background .15s ease, border-color .15s ease; }
.sq .sq-length button[data-on="true"] { background: var(--t-accent); border-color: var(--t-accent); color: var(--sq-on); }
.sq-length strong { font-weight: 500; }
.sq-prices { display: grid; gap: 18px; }
.sq-prices article { position: relative; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); padding: clamp(24px, 3vw, 42px); padding-right: 110px; background: var(--sq-sand); color: #111; }
.sq-prices article:nth-child(3n + 2) { background: var(--sq-grey); }
.sq-prices article:nth-child(3n) { background: var(--sq-black); color: #fff; }
.sq-prices article > div:first-child { padding-right: 24px; border-right: 1px solid var(--sq-line); }
.sq-prices article > div:nth-child(2) { display: grid; align-content: center; gap: 12px; padding-left: clamp(24px, 4vw, 60px); }
.sq .sq-prices h3 button { padding: 0; border: 0; background: none; color: inherit; font-size: 17px; font-weight: 500; letter-spacing: .02em; text-align: left; text-transform: uppercase; cursor: pointer; }
.sq .sq-prices h3 button:hover { text-decoration: underline; text-underline-offset: 5px; }
.sq-prices strong { display: block; margin-top: 10px; font-size: clamp(32px, 3.4vw, 48px); font-weight: 500; line-height: 1.15; }
.sq-prices p { margin: 0; }
.sq .sq-prices p.sq-tag { font-weight: 500; text-transform: uppercase; }
.sq .sq-go { position: absolute; right: 0; bottom: 0; display: grid; place-items: center; width: 76px; height: 76px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; transition: background .2s ease, color .2s ease; }
.sq .sq-go:is(:hover, :focus-visible) { background: var(--t-accent); color: var(--sq-on); }
.sq-go svg { transition: transform .25s ease; }
.sq-seats { display: flex; flex-wrap: wrap; gap: 4px; max-width: 356px; }
.sq-seats i { width: 14px; height: 14px; background: var(--t-accent); }

/* reviews and steps */
.sq-rating { display: grid; justify-items: center; gap: 12px; margin-bottom: clamp(36px, 5vw, 72px); text-align: center; }
.sq-rating strong { font-size: clamp(96px, 11vw, 164px); font-weight: 500; letter-spacing: -.04em; line-height: .92; }
.sq-rating svg { color: var(--t-accent); }
.sq-reviews .sq-shell { text-align: center; }
.sq-reviews [role="group"] { text-align: left; }
.sq-reviews .sq-shell > .sq-btn { margin-top: 40px; }
.sq-arrows { display: flex; gap: 10px; }
.sq .sq-arrows button { display: grid; place-items: center; width: 52px; height: 52px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; transition: background .2s ease, color .2s ease; }
.sq .sq-arrows button:hover { background: var(--t-accent); color: var(--sq-on); }
.sq-arrows button:first-child svg { rotate: 180deg; }
.sq-track { display: flex; gap: 24px; margin-right: calc(50% - 50vw); padding-right: calc(50vw - 50%); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.sq-section:has(.sq-track) { overflow: clip; }
.sq-track::-webkit-scrollbar { display: none; }
.sq-track > * { flex: none; scroll-snap-align: start; }
.sq-reviews figure { display: flex; flex-direction: column; justify-content: space-between; gap: 26px; width: min(430px, 82vw); min-height: 270px; margin: 0; padding: 32px 32px 32px 0; border: solid rgba(255,255,255,.5); border-width: 1px 1px 0 0; }
.sq-reviews blockquote { margin: 0; font-size: clamp(18px, 1.5vw, 21px); line-height: 1.5; }
.sq-reviews figcaption strong { display: block; font-weight: 500; letter-spacing: .02em; text-transform: uppercase; }
.sq-reviews small { font-size: 15px; opacity: .75; }
.sq-steps article { position: relative; width: min(860px, 84vw); height: clamp(380px, 36vw, 500px); }
.sq-steps article > div:last-child { position: absolute; top: 50%; left: clamp(16px, 6vw, 84px); width: min(360px, calc(100% - 32px)); padding: 30px 32px 40px; background: rgba(11,11,11,.88); color: #fff; transform: translateY(-50%); }
.sq-steps article b { display: block; margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,.3); font-size: 30px; font-weight: 500; line-height: 1; }
.sq .sq-steps article h3 { text-transform: uppercase; }
.sq-steps article p { margin: 10px 0 0; }
.sq-steps article > div:last-child::after { content: ""; position: absolute; right: 0; bottom: 0; width: 26px; height: 26px; background: var(--t-accent); }

/* visit us */
.sq-visit { position: relative; display: grid; align-items: center; min-height: clamp(480px, 46vw, 660px); overflow: clip; background: var(--sq-black); }
.sq-visit > img { position: absolute; inset: -12% 0; width: 100%; height: 124%; object-fit: cover; opacity: .8; }
.sq .sq-visit button { position: relative; display: flex; flex-direction: column; align-items: flex-start; width: min(430px, 100%); min-height: min(430px, 100vw); padding: clamp(28px, 3.4vw, 48px); border: 0; background: var(--t-accent); color: var(--sq-on); font-size: 17px; text-align: left; cursor: pointer; transition: background .25s ease, color .25s ease; }
.sq .sq-visit button:is(:hover, :focus-visible) { background: var(--sq-black); color: #fff; }
.sq-visit .sq-tag::before { background: currentColor; }
.sq-visit strong { margin: 20px 0 14px; }
.sq-visit svg { margin: auto 0 0 auto; transition: transform .25s ease; }
.sq-visit button:hover svg { transform: translate(4px, 4px); }

/* galleries */
.sq-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 20px; }
.sq .sq-grid > button { grid-column: span 4; height: clamp(220px, 23vw, 330px); padding: 0; border: 0; background: none; cursor: zoom-in; }
.sq .sq-grid > button:is(:nth-child(6n + 1), :nth-child(6n + 6)) { grid-column: span 5; }
.sq .sq-grid > button:is(:nth-child(6n + 2), :nth-child(6n + 5)) { grid-column: span 4; }
.sq .sq-grid > button:is(:nth-child(6n + 3), :nth-child(6n + 4)) { grid-column: span 3; }
.sq-grid .sq-photo { outline: 0 solid var(--t-accent); outline-offset: 0; transition: outline-width .2s ease; }
.sq-grid button:hover .sq-photo { outline-width: 6px; outline-offset: -6px; }

/* questions */
.sq-faq { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(8px, 5vw, 72px); align-items: start; }
.sq-faq details { border-bottom: 1px solid var(--sq-line); interpolate-size: allow-keywords; }
.sq-faq summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 0; font-size: clamp(18px, 1.5vw, 21px); font-weight: 500; line-height: 1.35; list-style: none; cursor: pointer; }
.sq-faq summary::-webkit-details-marker { display: none; }
.sq-faq summary i { display: grid; flex: none; place-items: center; width: 40px; height: 40px; border: 1px solid currentColor; transition: background .2s ease, border-color .2s ease; }
.sq-faq summary svg { transition: rotate .3s ease; }
.sq-faq :is(summary:hover, details[open] summary) i { background: var(--t-accent); border-color: var(--t-accent); color: var(--sq-on); }
.sq-faq details[open] summary svg { rotate: 45deg; }
.sq-faq details p { max-width: 720px; margin: 0; padding: 0 60px 24px 0; white-space: pre-line; }
.sq-faq details::details-content { height: 0; overflow: clip; transition: height .35s ease, content-visibility .35s allow-discrete; }
.sq-faq details[open]::details-content { height: auto; }

/* contact */
.sq-contact .sq-panel { min-height: 190px; overflow-wrap: anywhere; }
.sq-contact .sq-panel a { display: block; margin-top: 12px; text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 5px; transition: text-decoration-color .2s ease; }
.sq-contact .sq-panel a:hover { text-decoration-color: currentColor; }
.sq-contact dl { width: 100%; margin: 8px 0 0; }
.sq-contact dl > div { display: flex; justify-content: space-between; gap: 16px; padding-top: 6px; }
.sq-contact dd { margin: 0; text-align: right; }
.sq-map { position: relative; height: clamp(320px, 34vw, 480px); }
.sq-map iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }

/* inner pages */
.sq-page-head { padding-top: clamp(32px, 4.6vw, 72px); }
.sq-page-head .sq-head > p { flex: 0 1 420px; margin: 0; padding-top: 18px; border-top: 12px solid currentColor; white-space: pre-line; }
.sq-tabs { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--sq-line); }
.sq .sq-tabs button { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 8px 20px; border: 0; background: none; color: inherit; font-size: 15px; font-weight: 500; letter-spacing: .02em; text-transform: uppercase; cursor: pointer; transition: background .2s ease; }
.sq-tabs b { display: grid; place-items: center; min-width: 26px; height: 26px; background: var(--sq-grey); color: #111; font-size: 13px; font-weight: 500; }
.sq .sq-tabs button:hover { background: var(--sq-sand); color: #111; }
.sq .sq-tabs button[aria-pressed="true"] { background: var(--sq-black); color: #fff; }
.sq-tabs button[aria-pressed="true"] b { background: var(--t-accent); color: var(--sq-on); }
.sq-rows article { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 5fr) minmax(0, 236px); gap: clamp(18px, 2.6vw, 38px); padding: clamp(24px, 2.6vw, 38px) 0; border-bottom: 1px solid var(--sq-line); }
.sq .sq-row-photo { position: relative; height: clamp(220px, 21vw, 300px); padding: 0; border: 0; background: none; cursor: pointer; }
.sq-rows article > div { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.sq-rows article p { margin: 0; }
.sq .sq-rows h2 { font-size: clamp(24px, 2.2vw, 32px); text-transform: uppercase; }
.sq-rows article > div:last-child strong { margin-bottom: auto; }
.sq-rows .sq-btn { width: 100%; }
.sq-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 0; padding: 0; list-style: none; }
.sq-chips:empty { display: none; }
.sq-chips li { padding: 6px 12px; background: var(--sq-sand); color: #111; font-size: 15px; }
.sq-item-photo { position: relative; padding-top: 28px; }
.sq .sq-item-photo > button { display: block; width: 100%; height: clamp(300px, 40vw, 580px); padding: 0; border: 0; background: none; cursor: zoom-in; }
.sq-item, .sq-form-page { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 6fr); gap: clamp(28px, 5vw, 76px); align-items: start; padding-block: clamp(28px, 3.6vw, 56px) clamp(40px, 5vw, 76px); }
.sq-item > div > * + * { margin-top: 18px; }
.sq-item > div > section { margin-top: 40px; }
.sq-item section > .sq-h3 { margin-bottom: 16px; text-transform: uppercase; }
.sq-item-text { font-size: 19px; white-space: pre-line; }
.sq-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; border: solid var(--sq-line); border-width: 1px 0 0 1px; }
.sq-facts > div { padding: 16px 18px; border: solid var(--sq-line); border-width: 0 1px 1px 0; }
.sq-facts dt { color: var(--t-muted); font-size: 15px; }
.sq-facts dd { margin: 2px 0 0; font-weight: 500; overflow-wrap: anywhere; }
.sq-form { padding: clamp(22px, 2.8vw, 42px); background: var(--sq-sand); color: #111; scroll-margin-top: 20px; }
.sq-form > strong { display: block; margin-top: 12px; }
.sq-form > small { font-size: 15px; }
.sq-form .sq-length { margin: 22px 0 32px; padding-bottom: 28px; border-bottom: 1px solid var(--sq-line); }
.sq-form .sq-length p { width: 100%; }
.sq-form > h2 { text-transform: uppercase; }
.sq-form > h2 + p { margin: 10px 0 22px; }
.sq-form > h2 + form { margin-top: 22px; }
.sq .sq-form :is(.tp-label, .tp-muted, .tp-eyebrow) { color: #333; }
.sq .sq-form .tp-card { padding: 0; background: none; }
.sq-form-page h1 { margin: 14px 0 20px; }
.sq-form-page > div .sq-photo { height: clamp(240px, 27vw, 380px); margin-top: 32px; }
.sq-form-page > div p + p { margin-top: 10px; }
.sq-split { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(24px, 5vw, 76px); align-items: center; }
.sq-split + .sq-split { margin-top: 48px; }
.sq-split > .sq-photo { aspect-ratio: 1; }
.sq-split > div:not(.sq-photo) { display: grid; gap: 16px; font-size: 19px; }
.sq-team { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); gap: 20px; }
.sq-team figure { position: relative; margin: 0; }
.sq-team .sq-photo { aspect-ratio: 5 / 6; }
.sq-team img { filter: grayscale(1); transition: filter .4s ease; }
.sq-team figure:hover img { filter: none; }
.sq-team figcaption { position: absolute; inset: auto 0 0; padding: 14px 60px 14px 18px; background: var(--sq-black); color: #fff; }
.sq-team figcaption::after { content: ""; position: absolute; right: 0; bottom: 0; width: 26px; height: 26px; background: var(--t-accent); }
.sq-team strong { display: block; font-weight: 500; text-transform: uppercase; }
.sq-grid-page { padding-bottom: 10px; }
.sq-job { display: grid; justify-items: start; gap: 20px; max-width: 860px; padding-block: 24px clamp(52px, 6vw, 90px); }
.sq-job > * { max-width: 100%; }
.sq-job .sq-form { width: 100%; }
.sq-job .sq-form > h2 { margin-bottom: 18px; }
.sq-jobs { padding-bottom: 40px; }
.sq-jobs section + section { margin-top: 40px; }
.sq .sq-jobs button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; margin-top: 14px; padding: 24px 28px; border: 0; background: var(--sq-sand); color: #111; text-align: left; cursor: pointer; transition: background .2s ease, color .2s ease; }
.sq .sq-jobs button:hover { background: var(--t-accent); color: var(--sq-on); }
.sq-jobs :is(strong, small) { display: block; }
.sq-jobs svg { flex: none; }

/* footer */
.sq-footer { padding: clamp(28px, 4vw, 56px) 0 22px; background: var(--sq-black); color: #fff; }
.sq-mail { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 0 30px; font-size: clamp(22px, 2.8vw, 40px); line-height: 1.2; overflow-wrap: anywhere; transition: color .2s ease; }
.sq-mail svg { flex: none; transition: transform .3s ease; }
.sq .sq-mail:hover { color: var(--t-accent); }
.sq-mail:hover svg { transform: translateX(8px); }
.sq-footer-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); border: solid rgba(255,255,255,.22); border-width: 1px 0; }
.sq-footer-grid > div { padding: clamp(26px, 3vw, 44px) clamp(20px, 3vw, 44px); border-left: 1px solid rgba(255,255,255,.22); }
.sq-footer-grid > div:first-child { display: flex; flex-direction: column; align-items: flex-start; padding-left: 0; border-left: 0; }
.sq-footer-grid .sq-h2 { max-width: 420px; margin: 14px 0 40px; }
.sq-footer-grid > div:first-child .sq-brand { margin-top: auto; font-size: 34px; }
.sq .sq-footer-grid h3 { margin-bottom: 12px; font-size: 16px; letter-spacing: .04em; text-transform: uppercase; }
.sq .sq-footer-grid > div:not(:first-child) :is(button, a, p) { display: block; margin: 0; padding: 5px 0; border: 0; background: none; color: rgba(255,255,255,.76); font-size: 16px; text-align: left; overflow-wrap: anywhere; }
.sq-footer-grid > div:not(:first-child) :is(button, a, p) + h3 { margin-top: 26px; }
.sq-footer-grid button { cursor: pointer; }
.sq .sq-footer-grid > div:not(:first-child) :is(button, a):hover { color: var(--t-accent); }
.sq-footer-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; padding: 14px 64px 0 0; }
.sq-footer-end small { color: rgba(255,255,255,.76); font-size: 14px; }

@media (prefers-reduced-motion: no-preference) {
  .sq-build[data-on="false"] { opacity: 0; }
  /* the mask stays out of the keyframes: inside them its squares would not follow --sq-p */
  .sq-build[data-on="true"] { mask: ${SQUARES}; animation: sqBuild .95s linear; }
  .sq-enter, .sq-hero-top > * { animation: sqUp .7s cubic-bezier(.22,1,.36,1) backwards; }
  .sq-hero-top > .sq-block { animation-delay: .15s; }
  .sq-tick { animation: sqTick .3s ease; }
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .sq-statement mark { animation: sqMark linear both; animation-timeline: view(); animation-range: cover 18% cover 46%; }
    .sq-visit > img { animation: sqDrift linear both; animation-timeline: view(); }
    :is(.sq-panels, .sq-prices, .sq-icons, .sq-team) > *, .sq-section .sq-head > :first-child { animation: sqUp ease-out both; animation-timeline: view(); animation-range: entry 0% entry 55%; }
    .sq-seats i { animation: sqSeat linear both; animation-timeline: view(); animation-range: cover calc(8% + var(--sq-i) * .4%) cover calc(12% + var(--sq-i) * .4%); }
  }
}
@keyframes sqBuild { from { --sq-p: 0; } to { --sq-p: 9; } }
@keyframes sqUp { from { opacity: 0; transform: translateY(26px); } }
@keyframes sqTick { from { opacity: .2; transform: translateY(8px); } }
@keyframes sqMark { from { background-size: 0 100%; color: #fff; } 60% { color: #fff; } }
@keyframes sqDrift { from { transform: translateY(-8%); } to { transform: translateY(8%); } }
@keyframes sqSeat { from { opacity: .15; } }

@media (max-width: 1180px) {
  .sq-header nav { display: none; }
  .sq .sq-burger { display: grid; }
  .sq-icons { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sq-rows article { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sq-rows article > div:last-child { grid-column: 1 / -1; flex-flow: row wrap; align-items: center; }
  .sq-rows article > div:last-child strong { margin: 0 auto 0 0; }
  .sq-rows .sq-btn { width: auto; }
}
@media (max-width: 860px) {
  .sq-faq, .sq-item, .sq-form-page, .sq-split { grid-template-columns: minmax(0, 1fr); }
  .sq-panels { flex-direction: column; }
  .sq .sq-panel { flex: none; min-height: 0; }
  .sq .sq-tiles > button { grid-column: 1 / -1 !important; height: 280px; }
  /* no pointer to hover with, so the details are always shown */
  .sq-tab { grid-template-rows: auto 1fr; }
  .sq .sq-note { position: relative; inset: auto; width: 100%; background: var(--sq-black); }
  .sq-hero-photo > .sq-photo { height: 300px; }
  .sq-hero-photo .sq-dots { top: 252px; bottom: auto; }
  .sq-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sq-footer-grid > div:first-child { grid-column: 1 / -1; border-bottom: 1px solid rgba(255,255,255,.22); }
  .sq-footer-grid > div:nth-child(2) { padding-left: 0; border-left: 0; }
}
@media (max-width: 640px) {
  .sq-top { justify-content: center; }
  .sq-top p { display: none; }
  .sq .sq-header { gap: 8px; }
  .sq .sq-header .sq-btn { min-height: 44px; padding: 8px 14px; font-size: 13px; }
  .sq .sq-header .sq-btn svg, .sq-actions svg { display: none; }
  .sq .sq-length button { flex: 1 0 30px; max-width: 44px; }
  .sq-length > div { width: 100%; gap: 4px; }
  .sq .sq-header .sq-brand { font-size: 19px; }
  .sq-hero-top { align-items: flex-end; flex-direction: column; }
  .sq-hero-top > div { width: 100%; }
  .sq-statement-row { align-items: flex-start; flex-direction: column; }
  .sq-icons { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .sq-icons li { min-height: 74px; border-left: 0; border-bottom: 1px solid rgba(17,17,17,.3); padding-inline: 6px; }
  .sq-prices article { grid-template-columns: minmax(0, 1fr); gap: 18px; padding-right: 24px; padding-bottom: 76px; }
  .sq-prices article > div:first-child { padding: 0 0 18px; border-right: 0; border-bottom: 1px solid var(--sq-line); }
  .sq-prices article > div:nth-child(2) { padding-left: 0; }
  .sq-rows article { grid-template-columns: minmax(0, 1fr); }
  .sq-rows article > div:last-child strong { width: 100%; }
  .sq-rows .sq-btn, .sq-head .sq-actions .sq-btn { flex: 1; padding-inline: 12px; font-size: 14px; }
  .sq-head .sq-actions { width: 100%; }
  .sq-grid { gap: 10px; }
  .sq .sq-grid > button:nth-child(n) { grid-column: span 6; height: 42vw; }
  .sq-steps article { height: 440px; }
  .sq-steps article > div:last-child { top: auto; bottom: 16px; left: 16px; transform: none; }
  .sq-team { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .sq-team figcaption { padding: 10px 30px 10px 12px; font-size: 15px; }
}
`;
