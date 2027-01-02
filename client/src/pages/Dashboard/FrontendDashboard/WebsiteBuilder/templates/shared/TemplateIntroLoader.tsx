import React, { useEffect, useMemo, useState } from "react";

type LoaderSpec = {
  label: string;
  kicker: string;
  motif: string;
  bg: string;
  fg: string;
  accent: string;
  font: string;
  /** How long the loader stays mounted, when it is not the standard 1.32s. */
  duration?: number;
  /** When the page starts to show behind the loader, for templates that time their hero to it. */
  revealAt?: number;
  /** Play again on every visit to Home, not only once per page load. */
  replayOnHome?: boolean;
};

const LOADER_SPECS: Record<string, LoaderSpec> = {
  default: { label: "Classic", kicker: "Welcome", motif: "classic", bg: "#f4f6f8", fg: "#172033", accent: "#2563eb", font: "'Poppins', sans-serif" },
  "minimal-swiss": { label: "Minimal Swiss", kicker: "Edition 01", motif: "swiss", bg: "#ffffff", fg: "#090909", accent: "#d7263d", font: "'Inter', sans-serif" },
  "fresh-studio": { label: "Fresh Studio", kicker: "Fresh ideas loading", motif: "fresh", bg: "#f7fff8", fg: "#0e0e0e", accent: "#d94b4b", font: "'Inter', sans-serif" },
  savor: { label: "Savor", kicker: "A table is waiting", motif: "savor", bg: "#fff7ed", fg: "#2a1a12", accent: "#e4572e", font: "'Bricolage Grotesque', sans-serif" },
  restobar: { label: "Restobar", kicker: "Welcome", motif: "savor", bg: "#101519", fg: "#f5f0e9", accent: "#c29a77", font: "'Playfair Display', Georgia, serif" },
  wayfarer: { label: "Wayfarer", kicker: "Your stay starts here", motif: "wayfarer", bg: "#f3fbfa", fg: "#0c2a2e", accent: "#f26b3a", font: "'Sora', sans-serif" },
  travigo: { label: "Travigo", kicker: "Ready for departure", motif: "travigo", bg: "#f5f3ed", fg: "#111111", accent: "#b6dc26", font: "'Manrope', sans-serif" },
  haven: { label: "Haven", kicker: "Come on in", motif: "haven", bg: "#f4f1ea", fg: "#26312b", accent: "#5b7f6a", font: "'Fraunces', Georgia, serif" },
  camelia: { label: "Camelia", kicker: "A quieter arrival", motif: "camelia", bg: "#f6f3ec", fg: "#2b2a26", accent: "#8a9a86", font: "'Poppins', sans-serif" },
  commons: { label: "Commons", kicker: "Making space", motif: "commons", bg: "#f6f7f9", fg: "#0b1f3a", accent: "#ffc21a", font: "'Plus Jakarta Sans', sans-serif" },
  huddle: { label: "Huddle", kicker: "Your room is nearly ready", motif: "huddle", bg: "#f5f6f8", fg: "#14161a", accent: "#3b6cf0", font: "'Sora', sans-serif" },
  workhub: { label: "WorkHub", kicker: "Preparing your workspace", motif: "huddle", bg: "#f0f2fb", fg: "#242839", accent: "#285fe2", font: "'Outfit', sans-serif" },
  "warm-organic": { label: "Warm Organic", kicker: "Rooted in good things", motif: "organic", bg: "#f1e6d3", fg: "#2b211a", accent: "#b85c38", font: "Georgia, serif" },
  "emerald-studio": { label: "Emerald Studio", kicker: "Shaping something clear", motif: "emerald", bg: "#36577f", fg: "#ffffff", accent: "#dbeafe", font: "'Fraunces', Georgia, serif" },
  "figma-make": { label: "Emerald Studio", kicker: "Shaping something clear", motif: "emerald", bg: "#36577f", fg: "#ffffff", accent: "#dbeafe", font: "'Fraunces', Georgia, serif" },
  lodge: { label: "Lodge", kicker: "Settle in", motif: "lodge", bg: "#f5f3ee", fg: "#1c1f21", accent: "#7fa388", font: "'Inter', sans-serif" },
  "cali-hostel": { label: "Cali Hostel", kicker: "Checking in", motif: "cali", bg: "#f2eadb", fg: "#171711", accent: "#e86d43", font: "'Instrument Serif', Georgia, serif" },
  orchard: { label: "Orchard Living", kicker: "Welcome home", motif: "lodge", bg: "#fafaf9", fg: "#353b41", accent: "#9aa88f", font: "'Outfit', sans-serif" },
  realty: { label: "Realty", kicker: "", motif: "realty", bg: "#2c2c2c", fg: "#ffffff", accent: "#ffffff", font: "'Plus Jakarta Sans', sans-serif", duration: 2800, revealAt: 1600, replayOnHome: true },
  santai: { label: "Santai", kicker: "\\ Take your time /", motif: "santai", bg: "#ffffff", fg: "#0d0d0d", accent: "#eccbbb", font: "'Inter Tight', sans-serif", duration: 2300 },
  flex: { label: "Flex", kicker: "Your table is being set", motif: "flex", bg: "#dd7659", fg: "#111111", accent: "#fbe3c0", font: "'Newsreader', Georgia, serif", duration: 2500 },
  realsto: { label: "Realsto", kicker: "We left the lights on", motif: "realsto", bg: "#1a2767", fg: "#ffffff", accent: "#cfc9ff", font: "'Urbanist', sans-serif", duration: 2600 },
  cabin: { label: "Cabin", kicker: "Somewhere good to stay", motif: "cabin", bg: "#161616", fg: "#efefef", accent: "#eeac3f", font: "'Nyghtserif', Georgia, serif", duration: 2400 },
  coplace: { label: "CoPlace", kicker: "Better together", motif: "coplace", bg: "#edf8fa", fg: "#10292d", accent: "#28c49a", font: "'Raleway', sans-serif", duration: 2500 },
  italiano: { label: "Italiano", kicker: "Un momento, per favore", motif: "italiano", bg: "#131211", fg: "#f5f0e9", accent: "#d4ae74", font: "'Great Vibes', cursive", duration: 2700 },
  tinyhome: { label: "Tiny Home", kicker: "Almost home", motif: "tinyhome", bg: "#353932", fg: "#ffffff", accent: "#ffcf70", font: "'Spinnaker', sans-serif", duration: 2500 },
  space128: { label: "Space 128", kicker: "Every square in its place", motif: "space128", bg: "#e8e1d9", fg: "#0b0b0b", accent: "#ff8000", font: "'Albert Sans', sans-serif", duration: 2550 },
  housemarket: { label: "HouseMarket", kicker: "Finding your place", motif: "housemarket", bg: "#212121", fg: "#ffffff", accent: "#ffffff", font: "'Manrope', sans-serif", duration: 2500 },
  destinflow: { label: "DestinFlow", kicker: "Your stay is waiting", motif: "lodge", bg: "#ffffff", fg: "#666b73", accent: "#3ba7da", font: "'Cormorant Garamond', Georgia, serif" },
};

