import { WAYFARER_CSS } from "../wayfarer/wayfarerTheme";

/** Buttons take the text colour; the accent colours the soft panels, the gradient cards and the badges. */
export const SANTAI_PALETTE = { bg: "#ffffff", text: "#0d0d0d", accent: "#eccbbb" };

export const SANTAI_CSS = String.raw`
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,400;0,500;1,400&display=swap');

${WAYFARER_CSS}

.sn {
  --sn-tint: color-mix(in srgb, var(--t-accent) 13%, var(--t-bg));
  --sn-line: color-mix(in srgb, var(--t-text) 16%, var(--t-bg));
  --sn-dark: #222222;
  --sn-r: clamp(28px, 3.7vw, 56px);
  --sn-gutter: clamp(18px, 5.6vw, 80px);
  position: relative;
  font-family: 'Inter Tight', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  font-size: clamp(16px, 1.2vw, 18px);
  line-height: 1.55;
}
.sn :is(h1, h2, h3, h4), .sn .tp-display, .sn :is(.sn-h1, .sn-h2, .sn-h3) { font-family: inherit; font-weight: 400; letter-spacing: -.035em; line-height: 1.08; overflow-wrap: break-word; }
.sn .sn-h1 { font-size: clamp(42px, 5.2vw, 78px); letter-spacing: -.045em; text-wrap: balance; }
.sn .sn-h2 { font-size: clamp(34px, 4.2vw, 62px); text-wrap: balance; }
.sn .sn-h3 { font-size: clamp(22px, 1.9vw, 28px); line-height: 1.25; letter-spacing: -.02em; }
.sn-caps { text-transform: uppercase; }
.sn label { font-family: inherit; }
.sn :focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.sn-shell { width: min(100% - 2 * var(--sn-gutter), 1280px); margin-inline: auto; }
.sn-section { padding: clamp(52px, 6.4vw, 96px) 0; }
.sn-section > .sn-shell:not(.sn-benefits, .sn-banner, .sn-reasons, .sn-like, .sn-faq, .sn-contact, .sn-story) > :first-child:not(:last-child) { margin-bottom: clamp(26px, 3.4vw, 52px); }
.sn-tint { background: var(--sn-tint); }
.sn-center { text-align: center; }
.sn-muted { color: var(--t-muted); }
.sn-slash { text-wrap: balance; }
.sn-sprig { width: 24px; height: 40px; }
.sn-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.sn-row-between { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 20px; }
.sn-row-between > strong { font-weight: 500; }
.sn-list { display: grid; gap: 8px; margin: 18px 0 0; padding: 0; list-style: none; }
.sn-list:empty { display: none; }
.sn-list li { padding-left: 18px; text-indent: -18px; }
.sn-list li::before { content: "/"; display: inline-block; width: 18px; text-indent: 0; }

/* name and value rows */
.sn-rows { margin: 0; }
.sn-rows > div { display: flex; justify-content: space-between; gap: 24px; padding: 14px 0; border-bottom: 1px solid var(--sn-line); }
.sn-rows :is(dt, dd) { margin: 0; }
.sn-rows dd { min-width: 0; text-align: right; overflow-wrap: anywhere; }
.sn-rows dt { flex: none; max-width: 50%; color: var(--t-muted); }
.sn-rows a:hover { text-decoration: underline; text-underline-offset: 4px; }

/* buttons */
.sn .sn-btn { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 8px; max-width: 100%; min-height: 50px; padding: 11px 26px; border: 1px solid var(--t-text); border-radius: 50px; background: var(--t-text); color: var(--t-bg); font-size: 16px; line-height: 1.25; cursor: pointer; transition: background .25s ease, color .25s ease; }
.sn .sn-btn:hover { background: transparent; color: var(--t-text); }
.sn .sn-btn-line { background: transparent; color: inherit; border-color: currentColor; }
.sn .sn-btn-line:hover { background: var(--t-text); border-color: var(--t-text); color: var(--t-bg); }
.sn .sn-back { min-height: 44px; padding: 8px 18px; font-size: 15px; }
.sn-back svg { rotate: 180deg; }
.sn .sn-round { display: grid; flex: none; place-items: center; width: 50px; height: 50px; padding: 0; border: 0; border-radius: 50%; background: var(--t-text); color: var(--t-bg); cursor: pointer; transition: scale .25s ease; }
.sn button:hover > .sn-round, .sn button.sn-round:hover { scale: 1.12; }
.sn-pills { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; width: 100%; }
.sn-pills::before, .sn-pills::after { content: ""; flex: 1; min-width: 20px; height: 1px; background: var(--sn-line); }
.sn .sn-pills button { min-height: 44px; padding: 8px 18px; border: 1px solid currentColor; border-radius: 50px; background: none; color: inherit; font-size: 13px; font-weight: 500; letter-spacing: .02em; line-height: 1.2; text-transform: uppercase; cursor: pointer; transition: background .25s ease, color .25s ease; }
.sn .sn-pills button:hover { background: var(--sn-tint); }
.sn .sn-pills button[aria-pressed="true"] { background: var(--t-text); border-color: var(--t-text); color: var(--t-bg); }

/* photos */
.sn .sn-photo { position: relative; display: block; width: 100%; padding: 0; overflow: hidden; border: 0; border-radius: var(--sn-r); background: var(--sn-tint); }
.sn button.sn-photo { cursor: pointer; }
.sn-photo > :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; transition: scale .8s cubic-bezier(.22,1,.36,1); }
.sn button.sn-photo:hover > img { scale: 1.05; }
.sn-photo > b { position: absolute; z-index: 1; top: 20px; left: 20px; padding: 6px 14px; border-radius: 50px; background: var(--t-accent); color: var(--t-accent-text, #111); font-size: 14px; font-weight: 500; }
.sn .sn-wide { aspect-ratio: 16 / 9; }
.sn-stack > div { position: absolute; inset: 0; opacity: 0; filter: blur(16px); scale: 1.05; transition: opacity .5s ease, filter .6s ease, scale .8s cubic-bezier(.22,1,.36,1); }
.sn-stack > div[data-on="true"] { opacity: 1; filter: none; scale: 1; }
.sn-stack > div > * { width: 100%; height: 100%; object-fit: cover; }
.sn-thumbs { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.sn .sn-thumbs button { width: 64px; height: 64px; padding: 0; overflow: hidden; border: 0; border-radius: 18px; background: var(--sn-tint); cursor: pointer; outline: 2px solid transparent; outline-offset: 2px; transition: outline-color .2s ease; }
.sn .sn-thumbs button:is([aria-pressed="true"], :focus-visible) { outline-color: currentColor; }
.sn .sn-thumbs button:hover { outline-color: var(--sn-line); }
.sn .sn-thumbs button[aria-pressed="true"]:hover { outline-color: currentColor; }
.sn-thumbs :is(img, .tp-ph) { width: 100%; height: 100%; object-fit: cover; }
/* a photo with its name written on it */
.sn .sn-cover { position: relative; display: block; width: 100%; padding: 0; border: 0; background: none; color: #fff; text-align: left; cursor: pointer; }
.sn .sn-cover::after { content: ""; position: absolute; inset: 40% 0 0; border-radius: 0 0 var(--sn-r) var(--sn-r); background: linear-gradient(transparent, rgba(0,0,0,.72)); pointer-events: none; }
.sn-cover-text { position: absolute; z-index: 1; inset: auto 100px clamp(22px, 2.6vw, 38px) clamp(22px, 2.6vw, 38px); }
.sn-cover-text > * { display: block; }
.sn-cover-text small { margin-bottom: 8px; font-size: 15px; }
.sn .sn-cover > .sn-round { position: absolute; z-index: 1; right: clamp(20px, 2.4vw, 34px); bottom: clamp(20px, 2.4vw, 34px); background: #fff; color: #111; }

/* shared primitives, re-skinned */
.sn .tp-card { border: 0; border-radius: clamp(24px, 2.6vw, 36px); background: var(--t-raised); box-shadow: none; }
.sn .tp-btn { min-height: 50px; border-radius: 50px; font-size: 16px; font-weight: 400; }
.sn .tp-btn:hover { box-shadow: none; }
.sn .tp-btn-primary { background: var(--t-text); color: var(--t-bg); }
.sn .tp-btn-sm { min-height: 44px; font-size: 15px; }
.sn .tp-eyebrow { font-size: 15px; font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--t-muted); }
.sn .tp-h3 { font-size: clamp(24px, 2.2vw, 32px); }
.sn .tp-label { font-size: 15px; font-weight: 400; }
.sn .tp-input { min-height: 50px; padding: 10px 16px; border: 1px solid var(--sn-line); border-radius: 14px; background: var(--t-bg); color: var(--t-text); font: inherit; font-size: 16px; }
.sn .tp-input:focus { border-color: var(--t-text); }
.sn textarea.tp-input { min-height: 130px; }
.sn .tp-ph { background: linear-gradient(#b9bbc1, var(--t-accent)); color: #111; font-family: inherit; font-weight: 400; }

/* header and phone menu */
.sn-header { display: flex; align-items: center; gap: 14px; min-height: 76px; padding: 10px var(--sn-gutter); }
.sn .sn-brand { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 44px; margin-right: auto; padding: 0; border: 0; background: none; color: inherit; font-size: 20px; letter-spacing: -.03em; cursor: pointer; }
.sn-brand span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sn-brand .sn-sprig { flex: none; width: 17px; height: 29px; }
.sn-brand img { width: auto; max-width: 200px; max-height: 44px; object-fit: contain; }
.sn-header nav { display: flex; gap: clamp(16px, 2vw, 30px); margin-right: 12px; }
.sn .sn-header nav button { min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font-size: 13px; font-weight: 500; letter-spacing: .02em; text-transform: uppercase; white-space: nowrap; cursor: pointer; }
.sn .sn-header nav button:is(:hover, [aria-current="page"]) { text-decoration: underline; text-underline-offset: 7px; }
.sn .sn-header .sn-btn { min-height: 44px; padding: 8px 20px; font-size: 13px; font-weight: 500; letter-spacing: .02em; text-transform: uppercase; }
.sn .sn-burger { display: none; flex: none; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.sn-drawer { position: fixed; inset: 0 auto 0 0; width: min(340px, 86vw); max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; border-radius: 0 var(--sn-r) var(--sn-r) 0; overflow-y: auto; overscroll-behavior: contain; background: var(--t-bg); color: var(--t-text); transform: translateX(-100%); transition: transform .35s cubic-bezier(.22,1,.36,1), overlay .35s allow-discrete, display .35s allow-discrete; }
.sn-drawer[open] { transform: none; }
.sn-drawer::backdrop { background: rgba(13,13,13,.5); backdrop-filter: blur(6px); }
@starting-style { .sn-drawer[open] { transform: translateX(-100%); } }
html:has(.sn-drawer[open]) { overflow: hidden; }
.sn-drawer > div { display: flex; flex-direction: column; min-height: 100%; padding: 16px 22px 28px; }
.sn .sn-drawer .sn-burger { display: grid; }
.sn-drawer nav { display: grid; justify-items: start; gap: 4px; margin: 18px 0 32px; }
.sn .sn-drawer nav button { padding: 8px 0; border: 0; background: none; color: inherit; font-size: 30px; letter-spacing: -.035em; line-height: 1.2; cursor: pointer; }
.sn .sn-drawer nav button[aria-current="page"] { font-style: italic; }
.sn .sn-drawer .sn-btn { width: 100%; margin-top: auto; }

/* hero */
.sn-hero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); min-height: clamp(600px, 100svh - 76px, 860px); }
.sn-hero-photos { display: flex; flex-direction: column; justify-content: center; gap: 16px; overflow: hidden; padding: 24px 0; background: var(--sn-tint); }
.sn-slide { overflow-x: auto; scrollbar-width: none; }
.sn-slide + .sn-slide { margin-left: -14%; }
.sn-slide > div { display: flex; width: max-content; }
.sn-slide img { width: auto; height: clamp(190px, 22.4vw, 330px); aspect-ratio: 13 / 10; margin-right: 16px; border-radius: clamp(24px, 2.6vw, 40px); object-fit: cover; }
.sn-hero-photos > .tp-ph { height: 100%; }
.sn-hero-text { display: flex; flex-direction: column; justify-content: space-between; gap: 48px; padding: clamp(44px, 8.4vw, 124px) clamp(20px, 4.4vw, 64px) clamp(20px, 2vw, 30px); text-align: center; }
.sn-hero-text > div:first-child { display: grid; justify-items: center; gap: 22px; }
.sn .sn-hero h1 { font-size: clamp(54px, 7vw, 106px); letter-spacing: -.055em; line-height: .96; text-wrap: balance; }
.sn .sn-hero h1[data-long="true"] { font-size: clamp(42px, 5vw, 76px); line-height: 1; }
.sn-hero-foot { display: grid; justify-items: center; gap: 18px; }
.sn-hero-foot p { max-width: 620px; text-wrap: balance; }

/* one room at a time */
.sn-like { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 5vw, 76px); align-items: center; }
.sn-like > :first-child { display: grid; justify-items: center; gap: 22px; text-align: center; }
.sn-like-photo { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 330px) minmax(0, 1fr); gap: 18px; align-items: center; width: 100%; }
.sn .sn-like-photo .sn-stack { aspect-ratio: 2 / 3; max-height: 500px; border-radius: clamp(48px, 7vw, 100px); }
.sn-like .sn-swap { min-height: 4.8em; max-width: 540px; text-wrap: balance; }
.sn-like .sn-swap strong { font-weight: 500; }
.sn-like-card { display: grid; justify-items: center; gap: 20px; }
.sn .sn-like-card .sn-stack { aspect-ratio: 4 / 5; max-height: 720px; }
.sn .sn-like-card .sn-cover-text { min-height: 0; max-width: none; }

/* gradient card */
.sn-banner { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(28px, 5vw, 76px); align-items: center; }
.sn-banner > :first-child { text-align: center; }
.sn-banner .sn-slash { margin-top: 18px; }
.sn-glow { --sn-x: 50%; --sn-y: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; min-height: clamp(440px, 48vw, 700px); padding: clamp(28px, 4vw, 60px); border-radius: var(--sn-r); background: radial-gradient(circle 460px at var(--sn-x) var(--sn-y), color-mix(in srgb, var(--t-accent) 70%, #fff), transparent), linear-gradient(#b4b6bd, var(--t-accent)); color: #111; text-align: center; }
.sn .sn-glow .sn-btn { margin-top: 12px; background: #111; border-color: #111; color: #fff; }
.sn .sn-glow .sn-btn:hover { background: #fff; border-color: #fff; color: #111; }
.sn .sn-note { min-height: 0; padding-block: clamp(44px, 6vw, 90px); }
.sn-note > * + p { max-width: 580px; }

/* reasons */
.sn-reasons { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 5vw, 76px); align-items: center; }
.sn .sn-reasons .sn-stack { aspect-ratio: 1; }
.sn-reasons > :last-child { display: grid; justify-items: center; gap: 26px; text-align: center; }
.sn-reasons .sn-swap { max-width: 480px; min-height: 5em; text-wrap: balance; }

/* included, and opening hours */
.sn-benefits { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(32px, 5vw, 76px); }
.sn-benefits-side { display: flex; flex-direction: column; justify-content: space-between; gap: 40px; }
.sn .sn-benefits-side h3 { margin-bottom: 14px; color: var(--t-muted); font-size: 16px; letter-spacing: 0; line-height: 1.4; }
.sn-icons { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 14px; margin: 0; padding: 0; list-style: none; line-height: 1.3; }
.sn-icons li { display: flex; align-items: center; gap: 10px; min-width: 0; }
.sn-icons svg { flex: none; width: 30px; height: 30px; }
.sn-benefits h2 + p { max-width: 620px; margin: 16px 0 clamp(24px, 3vw, 40px); }

/* steps: a plain grid first, thrown cards where the browser can tie motion to scrolling */
.sn-steps { background: var(--sn-dark); color: #fff; }
.sn-steps > div { padding: clamp(60px, 7vw, 110px) var(--sn-gutter); }
.sn .sn-steps h2 { font-size: clamp(52px, 11vw, 168px); letter-spacing: -.055em; line-height: 1; text-align: center; }
.sn-steps ol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(250px, 100%), 1fr)); gap: 18px; margin: 48px 0 0; padding: 0; list-style: none; }
.sn-steps li { display: grid; align-content: start; gap: 10px; padding: 28px; border-radius: 28px; background: #f9f5f4; color: #111; }
/* cards in a pile need different colours to read as separate cards */
.sn-steps li:nth-child(3n + 2) { background: color-mix(in srgb, var(--t-accent) 82%, #fff); color: var(--t-accent-text, #111); }
.sn-steps li:nth-child(3n) { background: #c3c5cb; }
.sn-steps li b { font-size: 30px; font-weight: 400; line-height: 1; }
.sn .sn-steps li h3 { margin-top: 22px; font-size: 25px; letter-spacing: -.02em; }

/* opening text */
.sn-story { display: grid; justify-items: center; gap: 34px; }
.sn-ink { max-width: 1040px; text-align: center; font-size: clamp(28px, 3.2vw, 48px); letter-spacing: -.03em; line-height: 1.25; view-timeline: --sn-ink; text-wrap: balance; }
.sn-story > div { display: grid; gap: 18px; max-width: 760px; font-size: clamp(18px, 1.6vw, 22px); }

/* reviews */
.sn-reviews { overflow: clip; text-align: center; }
.sn-rating { display: grid; justify-items: center; gap: 10px; }
.sn-rating strong { font-size: clamp(92px, 10vw, 148px); font-weight: 400; letter-spacing: -.06em; line-height: .95; }
.sn-rating svg { color: var(--t-text); }
.sn-deck { display: grid; width: min(720px, 100%); margin: clamp(44px, 5vw, 72px) auto 0; }
.sn-deck figure { display: flex; grid-area: 1 / 1; flex-direction: column; justify-content: center; gap: 22px; min-height: 290px; margin: 0; padding: clamp(26px, 4vw, 56px); border: 1px solid var(--sn-line); border-radius: 32px; background: var(--t-bg); box-shadow: 0 10px 40px rgba(13,13,13,.08); transition: transform .7s cubic-bezier(.22,1,.36,1), opacity .45s ease; }
.sn-deck figure[data-place="0"] { z-index: 3; transform: rotate(-1deg); }
.sn-deck figure[data-place="1"] { z-index: 2; transform: rotate(3deg); }
.sn-deck figure[data-place="2"] { z-index: 1; transform: rotate(-5deg); }
.sn-deck figure[data-place="under"] { opacity: 0; }
.sn-deck figure[data-place="gone"] { z-index: 4; opacity: 0; transform: translate(-18%, -70%) rotate(-16deg); }
.sn-deck figure:not([data-place="0"]) { pointer-events: none; }
.sn .sn-deck blockquote { margin: 0; text-wrap: balance; }
.sn-deck figcaption { color: var(--t-muted); }
.sn-deck-nav { display: flex; align-items: center; justify-content: center; gap: 18px; margin-top: 40px; }
.sn-deck-nav span { min-width: 3.2em; font-variant-numeric: tabular-nums; }
.sn-deck-nav button:first-child svg { rotate: 180deg; }
.sn-reviews .sn-shell > .sn-btn { margin-top: 34px; }

/* cards */
.sn-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(40px, 5vw, 68px) clamp(18px, 2.4vw, 34px); }
.sn .sn-cards .sn-photo { margin-bottom: 20px; aspect-ratio: 4 / 3; }
.sn-cards > :last-child:nth-child(odd) { grid-column: 1 / -1; }
.sn .sn-cards > :last-child:nth-child(odd) .sn-photo { aspect-ratio: 21 / 9; }
.sn-cards p { margin-top: 6px; color: var(--t-muted); }
.sn-cards .sn-btn { margin-top: 18px; }
.sn .sn-photo > .sn-second { position: absolute; inset: 0; opacity: 0; transition: opacity .5s ease, scale .8s cubic-bezier(.22,1,.36,1); }
.sn-photo > .sn-round { position: absolute; right: 20px; bottom: 20px; opacity: 0; translate: 0 10px; transition: opacity .3s ease, translate .3s ease, scale .25s ease; }
.sn button.sn-photo:is(:hover, :focus-visible) > :is(.sn-second, .sn-round), .sn .sn-cover > .sn-round { opacity: 1; translate: none; }
.sn-services { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(18px, 2.4vw, 34px); }
.sn .sn-services .sn-photo { aspect-ratio: 1; }

/* photos */
.sn-bento { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: clamp(150px, 19vw, 280px); gap: 16px; }
.sn-bento > :first-child { grid-area: span 2 / span 2; }
.sn-bento > :first-child:last-child { grid-column: 1 / -1; }
.sn-gallery { columns: 3; column-gap: 16px; }
.sn-gallery > * { margin-bottom: 16px; break-inside: avoid; }

/* questions */
.sn-faq { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(24px, 5vw, 76px); align-items: start; }
.sn-faq details { margin-bottom: 10px; border-radius: 28px; background: var(--sn-tint); interpolate-size: allow-keywords; }
.sn-faq summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 26px; border-radius: 28px; font-size: clamp(18px, 1.5vw, 21px); line-height: 1.3; list-style: none; cursor: pointer; }
.sn-faq summary::-webkit-details-marker { display: none; }
.sn-faq summary svg { flex: none; transition: rotate .3s ease; }
.sn-faq details[open] summary svg { rotate: 45deg; }
.sn-faq details p { max-width: 760px; padding: 0 26px 24px; white-space: pre-line; }
.sn-faq details::details-content { height: 0; overflow: clip; transition: height .35s ease, content-visibility .35s allow-discrete; }
.sn-faq details[open]::details-content { height: auto; }

/* contact */
.sn-contact { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 5vw, 76px); }
.sn-contact > :only-child { grid-column: 1 / -1; }
.sn-contact h2 + p { margin: 18px 0 22px; }
.sn-contact .sn-actions { margin-top: 30px; }
.sn .sn-contact .sn-photo { min-height: clamp(340px, 40vw, 580px); }
.sn .sn-contact .sn-photo > * { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }

/* inner pages */
.sn-head { display: grid; justify-items: center; gap: 20px; padding-block: clamp(36px, 5.4vw, 84px) clamp(32px, 4vw, 60px); text-align: center; }
.sn-head > p { max-width: 720px; white-space: pre-line; text-wrap: balance; }
.sn-head .sn-pills { margin-top: 12px; }
.sn-item, .sn-form-page { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 5vw, 76px); align-items: start; padding-block: clamp(16px, 2.4vw, 36px) clamp(40px, 5vw, 76px); }
.sn-item-photos { position: sticky; top: 24px; display: grid; gap: 16px; }
.sn .sn-item-main { display: block; width: 100%; padding: 0; border: 0; border-radius: var(--sn-r); background: none; cursor: zoom-in; }
.sn .sn-item-main .sn-stack { aspect-ratio: 5 / 6; max-height: calc(100vh - 130px); min-height: 320px; }
.sn-item > :last-child { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: 18px; }
.sn-item > :last-child > section { width: 100%; margin-top: 18px; }
.sn-item section > h2 { margin-bottom: 14px; }
.sn-item-text { white-space: pre-line; }
.sn-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.sn-tags li { padding: 7px 16px; border: 1px solid var(--sn-line); border-radius: 50px; font-size: 15px; }
.sn-form { padding: clamp(22px, 2.8vw, 40px); border-radius: clamp(24px, 2.8vw, 40px); background: var(--sn-tint); }
.sn-form > p { margin-bottom: 22px; }
.sn .sn-form .tp-card { padding: 0; background: none; }
.sn-form-page h1 + p { margin-top: 18px; }
.sn-form-page p + p { margin-top: 12px; }
.sn-form-page section { margin-top: 34px; }
.sn-form-page section > h2 { margin-bottom: 20px; }
.sn .sn-form-page > .sn-photo { position: sticky; top: 24px; aspect-ratio: 4 / 5; max-height: calc(100vh - 48px); }
.sn #sn-form { scroll-margin-top: 24px; }
.sn-values { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 18px; }
.sn-values > * { padding: clamp(24px, 2.8vw, 40px); border-radius: 32px; background: var(--t-bg); }
.sn-values p { margin-top: 12px; white-space: pre-line; }
.sn-founders { display: grid; gap: clamp(36px, 4.4vw, 64px); }
.sn-founders > * { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(20px, 5vw, 76px); align-items: center; }
.sn .sn-founders .sn-photo { aspect-ratio: 4 / 5; }
.sn-founders p { margin-top: 10px; }
.sn-team { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); gap: clamp(28px, 3vw, 44px) clamp(16px, 2vw, 28px); }
.sn .sn-team .sn-photo { margin-bottom: 18px; aspect-ratio: 4 / 5; }
.sn-team p { color: var(--t-muted); }
.sn-job { display: grid; justify-items: start; gap: 20px; max-width: 860px; padding-block: 16px clamp(40px, 5vw, 76px); }
.sn-job > * { max-width: 100%; }
.sn-job .sn-form { width: 100%; margin-top: 14px; }
.sn-job .sn-form > h2 { margin-bottom: 18px; }
.sn-jobs > section { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 16px clamp(20px, 5vw, 76px); padding: 26px 0; border-top: 1px solid var(--sn-line); }
.sn .sn-jobs button { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; margin-bottom: 10px; padding: 20px 22px 20px 28px; border: 0; border-radius: 28px; background: var(--sn-tint); color: inherit; text-align: left; cursor: pointer; }
.sn-jobs :is(strong, small) { display: block; font-weight: 400; }
.sn-jobs small { margin-top: 4px; color: var(--t-muted); font-size: 15px; }

/* footer */
.sn-footer { padding: clamp(48px, 5.4vw, 80px) 0 28px; background: var(--sn-dark); color: #fff; }
.sn-footer-top { display: grid; grid-template-columns: minmax(0, 2fr) repeat(auto-fit, minmax(170px, 1fr)); gap: 36px clamp(24px, 3vw, 44px); }
.sn-footer-top > div { display: grid; align-content: start; justify-items: start; }
.sn .sn-footer-top .sn-brand { max-width: 100%; margin-bottom: 14px; font-size: 26px; }
.sn-footer-top > :first-child p { max-width: 300px; color: rgba(255,255,255,.72); }
.sn .sn-footer h2 { margin-bottom: 10px; color: rgba(255,255,255,.62); font-size: 15px; letter-spacing: 0; line-height: 1.5; }
.sn .sn-footer-top > div:not(:first-child) :is(button, a, p) { padding: 5px 0; border: 0; background: none; color: inherit; font-size: 16px; text-align: left; overflow-wrap: anywhere; }
.sn-footer-top button { cursor: pointer; }
.sn .sn-footer-top :is(button, a):hover { text-decoration: underline; text-underline-offset: 5px; }
.sn-footer-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; margin-top: clamp(40px, 5vw, 72px); padding: 18px 64px 0 0; border-top: 1px solid rgba(255,255,255,.16); }
.sn-footer-end small { color: rgba(255,255,255,.72); font-size: 14px; }
.sn-social { display: flex; flex-wrap: wrap; }
.sn-social > * { display: grid; place-items: center; width: 44px; height: 44px; }

@media (prefers-reduced-motion: no-preference) {
  .sn-slide { overflow: hidden; }
  .sn-slide > div { animation: snSlide var(--sn-time) linear infinite; }
  .sn-slide + .sn-slide > div { animation-direction: reverse; }
  .sn-slide:hover > div { animation-play-state: paused; }
  .sn-hero-photos, .sn-hero-text > div > *, .sn-enter, .sn-swap { animation: snFocus .8s cubic-bezier(.22,1,.36,1) backwards; }
  .sn-hero-text > div > :nth-child(2) { animation-delay: .12s; }
  .sn-hero-text > div > :nth-child(3) { animation-delay: .22s; }
  .sn-hero-text > div > :nth-child(4) { animation-delay: .34s; }
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .sn-ink span { animation: snInk linear both; animation-timeline: --sn-ink; animation-range: cover calc(16% + 26% * var(--sn-w)) cover calc(24% + 26% * var(--sn-w)); }
    /* one screen to read the first card, then most of a screen for each throw */
    .sn-steps { height: calc(100vh + (var(--sn-n) - 1) * 70vh); view-timeline: --sn-steps; }
    .sn-steps > div { position: sticky; top: 0; display: grid; place-content: center; justify-items: center; height: 100vh; padding-block: 0; overflow: hidden; }
    .sn-steps ol { grid-template-columns: min(500px, 82vw); margin: clamp(20px, 4vh, 44px) 0 0; }
    .sn-steps li { grid-area: 1 / 1; z-index: calc(20 - var(--sn-i)); min-height: clamp(230px, 36vh, 320px); padding: clamp(28px, 3vw, 44px); border-radius: 36px; box-shadow: 0 14px 40px rgba(0,0,0,.28); rotate: calc(-4deg + 5deg * var(--sn-i)); }
    .sn .sn-steps li h3 { margin-top: auto; font-size: clamp(26px, 2.6vw, 38px); }
    .sn-steps li { align-content: stretch; grid-template-rows: 1fr auto auto; }
    .sn-steps li p { font-size: 18px; }
    .sn-steps li:not(:last-child) { animation: snThrow ease-in both; animation-timeline: --sn-steps; animation-range: contain calc(100% * (var(--sn-i) + .15) / (var(--sn-n) - 1)) contain calc(100% * (var(--sn-i) + .95) / (var(--sn-n) - 1)); }
  }
}
@keyframes snSlide { to { transform: translateX(-50%); } }
@keyframes snFocus { from { opacity: 0; filter: blur(14px); } }
@keyframes snInk { from { opacity: .2; } }
@keyframes snThrow { to { transform: translateY(-105vh) rotate(-22deg); } }

@media (max-width: 1040px) {
  .sn-header nav { display: none; }
  .sn .sn-burger { display: grid; }
}
@media (max-width: 860px) {
  .sn-hero, .sn-like, .sn-banner, .sn-reasons, .sn-benefits, .sn-faq, .sn-contact, .sn-item, .sn-form-page { grid-template-columns: minmax(0, 1fr); }
  .sn-hero-photos { order: 1; padding: 20px 0; }
  .sn-hero-text { padding: 40px var(--sn-gutter) 32px; }
  .sn-slide img { height: 190px; }
  .sn-item-photos, .sn .sn-form-page > .sn-photo { position: static; }
  .sn .sn-item-main .sn-stack { aspect-ratio: 1; }
  .sn .sn-form-page > .sn-photo { aspect-ratio: 4 / 3; }
  .sn .sn-like-card .sn-stack { aspect-ratio: 1; }
  .sn-benefits > :last-child { order: -1; }
  .sn-gallery { columns: 2; }
  .sn-footer-top { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sn-footer-top > :is(:first-child, :last-child) { grid-column: 1 / -1; }
}
@media (max-width: 640px) {
  .sn-cards, .sn-services, .sn-founders > *, .sn-jobs > section { grid-template-columns: minmax(0, 1fr); }
  .sn .sn-cards > :last-child:nth-child(odd) .sn-photo { aspect-ratio: 4 / 3; }
  .sn-team { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sn .sn-header { gap: 8px; }
  .sn .sn-header .sn-btn { padding: 8px 15px; font-size: 12px; }
  .sn-pills::before, .sn-pills::after { display: none; }
  .sn .sn-pills button { padding: 8px 14px; font-size: 12px; }
  .sn-like-photo { grid-template-columns: minmax(0, 1fr) minmax(0, 190px) minmax(0, 1fr); gap: 10px; font-size: 14px; line-height: 1.35; }
  .sn-photo > .sn-round { opacity: 1; translate: none; }
  .sn-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 38vw; gap: 10px; }
  .sn-contact .sn-actions .sn-btn { flex: 1; padding-inline: 12px; }
  .sn-deck figure { min-height: 330px; }
}
`;
