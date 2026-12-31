import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { serviceFacts } from "../shared/serviceFacts";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { imageOf, priceOf, tel } from "../santai/SantaiUI";
import { lengthText, lengthUnit, longest, totalFor, withLength, type LengthUnit } from "./stayLength";

/** Space 128 building blocks. Shared `tp-*` primitives remain available for forms. */

export const Corner: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M4 4l16 16M20 6v14H6" /></svg>
);

/** A photo that builds itself up out of squares when it comes into view, or each time `src` changes. */
export const SqPhoto: React.FC<{ src: string; label?: string; className?: string; eager?: boolean }> = ({ src, label = "", className = "", eager }) => {
  const [seen, setSeen] = useState(false);
  const [below, setBelow] = useState("");
  // The squares wait for the download, or a slow photo would miss its own entrance.
  const [loaded, setLoaded] = useState("");
  const [built, setBuilt] = useState("");
  const last = useRef(src);
  // The photo being replaced stays underneath until the squares of the new one have covered it.
  useEffect(() => {
    if (last.current !== src) setBelow(last.current);
    last.current = src;
  }, [src]);
  return (
    <motion.div className={`sq-photo ${className}`} onViewportEnter={() => setSeen(true)} viewport={{ once: true, amount: 0.15 }}>
      {below && below !== src ? <img src={below} alt="" /> : null}
      {src ? <img key={src} className="sq-build" data-on={built === src ? "done" : seen && loaded === src} src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setLoaded(src)} onError={() => setLoaded(src)} onAnimationEnd={() => setBuilt(src)} /> : <Placeholder text={label} />}
    </motion.div>
  );
};

export const SqHead: React.FC<{ tag: string; title: string; page?: boolean; children?: React.ReactNode }> = ({ tag, title, page, children }) => (
  <div className="sq-head">
    <div>
      {tag ? <p className="sq-tag">{tag}</p> : null}
      {page ? <h1 className="sq-h1">{title}</h1> : <h2 className="sq-h2">{title}</h2>}
    </div>
    {children}
  </div>
);

/** The big square button. */
export const SqBlock: React.FC<{ children: React.ReactNode; onClick: () => void }> = ({ children, onClick }) => (
  <button type="button" className="sq-block" onClick={onClick}><span>{children}</span><Corner size={38} /></button>
);

/** Panels side by side in the three house colours. */
export const SqPanels: React.FC<{ items: { title: string; text: string; go?: () => void }[]; more?: string }> = ({ items, more }) => (
  <div className="sq-panels">
    {items.map((item, index) => {
      const body = (
        <>
          <h3 className="sq-h3">{item.title}</h3>
          <p>{item.text}</p>
          {item.go ? <span className="sq-more">{more}<Corner /></span> : null}
        </>
      );
      return item.go ? <button key={index} type="button" className="sq-panel" onClick={item.go}>{body}</button> : <div key={index} className="sq-panel">{body}</div>;
    })}
  </div>
);

export interface Tile { key: string; src: string; title: string; note?: string; badge?: string; go: () => void }

/** One wide photo, then pairs of uneven width, each with its name on a black tab. */
export const SqTiles: React.FC<{ tiles: Tile[] }> = ({ tiles }) => (
  <div className="sq-tiles" data-pairs={tiles.length % 2 === 0}>
    {tiles.map((tile) => (
      <button key={tile.key} type="button" onClick={tile.go}>
        <SqPhoto src={tile.src} label={tile.title} />
        {tile.badge ? <b>{tile.badge}</b> : null}
        <span className="sq-tab"><strong>{tile.title}</strong>{tile.note ? <small>{tile.note}</small> : null}</span>
      </button>
    ))}
  </div>
);

