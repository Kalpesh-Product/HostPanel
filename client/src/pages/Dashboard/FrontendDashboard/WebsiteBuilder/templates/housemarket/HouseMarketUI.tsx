import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { serviceFacts } from "../shared/serviceFacts";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { imageOf, priceOf, tel } from "../santai/SantaiUI";
import { choicesFor, findRooms, type RoomChoice } from "./roomFinder";

/** HouseMarket building blocks. Shared `tp-*` primitives remain available for forms. */

const glyph = (path: string) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
);

export const Glyph = {
  search: glyph("M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3"),
  home: glyph("M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-8Z"),
  calendar: glyph("M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM4 11h16M8 3v4M16 3v4"),
  key: glyph("M14.5 13.5a5 5 0 1 0-4-4L3 17v4h4v-2h2v-2h2l3.5-3.5ZM16 8h.01"),
  tag: glyph("M12 3H4v8l9 9 8-8-9-9ZM8 8h.01"),
  sparkle: glyph("M12 3l2 6 6 3-6 2-2 7-2-7-6-2 6-3 2-6Z"),
  bed: glyph("M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M5 10V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"),
  bath: glyph("M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2ZM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"),
  people: glyph("M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6"),
  door: glyph("M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14 12h.01"),
  pin: glyph("M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"),
  clock: glyph("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2"),
  mail: glyph("M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3.5 7l8.5 6 8.5-6"),
  phone: glyph("M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z"),
};

/** The line on top of a photo fills up; when it is full the next one comes. Pointing at it stops the clock. */
export const HkDots: React.FC<{ count: number; active: number; onChange: (index: number) => void; label: string }> = ({ count, active, onChange, label }) =>
  count > 1 ? (
    <div className="hk-dots" role="group" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <button key={index} type="button" aria-label={`${label}: ${index + 1}`} aria-pressed={index === active} onClick={() => onChange(index)}>
          <i key={String(index === active)} onAnimationEnd={() => onChange((index + 1) % count)} />
        </button>
      ))}
    </div>
  ) : null;

export const HkImage: React.FC<{ src: string; label?: string; eager?: boolean }> = ({ src, label = "", eager }) =>
  src ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Placeholder text={label} />;

/** Photos on top of each other, one showing at a time. */
export const HkStack: React.FC<{ images: string[]; active: number; label?: string; eager?: boolean }> = ({ images, active, label, eager }) => (
  <div className="hk-stack">{(images.length ? images : [""]).map((src, index) => <div key={index} data-on={index === active}><HkImage src={src} label={label} eager={eager && !index} /></div>)}</div>
);

export const HkHead: React.FC<{ title: string; text?: string; page?: boolean; center?: boolean; children?: React.ReactNode }> = ({ title, text, page, center, children }) => (
  <div className="hk-head" data-center={center}>
    {page ? <h1 className="hk-h1">{title}</h1> : <h2 className="hk-h2">{title}</h2>}
    {text ? <p>{text}</p> : null}
    {children}
  </div>
);

/** A wide rounded photo with words on it. It opens up to full width as it scrolls into view. */
export const HkPanel: React.FC<{ image: string; className?: string; children: React.ReactNode }> = ({ image, className = "", children }) => (
  <section className={`hk-panel ${className}`}>
    {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : null}
    <div className="hk-shell">{children}</div>
  </section>
);

/* ───────────────────────── rooms ───────────────────────── */

const factIcon = (fact: string) =>
  /bath/i.test(fact) ? Glyph.bath : /bed|sharing|single/i.test(fact) ? Glyph.bed : /people|seat|only|mixed|person/i.test(fact) ? Glyph.people : /room|dorm/i.test(fact) ? Glyph.door : /\bmin\b|hour|available|day|24/i.test(fact) ? Glyph.clock : Glyph.tag;

/** The white card that sits on a photo: the price first, then what makes this room different. */
export const HkFacts: React.FC<{ item: ServiceItem; short?: boolean }> = ({ item, short }) => {
  const { c } = useTpl();
  const facts = [...(item.chips.length ? item.chips : [item.category, ...item.features])].filter(Boolean).slice(0, short ? 2 : 4);
  return (
    <ul className="hk-facts" data-short={short}>
      <li>{Glyph.key}<strong>{priceOf(item) || c("item.onRequest", "Price on request")}</strong></li>
      {facts.map((fact) => <li key={fact}>{factIcon(fact)}{fact}</li>)}
    </ul>
  );
};

