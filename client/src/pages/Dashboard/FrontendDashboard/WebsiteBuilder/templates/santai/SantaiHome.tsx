import React, { useState } from "react";
import type { Service } from "../serviceAdapter";
import { contentSteps } from "../templateContent";
import { useTpl } from "../shared/TplContext";
import { Icon, Placeholder } from "../shared/TplUI";
import { photoRows } from "./photoRows";
import { Focus, imageOf, Leaning, photosOf, priceOf, Slash, SnBenefits, SnContact, SnFaq, SnPills, SnReviews, SnServices, SnStack, SnThumbs, Sprig, useGroups } from "./SantaiUI";

const STEPS = [
  { title: "Choose what suits you", body: "Look at the photos, the details and the prices, and pick a favourite." },
  { title: "Tell us when", body: "Send the date, the time and how many people are coming." },
  { title: "We confirm", body: "You hear back from us the same working day." },
  { title: "Walk in", body: "Everything is set, and the kettle has just boiled." },
];

const REASONS = [
  ["Ready", "Everything is in its place before you arrive, so you can sit down and begin."],
  ["Quiet", "Soft light, comfortable chairs and nobody hurrying you. People can hear each other, which is rarer than it should be."],
  ["Kind", "Someone will greet your guests by name, bring the coffee and then leave you alone."],
] as const;

/** Two rows of photos sliding opposite ways. Choosing a group shows that group's rooms. */
const Hero: React.FC = () => {
  const { t, draft, primary, profile, openLead, goToService, c } = useTpl();
  const [chosen, setChosen] = useState("");
  const listed = t.productsPageEnabled && primary?.items.length ? primary : null;
  const groups = useGroups(listed);
  const group = groups.find((entry) => entry.key === chosen);
  const title = draft?.title || draft?.companyName || "";
  const photos = group?.key
    ? group.items.flatMap(photosOf)
    : [...t.heroImages.map(imageOf), ...(primary?.items || []).map((item) => item.image), ...t.galleryItems];
  const rows = photoRows(photos);
  return (
    <section className="sn-hero">
      <div className="sn-hero-photos" key={chosen}>
        {rows[0].length ? (
          rows.map((row, index) => (
            <div key={index} className="sn-slide" style={{ "--sn-time": `${row.length * 8}s` } as React.CSSProperties}>
              {/* The second copy takes over as the first one leaves. */}
              <div>{[...row, ...row].map((src, at) => <img key={at} src={src} alt="" decoding="async" />)}</div>
            </div>
          ))
        ) : (
          <Placeholder text={draft?.companyName || ""} />
        )}
      </div>
      <div className="sn-hero-text">
        <div>
          <h1 data-long={title.length > 26}>{title}</h1>
          {draft?.subTitle ? <Slash>{draft.subTitle}</Slash> : null}
          {groups.length ? <SnPills label="Show rooms" options={groups} value={chosen} onChange={setChosen} /> : null}
          {listed ? (
            <button type="button" className="sn-btn" onClick={() => goToService(listed, { category: chosen })}>{c("home.hero.button", "Take a look")}{group?.key ? ` (${group.items.length})` : ""}</button>
          ) : primary?.leadEnabled ? (
            <button type="button" className="sn-btn" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button>
          ) : null}
        </div>
        <div className="sn-hero-foot">
          <Sprig />
          <p>{c("home.hero.note", "Come for an hour or stay the whole day. We look after the details, so you can look after the conversation.")}</p>
        </div>
      </div>
    </section>
  );
};

/** One room at a time: a tall photo with its facts either side, and a second photo that opens the room. */
const Rooms: React.FC<{ service: Service }> = ({ service }) => {
  const { t, goToItem, c } = useTpl();
  const [active, setActive] = useState(0);
  const items = service.items.slice(0, 7);
  const item = items[active];
  return (
    <section className="sn-section">
      <div className="sn-shell sn-like">
        <Focus>
          <h2 className="sn-h2">{c("home.spaces.title", "You might like")}</h2>
          <div className="sn-like-photo">
            <span>{item.capacity ? <>Up to<br />{item.capacity} people</> : item.category || service.name}</span>
            <SnStack active={active} images={items.map((entry) => ({ src: entry.image, label: entry.title }))} />
            <span>{priceOf(item) || c("item.onRequest", "Price on request")}</span>
          </div>
          <SnThumbs active={active} onChange={setActive} images={items.map((entry) => ({ src: entry.image, label: entry.title }))} />
          <p className="sn-swap" key={item.key} role="status"><strong>{item.title}</strong>{item.description ? ` · ${item.description}` : ""}</p>
        </Focus>
        <Focus delay={0.1} className="sn-like-card">
          <button type="button" className="sn-cover" onClick={() => goToItem(service, item)}>
            <SnStack active={active} images={items.map((entry) => ({ src: photosOf(entry)[1] || entry.image, label: entry.title }))} />
            <span className="sn-cover-text sn-swap" key={item.key}>
              <small>{(item.features.length ? item.features : item.chips).slice(0, 3).join(" · ")}</small>
              <strong className="sn-h2">{item.title}</strong>
            </span>
            <i className="sn-round" aria-hidden="true">{Icon.arrow(20)}</i>
          </button>
          <button type="button" className="sn-btn sn-btn-line" onClick={() => t.goToProductPage(service.slug)}>{c("home.spaces.button", "See everything and prices")}</button>
        </Focus>
      </div>
    </section>
  );
};