/** A row that slides sideways: by its arrows, by touch and, when `auto` is set, by itself until someone points at it. */
export const SqTrack: React.FC<{ label: string; tag: string; title: string; auto?: boolean; children: React.ReactNode[]; className?: string }> = ({ label, tag, title, auto, children, className = "" }) => {
  const reduce = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const go = (by: number) => {
    const row = track.current;
    const card = row?.firstElementChild as HTMLElement | null;
    if (!row || !card) return;
    const end = row.scrollWidth - row.clientWidth;
    const step = card.offsetWidth + 24;
    // Past either end it starts again from the other one.
    const next = by > 0 && row.scrollLeft >= end - 4 ? 0 : by < 0 && row.scrollLeft <= 4 ? end : row.scrollLeft + by * step;
    row.scrollTo({ left: next, behavior: reduce ? "auto" : "smooth" });
  };
  useEffect(() => {
    if (!auto || reduce || held || children.length < 2) return;
    const timer = setInterval(() => !document.hidden && go(1), 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, reduce, held, children.length]);
  return (
    <div role="group" aria-label={label} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <SqHead tag={tag} title={title}>
        {children.length > 1 ? (
          <div className="sq-arrows">
            <button type="button" aria-label="Previous" onClick={() => go(-1)}>{Icon.arrow(34)}</button>
            <button type="button" aria-label="Next" onClick={() => go(1)}>{Icon.arrow(34)}</button>
          </div>
        ) : null}
      </SqHead>
      <div ref={track} className={`sq-track ${className}`} tabIndex={0} role="region" aria-label={label}>{children}</div>
    </div>
  );
};

/* ───────────────────────── prices ───────────────────────── */

/** A row of squares: press the third one for three hours. */
export const SqLength: React.FC<{ unit: LengthUnit; value: number; onChange: (count: number) => void }> = ({ unit, value, onChange }) => {
  const { c } = useTpl();
  const [over, setOver] = useState(0);
  return (
    <div className="sq-length">
      <p>{c("prices.length", "How long do you need?")}</p>
      <div role="group" aria-label={c("prices.length", "How long do you need?")} onMouseLeave={() => setOver(0)}>
        {Array.from({ length: longest(unit) }, (_, index) => (
          <button key={index} type="button" aria-label={lengthText(index + 1, unit)} aria-pressed={value === index + 1} data-on={index < (over || value)} onMouseEnter={() => setOver(index + 1)} onClick={() => onChange(index + 1)}>{index + 1}</button>
        ))}
      </div>
      <strong role="status">{lengthText(value, unit)}</strong>
    </div>
  );
};

/** The price for that long when the price is for a length of time, else the normal price. */
export const usePrice = () => {
  const { c } = useTpl();
  return (item: ServiceItem, unit: LengthUnit | null, count: number) => {
    const total = unit && lengthUnit(item.priceUnit) === unit ? totalFor(item.price, count) : null;
    if (total === null || !unit) return { main: priceOf(item) || c("item.onRequest", "Price on request"), note: "" };
    return { main: priceWithUnit(total.toLocaleString(), ""), note: count > 1 ? `${lengthText(count, unit)} at ${priceOf(item)}` : `for ${lengthText(1, unit)}` };
  };
};

/** One small square for each person, up to the point where counting them stops helping. */
const Seats: React.FC<{ count: number }> = ({ count }) => (
  <span className="sq-seats" aria-hidden="true">{Array.from({ length: Math.min(count, 40) }, (_, index) => <i key={index} style={{ "--sq-i": index } as React.CSSProperties} />)}</span>
);

export const SqPrices: React.FC<{ service: Service }> = ({ service }) => {
  const { goToItem, openLead, c } = useTpl();
  const price = usePrice();
  const items = service.items.filter((item) => item.price).slice(0, 6);
  const unit = items.map((item) => lengthUnit(item.priceUnit)).find(Boolean) || null;
  const [count, setCount] = useState(1);
  if (!items.length) return null;
  return (
    <section className="sq-section">
      <div className="sq-shell">
        <SqHead tag={c("home.prices.tag", "What it costs")} title={c("home.prices.title", "Prices without the small print")} />
        {unit ? <SqLength unit={unit} value={count} onChange={setCount} /> : null}
        <div className="sq-prices">
          {items.map((item) => {
            const { main, note } = price(item, unit, count);
            const book = () => openLead(service, item, unit && lengthUnit(item.priceUnit) === unit ? { extras: { notes: withLength("", count, unit) } } : undefined);
            return (
              <article key={item.key}>
                <div>
                  <h3><button type="button" onClick={() => goToItem(service, item)}>{item.title}</button></h3>
                  <strong className="sq-tick" key={main}>{main}</strong>
                  {note ? <small>{note}</small> : null}
                </div>
                <div>
                  {item.capacity ? <p className="sq-tag">{`Up to ${item.capacity} people`}</p> : item.category ? <p className="sq-tag">{item.category}</p> : null}
                  {item.capacity ? <Seats count={Number(item.capacity) || 0} /> : null}
                  {item.description ? <p>{item.description}</p> : null}
                </div>
                <button type="button" className="sq-go" aria-label={`${service.leadEnabled ? service.profile.labels.itemCta : "View"}: ${item.title}`} onClick={service.leadEnabled ? book : () => goToItem(service, item)}><Corner size={30} /></button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/** Practical details in ruled cells, then any rules or notes. */
export const SqFacts: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { draft, c } = useTpl();
  const { rows, rules, note } = serviceFacts(draft, service.kind, item, groupOpeningHours(draft?.openingHours));
  const all = [["Price", priceOf(item) || c("item.onRequest", "Price on request")], ...(item.category ? [["Category", item.category]] : []), ...rows];
  return (
    <>
      <dl className="sq-facts">{all.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {rules.length ? <ul className="sq-list">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : null}
      {note ? <p className="sq-muted">{note}</p> : null}
    </>
  );
};

/* ───────────────────────── sections ───────────────────────── */

export const SqInclusions: React.FC<{ inclusions?: any[] }> = ({ inclusions }) => {
  const { c } = useTpl();
  const list = (inclusions || []).filter((item) => item?.enabled !== false).map(getInclusionMeta);
  if (!list.length) return null;
  return (
    <section className="sq-section sq-sand">
      <div className="sq-shell">
        <SqHead tag={c("amenities.tag", "Already in the price")} title={c("amenities.title", "What comes with it")} />
        <ul className="sq-icons">{list.map((item) => <li key={item.label}>{item.icon || Icon.check(40)}<span>{item.label}</span></li>)}</ul>
      </div>
    </section>
  );
};

export const SqReviews: React.FC = () => {
  const { t, rating, c } = useTpl();
  const reviews: any[] = t.testimonials;
  if (!reviews.length && !t.showWriteReview) return null;
  return (
    <section className="sq-section sq-black sq-reviews">
      <div className="sq-shell">
        {rating.count ? (
          <div className="sq-rating">
            <strong>{rating.avg.toFixed(1)}</strong>
            <StarRow value={rating.avg} size={24} />
            <span>{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
          </div>
        ) : null}
        {reviews.length ? (
          <SqTrack label="Guest reviews" auto tag={c("home.reviews.tag", "From the people who were here")} title={c("home.reviews.title", "What our guests say")}>
            {reviews.map((review, index) => (
              <figure key={index}>
                <blockquote>“{review.text}”</blockquote>
                <figcaption><strong>{review.name}</strong>{review.role ? <small>{review.role}</small> : null}</figcaption>
              </figure>
            ))}
          </SqTrack>
        ) : null}
        {t.showWriteReview ? <button type="button" className="sq-btn" onClick={t.openReviewModal}>{c("home.reviews.write", "Write a review")}<Corner /></button> : null}
      </div>
    </section>
  );
};

export const SqFaq: React.FC<{ faqs?: any[] }> = ({ faqs }) => {
  const { c } = useTpl();
  const list = (faqs || []).filter((faq) => faq?.question && faq?.enabled !== false);
  if (!list.length) return null;
  return (
    <section className="sq-section">
      <div className="sq-shell sq-faq">
        <SqHead tag={c("faq.tag", "Before you ask")} title={c("faq.title", "Common questions")} />
        <div>
          {list.map((faq, index) => (
            <details key={index} name="sq-faq">
              <summary>{faq.question}<i>{Icon.plus(20)}</i></summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

/** Contact details in the house colours beside a map, or a photo when there is no map. */
export const SqContact: React.FC<{ hideButtons?: boolean }> = ({ hideButtons }) => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.contact.image", t.galleryItems[2] || imageOf(t.heroImages[0]));
  const hours = groupOpeningHours(draft?.openingHours);
  return (
    <section className="sq-section">
      <div className="sq-shell">
        <SqHead tag={c("home.contact.tag", "Find us")} title={draft?.contactTitle || c("home.contact.title", "Come and see it for yourself")}>
          {hideButtons ? null : (
            <div className="sq-actions">
              {primary?.leadEnabled ? <button type="button" className="sq-btn" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}<Corner /></button> : null}
              {t.contactPageEnabled ? <button type="button" className="sq-btn sq-btn-line" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
            </div>
          )}
        </SqHead>
        <div className="sq-contact">
          <div className="sq-panels">
            {t.contactAddress ? <div className="sq-panel"><h3>{c("contact.address", "Address")}</h3><p>{t.contactAddress}</p></div> : null}
            {hours.length || draft?.contactBusinessHours ? (
              <div className="sq-panel">
                <h3>{c("contact.hours", "Opening hours")}</h3>
                {hours.length ? <dl>{hours.map((row) => <div key={row.days}><dt>{row.days}</dt><dd>{row.hours}</dd></div>)}</dl> : <p>{draft.contactBusinessHours}</p>}
              </div>
            ) : null}
            {t.contactPhone || t.contactEmail ? (
              <div className="sq-panel">
                <h3>{c("contact.talk", "Talk to us")}</h3>
                {t.contactPhone ? <a href={tel(t.contactPhone)}>{t.contactPhone}</a> : null}
                {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
              </div>
            ) : null}
          </div>
          {draft?.mapUrl ? <div className="sq-map"><iframe title="Map" src={draft.mapUrl} loading="lazy" /></div> : image ? <SqPhoto className="sq-map" src={image} /> : null}
        </div>
      </div>
    </section>
  );
};
