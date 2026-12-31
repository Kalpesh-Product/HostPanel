import React, { useEffect, useRef, useState } from "react";
import { Marquee, motion, Reveal, Stagger, useReducedMotion } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import type { FilterGroup } from "../realty/realtyFilters";
import { serviceFacts } from "../shared/serviceFacts";

/** Realsto-specific building blocks. Shared `tp-*` primitives remain available for forms. */

const glyph = (path: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const Glyph = {
  bed: glyph("M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M5 10V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M9 10V8h6v2"),
  bath: glyph("M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2ZM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"),
  people: glyph("M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6"),
  home: glyph("M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-8Z"),
  shield: glyph("M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2 2 4-4"),
  cup: glyph("M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9ZM17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3v3M13 3v3"),
  compass: glyph("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z"),
  chat: glyph("M4 5h16v11H9l-5 4V5ZM8 9h8M8 12h5"),
};

export const imageOf = (value: any): string => (typeof value === "string" ? value : value?.url || "");

export const RsImage: React.FC<{ src: string; label: string; eager?: boolean }> = ({ src, label, eager }) =>
  src ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Placeholder text={label} />;

export const RsHead: React.FC<{ title: string; text?: string; action?: React.ReactNode; center?: boolean }> = ({ title, text, action, center }) => (
  <Reveal className={center ? "rs-center" : "rs-head"}>
    <h2 className="rs-h2">{title}</h2>
    {text ? <p>{text}</p> : null}
    {action}
  </Reveal>
);

export const RsPageHead: React.FC<{ title: string; text?: string }> = ({ title, text }) => (
  <div className="rs-center rs-page-head rs-enter">
    <h1 className="rs-h1">{title}</h1>
    {text ? <p>{text}</p> : null}
  </div>
);

/* ───────────────────────── moving text ───────────────────────── */

/** Endless line of text. Hidden from screen readers, so callers must offer the same words elsewhere. */
export const RsTicker: React.FC<{ items: React.ReactNode[]; speed?: number }> = ({ items, speed = 45 }) => {
  const reduce = useReducedMotion();
  // A short list is repeated, so the line is always wider than the screen.
  const rounds = reduce ? 1 : Math.ceil(9 / items.length);
  return (
    <div className="rs-ticker" aria-hidden="true">
      <Marquee speed={speed}>
        {Array.from({ length: rounds }, () => items)
          .flat()
          .map((item, index) => (
            <span key={index}>{item}</span>
          ))}
      </Marquee>
    </div>
  );
};

/** Number whose digits roll into place when it scrolls into view, neighbours in opposite directions. */
const Odometer: React.FC<{ value: string }> = ({ value }) => {
  const reduce = useReducedMotion();
  if (reduce) return <>{value}</>;
  return (
    <>
      <span className="sr-only">{value}</span>
      <span className="rs-odo" aria-hidden="true">
        {[...value].map((char, index) => {
          if (!/[0-9]/.test(char)) return <span key={index}>{char}</span>;
          const digit = Number(char);
          const up = value.slice(0, index).replace(/\D/g, "").length % 2 === 0;
          const strip = [0, 1, 2, 3, 4].map((step) => (up ? digit + 6 + step : digit + step) % 10);
          return (
            <span key={index} className="rs-odo-digit">
              <motion.span
                initial={{ y: up ? "0%" : "-80%" }}
                whileInView={{ y: up ? "-80%" : "0%" }}
                viewport={{ once: true }}
                transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
              >
                {strip.map((n, i) => (
                  <i key={i}>{n}</i>
                ))}
              </motion.span>
            </span>
          );
        })}
      </span>
    </>
  );
};

/** Three figures taken from the site itself, so nothing is claimed that the owner has not entered. */
export const RsStats: React.FC<{ row?: boolean }> = ({ row }) => {
  const { draft, primary, profile, rating, c } = useTpl();
  const rooms = primary?.items.length || 0;
  const included = (draft?.inclusions || []).filter((item: any) => item?.enabled !== false).length;
  const stats = [
    [c("home.stat1.value", rooms ? String(rooms) : ""), c("home.stat1.label", `${rooms === 1 ? profile.labels.item : profile.labels.items} to choose from`)],
    [c("home.stat2.value", rating.count ? rating.avg.toFixed(1) : ""), c("home.stat2.label", "average guest rating")],
    [c("home.stat3.value", included ? String(included) : ""), c("home.stat3.label", "extras included")],
  ].filter(([value]) => value);
  if (!stats.length) return null;
  return (
    <ul className="rs-stats" data-row={row}>
      {stats.map(([value, label]) => (
        <li key={label}>
          <strong><Odometer value={value} /></strong>
          <span>{label}</span>
          <motion.i initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
};

/* ───────────────────────── rooms ───────────────────────── */

const FINDER_ICON: Record<string, React.ReactNode> = { Type: Glyph.home, Category: Glyph.compass, Bathroom: Glyph.bath, Features: Glyph.shield };

export const RsFinder: React.FC<{
  groups: FilterGroup[];
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  children: React.ReactNode;
  onSubmit?: () => void;
}> = ({ groups, value, onChange, children, onSubmit }) => (
  <form
    className="rs-finder"
    aria-label="Find a room"
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit?.();
    }}
  >
    {groups.map((group) => (
      <label key={group.title} className="rs-select">
        {FINDER_ICON[group.title]}
        <span className="sr-only">{group.title}</span>
        <select value={value[group.title] || ""} onChange={(event) => onChange({ ...value, [group.title]: event.target.value })}>
          <option value="">{group.title}</option>
          {group.options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        {Icon.chevron(16)}
      </label>
    ))}
    {children}
  </form>
);

const specIcon = (spec: string) => (/bath/i.test(spec) ? Glyph.bath : /bed/i.test(spec) ? Glyph.bed : /room|dorm/i.test(spec) ? Glyph.home : /only|mixed|people|seat|single|sharing/i.test(spec) ? Glyph.people : Icon.check(18));

export const RsSpecs: React.FC<{ specs: string[] }> = ({ specs }) =>
  specs.length ? (
    <ul className="rs-specs">
      {specs.map((spec) => <li key={spec}>{specIcon(spec)} {spec}</li>)}
    </ul>
  ) : null;

const Card: React.FC<{ image: string; title: string; meta?: string; badge?: string; onOpen: () => void; children?: React.ReactNode }> = ({ image, title, meta, badge, onOpen, children }) => (
  <article className="rs-room">
    <button type="button" className="rs-photo rs-room-media" onClick={onOpen} aria-label={`View ${title}`}>
      <RsImage src={image} label={title} />
      {badge ? <span className="rs-badge">{badge}</span> : null}
    </button>
    <div className="rs-room-foot">
      <h3 className="rs-h3">{title}</h3>
      {meta ? <p>{meta}</p> : null}
    </div>
    {children}
  </article>
);

export const RsRoomGrid: React.FC<{ service: Service; items: ServiceItem[] }> = ({ service, items }) => {
  const { goToItem } = useTpl();
  return (
    <Stagger className="rs-rooms">
      {items.map((item) => (
        <Card
          key={item.key}
          image={item.image}
          title={item.title}
          badge={item.badge}
          meta={[item.category, item.price ? priceWithUnit(item.price, item.priceUnit) : ""].filter(Boolean).join("  |  ")}
          onOpen={() => goToItem(service, item)}
        >
          <RsSpecs specs={(item.chips.length ? item.chips : item.features).slice(0, 4)} />
        </Card>
      ))}
    </Stagger>
  );
};

export const RsServiceGrid: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t } = useTpl();
  return (
    <Stagger className="rs-rooms">
      {services.map((service) => (
        <Card key={service.key} image={service.cardImage || service.heroImage} title={service.name} onOpen={() => t.goToProductPage(service.slug)}>
          {service.subText ? <p className="rs-muted">{service.subText}</p> : null}
        </Card>
      ))}
    </Stagger>
  );
};

/* ───────────────────────── bands ───────────────────────── */

/** White amenity cards over a photo. */
export const RsAmenities: React.FC<{ inclusions?: any[] }> = ({ inclusions }) => {
  const { t, c, photo } = useTpl();
  const list = (inclusions || []).filter((item) => item?.enabled !== false).map(getInclusionMeta);
  const image = photo("amenities.image", t.galleryItems[5] || t.galleryItems[0] || imageOf(t.heroImages[0]));
  if (!list.length) return null;
  return (
    <section className={`rs-section rs-amenities${image ? "" : " rs-soft"}`}>
      {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}
      <div className="rs-shell">
        <RsHead center title={c("amenities.title", "What's included")} />
        <Stagger className="rs-amenity-grid">
          {list.map((item) => (
            <div key={item.label} className="rs-amenity">
              {item.label}
              <span className="rs-dot">{item.icon || Icon.check(18)}</span>
            </div>
          ))}
        </Stagger>
      </div>
    </section>
  );
};

/** Moves the review slider by one card, looping endlessly through the repeated copies. */
const slideReviews = (track: HTMLElement | null, count: number, by: 1 | -1, instant?: boolean | null) => {
  const [first, second] = [...(track?.children || [])] as HTMLElement[];
  if (!track || !second) return;
  const step = second.offsetLeft - first.offsetLeft;
  let index = Math.round(track.scrollLeft / step);
  // Hop to the same card in the other copy first, so the next slide always has somewhere to go.
  const hop = by > 0 && index >= count ? -count : by < 0 && index < 1 ? count : 0;
  if (hop) {
    index += hop;
    track.scrollTo({ left: index * step, behavior: "instant" });
  }
  track.scrollTo({ left: (index + by) * step, behavior: instant ? "instant" : "smooth" });
};

export const RsReviews: React.FC = () => {
  const { t, rating, c } = useTpl();
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const reviews: any[] = t.testimonials;
  const count = reviews.length;
  // Repeated cards let the slider run on without ever reaching an end.
  const copies = count < 2 ? 1 : count === 2 ? 3 : 2;

  useEffect(() => {
    if (reduce || count < 2) return;
    const timer = setInterval(() => {
      const held = track.current?.closest(".rs-reviews")?.querySelector(":is(.rs-review-track, .rs-arrows):is(:hover, :focus-visible, :has(:focus-visible))");
      if (!held && !document.hidden) slideReviews(track.current, count, 1);
    }, 3500);
    return () => clearInterval(timer);
  }, [reduce, count]);

  if (!count && !t.showWriteReview) return null;
  return (
    <section className="rs-section rs-reviews">
      <div className="rs-shell">
        <RsHead
          title={c("home.reviews.title", "What our guests say")}
          action={
            reviews.length > 1 ? (
              <div className="rs-arrows">
                <button type="button" className="rs-circle" aria-label="Previous reviews" onClick={() => slideReviews(track.current, count, -1, reduce)}>{Icon.arrow(20)}</button>
                <button type="button" className="rs-circle" aria-label="Next reviews" onClick={() => slideReviews(track.current, count, 1, reduce)}>{Icon.arrow(20)}</button>
              </div>
            ) : null
          }
        />
        {rating.count ? (
          <Reveal className="rs-rating">
            <strong>{rating.avg.toFixed(1)}</strong>
            <StarRow value={rating.avg} size={26} />
            <span className="rs-muted">{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
          </Reveal>
        ) : null}
      </div>
      {reviews.length ? (
        <Reveal>
          <div className="rs-review-track" ref={track} tabIndex={0} role="group" aria-label="Guest reviews">
            {Array.from({ length: copies }, () => reviews).flat().map((item, index) => (
              <article key={index} className="rs-review" inert={index >= count ? true : undefined}>
                <div className="rs-face">{item.image ? <img src={item.image} alt="" loading="lazy" /> : <Placeholder text={item.name} />}</div>
                <blockquote>“{item.text}”</blockquote>
                <footer>
                  <h3 className="rs-h5">{item.name}</h3>
                  {item.role ? <p>{item.role}</p> : null}
                </footer>
              </article>
            ))}
          </div>
        </Reveal>
      ) : null}
      {t.showWriteReview ? (
        <div className="rs-actions rs-actions-center">
          <button type="button" className="rs-btn rs-btn-ghost" onClick={t.openReviewModal}>{c("home.reviews.write", "Write a review")}</button>
        </div>
      ) : null}
    </section>
  );
};

/** One open answer at a time; `group` keeps two lists on a page independent. */
export const RsAccordion: React.FC<{ group: string; items: { title: string; body: string }[]; numbered?: boolean }> = ({ group, items, numbered }) => {
  const [open, setOpen] = useState(0);
  return (
    <div className="rs-accordion" data-numbered={numbered}>
      {items.map((item, index) => (
        <div key={index} data-open={open === index}>
          <h3>
            <button type="button" aria-expanded={open === index} aria-controls={`rs-${group}-${index}`} onClick={() => setOpen(open === index ? -1 : index)}>
              {numbered ? `${index + 1}. ` : ""}{item.title}
              {numbered ? null : <span className="rs-dot">{Icon.plus(18)}</span>}
            </button>
          </h3>
          <div id={`rs-${group}-${index}`} className="rs-answer" inert={open === index ? undefined : true}>
            <p>{item.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export const RsFaq: React.FC<{ faqs?: any[] }> = ({ faqs }) => {
  const { t, c, photo } = useTpl();
  const list = (faqs || []).filter((faq) => faq?.question && faq?.enabled !== false);
  const image = photo("faq.image", t.galleryItems[3] || t.galleryItems[0] || "");
  if (!list.length) return null;
  return (
    <section className="rs-section">
      <div className="rs-shell">
        <RsHead center title={c("faq.title", "Frequently asked questions")} text={c("faq.sub", "The things guests ask us most before they arrive.")} />
        <Reveal className={image ? "rs-faq" : undefined}>
          {image ? <div className="rs-photo rs-faq-photo"><img src={image} alt="" loading="lazy" /></div> : null}
          <RsAccordion group="faq" items={list.map((faq) => ({ title: faq.question, body: faq.answer }))} />
        </Reveal>
      </div>
    </section>
  );
};

/** Closing photo with the enquiry button and the contact details running across the bottom. */
export const RsClosing: React.FC = () => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.contact.image", imageOf(t.heroImages[2]) || t.galleryItems[4] || imageOf(t.heroImages[0]));
  const details = [t.contactAddress, t.contactEmail, t.contactPhone].filter(Boolean);
  return (
    <section className="rs-closing">
      {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}
      <Reveal className="rs-shell">
        <h2 className="rs-h2">{draft?.contactTitle || c("home.contact.title", "Come and stay with us")}</h2>
        <div className="rs-actions rs-actions-center">
          {primary?.leadEnabled ? (
            <button type="button" className="rs-btn rs-btn-light" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button>
          ) : null}
          {t.contactPageEnabled ? (
            <button type="button" className="rs-btn rs-btn-outline" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>
          ) : null}
        </div>
      </Reveal>
      {details.length ? <RsTicker items={details.map((detail) => <>{detail}<b>•</b></>)} speed={50} /> : null}
    </section>
  );
};

/** Practical details for one offering: label and value rows, then any house rules. */
export const RsFacts: React.FC<{ service: Service; item: ServiceItem; rows: string[][] }> = ({ service, item, rows }) => {
  const { draft, c } = useTpl();
  const { rows: details, rules, note } = serviceFacts(draft, service.kind, item, groupOpeningHours(draft?.openingHours));
  return (
    <Reveal>
      <h2 className="rs-h4">{c("services.policy.title", "Good to know")}</h2>
      <dl className="rs-facts">
        {[...rows, ...details].map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {rules.length ? <ul className="rs-list">{rules.map((rule) => <li key={rule}>{Icon.check(16)} {rule}</li>)}</ul> : null}
      {note ? <p className="rs-muted" style={{ marginTop: 20 }}>{note}</p> : null}
    </Reveal>
  );
};
