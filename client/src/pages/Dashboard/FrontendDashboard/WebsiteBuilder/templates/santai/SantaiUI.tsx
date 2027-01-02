import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { serviceFacts } from "../shared/serviceFacts";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { groupRooms } from "../flex/roomSearch";

/** Santai-specific building blocks. Shared `tp-*` primitives remain available for forms. */

export const imageOf = (value: any): string => (typeof value === "string" ? value : value?.url || "");
export const priceOf = (item: ServiceItem) => (item.price ? priceWithUnit(item.price, item.priceUnit) : "");
export const photosOf = (item: ServiceItem) => [...new Set([item.image, ...item.images].filter(Boolean))];
export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const SnImage: React.FC<{ src: string; label: string; eager?: boolean }> = ({ src, label, eager }) =>
  src ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Placeholder text={label} />;

/** Comes into focus as it scrolls into view. */
export const Focus: React.FC<{ children: React.ReactNode; className?: string; delay?: number }> = ({ children, className, delay = 0 }) => {
  if (useReducedMotion()) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18, filter: "blur(14px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
};

export const Sprig: React.FC = () => (
  <svg className="sn-sprig" viewBox="0 0 24 40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 39V8M12 16C6 16 4 12 4 7c5 0 8 3 8 9ZM12 24c6 0 8-4 8-9-5 0-8 3-8 9ZM12 32c-6 0-8-4-8-9 5 0 8 3 8 9Z" />
  </svg>
);

/** A line of text held between two slashes. */
export const Slash: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="sn-slash"><span aria-hidden="true">{"\\ "}</span>{children}<span aria-hidden="true">{" /"}</span></p>
);

/** Section heading in capitals with its last word in italics. */
export const Leaning: React.FC<{ text: string }> = ({ text }) => {
  const words = text.trim().split(/\s+/);
  return words.length < 2 ? <>{text}</> : <>{words.slice(0, -1).join(" ")} <em>{words[words.length - 1]}</em></>;
};

export const SnHead: React.FC<{ title: string; text?: string; children?: React.ReactNode }> = ({ title, text, children }) => (
  <div className="sn-shell sn-head sn-enter">
    <h1 className="sn-h1">{title}</h1>
    {text ? <p>{text}</p> : null}
    {children}
  </div>
);

/* ───────────────────────── choosing ───────────────────────── */

export interface RoomGroup { key: string; label: string; items: ServiceItem[] }

/** "All" and then the owner's categories, or how many people fit. Empty when there is nothing to choose between. */
export const useGroups = (service: Service | null): RoomGroup[] => {
  const { c } = useTpl();
  const groups = service ? groupRooms(service.items, service.kind === "meeting") : [];
  if (!service || groups.length < 2) return [];
  // A category the owner entered is used as its own name.
  const names: Record<string, string> = {
    small: c("rooms.small.title", "Up to four"),
    medium: c("rooms.medium.title", "Five to ten"),
    large: c("rooms.large.title", "More than ten"),
    other: c("rooms.other.title", "Others"),
  };
  return [{ key: "", label: c("rooms.all", "All"), items: service.items }, ...groups.map((group) => ({ ...group, label: names[group.key] || group.key }))];
};

export const SnPills: React.FC<{ label: string; options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }> = ({ label, options, value, onChange }) => (
  <div className="sn-pills" role="group" aria-label={label}>
    {options.map((option) => (
      <button key={option.key} type="button" aria-pressed={option.key === value} onClick={() => onChange(option.key)}>{option.label}</button>
    ))}
  </div>
);

/** Photos on top of each other; the chosen one comes into focus. */
export const SnStack: React.FC<{ images: { src: string; label: string }[]; active: number; children?: React.ReactNode }> = ({ images, active, children }) => (
  <div className="sn-photo sn-stack">
    {images.map((image, index) => <div key={index} data-on={index === active}><SnImage src={image.src} label={image.label} /></div>)}
    {children}
  </div>
);

export const SnThumbs: React.FC<{ images: { src: string; label: string }[]; active: number; onChange: (index: number) => void }> = ({ images, active, onChange }) =>
  images.length > 1 ? (
    <div className="sn-thumbs">
      {images.map((image, index) => (
        <button key={index} type="button" aria-pressed={index === active} aria-label={image.label} onClick={() => onChange(index)}><SnImage src={image.src} label="" /></button>
      ))}
    </div>
  ) : null;

/* ───────────────────────── rooms ───────────────────────── */