const playedLoaders = new Map<string, number>();

const HOME_PATH = /\/(website-preview|live-demo|page\/home)\/?$/;

/** Whether opening this path should play the template's loader again. */
export const replaysIntro = (themeVariant: string, pathname: string): boolean =>
  Boolean(LOADER_SPECS[themeVariant]?.replayOnHome) && HOME_PATH.test(pathname);

/** Seconds until a template's loader starts to open; 0 once it has, or when the template has none. */
export const introDelay = (themeVariant: string): number => {
  const revealAt = LOADER_SPECS[themeVariant]?.revealAt || 0;
  const startedAt = playedLoaders.get(themeVariant);
  return Math.max(0, startedAt === undefined ? revealAt : startedAt + revealAt - Date.now()) / 1000;
};

const LOADER_CSS = String.raw`
  .template-intro-loader{--til-bg:#fff;--til-fg:#111;--til-accent:#2563eb;position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:var(--til-bg);color:var(--til-fg);animation:tilExit .24s ease 1.02s both}
  .template-intro-loader::before{content:"";position:absolute;inset:-40%;background:radial-gradient(circle at 50% 48%,color-mix(in srgb,var(--til-accent) 13%,transparent),transparent 36%);animation:tilBreathe 1s ease both}
  .til-stage{position:relative;display:flex;min-width:min(78vw,360px);flex-direction:column;align-items:center;text-align:center}
  .til-kicker{margin-bottom:18px;font:700 10px/1.2 inherit;letter-spacing:.2em;text-transform:uppercase;opacity:.62;animation:tilRise .5s ease both}
  .til-symbol{position:relative;width:76px;height:76px;margin-bottom:21px}
  .til-symbol i{position:absolute;display:block;background:var(--til-accent)}
  .til-name{max-width:min(86vw,560px);font:600 clamp(28px,5vw,54px)/.95 inherit;letter-spacing:-.045em;animation:tilRise .55s .08s ease both}
  .til-progress{width:112px;height:2px;margin-top:26px;overflow:hidden;background:color-mix(in srgb,var(--til-fg) 14%,transparent)}
  .til-progress i{display:block;width:100%;height:100%;background:var(--til-accent);transform-origin:left;animation:tilProgress 1s cubic-bezier(.65,0,.35,1) both}
  .til--classic .til-symbol i{left:8px;height:4px;transform-origin:left;animation:tilLine .55s ease both}
  .til--classic .til-symbol i:nth-child(1){top:18px;width:60px}.til--classic .til-symbol i:nth-child(2){top:36px;width:44px;animation-delay:.08s}.til--classic .til-symbol i:nth-child(3){top:54px;width:54px;animation-delay:.16s}
  .til--swiss .til-symbol{border:1px solid var(--til-fg)}.til--swiss .til-symbol::before{content:"01";position:absolute;top:8px;left:9px;font:800 20px/1 inherit}.til--swiss .til-symbol::after{content:"";position:absolute;right:8px;bottom:8px;width:22px;height:22px;border-radius:50%;background:var(--til-accent);animation:tilDot .6s ease both}.til--swiss .til-symbol i:first-child{left:0;top:37px;width:100%;height:1px}.til--swiss .til-symbol i:nth-child(2){left:37px;top:0;width:1px;height:100%}
  .til--fresh .til-symbol i{inset:18px;border-radius:50%;background:var(--til-accent);animation:tilDot .62s ease both}.til--fresh .til-symbol::before,.til--fresh .til-symbol::after{content:"";position:absolute;inset:9px;border:1px solid var(--til-accent);border-radius:50%;animation:tilRing .85s ease-out both}.til--fresh .til-symbol::after{inset:0;animation-delay:.12s}
  .til--savor .til-symbol{border:2px solid var(--til-fg);border-radius:50%}.til--savor .til-symbol::before{content:"";position:absolute;inset:11px;border:1px solid color-mix(in srgb,var(--til-fg) 45%,transparent);border-radius:50%}.til--savor .til-symbol::after{content:"";position:absolute;top:5px;right:4px;width:15px;height:8px;border-radius:100% 0 100% 0;background:var(--til-accent);transform:rotate(28deg);animation:tilLeaf .65s ease both}
  .til--wayfarer .til-symbol{height:54px;margin-top:12px;border-top:2px dashed var(--til-fg);transform:rotate(-9deg)}.til--wayfarer .til-symbol::after{content:"";position:absolute;top:-7px;left:0;width:12px;height:12px;border:3px solid var(--til-accent);border-radius:50% 50% 50% 0;background:var(--til-bg);transform:rotate(-36deg);animation:tilTravel .9s ease-in-out both}
  .til--travigo .til-symbol{display:grid;place-items:center;border:2px solid var(--til-fg);border-radius:50%;transform:rotate(-8deg);animation:tilStamp .55s ease both}.til--travigo .til-symbol::before{content:"GO";display:grid;place-items:center;position:absolute;inset:7px;border:1px dashed var(--til-fg);border-radius:50%;font:800 19px/1 inherit;color:var(--til-accent)}
  .til--haven .til-symbol{overflow:hidden;border:2px solid var(--til-fg);border-bottom:0;border-radius:38px 38px 0 0}.til--haven .til-symbol i{bottom:0;width:50%;height:65%;background:var(--til-accent);animation:tilDoor .72s ease both}.til--haven .til-symbol i:first-child{left:0;transform-origin:left}.til--haven .til-symbol i:nth-child(2){right:0;transform-origin:right}
  .til--camelia .til-symbol{animation:tilTurn .9s ease both}.til--camelia .til-symbol i{left:28px;top:6px;width:20px;height:32px;border-radius:100% 0;background:var(--til-accent);transform-origin:10px 32px}.til--camelia .til-symbol i:nth-child(2){transform:rotate(90deg)}.til--camelia .til-symbol i:nth-child(3){transform:rotate(180deg)}.til--camelia .til-symbol i:nth-child(4){transform:rotate(270deg)}
  .til--commons .til-symbol{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.til--commons .til-symbol i{position:relative;inset:auto;width:35px;height:35px;background:var(--til-fg);animation:tilTile .45s ease both}.til--commons .til-symbol i:nth-child(2){background:var(--til-accent);animation-delay:.08s}.til--commons .til-symbol i:nth-child(3){animation-delay:.16s}.til--commons .til-symbol i:nth-child(4){animation-delay:.24s}
  .til--huddle .til-symbol{border:2px solid var(--til-fg);border-radius:50%}.til--huddle .til-symbol::before,.til--huddle .til-symbol::after{content:"";position:absolute;left:36px;top:15px;width:2px;height:23px;background:var(--til-accent);transform-origin:bottom;animation:tilHand .9s ease both}.til--huddle .til-symbol::after{top:26px;height:12px;background:var(--til-fg);animation-duration:.65s}
  .til--organic .til-symbol::before,.til--organic .til-symbol::after{content:"";position:absolute;bottom:10px;width:35px;height:52px;border:2px solid var(--til-accent)}.til--organic .til-symbol::before{left:7px;border-radius:100% 0 100% 0;transform-origin:bottom right;animation:tilLeaf .7s ease both}.til--organic .til-symbol::after{right:7px;border-radius:0 100% 0 100%;transform-origin:bottom left;animation:tilLeaf .7s .12s ease both}
  .til--emerald .til-symbol::before{content:"";position:absolute;inset:8px;background:linear-gradient(135deg,var(--til-accent),color-mix(in srgb,var(--til-accent) 18%,transparent));clip-path:polygon(50% 0,100% 35%,78% 100%,22% 100%,0 35%);animation:tilGem .85s ease both}.til--emerald .til-symbol::after{content:"";position:absolute;inset:20px;border:1px solid var(--til-bg);clip-path:polygon(50% 0,100% 35%,78% 100%,22% 100%,0 35%)}
  .til--lodge .til-symbol::before{content:"";position:absolute;inset:4px;background:var(--til-fg);clip-path:polygon(50% 0,100% 92%,94% 92%,50% 12%,6% 92%,0 92%);animation:tilRise .6s ease both}.til--lodge .til-symbol::after{content:"";position:absolute;left:19px;right:19px;top:44px;height:2px;background:var(--til-accent);animation:tilLine .55s .15s ease both}
  .til--cali .til-symbol{display:grid;place-items:center;border:2px solid var(--til-fg);border-radius:50%;animation:tilStamp .55s ease both}.til--cali .til-symbol::before{content:"STAY";display:grid;place-items:center;position:absolute;inset:6px;border:1px dashed var(--til-fg);border-radius:50%;font:800 14px/1 inherit;letter-spacing:.12em;color:var(--til-accent)}
  .til--realty{background:none;animation:none;pointer-events:none}
  .template-intro-loader.til--realty::before,.til--realty::after{content:"";position:absolute;inset:0 0 calc(50% - 1px);background:var(--til-bg);animation:tilSplit 1.1s cubic-bezier(.76,0,.24,1) 1.6s both}
  .til--realty::after{inset:calc(50% - 1px) 0 0;--til-split:100%}
  .til--realty .til-stage{z-index:1;overflow:hidden}.til--realty .til-kicker,.til--realty .til-symbol,.til--realty .til-progress{display:none}
  .til--realty .til-name{font-weight:600;font-size:clamp(26px,3vw,38px);line-height:1.3;letter-spacing:-.02em;animation:tilLift .6s cubic-bezier(.22,1,.36,1) .15s both,tilFade .3s ease 1.15s forwards}
  .til--santai{animation:tilFocus .8s ease 1.5s both}.til--santai::before{animation:tilBreathe 1s ease both,tilFade .4s ease 1.4s forwards}
  .til--santai .til-stage{animation:tilFade .35s ease 1.4s forwards}.til--santai .til-progress{display:none}
  .til--santai .til-symbol{width:44px;height:74px}.til--santai .til-symbol i{width:20px;height:24px;border:2px solid var(--til-fg);background:none;animation:tilSprout .5s cubic-bezier(.22,1,.36,1) both}
  .til--santai .til-symbol i:nth-child(1){left:21px;top:20px;width:2px;height:54px;border:0;background:var(--til-fg);transform-origin:bottom;animation:tilStem .7s ease both}
  .til--santai .til-symbol i:nth-child(2){left:22px;top:36px;border-radius:100% 0;transform-origin:0 100%;animation-delay:.3s}.til--santai .til-symbol i:nth-child(3){left:2px;top:20px;border-radius:0 100%;transform-origin:100% 100%;animation-delay:.45s}.til--santai .til-symbol i:nth-child(4){left:22px;top:2px;border-radius:100% 0;transform-origin:0 100%;animation-delay:.6s}
  .til--santai .til-name{font-weight:400;font-size:clamp(44px,6vw,88px);line-height:1.05;letter-spacing:-.055em;animation:tilSharpen .9s .25s ease both}
  .til--santai .til-kicker{order:1;margin:18px 0 0;font-weight:400;font-size:16px;letter-spacing:0;text-transform:none;opacity:1;animation-delay:.6s}
  @keyframes tilFocus{from{backdrop-filter:blur(26px)}to{background:transparent;backdrop-filter:blur(0)}}@keyframes tilStem{from{transform:scaleY(0)}}@keyframes tilSprout{from{transform:scale(0)}}@keyframes tilSharpen{from{opacity:0;filter:blur(16px)}}
  .til--flex,.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome{overflow:clip}
  .template-intro-loader:is(.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome)::before{content:none}
  :is(.til--flex,.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome) .til-progress{display:none}
  :is(.til--flex,.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome) .til-kicker{order:1;margin:18px 0 0;font-weight:400;font-size:16px;letter-spacing:0;text-transform:none;opacity:1;animation-delay:.6s}
  :is(.til--flex,.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome) .til-name{line-height:1.08;letter-spacing:-.02em;animation-delay:.35s}
  .til--flex{background:none;animation:none;pointer-events:none}
  .template-intro-loader.til--flex::before,.til--flex::after{content:"";position:absolute;inset:0 calc(50% - 1px) 0 0;background:var(--til-bg);animation:tilDoors .9s cubic-bezier(.76,0,.24,1) 1.55s both}
  .template-intro-loader.til--flex::after{inset:0 0 0 calc(50% - 1px);--til-split:100%}
  .til--flex .til-stage{z-index:1;animation:tilFade .3s ease 1.35s forwards}
  .til--flex .til-symbol{width:136px;height:92px;margin-bottom:28px}.til--flex .til-symbol::before{content:"";position:absolute;inset:20px;border-radius:14px;background:var(--til-fg);animation:tilGrow .55s cubic-bezier(.22,1,.36,1) both}
  .til--flex .til-symbol i{border-radius:5px;animation:tilSeat .5s cubic-bezier(.34,1.56,.64,1) both}
  .til--flex .til-symbol i:nth-child(1),.til--flex .til-symbol i:nth-child(2){left:28px;width:20px;height:12px;box-shadow:30px 0 var(--til-accent),60px 0 var(--til-accent)}
  .til--flex .til-symbol i:nth-child(1){top:2px;--til-from:0,-26px;animation-delay:.3s}.til--flex .til-symbol i:nth-child(2){bottom:2px;--til-from:0,26px;animation-delay:.42s}
  .til--flex .til-symbol i:nth-child(3),.til--flex .til-symbol i:nth-child(4){top:36px;width:12px;height:20px}
  .til--flex .til-symbol i:nth-child(3){left:2px;--til-from:-26px,0;animation-delay:.54s}.til--flex .til-symbol i:nth-child(4){right:2px;--til-from:26px,0;animation-delay:.66s}
  .til--flex .til-name{font-weight:300;font-size:clamp(38px,5vw,72px)}
  .til--realsto{animation:tilLiftOff .85s cubic-bezier(.76,0,.24,1) 1.7s both}
  .til--realsto .til-symbol{width:92px;height:104px;margin-bottom:28px;border-bottom:2px solid var(--til-fg)}
  .til--realsto .til-symbol::before{content:"";position:absolute;inset:0 10px;border:2px solid var(--til-fg);border-bottom:0;border-radius:12px 12px 0 0;animation:tilBuild .7s cubic-bezier(.65,0,.35,1) both}
  .til--realsto .til-symbol::after{content:"";position:absolute;top:-16px;right:-24px;width:22px;height:22px;border-radius:50%;box-shadow:inset -6px -3px 0 var(--til-accent);animation:tilRise .8s .5s ease both}
  .til--realsto .til-symbol i{width:18px;height:24px;border-radius:4px;box-shadow:0 0 18px color-mix(in srgb,var(--til-accent) 60%,transparent);animation:tilLight .35s ease both}
  .til--realsto .til-symbol i:nth-child(1){left:24px;top:18px;animation-delay:.7s}.til--realsto .til-symbol i:nth-child(2){right:24px;top:18px;animation-delay:1.1s}.til--realsto .til-symbol i:nth-child(3){left:24px;top:56px;animation-delay:.97s}.til--realsto .til-symbol i:nth-child(4){right:24px;top:56px;animation-delay:.84s}
  .til--realsto .til-name{font-size:clamp(38px,5vw,72px)}
  .til--cabin{animation:tilThrough .7s cubic-bezier(.7,0,.84,0) 1.65s both}
  .til--cabin .til-symbol{width:190px;height:112px;margin-bottom:26px}
  .til--cabin .til-symbol i{left:58px;top:10px;width:74px;height:92px;border:5px solid var(--til-fg);border-bottom-width:15px;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.35);animation:tilDeal .6s cubic-bezier(.22,1,.36,1) both}
  .til--cabin .til-symbol i:nth-child(1){--til-place:translate(-56px,8px) rotate(-16deg);background:radial-gradient(circle at 70% 30%,#fff3d6 0 9px,transparent 10px),linear-gradient(168deg,var(--til-accent) 58%,#7a4a1c 59%)}
  .til--cabin .til-symbol i:nth-child(2){--til-place:translate(-19px,-3px) rotate(-5deg);background:linear-gradient(195deg,#a9c2c4 52%,#46604f 53%);animation-delay:.16s}
  .til--cabin .til-symbol i:nth-child(3){--til-place:translate(19px,-3px) rotate(6deg);background:conic-gradient(from 145deg at 50% 32%,#5b3b25 0 70deg,#dcc7a6 0);animation-delay:.32s}
  .til--cabin .til-symbol i:nth-child(4){--til-place:translate(56px,8px) rotate(17deg);background:radial-gradient(circle at 30% 26%,#f6efe0 0 7px,transparent 8px),linear-gradient(172deg,#26344a 62%,#101820 63%);animation-delay:.48s}
  .til--cabin .til-name{font-weight:400;font-size:clamp(40px,5.4vw,78px)}
  .til--coplace{animation:tilHole .85s cubic-bezier(.7,0,.3,1) 1.6s both;mask:radial-gradient(circle,transparent var(--til-hole),#000 calc(var(--til-hole) + 1px))}
  .til--coplace .til-stage{animation:tilFade .3s ease 1.4s forwards}
  .til--coplace .til-symbol{width:104px;height:104px;margin-bottom:28px;animation:tilGather 1.3s cubic-bezier(.22,1,.36,1) both}
  .til--coplace .til-symbol i{width:60px;height:60px;border-radius:50%;mix-blend-mode:multiply;animation:tilSeat 1.1s cubic-bezier(.22,1,.36,1) both}
  .til--coplace .til-symbol i:nth-child(1){left:0;top:0;--til-from:-90px,-90px}.til--coplace .til-symbol i:nth-child(2){right:0;top:0;background:#8fe0c8;--til-from:90px,-90px}.til--coplace .til-symbol i:nth-child(3){right:0;bottom:0;background:#7cc4d6;--til-from:90px,90px}.til--coplace .til-symbol i:nth-child(4){left:0;bottom:0;background:#c9ecd6;--til-from:-90px,90px}
  .til--coplace .til-name{font-weight:700;font-size:clamp(36px,4.8vw,68px)}
  .til--italiano{animation:tilBlinds .8s cubic-bezier(.65,0,.35,1) 1.85s both;mask:repeating-linear-gradient(90deg,#000 0 var(--til-slat),transparent var(--til-slat) 10%)}
  .til--italiano .til-symbol{width:92px;height:88px;margin-bottom:20px}
  .til--italiano .til-symbol::before{content:"";position:absolute;left:16px;bottom:10px;width:50px;height:34px;border:2px solid var(--til-accent);border-radius:4px 4px 24px 24px;animation:tilRise .5s ease both}
  .til--italiano .til-symbol::after{content:"";position:absolute;left:66px;bottom:22px;width:14px;height:16px;border:2px solid var(--til-accent);border-left:0;border-radius:0 12px 12px 0;animation:tilRise .5s ease both}
  .til--italiano .til-symbol i{bottom:50px;width:7px;height:26px;border-right:2px solid var(--til-accent);border-radius:50%;background:none;animation:tilSteam 1.1s ease-out infinite both}
  .til--italiano .til-symbol i:nth-child(1){left:22px;animation-delay:.3s}.til--italiano .til-symbol i:nth-child(2){left:36px;animation-delay:.5s}.til--italiano .til-symbol i:nth-child(3){left:50px;animation-delay:.7s}
  .til--italiano .til-symbol i:nth-child(4){left:4px;bottom:2px;width:76px;height:2px;border:0;border-radius:2px;background:var(--til-accent);animation:tilLine .5s ease both}
  .til--italiano .til-name{max-width:86vw;padding:0 .2em;color:var(--til-accent);font-weight:400;font-size:clamp(50px,7vw,100px);letter-spacing:0;animation:tilWrite 1.15s .4s cubic-bezier(.45,.05,.4,1) both}
  .template-intro-loader.til--italiano .til-kicker{margin-top:10px;font-size:26px}
  .til--tinyhome{animation:tilWipe .85s cubic-bezier(.6,0,.9,.6) 1.6s both}
  .til--tinyhome .til-stage>:not(.til-symbol){z-index:0}
  .til--tinyhome .til-symbol{z-index:1;width:116px;height:92px;margin-bottom:26px;animation:tilArrive 1s cubic-bezier(.16,.8,.3,1) both,tilDepart .85s cubic-bezier(.6,0,.9,.6) 1.6s forwards}
  .til--tinyhome .til-symbol::before{content:"";position:absolute;inset:4px 0 auto;height:28px;background:var(--til-fg);clip-path:polygon(0 62%,100% 0,100% 40%,94% 46%,94% 100%,6% 100%,6% 88%,0 94%)}
  .til--tinyhome .til-symbol i:nth-child(1){left:7px;top:31px;width:102px;height:46px;border-radius:0 0 4px 4px;background:var(--til-fg)}
  .til--tinyhome .til-symbol i:nth-child(2){left:20px;top:38px;width:34px;height:20px;border-radius:2px;background:linear-gradient(90deg,transparent 47%,var(--til-fg) 47% 53%,transparent 53%) var(--til-bg);animation:tilLamp .3s ease .95s forwards}
  .til--tinyhome .til-symbol::after{content:"";position:absolute;left:74px;top:36px;width:20px;height:41px;border-radius:2px 2px 0 0;background:var(--til-bg)}
  .til--tinyhome .til-symbol i:nth-child(3),.til--tinyhome .til-symbol i:nth-child(4){z-index:1;bottom:2px;width:24px;height:24px;border:3px solid var(--til-bg);border-radius:50%;background:conic-gradient(var(--til-bg) 0 12%,var(--til-fg) 0 50%,var(--til-bg) 0 62%,var(--til-fg) 0);animation:tilRoll 1s cubic-bezier(.16,.8,.3,1) both,tilRollOn .85s cubic-bezier(.6,0,.9,.6) 1.6s forwards}
  .til--tinyhome .til-symbol i:nth-child(3){left:18px}.til--tinyhome .til-symbol i:nth-child(4){left:46px}
  .til--tinyhome .til-name{font-weight:400;font-size:clamp(34px,4.6vw,64px)}
  @media (min-width:900px){:is(.til--santai,.til--flex,.til--realsto,.til--cabin,.til--coplace,.til--italiano,.til--tinyhome) .til-symbol{zoom:1.4}}
  @property --til-hole{syntax:"<length>";inherits:false;initial-value:-2px}@property --til-slat{syntax:"<percentage>";inherits:false;initial-value:10%}
  @keyframes tilDoors{to{transform:translateX(var(--til-split,-100%))}}@keyframes tilGrow{from{transform:scaleX(0)}}@keyframes tilSeat{from{opacity:0;transform:translate(var(--til-from))}}@keyframes tilLiftOff{to{transform:translateY(-105%);border-radius:0 0 50% 50%/0 0 22% 22%}}@keyframes tilBuild{from{clip-path:inset(100% 0 0)}to{clip-path:inset(0)}}@keyframes tilLight{from{opacity:.12}}
  @keyframes tilThrough{to{opacity:0;transform:scale(2.2);visibility:hidden}}@keyframes tilDeal{from{opacity:0;transform:translateY(120px) rotate(24deg)}to{transform:var(--til-place)}}@keyframes tilHole{to{--til-hole:76vmax}}@keyframes tilGather{from{transform:rotate(-110deg)}}@keyframes tilBlinds{to{--til-slat:0%}}@keyframes tilSteam{from{opacity:0;transform:translateY(10px)}45%{opacity:.9}to{opacity:0;transform:translateY(-14px)}}@keyframes tilWrite{from{clip-path:inset(-40% 100% -40% 0)}to{clip-path:inset(-40% -10% -40% 0)}}
  @keyframes tilWipe{from{clip-path:inset(0)}to{clip-path:inset(0 0 0 100%)}}@keyframes tilArrive{from{transform:translateX(-70vw)}}@keyframes tilDepart{to{transform:translateX(80vw)}}@keyframes tilRoll{from{transform:rotate(-900deg)}}@keyframes tilRollOn{to{transform:rotate(1100deg)}}@keyframes tilLamp{to{background-color:var(--til-accent)}}
  .template-intro-loader.til--space128::before{content:none}.til--space128{animation:tilSquares .75s linear 1.75s forwards;mask:linear-gradient(rgb(0 0 0/calc(1 - var(--til-sq)*99)) 0 0),conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(1 - var(--til-sq))) 25%,#0000 0) 8vmax 8vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(2 - var(--til-sq))) 25%,#0000 0) 0vmax 0vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(3 - var(--til-sq))) 25%,#0000 0) 8vmax 16vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(4 - var(--til-sq))) 25%,#0000 0) 16vmax 0vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(5 - var(--til-sq))) 25%,#0000 0) 16vmax 8vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(6 - var(--til-sq))) 25%,#0000 0) 0vmax 8vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(7 - var(--til-sq))) 25%,#0000 0) 16vmax 16vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(8 - var(--til-sq))) 25%,#0000 0) 8vmax 0vmax/24vmax 24vmax,conic-gradient(from 90deg at 66.67% 66.67%,rgb(0 0 0/calc(9 - var(--til-sq))) 25%,#0000 0) 0vmax 16vmax/24vmax 24vmax}
  .til--space128 .til-stage{animation:tilFade .25s ease 1.65s forwards}.til--space128 .til-progress{display:none}
  .til--space128 .til-symbol{width:92px;height:92px;margin-bottom:30px}.til--space128 .til-symbol i{width:43px;height:43px;background:var(--til-fg);animation:1.2s cubic-bezier(.65,0,.35,1) both}
  .til--space128 .til-symbol i:nth-child(1){background:var(--til-accent);animation-name:tilTileA}.til--space128 .til-symbol i:nth-child(2){animation-name:tilTileB}.til--space128 .til-symbol i:nth-child(3){animation-name:tilTileC}
  .til--space128 .til-symbol i:nth-child(4){left:49px;animation:tilTileD .35s cubic-bezier(.34,1.56,.64,1) 1.2s both}
  .til--space128 .til-name{font-weight:600;font-size:clamp(32px,4.6vw,66px);line-height:1.08;letter-spacing:.01em;text-transform:uppercase;animation-delay:.3s}
  .til--space128 .til-kicker{order:1;margin:18px 0 0;font-weight:400;font-size:16px;letter-spacing:.02em;text-transform:none;opacity:1;animation-delay:.55s}
  @media (min-width:900px){.til--space128 .til-symbol{zoom:1.3}}
  @property --til-sq{syntax:"<number>";inherits:false;initial-value:0}@keyframes tilSquares{to{--til-sq:9}}
  @keyframes tilTileA{0%,34%{transform:none}50%,84%{transform:translate(49px,0)}to{transform:translate(49px,49px)}}@keyframes tilTileB{0%,17%{transform:translate(49px,0)}34%,67%{transform:translate(49px,49px)}84%,to{transform:translate(0,49px)}}@keyframes tilTileC{0%{transform:translate(49px,49px)}17%,50%{transform:translate(0,49px)}67%,to{transform:none}}@keyframes tilTileD{from{opacity:0;transform:translateY(-60px)}}
  .template-intro-loader.til--housemarket{background:transparent;animation:tilExit .01s linear 2.48s both}.template-intro-loader.til--housemarket::before{content:none}.til--housemarket .til-progress{display:none}
  .til--housemarket .til-stage{width:min(84vw,600px);height:76px}
  .til--housemarket .til-symbol{position:absolute;inset:0;width:auto;height:auto;margin:0;border-radius:38px;background:var(--til-accent);box-shadow:0 0 0 220vmax var(--til-bg);animation:tilPill .6s cubic-bezier(.22,1,.36,1) both,tilWindow .95s cubic-bezier(.7,0,.2,1) 1.5s forwards}
  .til--housemarket .til-symbol i{animation:tilFade .2s ease 1.42s forwards}
  .til--housemarket .til-symbol i:nth-child(1){top:12px;right:12px;width:52px;height:52px;border-radius:50%;background:var(--til-bg);animation:tilPress .32s ease 1.14s,tilFade .2s ease 1.42s forwards}
  .til--housemarket .til-symbol i:nth-child(2){top:27px;right:31px;width:16px;height:16px;border:2px solid #fff;border-radius:50%;background:none}
  .til--housemarket .til-symbol i:nth-child(3){top:43px;right:27px;width:8px;height:2px;border-radius:2px;background:#fff;transform:rotate(45deg)}
  .til--housemarket .til-symbol i:nth-child(4){display:none}
  .til--housemarket .til-name{position:absolute;z-index:1;inset:0 80px 0 30px;max-width:none;overflow:hidden;color:#212121;font-weight:500;font-size:clamp(20px,5vw,27px);line-height:76px;letter-spacing:-.035em;text-align:left;text-overflow:ellipsis;white-space:nowrap;animation:tilType .72s steps(14,end) .32s both,tilFade .2s ease 1.42s forwards}
  .til--housemarket .til-kicker{position:absolute;z-index:1;right:0;bottom:calc(100% + 24px);left:0;margin:0;font-weight:500;font-size:17px;letter-spacing:-.02em;text-transform:none;opacity:1;animation:tilRise .5s ease .1s both,tilFade .2s ease 1.42s forwards}
  @keyframes tilPill{from{right:calc(50% - 38px);left:calc(50% - 38px)}}@keyframes tilType{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}@keyframes tilPress{50%{transform:scale(.78)}}
  @keyframes tilWindow{18%{background:transparent}to{inset:-60vh -60vw;border-radius:16px;background:transparent}}
  @keyframes tilSplit{to{transform:translateY(var(--til-split,-100%))}}@keyframes tilLift{from{transform:translateY(110%)}to{transform:none}}@keyframes tilFade{to{opacity:0}}
  @keyframes tilExit{to{opacity:0;visibility:hidden}}@keyframes tilBreathe{0%{transform:scale(.75);opacity:0}100%{transform:scale(1);opacity:1}}@keyframes tilRise{from{opacity:0;transform:translateY(13px)}to{opacity:1;transform:none}}@keyframes tilProgress{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes tilLine{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes tilDot{from{transform:scale(0)}to{transform:scale(1)}}@keyframes tilRing{from{opacity:.8;transform:scale(.45)}to{opacity:0;transform:scale(1)}}@keyframes tilLeaf{from{opacity:0;transform:scale(.25) rotate(-18deg)}to{opacity:1}}@keyframes tilTravel{from{left:0}to{left:64px}}@keyframes tilStamp{0%{opacity:0;transform:scale(1.45) rotate(-8deg)}65%{opacity:1;transform:scale(.94) rotate(-8deg)}100%{transform:scale(1) rotate(-8deg)}}@keyframes tilDoor{from{transform:scaleX(1)}to{transform:scaleX(.18)}}@keyframes tilTurn{from{opacity:0;transform:rotate(-70deg) scale(.55)}to{opacity:1;transform:none}}@keyframes tilTile{from{opacity:0;transform:translateY(12px) scale(.8)}to{opacity:1;transform:none}}@keyframes tilHand{from{transform:rotate(-140deg)}to{transform:rotate(30deg)}}@keyframes tilGem{0%{opacity:0;transform:rotate(-25deg) scale(.65)}70%{opacity:1;transform:rotate(4deg) scale(1.05)}100%{transform:none}}
  @media (prefers-reduced-motion:reduce){.template-intro-loader,.template-intro-loader::before,.template-intro-loader::after,.template-intro-loader *{animation:none!important}.template-intro-loader{opacity:1}.til-progress i{transform:none}}
`;