/** A tall photo with the name on top and the fact card at the bottom. */
export const HkBig: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { goToItem } = useTpl();
  return (
    <button type="button" className="hk-big" onClick={() => goToItem(service, item)}>
      <HkImage src={item.image} label={item.title} />
      <span className="hk-big-top">
        <strong className="hk-h3">{item.title}</strong>
        {item.description ? <span>{item.description}</span> : null}
      </span>
      <i className="hk-round">{Icon.arrow(18)}</i>
      <HkFacts item={item} />
    </button>
  );
};

export const HkCard: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { goToItem, openLead, c } = useTpl();
  return (
    <article className="hk-card">
      <button type="button" aria-label={`View ${item.title}`} onClick={() => goToItem(service, item)}>
        <HkImage src={item.image} label={item.title} />
        {item.badge ? <b>{item.badge}</b> : null}
        <HkFacts item={item} short />
      </button>
      <h3 className="hk-h3">{item.title}</h3>
      {item.description ? <p>{item.description}</p> : null}
      <div>
        {service.leadEnabled ? <button type="button" className="hk-btn" onClick={() => openLead(service, item)}>{c("services.card.button", service.profile.labels.itemCta)}</button> : null}
        <button type="button" className="hk-link" onClick={() => goToItem(service, item)}>{c("services.card.view", "View details")}{Icon.arrow(16)}</button>
      </div>
    </article>
  );
};

/** One part of the search bar: shows the choice made and opens a small list above the page. */
const Field: React.FC<{ icon: React.ReactNode; label: string; value: string; children: (close: () => void) => React.ReactNode }> = ({ icon, label, value, children }) => {
  const box = useRef<HTMLDetailsElement>(null);
  const close = () => {
    box.current?.removeAttribute("open");
    box.current?.querySelector("summary")?.focus();
  };
  useEffect(() => {
    const outside = (event: PointerEvent) => !box.current?.contains(event.target as Node) && box.current?.removeAttribute("open");
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <details ref={box} name="hk-find" className="hk-field" onKeyDown={(event) => event.key === "Escape" && close()}>
      <summary aria-label={`${label}: ${value || "Any"}`}>{icon}<span data-set={Boolean(value)}>{value || label}</span>{Icon.chevron(16)}</summary>
      <div>{children(close)}</div>
    </details>
  );
};

const Options: React.FC<{ options: string[]; value: string; onPick: (value: string) => void }> = ({ options, value, onPick }) => (
  <ul>
    {["", ...options].map((option) => (
      <li key={option}><button type="button" aria-pressed={option === value} onClick={() => onPick(option)}>{option || "Any"}{option === value ? Icon.check(16) : null}</button></li>
    ))}
  </ul>
);

/** The search pill. It only asks what this list can answer and shows matches while the guest types. */
export const HkFinder: React.FC<{ service: Service; value: RoomChoice; onChange: (value: RoomChoice) => void; onSubmit: () => void; suggest?: boolean }> = ({ service, value, onChange, onSubmit, suggest }) => {
  const { goToItem, c } = useTpl();
  const [typing, setTyping] = useState(false);
  const { types, needs, prices } = choicesFor(service.items);
  const found = findRooms(service.items, value);
  const unit = service.items.find((item) => item.price)?.priceUnit || "";
  const money = (amount: number) => priceWithUnit(amount.toLocaleString(), unit);
  const at = value.max ? prices.indexOf(value.max) : prices.length - 1;
  const names = service.profile.labels;
  return (
    <form
      className="hk-find"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        setTyping(false);
        onSubmit();
      }}
    >
      <div
        className="hk-find-text"
        onFocus={() => setTyping(true)}
        onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setTyping(false)}
        onKeyDown={(event) => event.key === "Escape" && setTyping(false)}
      >
        {Glyph.search}
        <input type="search" aria-label={c("finder.text", "What are you looking for?")} placeholder={c("finder.text", "What are you looking for?")} value={value.text} onChange={(event) => { setTyping(true); onChange({ ...value, text: event.target.value }); }} />
        {suggest && typing && value.text.trim() ? (
          <ul className="hk-suggest">
            {found.slice(0, 4).map((item) => (
              <li key={item.key}>
                <button type="button" onClick={() => goToItem(service, item)}>
                  <span><HkImage src={item.image} label="" /></span>
                  <strong>{item.title}</strong>
                  <small>{priceOf(item)}</small>
                </button>
              </li>
            ))}
            {found.length ? null : <li>{c("finder.none", "Nothing matches that. Try fewer words.")}</li>}
          </ul>
        ) : null}
      </div>
      {types.length ? (
        <Field icon={Glyph.home} label={c("finder.type", "Type")} value={value.type}>
          {(close) => <Options options={types} value={value.type} onPick={(type) => { onChange({ ...value, type }); close(); }} />}
        </Field>
      ) : null}
      {needs.length ? (
        <Field icon={Glyph.sparkle} label={c("finder.need", "Must have")} value={value.need}>
          {(close) => <Options options={needs} value={value.need} onPick={(need) => { onChange({ ...value, need }); close(); }} />}
        </Field>
      ) : null}
      {prices.length ? (
        <Field icon={Glyph.tag} label={c("finder.price", "Budget")} value={value.max ? `Up to ${priceWithUnit(value.max.toLocaleString(), "")}` : ""}>
          {() => (
            <label className="hk-range">
              <strong>{value.max ? `Up to ${money(value.max)}` : "Any price"}</strong>
              <input
                type="range"
                min={0}
                max={prices.length - 1}
                value={at}
                aria-label="Highest price"
                aria-valuetext={value.max ? `Up to ${money(value.max)}` : "Any price"}
                style={{ "--hk-at": `${(at / (prices.length - 1)) * 100}%` } as React.CSSProperties}
                onChange={(event) => { const next = Number(event.target.value); onChange({ ...value, max: next === prices.length - 1 ? 0 : prices[next] }); }}
              />
              <span><small>{money(prices[0])}</small><small>{money(prices[prices.length - 1])}</small></span>
            </label>
          )}
        </Field>
      ) : null}
      <button type="submit" className="hk-btn" aria-live="polite">{found.length ? `Show ${found.length} ${found.length === 1 ? names.item : names.items}` : c("finder.empty", "No matches")}</button>
    </form>
  );
};

