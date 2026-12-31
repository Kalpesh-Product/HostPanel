import React, { useState } from "react";
import { Reveal, Stagger } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { contentSteps } from "../templateContent";
import { useTpl } from "../shared/TplContext";
import { finderGroups } from "./realstoFinder";
import { Glyph, imageOf, RsAccordion, RsClosing, RsFinder, RsHead, RsImage, RsReviews, RsRoomGrid, RsServiceGrid, RsStats, RsTicker } from "./RealstoUI";

// Must match the steps defaults for "realsto" in templateContent.ts.
const STEPS = [
  { title: "Choose your room", body: "Look through the dorms and private rooms, compare what each one includes and pick the one that suits your trip." },
  { title: "Send us your dates", body: "Fill in the short form with your dates and who is coming. We check availability and reply with the details." },
  { title: "Arrive and settle in", body: "Drop your bags, meet the house and ask us anything. We will point you to the good food nearby." },
];

// Must match the home.feature* placeholders in templateContent.ts.
const FEATURES = [
  { icon: Glyph.bed, title: "Beds worth sleeping in", text: "Clean linen, proper mattresses and enough light to read by, in every room we have." },
  { icon: Glyph.people, title: "Room for company", text: "Shared spaces that stay open and friendly, so meeting people never takes any effort." },
  { icon: Glyph.shield, title: "Looked after", text: "The house is kept clean, the doors are kept secure and someone is always easy to reach." },
  { icon: Glyph.compass, title: "Local knowledge", text: "Ask us where to eat, how to get across town and which places are worth the queue." },
  { icon: Glyph.cup, title: "Easy mornings", text: "Wake up slowly, fill a mug and plan the day at the long table with everyone else." },
  { icon: Glyph.chat, title: "Quick answers", text: "Send a message before or during your stay and a real person will write back." },
];

const Hero: React.FC = () => {
  const { t, draft, primary, goToService, c, photo } = useTpl();
  const [choice, setChoice] = useState<Record<string, string>>({});
  const image = photo("home.hero.image", imageOf(t.heroImages[0]) || t.galleryItems[0] || "");
  const groups = primary && t.productsPageEnabled ? finderGroups(primary.items) : [];
  return (
    <section className="rs-hero">
      <div className="rs-shell">
        <div className="rs-hero-head">
          <h1 className="rs-h1">{draft?.title || draft?.companyName}</h1>
          {draft?.subTitle ? <p>{draft.subTitle}</p> : null}
        </div>
        <div className="rs-photo rs-hero-photo">
          <RsImage src={image} label={draft?.companyName || ""} eager />
        </div>
        {primary && groups.length ? (
          <RsFinder
            groups={groups}
            value={choice}
            onChange={setChoice}
            onSubmit={() => goToService(primary, { search: Object.fromEntries(Object.entries(choice).filter(([, value]) => value)) })}
          >
            <button type="submit" className="rs-btn">{c("home.finder.button", "Find a room")}</button>
          </RsFinder>
        ) : null}
      </div>
    </section>
  );
};

