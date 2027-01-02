import React, { useState } from "react";
import { contentSteps } from "../templateContent";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { imageOf, priceOf } from "../santai/SantaiUI";
import { Glyph, HkBig, HkCard, HkDots, HkFaq, HkFinder, HkHead, HkImage, HkInclusions, HkPanel, HkReviews, HkServices, HkStack, HkTrack, HkVisit } from "./HouseMarketUI";
import { ANY_ROOM, writeChoice } from "./roomFinder";

// Must match the steps defaults for "housemarket" in templateContent.ts.
const STEPS = [
  { title: "Have a look around", body: "Search by type, budget or the one thing you can't do without." },
  { title: "Tell us when", body: "Fill in a short form. We check and reply the same day." },
  { title: "Arrive and settle in", body: "Everything is ready, the kettle is on and someone is there to say hello." },
];
const STEP_ICONS = [Glyph.search, Glyph.calendar, Glyph.home, Glyph.key];

/** A wide photo with the search pill on it. A small card walks through the rooms while the page waits. */
const Hero: React.FC = () => {
  const { t, draft, primary, goToService, goToItem, c, photo } = useTpl();
  const [choice, setChoice] = useState(ANY_ROOM);
  const [at, setAt] = useState(0);
  const uploaded = (t.heroImages as any[]).map(imageOf).filter(Boolean).slice(0, 4);
  const first = photo("home.hero.image", uploaded[0] || t.galleryItems[0] || "");
  const images = [first, ...uploaded.slice(1)];
  const listed = primary && t.productsPageEnabled ? primary : null;
  const rooms = listed ? [...listed.items].sort((a, b) => Number(b.featured || b.popular) - Number(a.featured || a.popular)).slice(0, 4) : [];
  const room = rooms[at % (rooms.length || 1)];
  return (
    <section className="hk-hero">
      <HkStack images={images} active={at % images.length} label={draft?.companyName} eager />
      <div className="hk-shell">
        <div className="hk-hero-copy">
          <h1 className="hk-h1">{draft?.title || draft?.companyName}</h1>
          {draft?.subTitle ? <p>{draft.subTitle}</p> : null}
        </div>
        {room && listed ? (
          <div className="hk-peek">
            <button type="button" key={room.key} onClick={() => goToItem(listed, room)}>
              <span><HkImage src={room.image} label="" /></span>
              <span><small>{c("home.hero.card", "Take a peek")}</small><strong>{room.title}</strong><small>{priceOf(room)}</small></span>
              {Icon.arrow(16)}
            </button>
            <HkDots label="Room" count={rooms.length} active={at % rooms.length} onChange={setAt} />
          </div>
        ) : images.length > 1 ? (
          <div className="hk-peek"><HkDots label="Photo" count={images.length} active={at % images.length} onChange={setAt} /></div>
        ) : null}
        {listed?.items.length ? <HkFinder service={listed} value={choice} onChange={setChoice} suggest onSubmit={() => goToService(listed, { search: writeChoice(choice) })} /> : null}
      </div>
    </section>
  );
};

/** The photo belongs to the step that is open. The line above that step fills, then the next one opens. */
const Steps: React.FC = () => {
  const { t, draft, primary, c } = useTpl();
  const steps: { title: string; body: string; image?: string }[] = contentSteps(draft, STEPS);
  const [at, setAt] = useState(0);
  const active = at < steps.length ? at : 0;
  const pool: string[] = [...t.galleryItems.slice(5), ...t.galleryItems, ...t.heroImages.map(imageOf)].filter(Boolean);
  return (
    <section className="hk-section">
      <div className="hk-shell">
        <HkHead center title={c("home.steps.title", "As easy as one, two, three")} text={c("home.steps.sub", "No long forms and no waiting around. Here is how it works.")} />
        <div className="hk-steps">
          <div className="hk-steps-photo"><HkStack images={steps.map((step, index) => step.image || pool[index % (pool.length || 1)] || "")} active={active} label={draft?.companyName} /></div>
          <div>
            {steps.map((step, index) => (
              <button key={index} type="button" aria-pressed={index === active} onMouseEnter={() => setAt(index)} onFocus={() => setAt(index)} onClick={() => setAt(index)}>
                <i key={String(index === active)} onAnimationEnd={() => setAt((index + 1) % steps.length)} />
                <small>{`Step ${String(index + 1).padStart(2, "0")}`}</small>
                <span className="hk-disc">{STEP_ICONS[index % STEP_ICONS.length]}</span>
                <strong className="hk-h3">{step.title}</strong>
                <span>{step.body}</span>
              </button>
            ))}
            {primary && t.productsPageEnabled ? <button type="button" className="hk-btn" onClick={() => t.goToProductPage(primary.slug)}>{c("home.steps.button", "See what we have")}</button> : null}
          </div>
        </div>
      </div>
    </section>
  );
};