export const SnCards: React.FC<{ service: Service; items: ServiceItem[] }> = ({ service, items }) => {
  const { goToItem, openLead, c } = useTpl();
  return (
    <div className="sn-cards">
      {items.map((item, index) => {
        const second = photosOf(item)[1];
        return (
          <Focus key={item.key} delay={(index % 2) * 0.1}>
            <article>
              <button type="button" className="sn-photo" aria-label={`View ${item.title}`} onClick={() => goToItem(service, item)}>
                <SnImage src={item.image} label={item.title} />
                {second ? <img className="sn-second" src={second} alt="" loading="lazy" decoding="async" /> : null}
                {item.badge ? <b>{item.badge}</b> : null}
                <i className="sn-round" aria-hidden="true">{Icon.arrow(20)}</i>
              </button>
              <div className="sn-row-between"><h2 className="sn-h3">{item.title}</h2><strong>{priceOf(item) || c("item.onRequest", "Price on request")}</strong></div>
              <p>{[item.capacity ? `Up to ${item.capacity} people` : "", ...(item.features.length ? item.features : item.chips).slice(0, 3)].filter(Boolean).join(" · ")}</p>
              {service.leadEnabled ? <button type="button" className="sn-btn sn-btn-line" onClick={() => openLead(service, item)}>{c("services.card.button", service.profile.labels.itemCta)}</button> : null}
            </article>
          </Focus>
        );
      })}
    </div>
  );
};

/** Large photo cards with the name written on them, for the other services. */
export const SnServices: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t } = useTpl();
  return (
    <div className="sn-services">
      {services.map((service, index) => (
        <Focus key={service.key} delay={(index % 2) * 0.1}>
          <button type="button" className="sn-photo sn-cover" onClick={() => t.goToProductPage(service.slug)}>
            <SnImage src={service.cardImage || service.heroImage} label={service.name} />
            <span className="sn-cover-text">
              {service.subText ? <small>{service.subText}</small> : null}
              <strong className="sn-h2">{service.name}</strong>
            </span>
            <i className="sn-round" aria-hidden="true">{Icon.arrow(20)}</i>
          </button>
        </Focus>
      ))}
    </div>
  );
};

/** Name and value rows, then any rules or notes. */
export const SnFacts: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { draft, c } = useTpl();
  const { rows, rules, note } = serviceFacts(draft, service.kind, item, groupOpeningHours(draft?.openingHours));
  const all = [["Price", priceOf(item) || c("item.onRequest", "Price on request")], ...(item.category ? [["Category", item.category]] : []), ...rows];
  return (
    <>
      <dl className="sn-rows">{all.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {rules.length ? <ul className="sn-list">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : null}
      {note ? <p className="sn-muted">{note}</p> : null}
    </>
  );
};

/* ───────────────────────── sections ───────────────────────── */

/** What is included and the opening hours, beside a heading and a wide photo. */
export const SnBenefits: React.FC<{ inclusions?: any[] }> = ({ inclusions }) => {
  const { t, draft, photo, c } = useTpl();
  const list = (inclusions || []).filter((item) => item?.enabled !== false).map(getInclusionMeta);
  const hours = groupOpeningHours(draft?.openingHours);
  const image = photo("home.benefits.image", t.galleryItems[0] || imageOf(t.heroImages[0]));
  if (!list.length && !hours.length) return null;
  return (
    <section className="sn-section">
      <div className="sn-shell sn-benefits">
        <Focus className="sn-benefits-side">
          {list.length ? (
            <div>
              <h3>{c("amenities.title", "Included with every booking")}</h3>
              <ul className="sn-icons">{list.map((item) => <li key={item.label}>{item.icon || Icon.check(40)}{item.label}</li>)}</ul>
            </div>
          ) : null}
          {hours.length ? (
            <div>
              <h3>{c("home.hours.title", "When we are open")}</h3>
              <dl className="sn-rows">{hours.map((row) => <div key={row.days}><dt>{row.days}</dt><dd>{row.hours}</dd></div>)}</dl>
            </div>
          ) : null}
        </Focus>
        <div>
          <Focus>
            <h2 className="sn-h2 sn-caps">{c("home.benefits.title", "Not just a place to meet")}</h2>
            <p>{c("home.benefits.text", "No long contract and no complicated form. Choose a time, tell us how many are coming and leave the rest to us.")}</p>
          </Focus>
          {image ? <Focus delay={0.1}><div className="sn-photo sn-wide"><img src={image} alt="" loading="lazy" decoding="async" /></div></Focus> : null}
        </div>
      </div>
    </section>
  );
};

