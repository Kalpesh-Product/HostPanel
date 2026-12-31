import React, { useEffect, useState } from "react";
import { Reveal, useReducedMotion } from "../motion";
import { contentSteps } from "../templateContent";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { imageOf, RyAmenities, RyCta, RyHead, RyImage, RyPoints, RyRoomGrid, RyServiceGrid } from "./RealtyUI";

// Must match the steps defaults for "realty" in templateContent.ts.
const POINTS = [
  { title: "Rooms made for rest", body: "Good beds, clean linen and enough space to unpack properly, whether you stay a night or a month." },
  { title: "Spaces to share", body: "Cook, work or do very little. The shared areas are looked after and open to every guest." },
  { title: "People who help", body: "Ask us about late arrivals, local food or the quickest way across town. Someone is happy to answer." },
];

const HeroSlider: React.FC<{ images: string[]; name: string }> = ({ images, name }) => {
  const [index, setIndex] = useState(0);
  // Plays by itself until the visitor points at it, focuses it or uses the arrows.
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const reduce = useReducedMotion();
  const count = images.length;
  const step = (by: number) => {
    setPlaying(false);
    setIndex((current) => (current + by + count) % count);
  };
  useEffect(() => {
    if (!playing || held || reduce || count < 2) return undefined;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 4000);
    return () => window.clearInterval(timer);
  }, [playing, held, reduce, count]);
  return (
    <div
      className="ry-tile ry-tile-slider"
      role="group"
      aria-label="Photo slider"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {images.length ? (
        images.map((src, i) => (
          <img key={`${src}-${i}`} className="ry-slide" data-active={i === index} src={src} alt="" loading={i ? "lazy" : "eager"} />
        ))
      ) : (
        <Placeholder text={name} />
      )}
      {images.length > 1 ? (
        <>
          <button type="button" className="ry-slide-btn ry-slide-prev" aria-label="Previous photo" onClick={() => step(-1)}>
            {Icon.chevron(20)}
          </button>
          <button type="button" className="ry-slide-btn ry-slide-next" aria-label="Next photo" onClick={() => step(1)}>
            {Icon.chevron(20)}
          </button>
          <span className="ry-slide-dots" aria-hidden="true">
            {images.map((src, i) => (
              <i key={`${src}-${i}`} data-active={i === index} />
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
};

const Hero: React.FC = () => {
  const { t, draft, primary, profile, c, photo } = useTpl();
  const heroes: string[] = t.heroImages.map(imageOf).filter(Boolean);
  const gallery: string[] = t.galleryItems;
  const name = draft?.companyName || "";
  const openListing = () => (primary && t.productsPageEnabled ? t.goToProductPage(primary.slug) : t.goToSection("contact"));
  const slides = heroes.length > 1 ? heroes.slice(1) : gallery.slice(1, 5);
  const count = primary?.items.length || 0;

  return (
    <section className="ry-hero">
      <div className="ry-shell">
        <div className="ry-hero-head">
          <h1 className="ry-h1">{draft?.title || name}</h1>
          {draft?.subTitle ? <p className="ry-lead">{draft.subTitle}</p> : null}
        </div>
        <div className="ry-hero-grid">
          <button type="button" className="ry-tile ry-tile-main" onClick={openListing}>
            <RyImage src={photo("home.hero.image", heroes[0] || gallery[0] || "")} label={name} eager />
            <span className="ry-tile-shade" />
            <span className="ry-badge">
              <span aria-hidden="true">✦</span> {c("home.hero.badge", "Open for bookings")}
            </span>
            <span className="ry-tile-caption">
              <span>
                <strong>{c("home.hero.caption", `See our ${profile.labels.items}`)}</strong>
                {t.contactAddress ? <small>{t.contactAddress}</small> : null}
              </span>
              <span className="ry-round" aria-hidden="true">{Icon.arrow(18)}</span>
            </span>
          </button>
          <HeroSlider images={slides} name={name} />
          <button
            type="button"
            className="ry-tile ry-tile-photo"
            aria-label="Open the photo gallery"
            onClick={() => (gallery.length ? t.openGalleryViewer(0) : openListing())}
          >
            <RyImage src={photo("home.hero.image2", gallery[0] || heroes[0] || "")} label={name} />
            {gallery.length ? <span className="ry-tile-count">{`${gallery.length} ${gallery.length === 1 ? "photo" : "photos"}`}</span> : null}
          </button>
          <button type="button" className="ry-tile ry-tile-stat" onClick={openListing}>
            <strong>{c("home.stat.value", String(count || t.galleryItems.length))}</strong>
            <b>{c("home.stat.label", count === 1 ? `${profile.labels.item} to choose from` : count ? `${profile.labels.items} to choose from` : "photos to look through")}</b>
            <small>{c("home.stat.copy", "Compare them side by side and pick the one that suits you.")}</small>
            <span className="ry-round" aria-hidden="true">{Icon.arrow(18)}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

const About: React.FC = () => {
  const { t, draft, c, photo } = useTpl();
  const pagePhotos = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const image = photo("home.about.image", pagePhotos[0] || t.galleryItems[2] || "");
  return (
    <section className={`ry-about ${image ? "" : "ry-about-plain"}`.trim()}>
      <div className="ry-about-media">{image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}</div>
      <Reveal className="ry-about-copy">
        <h2 className="ry-h2">{draft?.aboutTitle || c("home.about.title", "A place that feels like yours")}</h2>
        {t.aboutIntroBlocks[0] ? <p>{t.aboutIntroBlocks[0]}</p> : null}
        {t.aboutPageEnabled ? (
          <button type="button" className="ry-btn" style={t.aboutIntroBlocks[0] ? undefined : { marginTop: 32 }} onClick={() => t.goToSection("about")}>
            {c("home.about.button", "Learn more")}
          </button>
        ) : null}
      </Reveal>
    </section>
  );
};

const Reviews: React.FC = () => {
  const { t, rating, c } = useTpl();
  const reviews = t.testimonials.slice(0, 4);
  if (!reviews.length && !t.showWriteReview) return null;
  return (
    <section className="ry-section">
      <div className="ry-shell ry-reviews">
        <Reveal className="ry-reviews-intro">
          <h2 className="ry-h2">{c("home.reviews.title", "What our guests say")}</h2>
          <p>{c("home.reviews.sub", "Kind words, honest notes and a few favourite memories from people who have stayed with us.")}</p>
          {rating.count ? (
            <div className="ry-rating">
              <strong>{rating.avg.toFixed(1)}</strong>
              <StarRow value={rating.avg} size={26} />
              <span className="ry-muted">{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
            </div>
          ) : null}
          {t.showWriteReview ? (
            <div className="ry-actions">
              <button type="button" className="ry-btn ry-btn-ghost" onClick={t.openReviewModal}>
                {c("home.reviews.write", "Write a review")}
              </button>
            </div>
          ) : null}
        </Reveal>
        {/* Direct children, because the cards alternate sides by position. */}
        <div className="ry-review-list">
          {reviews.map((item: any) => (
            <Reveal as="article" key={item.key || item.name} className="ry-review">
              <div className="ry-review-face">
                {item.image ? <img src={item.image} alt="" loading="lazy" /> : <Placeholder text={item.name.charAt(0)} />}
              </div>
              <h3 className="ry-h6">{item.name}</h3>
              {item.role ? <p className="ry-review-meta">{item.role}</p> : null}
              {item.rating ? <StarRow value={item.rating} /> : null}
              <blockquote>{item.text}</blockquote>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

const Gallery: React.FC = () => {
  const { t, c } = useTpl();
  const items: string[] = t.galleryItems;
  const full = items.length >= 5;
  if (!items.length) return null;
  return (
    <section className="ry-section" style={{ paddingTop: 0 }}>
      <div className="ry-shell">
        <RyHead
          title={c("home.gallery.title", "Take a look around")}
          action={
            <button type="button" className="ry-btn ry-btn-ghost ry-btn-small" onClick={() => t.goToSection("gallery")}>
              {c("home.gallery.button", "View all")}
            </button>
          }
        />
        <div className="ry-mosaic" data-full={full}>
          {items.slice(0, full ? 5 : 4).map((src, index) => (
            <button key={`${src}-${index}`} type="button" className="ry-tile" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

/** Our story, mission, vision and values from the About settings, each leading to the About page. */
const Story: React.FC = () => {
  const { t, c, photo } = useTpl();
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const gallery: string[] = t.galleryItems;
  if (!t.aboutPageEnabled || blocks.length < 2) return null;
  const card = (block: { title: string; body: string }, index: number) => {
    const image = photo(`home.story.image${index + 1}`, gallery[(index + 5) % (gallery.length || 1)] || "");
    return (
      <button
        key={block.title}
        type="button"
        className={`ry-story ${index ? "ry-story-row" : "ry-story-main"}`}
        onClick={() => t.goToSection("about")}
      >
        <span className="ry-story-photo">{image ? <img src={image} alt="" loading="lazy" /> : <Placeholder text={block.title} />}</span>
        <span>
          <span className="ry-h6" style={{ display: "block" }}>{block.title}</span>
          <span className="ry-story-text">{block.body}</span>
        </span>
      </button>
    );
  };
  return (
    <section className="ry-section" style={{ paddingTop: 0 }}>
      <div className="ry-shell">
        <RyHead title={c("home.story.title", "The story behind the house")} />
        <Reveal className="ry-split ry-story-layout">
          {card(blocks[0], 0)}
          <div className="ry-story-rows">{blocks.slice(1).map((block, index) => card(block, index + 1))}</div>
        </Reveal>
      </div>
    </section>
  );
};

export const RealtyHome: React.FC = () => {
  const { t, draft, services, primary, profile, c } = useTpl();
  const shown = t.isSectionEnabled;
  const others = services.filter((service) => service.key !== primary?.key);

  return (
    <>
      {shown("home_hero") ? <Hero /> : null}

      {shown("home_inclusions") ? (
        <section className="ry-section">
          <div className="ry-shell">
            <Reveal>
              <h2 className="ry-h4 ry-statement" style={{ maxWidth: 850 }}>
                {c("home.points.title", "A comfortable room, shared spaces you will want to use and a team that knows the area.")}
              </h2>
            </Reveal>
            <RyPoints points={contentSteps(draft, POINTS)} />
            <RyAmenities inclusions={draft?.inclusions} title={c("home.amenities.title", "Included with every stay")} />
          </div>
        </section>
      ) : null}

      {shown("home_about") ? <About /> : null}

      {shown("home_products") && t.productsPageEnabled && primary?.items.length ? (
        <section className="ry-section">
          <div className="ry-shell">
            <RyHead
              title={c("home.spaces.title", profile.labels.listing)}
              action={
                <button type="button" className="ry-btn ry-btn-ghost ry-btn-small" onClick={() => t.goToProductPage(primary.slug)}>
                  {c("home.spaces.button", "View all")}
                </button>
              }
            />
            <RyRoomGrid service={primary} items={primary.items.slice(0, 4)} />
          </div>
        </section>
      ) : null}

      {shown("home_services") && t.productsPageEnabled && others.length ? (
        <section className="ry-section" style={{ paddingTop: 0 }}>
          <div className="ry-shell">
            <RyHead title={c("home.services.title", "Also from us")} />
            <RyServiceGrid services={others} />
          </div>
        </section>
      ) : null}

      {shown("home_testimonials") ? <Reviews /> : null}
      {shown("home_gallery") && t.galleryPageEnabled ? <Gallery /> : null}
      {shown("home_story") ? <Story /> : null}
      {shown("home_contact") ? <RyCta /> : null}
    </>
  );
};