/** Rooms in a sliding row, with a tab for each kind of room when there is more than one. */
const Range: React.FC = () => {
  const { t, primary, c } = useTpl();
  const [kind, setKind] = useState("");
  if (!primary) return null;
  const groups = [...new Set(primary.items.map((item) => item.category || item.chips.find((chip) => !/\d/.test(chip)) || ""))].filter(Boolean);
  const items = kind ? primary.items.filter((item) => item.category === kind || item.chips.includes(kind)) : primary.items;
  return (
    <section className="hk-section hk-soft">
      <div className="hk-shell">
        <div className="hk-between">
          <HkHead title={c("home.range.title", "Find the one that suits you")} />
          <p>{c("home.range.sub", "Slide through, compare the details and press the one you like.")}</p>
        </div>
        {groups.length > 1 && groups.length < 7 ? (
          <div className="hk-tabs" role="group" aria-label="Show">
            {["", ...groups].map((group) => <button key={group} type="button" aria-pressed={group === kind} onClick={() => setKind(group)}>{group || c("home.range.all", "All")}</button>)}
          </div>
        ) : null}
        <HkTrack key={kind} label="Rooms" button={<button type="button" className="hk-btn" onClick={() => t.goToProductPage(primary.slug)}>{c("home.range.button", "See them all")}</button>}>
          {items.map((item) => <HkCard key={item.key} service={primary} item={item} />)}
        </HkTrack>
      </div>
    </section>
  );
};

export const HouseMarketHome: React.FC = () => {
  const { t, draft, primary, services, profile, openLead, photo, c } = useTpl();
  const shown = (key: string) => t.isSectionEnabled(key);
  const listed = t.productsPageEnabled && primary?.items.length ? primary : null;
  const featured = listed ? [...listed.items].sort((a, b) => Number(b.featured || b.popular) - Number(a.featured || a.popular)).slice(0, 2) : [];
  const gallery: string[] = t.galleryItems;
  const hero = imageOf(t.heroImages[0]);
  const story = String(t.aboutIntroBlocks[0] || "");
  return (
    <>
      {shown("home_hero") ? <Hero /> : null}
      {shown("home_steps") ? <Steps /> : null}
      {shown("home_about") ? (
        <HkPanel image={photo("home.about.image", imageOf(t.heroImages[1]) || gallery[3] || hero)} className="hk-story">
          <h2 className="hk-h2">{draft?.aboutTitle || c("home.about.title", "A place that feels like home by the second night")}</h2>
          <div>
            {story ? <p>{story}</p> : null}
            {t.aboutPageEnabled ? <button type="button" className="hk-btn hk-btn-line" onClick={() => t.goToSection("about")}>{c("home.about.button", "Read our story")}</button> : null}
          </div>
        </HkPanel>
      ) : null}
      {shown("home_products") && listed ? (
        <section className="hk-section">
          <div className="hk-shell">
            <HkHead center title={c("home.featured.title", "Guests keep asking for these")} text={c("home.featured.sub", "Two favourites to start with. Press one to see its photos and price.")} />
            <div className="hk-bigs">{featured.map((item) => <HkBig key={item.key} service={listed} item={item} />)}</div>
          </div>
        </section>
      ) : null}
      {shown("home_range") && listed && listed.items.length > 2 ? <Range /> : null}
      {shown("home_inclusions") ? <HkInclusions inclusions={draft?.inclusions?.length ? draft.inclusions : primary?.page?.inclusions} /> : null}
      {shown("home_gallery") && gallery.length ? (
        <section className="hk-section hk-tight">
          <div className="hk-shell">
            <div className="hk-between">
              <HkHead title={c("home.gallery.title", "Take a look around")} />
              {t.galleryPageEnabled ? <button type="button" className="hk-btn" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button> : null}
            </div>
            <div className="hk-mosaic" data-count={Math.min(gallery.length, 5)}>
              {gallery.slice(0, 5).map((src, index) => <button key={src + index} type="button" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}><HkImage src={src} /></button>)}
            </div>
          </div>
        </section>
      ) : null}
      {shown("home_testimonials") ? <HkReviews /> : null}
      {shown("home_banner") ? (
        <HkPanel image={photo("home.banner.image", imageOf(t.heroImages[2]) || gallery[4] || hero)} className="hk-banner">
          <div><h2 className="hk-h2">{c("home.banner.title", "Ready when you are")}</h2><p>{c("home.banner.text", "Choose what you like, tell us when you are coming and leave the rest to us.")}</p></div>
          <div className="hk-actions">
            {primary?.leadEnabled ? <button type="button" className="hk-btn hk-btn-white" onClick={() => openLead(primary)}>{c("home.banner.button", profile.labels.cta)}</button> : null}
            {t.contactPageEnabled ? <button type="button" className="hk-btn hk-btn-line" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
          </div>
        </HkPanel>
      ) : null}
      {shown("home_services") ? <HkServices services={services.filter((service) => service.key !== primary?.key)} /> : null}
      {shown("home_faq") ? <HkFaq faqs={draft?.faqs} /> : null}
      {shown("home_contact") ? <HkVisit /> : null}
    </>
  );
};