/** A soft gradient card whose light follows the pointer. */
const Banner: React.FC = () => {
  const { t, primary, profile, openLead, c } = useTpl();
  return (
    <section className="sn-section sn-tint">
      <div className="sn-shell sn-banner">
        <Focus>
          <h2 className="sn-h2 sn-caps">{c("home.banner.title", "Good talks need a good place")}</h2>
          <Slash>{c("home.banner.line", "Take your time and choose well")}</Slash>
        </Focus>
        <Focus delay={0.1}>
          <div
            className="sn-glow"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--sn-x", `${event.clientX - box.left}px`);
              event.currentTarget.style.setProperty("--sn-y", `${event.clientY - box.top}px`);
            }}
          >
            <Sprig />
            <p>{c("home.banner.card.line", "From the first hello to the last coffee")}</p>
            <h3 className="sn-h2 sn-caps"><Leaning text={c("home.banner.card.title", "A space to think")} /></h3>
            {primary?.leadEnabled ? (
              <button type="button" className="sn-btn" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button>
            ) : t.contactPageEnabled ? (
              <button type="button" className="sn-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>
            ) : null}
          </div>
        </Focus>
      </div>
    </section>
  );
};

const Reasons: React.FC = () => {
  const { t, c, photo } = useTpl();
  const [active, setActive] = useState("0");
  const reasons = REASONS.map(([title, text], index) => ({
    key: String(index),
    label: c(`home.why${index + 1}.title`, title),
    text: c(`home.why${index + 1}.text`, text),
    src: photo(`home.why${index + 1}.image`, t.galleryItems[index + 1] || t.galleryItems[0] || imageOf(t.heroImages[0])),
  }));
  const reason = reasons[Number(active)];
  return (
    <section className="sn-section">
      <div className="sn-shell sn-reasons">
        <Focus><SnStack active={Number(active)} images={reasons} /></Focus>
        <Focus delay={0.1}>
          <Sprig />
          <h2 className="sn-h2 sn-caps"><Leaning text={c("home.why.title", "Calm places kept with care")} /></h2>
          <SnPills label="What to expect" options={reasons} value={active} onChange={setActive} />
          <p className="sn-swap" key={active} role="status">{reason.text}</p>
        </Focus>
      </div>
    </section>
  );
};

/** The heading stays put while each card is thrown off the pile. Without scroll animation the cards sit in a grid. */
const Steps: React.FC = () => {
  const { draft, c } = useTpl();
  const steps = contentSteps(draft, STEPS);
  return (
    <section className="sn-steps" style={{ "--sn-n": steps.length } as React.CSSProperties}>
      <div>
        <h2>{c("home.steps.title", "How to book?")}</h2>
        <ol>
          {steps.map((step, index) => (
            <li key={index} style={{ "--sn-i": index } as React.CSSProperties}>
              <b aria-hidden="true">{index + 1}</b>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

/** The opening text, its words darkening here and there as the reader scrolls. */
const Story: React.FC = () => {
  const { t, c } = useTpl();
  const words = String(t.aboutIntroBlocks[0] || "").split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  return (
    <section className="sn-section">
      <div className="sn-shell sn-story">
        <p className="sn-ink">
          {words.map((word, index) => <React.Fragment key={index}><span style={{ "--sn-w": ((index * 7) % 11) / 11 } as React.CSSProperties}>{word}</span> </React.Fragment>)}
        </p>
        {t.aboutPageEnabled ? <button type="button" className="sn-btn sn-btn-line" onClick={() => t.goToSection("about")}>{c("home.about.button", "More about us")}</button> : null}
      </div>
    </section>
  );
};

export const SantaiHome: React.FC = () => {
  const { t, draft, primary, services, c } = useTpl();
  const shown = (key: string) => t.isSectionEnabled(key);
  const others = services.filter((service) => service.key !== primary?.key);
  const gallery: string[] = t.galleryItems;
  const listed = t.productsPageEnabled && primary?.items.length ? primary : null;
  return (
    <>
      {shown("home_hero") ? <Hero /> : null}
      {shown("home_products") && listed ? <Rooms service={listed} /> : null}
      {shown("home_banner") ? <Banner /> : null}
      {shown("home_features") ? <Reasons /> : null}
      {shown("home_inclusions") ? <SnBenefits inclusions={draft?.inclusions?.length ? draft.inclusions : primary?.page?.inclusions} /> : null}
      {shown("home_steps") ? <Steps /> : null}
      {shown("home_about") ? <Story /> : null}
      {shown("home_testimonials") ? <SnReviews /> : null}
      {shown("home_services") && others.length && t.productsPageEnabled ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{c("home.services.title", "Our other spaces")}</h2></Focus>
            <SnServices services={others} />
          </div>
        </section>
      ) : null}
      {shown("home_gallery") && gallery.length ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus className="sn-row-between">
              <h2 className="sn-h2 sn-caps">{c("home.gallery.title", "Look around")}</h2>
              {t.galleryPageEnabled ? <button type="button" className="sn-btn sn-btn-line" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button> : null}
            </Focus>
            <Focus className="sn-bento">
              {gallery.slice(0, 5).map((src, index) => (
                <button key={src + index} type="button" className="sn-photo" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}><img src={src} alt="" loading="lazy" decoding="async" /></button>
              ))}
            </Focus>
          </div>
        </section>
      ) : null}
      {shown("home_faq") ? <SnFaq faqs={draft?.faqs} /> : null}
      {shown("home_contact") ? <SnContact /> : null}
    </>
  );
};