/** Reviews as a loose pile of cards. The top card leaves by itself and the pile holds still under the pointer or keyboard. */
export const SnReviews: React.FC = () => {
  const { t, rating, c } = useTpl();
  const reduce = useReducedMotion();
  const [front, setFront] = useState(0);
  const [held, setHeld] = useState(false);
  const reviews: any[] = t.testimonials;
  const count = reviews.length;
  const go = (by: number) => setFront((at) => (at + by + count) % count);

  useEffect(() => {
    if (reduce || held || count < 2) return;
    const timer = setInterval(() => !document.hidden && setFront((at) => (at + 1) % count), 5000);
    return () => clearInterval(timer);
  }, [reduce, held, count, front]);

  if (!count && !t.showWriteReview) return null;
  return (
    <section className="sn-section sn-tint sn-reviews">
      <div className="sn-shell">
        <Focus><h2 className="sn-h2 sn-caps">{c("home.reviews.title", "What our guests say")}</h2></Focus>
        {rating.count ? (
          <Focus className="sn-rating">
            <strong>{rating.avg.toFixed(1)}</strong>
            <StarRow value={rating.avg} size={24} />
            <span>{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
          </Focus>
        ) : null}
        {count ? (
          <div role="group" aria-label="Guest reviews" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
            <div className="sn-deck">
              {reviews.map((review, index) => {
                const place = (index - front + count) % count;
                return (
                  <figure key={index} data-place={place > 2 ? (place === count - 1 ? "gone" : "under") : place} aria-hidden={place ? true : undefined}>
                    <blockquote className="sn-h3">“{review.text}”</blockquote>
                    <figcaption>{[review.name, review.role].filter(Boolean).join(", ")}</figcaption>
                  </figure>
                );
              })}
            </div>
            {count > 1 ? (
              <div className="sn-deck-nav">
                <button type="button" className="sn-round" aria-label="Previous review" onClick={() => go(-1)}>{Icon.arrow(20)}</button>
                <span>{`${front + 1} / ${count}`}</span>
                <button type="button" className="sn-round" aria-label="Next review" onClick={() => go(1)}>{Icon.arrow(20)}</button>
              </div>
            ) : null}
          </div>
        ) : null}
        {t.showWriteReview ? <button type="button" className="sn-btn" onClick={t.openReviewModal}>{c("home.reviews.write", "Write a review")}</button> : null}
      </div>
    </section>
  );
};

export const SnFaq: React.FC<{ faqs?: any[] }> = ({ faqs }) => {
  const { c } = useTpl();
  const list = (faqs || []).filter((faq) => faq?.question && faq?.enabled !== false);
  if (!list.length) return null;
  return (
    <section className="sn-section">
      <div className="sn-shell sn-faq">
        <Focus><h2 className="sn-h2 sn-caps">{c("faq.title", "Good questions")}</h2></Focus>
        <Focus>
          {list.map((faq, index) => (
            <details key={index} name="sn-faq">
              <summary>{faq.question}{Icon.plus(20)}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </Focus>
      </div>
    </section>
  );
};

/** Contact details beside a rounded map, or a photo when there is no map. */
export const SnContact: React.FC<{ hideButtons?: boolean }> = ({ hideButtons }) => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.contact.image", t.galleryItems[2] || imageOf(t.heroImages[0]));
  const rows = [
    t.contactAddress && ["Address", t.contactAddress],
    t.contactPhone && ["Phone", <a href={tel(t.contactPhone)}>{t.contactPhone}</a>],
    t.contactEmail && ["Email", <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a>],
    !groupOpeningHours(draft?.openingHours).length && draft?.contactBusinessHours && ["Hours", draft.contactBusinessHours],
  ].filter(Boolean) as [string, React.ReactNode][];
  return (
    <section className="sn-section">
      <div className="sn-shell sn-contact">
        <Focus>
          <h2 className="sn-h1">{draft?.contactTitle || c("home.contact.title", "Ready when you are")}</h2>
          <p>{c("home.contact.text", "Come and see us, or send a message and we will help you choose.")}</p>
          <dl className="sn-rows">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {hideButtons ? null : (
            <div className="sn-actions">
              {primary?.leadEnabled ? <button type="button" className="sn-btn" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button> : null}
              {t.contactPageEnabled ? <button type="button" className="sn-btn sn-btn-line" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
            </div>
          )}
        </Focus>
        {draft?.mapUrl ? (
          <div className="sn-photo"><iframe title="Map" src={draft.mapUrl} loading="lazy" /></div>
        ) : image ? (
          <div className="sn-photo"><img src={image} alt="" loading="lazy" decoding="async" /></div>
        ) : null}
      </div>
    </section>
  );
};