type TemplateIntroLoaderProps = {
  themeVariant?: string | null;
  companyName?: string | null;
  replay?: boolean;
};

const TemplateIntroLoader: React.FC<TemplateIntroLoaderProps> = ({
  themeVariant,
  companyName,
  replay,
}) => {
  const key = String(themeVariant || "default").trim() || "default";
  const spec = LOADER_SPECS[key];
  const [visible, setVisible] = useState(() => {
    if (replay) playedLoaders.delete(key);
    return Boolean(spec && !playedLoaders.has(key));
  });
  const displayName = useMemo(() => {
    const name = String(companyName || "").trim();
    return name && name !== "Website Preview" ? name : spec?.label;
  }, [companyName, spec]);

  useEffect(() => {
    if (!visible || !spec) return undefined;
    if (!playedLoaders.has(key)) playedLoaders.set(key, Date.now());
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Counted from the first painted frame, so a slow first render cannot use up the loader's time unseen.
    let timer = 0;
    const frame = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => setVisible(false), reducedMotion ? 220 : spec.duration || 1320);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [key, spec, visible]);

  if (!visible || !spec) return null;

  return (
    <div
      className={`template-intro-loader til--${spec.motif}`}
      style={{
        "--til-bg": spec.bg,
        "--til-fg": spec.fg,
        "--til-accent": spec.accent,
        fontFamily: spec.font,
      } as React.CSSProperties}
      role="status"
      aria-live="polite"
      aria-label={`Opening ${displayName}`}
    >
      <style>{LOADER_CSS}</style>
      <div className="til-stage">
        <span className="til-kicker">{spec.kicker}</span>
        <span className="til-symbol" aria-hidden="true">
          <i /><i /><i /><i />
        </span>
        <strong className="til-name">{displayName}</strong>
        <span className="til-progress" aria-hidden="true"><i /></span>
      </div>
    </div>
  );
};

export default TemplateIntroLoader;