const About: React.FC = () => {
  const { t, draft, c, photo } = useTpl();
  const pagePhotos = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const image = photo("home.about.image", pagePhotos[0] || t.galleryItems[1] || "");
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  return (
    <section className="rs-section">
      <div className="rs-shell">
        <RsHead center title={draft?.aboutTitle || c("home.about.title", "A place that feels like yours")} text={intro} />
        <div className={image ? "rs-about" : undefined}>
          {image ? <Reveal className="rs-photo rs-about-photo"><img src={image} alt="" loading="lazy" decoding="async" /></Reveal> : null}
          <div className="rs-about-copy">
            <RsStats />
            {rest[0] ? <Reveal><p className="rs-muted">{rest[0]}</p></Reveal> : null}
            {t.aboutPageEnabled ? (
              <Reveal><button type="button" className="rs-btn" onClick={() => t.goToSection("about")}>{c("home.about.button", "More about us")}</button></Reveal>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
};

/** Lavender strip with the amenities running past. */
export const RsInclusionStrip: React.FC = () => {
  const { draft } = useTpl();
  const list = (draft?.inclusions || []).filter((item: any) => item?.enabled !== false).map(getInclusionMeta);
  if (!list.length) return null;
  return (
    <section className="rs-strip">
      <h2 className="sr-only">Amenities</h2>
      <ul className="sr-only">{list.map((item: any) => <li key={item.label}>{item.label}</li>)}</ul>
      <RsTicker items={list.map((item: any) => <>{item.icon}{item.label}</>)} />
    </section>
  );
};

const Features: React.FC = () => {
  const { c } = useTpl();
  return (
    <section className="rs-section rs-soft">
      <div className="rs-shell">
        <RsHead center title={c("home.features.title", "What makes a stay here easy")} />
        <Stagger className="rs-features">
          {FEATURES.map((feature, index) => (
            <article key={feature.title} className="rs-feature">
              <span className="rs-disc">{feature.icon}</span>
              <h3 className="rs-h5">{c(`home.feature${index + 1}.title`, feature.title)}</h3>
              <p>{c(`home.feature${index + 1}.text`, feature.text)}</p>
            </article>
          ))}
        </Stagger>
      </div>
    </section>
  );
};

const Steps: React.FC = () => {
  const { t, draft, c, photo } = useTpl();
  const steps = contentSteps(draft, STEPS);
  const backdrop = photo("home.steps.backdrop", imageOf(t.heroImages[1]) || t.galleryItems[0] || imageOf(t.heroImages[0]));
  const image = photo("home.steps.image", t.galleryItems[2] || "");
  return (
    <section className="rs-steps">
      {backdrop ? <div className="rs-steps-backdrop"><img src={backdrop} alt="" loading="lazy" decoding="async" /></div> : null}
      <div className="rs-shell">
        <Reveal className="rs-steps-card">
          {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}
          <h2 className="rs-h3">{c("home.steps.title", "From first look to first night")}</h2>
          <RsAccordion group="steps" items={steps} numbered />
        </Reveal>
      </div>
    </section>
  );
};

const Gallery: React.FC = () => {
  const { t, c } = useTpl();
  const items: string[] = t.galleryItems;
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <div className="rs-shell">
        <RsHead center title={c("home.gallery.title", "Take a look around")} />
        <Stagger className="rs-gallery-pair">
          {items.slice(0, items.length >= 5 ? 5 : 2).map((src, index) => (
            <button key={`${src}-${index}`} type="button" className="rs-photo" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </Stagger>
        <Reveal className="rs-actions rs-actions-center">
          <button type="button" className="rs-btn" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button>
        </Reveal>
      </div>
    </section>
  );
};

export const RealstoHome: React.FC = () => {
  const { t, services, primary, profile, c } = useTpl();
  const shown = t.isSectionEnabled;
  const others = services.filter((service) => service.key !== primary?.key);
  return (
    <>
      {shown("home_hero") ? <Hero /> : null}
      {shown("home_about") ? <About /> : null}
      {shown("home_inclusions") ? <RsInclusionStrip /> : null}
      {shown("home_products") && t.productsPageEnabled && primary?.items.length ? (
        <section className="rs-section">
          <div className="rs-shell">
            <RsHead
              title={c("home.spaces.title", profile.labels.listing)}
              action={<button type="button" className="rs-btn" onClick={() => t.goToProductPage(primary.slug)}>{c("home.spaces.button", "Explore all rooms")}</button>}
            />
            <RsRoomGrid service={primary} items={primary.items.slice(0, 4)} />
          </div>
        </section>
      ) : null}
      {shown("home_features") ? <Features /> : null}
      {shown("home_steps") ? <Steps /> : null}
      {shown("home_testimonials") ? <RsReviews /> : null}
      {shown("home_services") && t.productsPageEnabled && others.length ? (
        <section className="rs-section">
          <div className="rs-shell">
            <RsHead center title={c("home.services.title", "Also from us")} />
            <RsServiceGrid services={others} />
          </div>
        </section>
      ) : null}
      {shown("home_gallery") && t.galleryPageEnabled ? <Gallery /> : null}
      {shown("home_contact") ? <RsClosing /> : null}
    </>
  );
};