/** Cards that slide sideways by arrows or touch. */
export const HkTrack: React.FC<{ label: string; button?: React.ReactNode; children: React.ReactNode }> = ({ label, button, children }) => {
  const reduce = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const check = () => {
    const row = track.current;
    if (row) setEdge({ start: row.scrollLeft < 8, end: row.scrollLeft > row.scrollWidth - row.clientWidth - 8 });
  };
  // A shorter or longer list can change whether there is anything left to slide to.
  useEffect(check, [children]);
  const go = (by: number) => {
    const row = track.current;
    row?.scrollBy({ left: by * ((row.firstElementChild as HTMLElement)?.offsetWidth + 24), behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <>
      <div ref={track} className="hk-track" role="region" aria-label={label} tabIndex={0} onScroll={check}>{children}</div>
      <div className="hk-track-end">
        <button type="button" className="hk-round" aria-label="Previous" disabled={edge.start} onClick={() => go(-1)}>{Icon.arrow(18)}</button>
        {button}
        <button type="button" className="hk-round" aria-label="Next" disabled={edge.end} onClick={() => go(1)}>{Icon.arrow(18)}</button>
      </div>
    </>
  );
};

/** Practical details in ruled rows, then any rules or notes. */
export const HkDetails: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { draft } = useTpl();
  const { rows, rules, note } = serviceFacts(draft, service.kind, item, groupOpeningHours(draft?.openingHours));
  return (
    <>
      {rows.length ? <dl className="hk-rows">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : null}
      {rules.length ? <ul className="hk-list">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : null}
      {note ? <p>{note}</p> : null}
    </>
  );
};

/* ───────────────────────── sections ───────────────────────── */

/** One photo that follows the service you point at. */
export const HkServices: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t, c } = useTpl();
  const [at, setAt] = useState(0);
  if (!services.length || !t.productsPageEnabled) return null;
  const active = services[at] || services[0];
  return (
    <section className="hk-section">
      <div className="hk-shell">
        <HkHead center title={c("home.services.title", "More under the same roof")} text={c("home.services.sub", "Good things to add to your visit, or to enjoy on their own.")} />
        <div className="hk-also">
          <button type="button" className="hk-also-photo" onClick={() => t.goToProductPage(active.slug)}>
            <HkStack images={services.map((service) => service.cardImage || service.heroImage)} active={services.indexOf(active)} label={active.name} />
            <span key={active.key}><strong className="hk-h3">{active.name}</strong>{active.subText ? <span>{active.subText}</span> : null}</span>
          </button>
          <ul>
            {services.map((service, index) => (
              <li key={service.key}>
                <button type="button" data-on={service === active} onMouseEnter={() => setAt(index)} onFocus={() => setAt(index)} onClick={() => t.goToProductPage(service.slug)}>
                  <strong className="hk-h3">{service.name}</strong>
                  <small>{service.items.length ? `${service.items.length} ${service.items.length === 1 ? service.profile.labels.item : service.profile.labels.items}` : service.profile.labels.tag}</small>
                  {Icon.arrow(18)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export const HkInclusions: React.FC<{ inclusions?: any[] }> = ({ inclusions }) => {
  const { c } = useTpl();
  const list = (inclusions || []).filter((item) => item?.enabled !== false).map(getInclusionMeta);
  if (!list.length) return null;
  return (
    <section className="hk-section">
      <div className="hk-shell">
        <div className="hk-between"><HkHead title={c("amenities.title", "Everything that comes with your visit")} /><p>{c("amenities.sub", "All of this is here for you to use.")}</p></div>
        <ul className="hk-chips">{list.map((item) => <li key={item.label}>{item.icon || Icon.check(20)}<span>{item.label}</span></li>)}</ul>
      </div>
    </section>
  );
};

export const HkReviews: React.FC = () => {
  const { t, rating, c } = useTpl();
  const reviews: any[] = t.testimonials;
  const [at, setAt] = useState(0);
  const review = reviews[at] || reviews[0];
  if (!review && !t.showWriteReview) return null;
  return (
    <section className="hk-section hk-reviews">
      <div className="hk-shell">
        <HkHead center title={c("home.reviews.title", "What our guests say")} text={c("home.reviews.sub", "Written by people who have been here.")} />
        {rating.count ? (
          <div className="hk-rating">
            <strong>{rating.avg.toFixed(1)}</strong>
            <StarRow value={rating.avg} size={24} />
            <span>{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
          </div>
        ) : null}
        {review ? (
          <div className="hk-review">
            <figure key={at}>
              <figcaption>
                {review.image ? <img src={review.image} alt="" loading="lazy" /> : <i aria-hidden="true">{String(review.name || "").charAt(0)}</i>}
                <span><strong>{review.name}</strong>{review.role ? <small>{review.role}</small> : null}</span>
              </figcaption>
              <blockquote>“{review.text}”</blockquote>
            </figure>
            <HkDots label="Review" count={reviews.length} active={reviews.indexOf(review)} onChange={setAt} />
          </div>
        ) : null}
        {t.showWriteReview ? <button type="button" className="hk-btn" onClick={t.openReviewModal}>{c("home.reviews.write", "Write a review")}</button> : null}
      </div>
    </section>
  );
};

export const HkFaq: React.FC<{ faqs?: any[] }> = ({ faqs }) => {
  const { t, c } = useTpl();
  const list = (faqs || []).filter((faq) => faq?.question && faq?.enabled !== false);
  if (!list.length) return null;
  return (
    <section className="hk-section">
      <div className="hk-shell hk-faq">
        <HkHead title={c("faq.title", "Have questions?")} text={c("faq.sub", "These come up most often. If yours is missing, ask us and we will answer the same day.")}>
          {t.contactPageEnabled && t.currentSection !== "contact" ? <button type="button" className="hk-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
        </HkHead>
        <div>
          {list.map((faq, index) => (
            <details key={index} name="hk-faq">
              <summary>{faq.question}<i className="hk-round">{Icon.chevron(18)}</i></summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

/** A wide map, or a photo when there is no map, with the address card on top. */
export const HkVisit: React.FC = () => {
  const { t, draft, photo, c } = useTpl();
  const image = photo("home.contact.image", t.galleryItems[2] || imageOf(t.heroImages[0]));
  const hours = groupOpeningHours(draft?.openingHours);
  const rows = [
    t.contactAddress && { icon: Glyph.pin, label: c("contact.address", "Address"), body: t.contactAddress },
    (hours.length || draft?.contactBusinessHours) && { icon: Glyph.clock, label: c("contact.hours", "Opening hours"), body: hours.length ? hours.map((row) => <span key={row.days}>{`${row.days}: ${row.hours}`}</span>) : draft.contactBusinessHours },
    (t.contactPhone || t.contactEmail) && { icon: Glyph.phone, label: c("contact.talk", "Phone and email"), body: <>{t.contactPhone ? <a href={tel(t.contactPhone)}>{t.contactPhone}</a> : null}{t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}</> },
  ].filter(Boolean) as { icon: React.ReactNode; label: string; body: React.ReactNode }[];
  return (
    <section className="hk-section hk-soft">
      <div className="hk-shell">
        <HkHead center title={draft?.contactTitle || c("home.contact.title", "Come and find us")} text={c("home.contact.sub", "Here is where we are, when we are open and how to reach a real person.")} />
        <div className="hk-visit">
          {draft?.mapUrl ? <iframe title="Map" src={draft.mapUrl} loading="lazy" /> : <HkImage src={image} label={draft?.companyName} />}
          {rows.length ? <dl>{rows.map((row) => <div key={row.label}><dt>{row.icon}{row.label}</dt><dd>{row.body}</dd></div>)}</dl> : null}
        </div>
      </div>
    </section>
  );
};
