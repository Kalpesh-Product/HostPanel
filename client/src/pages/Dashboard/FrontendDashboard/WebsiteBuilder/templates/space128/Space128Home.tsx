import React, { useEffect, useState } from "react";
import { useReducedMotion } from "../motion";
import { contentSteps } from "../templateContent";
import { useTpl } from "../shared/TplContext";
import { imageOf, priceOf, tel } from "../santai/SantaiUI";
import { Corner, SqBlock, SqContact, SqFaq, SqHead, SqInclusions, SqPanels, SqPhoto, SqPrices, SqReviews, SqTiles, SqTrack } from "./Space128UI";

const STEPS = [
  { title: "Pick your space", body: "Compare the photos, the size and the price, and choose the one that fits." },
  { title: "Tell us the time", body: "Send a date, a start time and how long you need. It takes about a minute." },
  { title: "Get your answer", body: "We confirm by phone or email, usually within the hour." },
  { title: "Turn up and start", body: "Everything is set out before you arrive. Just bring yourselves." },
];

/** A full-width photo with the introduction on a black square. The photos change one square at a time. */
const Hero: React.FC = () => {
  const { t, draft, primary, profile, openLead, c } = useTpl();
  const reduce = useReducedMotion();
  const photos = (t.heroImages as any[]).map(imageOf).filter(Boolean).slice(0, 5);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const active = at < photos.length ? at : 0;
  useEffect(() => {
    if (reduce || held || photos.length < 2) return;
    const timer = setInterval(() => !document.hidden && setAt((now) => (now + 1) % photos.length), 6000);
    return () => clearInterval(timer);
  }, [reduce, held, photos.length, active]);
  const book = primary?.leadEnabled ? () => openLead(primary) : t.contactPageEnabled ? () => t.goToSection("contact") : null;
  return (
    <section className="sq-hero">
      <div className="sq-shell">
        <div className="sq-hero-top">
          <div>
            <p className="sq-tag">{c("home.hero.tag", "Ready when you are")}</p>
            <h1 className="sq-h1">{draft?.title || draft?.companyName}</h1>
          </div>
          {book ? <SqBlock onClick={book}>{primary?.leadEnabled ? c("home.hero.button", profile.labels.cta) : c("home.contact.details", "Contact us")}</SqBlock> : null}
        </div>
        <div className="sq-hero-photo" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
          <SqPhoto src={photos[active] || ""} label={draft?.companyName} eager />
          {draft?.subTitle ? <p className="sq-note"><b>{draft.companyName}</b> {draft.subTitle}</p> : null}
          {photos.length > 1 ? (
            <div className="sq-dots" role="group" aria-label="Choose a photo">
              {photos.map((_, index) => <button key={index} type="button" aria-label={`Photo ${index + 1}`} aria-pressed={index === active} onClick={() => setAt(index)}>{index + 1}</button>)}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

/** A sentence whose second half is marked with a highlighter as the page scrolls. */
const Statement: React.FC = () => {
  const { t, primary, profile, openLead, photo, c } = useTpl();
  const text = String(t.aboutIntroBlocks[0] || "");
  const image = photo("home.about.image", t.galleryItems[0] || imageOf(t.heroImages[1]) || imageOf(t.heroImages[0]));
  return (
    <section className="sq-section sq-black">
      <div className="sq-shell sq-statement">
        <h2 className="sq-h2">{c("home.about.title", "The right place does half the work,")} <mark>{c("home.about.mark", "so you can get on with the other half")}</mark></h2>
        <div className="sq-statement-row">
          {text ? <p>{text}</p> : null}
          {t.contactPhone ? <a href={tel(t.contactPhone)}>{t.contactPhone}</a> : null}
        </div>
        <div className="sq-statement-photo">
          {image ? <SqPhoto src={image} /> : null}
          {t.aboutPageEnabled ? <SqBlock onClick={() => t.goToSection("about")}>{c("home.about.button", "More about us")}</SqBlock> : primary?.leadEnabled ? <SqBlock onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</SqBlock> : null}
        </div>
      </div>
    </section>
  );
};

const Steps: React.FC = () => {
  const { t, draft, c } = useTpl();
  const pool = [...t.galleryItems.slice(1), ...t.galleryItems, ...t.heroImages.map(imageOf)].filter(Boolean);
  const steps: { title: string; body: string; image?: string }[] = contentSteps(draft, STEPS);
  return (
    <section className="sq-section sq-steps">
      <div className="sq-shell">
        <SqTrack label="How it works" tag={c("home.steps.tag", "How it works")} title={c("home.steps.title", "Four steps and you are in")}>
          {steps.map((step, index) => (
            <article key={index}>
              <SqPhoto src={step.image || pool[index % (pool.length || 1)] || ""} label={step.title} />
              <div>
                <b aria-hidden="true">{String(index + 1).padStart(2, "0")}</b>
                <h3 className="sq-h3">{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </article>
          ))}
        </SqTrack>
      </div>
    </section>
  );
};

/** One solid square over a photo that drifts as the page scrolls. The whole square is the button. */
const Visit: React.FC = () => {
  const { t, photo, c } = useTpl();
  const image = photo("home.visit.image", t.galleryItems[3] || imageOf(t.heroImages[0]));
  const go = t.contactPageEnabled ? () => t.goToSection("contact") : t.galleryPageEnabled ? () => t.goToSection("gallery") : null;
  if (!go) return null;
  return (
    <section className="sq-visit">
      {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}
      <div className="sq-shell">
        <button type="button" onClick={go}>
          <span className="sq-tag">{c("home.visit.tag", "Drop in")}</span>
          <strong className="sq-h2">{c("home.visit.title", "Take a look around")}</strong>
          <span>{c("home.visit.text", "Come by for ten minutes and see the space before you book.")}</span>
          <Corner size={40} />
        </button>
      </div>
    </section>
  );
};

export const Space128Home: React.FC = () => {
  const { t, draft, primary, services, goToItem, c } = useTpl();
  const shown = (key: string) => t.isSectionEnabled(key);
  const others = services.filter((service) => service.key !== primary?.key);
  const gallery: string[] = t.galleryItems;
  const listed = t.productsPageEnabled && primary?.items.length ? primary : null;
  return (
    <>
      {shown("home_hero") ? <Hero /> : null}
      {shown("home_features") ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("home.why.tag", "Why people come back")} title={c("home.why.title", "Built for getting things done")} />
            <SqPanels
              more={c("home.why.more", "Read more")}
              items={[
                { title: c("home.why1.title", "Easy to find"), text: c("home.why1.text", "Clear directions, a friendly welcome and someone to point you the right way."), go: t.contactPageEnabled ? () => t.goToSection("contact") : undefined },
                { title: c("home.why2.title", "Everything works"), text: c("home.why2.text", "Fast Wi-Fi, clean tables and equipment we test every morning."), go: listed ? () => t.goToProductPage(listed.slug) : undefined },
                { title: c("home.why3.title", "Looked after"), text: c("home.why3.text", "Someone is always nearby to help, and to bring more coffee."), go: t.aboutPageEnabled ? () => t.goToSection("about") : undefined },
              ]}
            />
          </div>
        </section>
      ) : null}
      {shown("home_about") ? <Statement /> : null}
      {shown("home_inclusions") ? <SqInclusions inclusions={draft?.inclusions?.length ? draft.inclusions : primary?.page?.inclusions} /> : null}
      {shown("home_products") && listed ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("home.spaces.tag", "Take your pick")} title={c("home.spaces.title", "Find the one that fits")}>
              <button type="button" className="sq-btn" onClick={() => t.goToProductPage(listed.slug)}>{c("home.spaces.button", "See them all")}<Corner /></button>
            </SqHead>
            <SqTiles tiles={listed.items.slice(0, 5).map((item) => ({ key: item.key, src: item.image, title: item.title, badge: item.badge, note: [item.capacity ? `Up to ${item.capacity} people` : "", priceOf(item)].filter(Boolean).join(" · "), go: () => goToItem(listed, item) }))} />
          </div>
        </section>
      ) : null}
      {shown("home_prices") && listed ? <SqPrices service={listed} /> : null}
      {shown("home_testimonials") ? <SqReviews /> : null}
      {shown("home_steps") ? <Steps /> : null}
      {shown("home_banner") ? <Visit /> : null}
      {shown("home_services") && others.length && t.productsPageEnabled ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("home.services.tag", "Under the same roof")} title={c("home.services.title", "What else we do")} />
            <SqTiles tiles={others.map((service) => ({ key: service.key, src: service.cardImage || service.heroImage, title: service.name, note: service.subText, go: () => t.goToProductPage(service.slug) }))} />
          </div>
        </section>
      ) : null}
      {shown("home_gallery") && gallery.length ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("home.gallery.tag", "Pictures")} title={c("home.gallery.title", "Around the building")}>
              {t.galleryPageEnabled ? <button type="button" className="sq-btn sq-btn-line" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button> : null}
            </SqHead>
            <div className="sq-grid">
              {gallery.slice(0, 6).map((src, index) => <button key={src + index} type="button" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}><SqPhoto src={src} /></button>)}
            </div>
          </div>
        </section>
      ) : null}
      {shown("home_faq") ? <SqFaq faqs={draft?.faqs} /> : null}
      {shown("home_contact") ? <SqContact /> : null}
    </>
  );
};
