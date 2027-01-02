import React, { useEffect, useRef, useState } from "react";
import { Reveal, Stagger, useReducedMotion } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import { todayISO } from "../leadForms";
import type { Service, ServiceItem } from "../serviceAdapter";
import { serviceFacts } from "../shared/serviceFacts";
import { Icon, Placeholder, StarRow } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { searchOptions, type RoomSearch } from "./roomSearch";

/** Flex-specific building blocks. Shared `tp-*` primitives remain available for forms. */

export const imageOf = (value: any): string => (typeof value === "string" ? value : value?.url || "");

export const FxImage: React.FC<{ src: string; label: string; eager?: boolean }> = ({ src, label, eager }) =>
  src ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Placeholder text={label} />;

export const FxPageHead: React.FC<{ title: string; text?: string; children?: React.ReactNode }> = ({ title, text, children }) => (
  <div className="fx-shell fx-page-head fx-enter">
    <h1 className="fx-h1">{title}</h1>
    {text ? <p>{text}</p> : null}
    {children}
  </div>
);

/* ───────────────────────── search ───────────────────────── */

export const canSearch = (service: Service | null) => {
  if (!service || service.items.length < 2) return false;
  const { people, categories, features } = searchOptions(service.items);
  return service.kind === "meeting" || people || categories.length > 0 || features.length > 0;
};

/** The search questions, used in the pop-up and beside the room list. */
export const FxSearchFields: React.FC<{ service: Service; value: RoomSearch; onChange: (value: RoomSearch) => void }> = ({ service, value, onChange }) => {
  const options = searchOptions(service.items);
  const set = (patch: Partial<RoomSearch>) => onChange({ ...value, ...patch });
  return (
    <div className="fx-fields">
      {options.categories.length ? (
        <label>
          Category
          <select value={value.category} onChange={(event) => set({ category: event.target.value })}>
            <option value="">All</option>
            {options.categories.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      ) : null}
      {options.people ? (
        <div role="group" aria-label="People">
          <span>People</span>
          <div className="fx-stepper">
            <button type="button" aria-label="Fewer people" disabled={!value.people} onClick={() => set({ people: value.people - 1 })}>−</button>
            <output aria-live="polite">{value.people || "Any"}</output>
            <button type="button" aria-label="More people" onClick={() => set({ people: value.people + 1 })}>{Icon.plus(15)}</button>
          </div>
        </div>
      ) : null}
      {service.kind === "meeting" ? (
        <>
          <label>
            Date
            <input type="date" min={todayISO()} value={value.date} onChange={(event) => set({ date: event.target.value })} />
          </label>
          <div className="fx-fields-pair">
            <label>Start time<input type="time" step={900} value={value.start} onChange={(event) => set({ start: event.target.value })} /></label>
            <label>End time<input type="time" step={900} value={value.end} onChange={(event) => set({ end: event.target.value })} /></label>
          </div>
        </>
      ) : null}
      {options.features.length ? (
        <label>
          {service.kind === "meeting" ? "Equipment and features" : "Features"}
          <select value={value.feature} onChange={(event) => set({ feature: event.target.value })}>
            <option value="">Any</option>
            {options.features.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      ) : null}
    </div>
  );
};

/* ───────────────────────── rooms ───────────────────────── */

export const priceOf = (item: ServiceItem) => (item.price ? priceWithUnit(item.price, item.priceUnit) : "");

export const FxPeople: React.FC<{ item: ServiceItem }> = ({ item }) =>
  item.capacity ? <span className="fx-people">{Icon.users(17)} <span className="sr-only">Up to</span> {item.capacity} <span className="sr-only">people</span></span> : null;

const second = (item: ServiceItem) => item.images.find((src) => src && src !== item.image);

/** Photos on top of each other; the chosen one fades to the front. */
export const FxStack: React.FC<{ images: { src: string; label: string }[]; active: number }> = ({ images, active }) => (
  <div className="fx-photo fx-stack">
    {images.map((image, index) => <div key={index} data-on={index === active}><FxImage src={image.src} label={image.label} /></div>)}
  </div>
);

/** Large titles that open their text and bring their photo forward on hover, focus or tap. */
export const FxPicker: React.FC<{ entries: { title: string; text?: React.ReactNode; image: string }[] }> = ({ entries }) => {
  const [active, setActive] = useState(0);
  return (
    <div className="fx-picker">
      <div>
        {entries.map((entry, index) => (
          <div key={index} data-open={index === active} onMouseEnter={() => setActive(index)}>
            <h3><button type="button" className="fx-h2" aria-expanded={index === active} onFocus={() => setActive(index)} onClick={() => setActive(index)}>{entry.title}</button></h3>
            <div className="fx-answer" inert={index === active ? undefined : true}><div>{entry.text}</div></div>
          </div>
        ))}
      </div>
      <FxStack active={active} images={entries.map((entry) => ({ src: entry.image, label: entry.title }))} />
    </div>
  );
};

/** Photo, light serif name, then the facts and a hairline underneath. */
export const FxRoomGrid: React.FC<{ service: Service; items: ServiceItem[] }> = ({ service, items }) => {
  const { goToItem } = useTpl();
  return (
    <Stagger className="fx-grid">
      {items.map((item) => (
        <button key={item.key} type="button" className="fx-room" onClick={() => goToItem(service, item)}>
          <span className="fx-photo">
            <FxImage src={item.image} label={item.title} />
            {second(item) ? <img className="fx-second" src={second(item)} alt="" loading="lazy" decoding="async" /> : null}
            {item.badge ? <b>{item.badge}</b> : null}
            <i aria-hidden="true">{Icon.arrow(20)}</i>
          </span>
          <strong className="fx-h3">{item.title}</strong>
          <span className="fx-room-meta"><FxPeople item={item} />{priceOf(item)}</span>
          <span className="fx-room-type">{(item.features.length ? item.features : item.chips).slice(0, 2).join(" | ")}</span>
        </button>
      ))}
    </Stagger>
  );
};

/** White booking card used on the dark room board. */
export const FxBoardCard: React.FC<{ service: Service; item: ServiceItem; onOpen: () => void; onBook?: () => void }> = ({ service, item, onOpen, onBook }) => {
  const { c } = useTpl();
  return (
    <article className="fx-card">
      <button type="button" className="fx-photo" onClick={onOpen} aria-label={`View ${item.title}`}>
        <FxImage src={item.image} label={item.title} />
        {item.badge ? <b>{item.badge}</b> : null}
      </button>
      <div className="fx-card-body">
        <div className="fx-card-head"><h2 className="fx-h4">{item.title}</h2><FxPeople item={item} /></div>
        <p>{(item.features.length ? item.features : item.chips).slice(0, 4).join(" · ")}</p>
        <div className="fx-card-foot">
          <button type="button" className="fx-btn" onClick={onBook || onOpen}>{onBook ? c("services.card.button", service.profile.labels.itemCta) : c("services.card.view", "View details")}</button>
          <strong>{priceOf(item) || c("item.onRequest", "Price on request")}</strong>
        </div>
      </div>
    </article>
  );
};

/** Two large cards side by side, for the other services. */
export const FxServiceGrid: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t } = useTpl();
  return (
    <Stagger className="fx-grid fx-grid-two">
      {services.map((service) => (
        <button key={service.key} type="button" className="fx-room fx-room-large" onClick={() => t.goToProductPage(service.slug)}>
          <span className="fx-photo"><FxImage src={service.cardImage || service.heroImage} label={service.name} /></span>
          <strong className="fx-h3">{service.name}</strong>
          {service.subText ? <span>{service.subText}</span> : null}
        </button>
      ))}
    </Stagger>
  );
};

/* ───────────────────────── bands ───────────────────────── */

/** Clay band with square photos. The cards slide sideways on phones. */
export const FxBand: React.FC<{ title: string; cards: { title: string; text?: string; image?: string }[] }> = ({ title, cards }) => (
  <section className="fx-section fx-clay">
    <div className="fx-shell">
      <Reveal><h2 className="fx-h1">{title}</h2></Reveal>
      <div className="fx-band" tabIndex={0} role="group" aria-label={title}>
        {cards.map((card, index) => (
          <Reveal key={index} delay={index * 0.08}>
            {card.image ? <div className="fx-photo"><img src={card.image} alt="" loading="lazy" decoding="async" /></div> : null}
            <h3 className="fx-h3">{card.title}</h3>
            {card.text ? <p>{card.text}</p> : null}
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);

/** Panels that stop at the top of the screen, so each one slides over the last. */
export const FxPile: React.FC<{ title: string; cards: { title: string; text: string; image: string }[] }> = ({ title, cards }) => (
  <section className="fx-section">
    <div className="fx-shell">
      <Reveal><h2 className="fx-h1">{title}</h2></Reveal>
      <div className="fx-pile">
        {cards.map((card, index) => (
          <article key={index} style={{ "--fx-i": index } as React.CSSProperties}>
            <div><h3 className="fx-h1">{card.title}</h3><p>{card.text}</p></div>
            <div className="fx-photo"><FxImage src={card.image} label={card.title} /></div>
          </article>
        ))}
      </div>
    </div>
  </section>
);

/** Centred line icons for everything that is included. */
export const FxBenefits: React.FC<{ inclusions?: any[]; title: string }> = ({ inclusions, title }) => {
  const list = (inclusions || []).filter((item) => item?.enabled !== false).map(getInclusionMeta);
  if (!list.length) return null;
  return (
    <section className="fx-section">
      <div className="fx-shell">
        <Reveal><h2 className="fx-h1 fx-center">{title}</h2></Reveal>
        <Stagger className="fx-benefits">
          {list.map((item) => <div key={item.label}>{item.icon || Icon.check(40)}{item.label}</div>)}
        </Stagger>
      </div>
    </section>
  );
};

/** One review at a time on a mustard panel. Moves on by itself and holds still under the pointer or keyboard. */
export const FxQuotes: React.FC = () => {
  const { t, rating, c } = useTpl();
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const reviews: any[] = t.testimonials;
  const count = reviews.length;
  const go = (to: number) => {
    const el = track.current;
    el?.scrollTo({ left: ((to + count) % count) * el.clientWidth, behavior: reduce ? "instant" : "smooth" });
  };

  useEffect(() => {
    if (reduce || count < 2) return;
    const timer = setInterval(() => {
      const el = track.current;
      if (!el || document.hidden || el.closest(".fx-quote")?.matches(":hover, :has(:focus-visible)")) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(timer);
  }, [reduce, count]);

  if (!count && !t.showWriteReview) return null;
  return (
    <section className="fx-section">
      <div className="fx-shell">
        <Reveal><h2 className="fx-h1 fx-center">{c("home.reviews.title", "What our guests say")}</h2></Reveal>
        {rating.count ? (
          <Reveal className="fx-rating">
            <strong>{rating.avg.toFixed(1)}</strong>
            <StarRow value={rating.avg} size={24} />
            <span>{`from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}</span>
          </Reveal>
        ) : null}
        {count ? (
          <Reveal className="fx-quote">
            <div
              className="fx-quote-track"
              ref={track}
              tabIndex={0}
              role="group"
              aria-label="Guest reviews"
              onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
            >
              {reviews.map((review, at) => (
                <figure key={at} aria-hidden={at === index ? undefined : true}>
                  <blockquote className="fx-h3">“{review.text}”</blockquote>
                  <figcaption>{[review.name, review.role].filter(Boolean).join(", ")}</figcaption>
                </figure>
              ))}
            </div>
            {count > 1 ? (
              <>
                <button type="button" className="fx-round" aria-label="Previous review" onClick={() => go(index - 1)}>{Icon.chevron(20)}</button>
                <button type="button" className="fx-round" aria-label="Next review" onClick={() => go(index + 1)}>{Icon.chevron(20)}</button>
                <div className="fx-quote-lines" aria-hidden="true">{reviews.map((_, at) => <i key={at} data-on={at === index} />)}</div>
              </>
            ) : null}
          </Reveal>
        ) : null}
        {t.showWriteReview ? (
          <div className="fx-center fx-quote-write">
            <button type="button" className="fx-btn fx-btn-line" onClick={t.openReviewModal}>{c("home.reviews.write", "Write a review")}</button>
          </div>
        ) : null}
      </div>
    </section>
  );
};

/** Photos in a sideways strip with arrows; any photo opens full screen. */
export const FxStrip: React.FC<{ images: string[]; onOpen: (index: number) => void; label: string }> = ({ images, onOpen, label }) => {
  const track = useRef<HTMLDivElement>(null);
  const move = (by: number) => track.current?.scrollBy({ left: by * track.current.clientWidth * 0.7, behavior: "smooth" });
  return (
    <div className="fx-strip">
      <div ref={track} role="group" aria-label={label}>
        {images.map((src, index) => (
          <button key={`${src}-${index}`} type="button" className="fx-photo" aria-label={`Open photo ${index + 1}`} onClick={() => onOpen(index)}>
            <img src={src} alt="" loading={index < 3 ? "eager" : "lazy"} decoding="async" />
          </button>
        ))}
      </div>
      {images.length > 2 ? (
        <>
          <button type="button" className="fx-round" aria-label="Earlier photos" onClick={() => move(-1)}>{Icon.chevron(20)}</button>
          <button type="button" className="fx-round" aria-label="More photos" onClick={() => move(1)}>{Icon.chevron(20)}</button>
        </>
      ) : null}
    </div>
  );
};

export const FxFaq: React.FC<{ faqs?: any[] }> = ({ faqs }) => {
  const { c } = useTpl();
  const [open, setOpen] = useState(-1);
  const list = (faqs || []).filter((faq) => faq?.question && faq?.enabled !== false);
  if (!list.length) return null;
  return (
    <section className="fx-section">
      <div className="fx-shell fx-faq">
        <Reveal><h2 className="fx-h2">{c("faq.title", "Frequently asked questions")}</h2></Reveal>
        {list.map((faq, index) => (
          <div key={index} data-open={open === index}>
            <h3>
              <button type="button" aria-expanded={open === index} aria-controls={`fx-faq-${index}`} onClick={() => setOpen(open === index ? -1 : index)}>
                {Icon.chevron(22)} {faq.question}
              </button>
            </h3>
            <div id={`fx-faq-${index}`} className="fx-answer" inert={open === index ? undefined : true}><p>{faq.answer}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
};

/** Terracotta panel with the address and contact details, beside the map (or a photo when there is no map). */
export const FxLocation: React.FC<{ id?: string; hideButtons?: boolean }> = ({ id, hideButtons }) => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.contact.image", t.galleryItems[2] || imageOf(t.heroImages[0]));
  const hours = groupOpeningHours(draft?.openingHours);
  return (
    <section className="fx-section" id={id}>
      <div className="fx-shell">
        <Reveal><h2 className="fx-h1">{draft?.contactTitle || c("home.contact.title", "Where to find us")}</h2></Reveal>
        <Reveal className="fx-location">
          <div className="fx-terra">
            {t.contactAddress ? <div>{Icon.pin(22)}<p>{t.contactAddress}</p></div> : null}
            {t.contactPhone ? <div>{Icon.phone(22)}<a href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}>{t.contactPhone}</a></div> : null}
            {t.contactEmail ? <div>{Icon.mail(22)}<a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a></div> : null}
            {hours.length || draft?.contactBusinessHours ? (
              <div>{Icon.clock(22)}<p>{hours.length ? hours.map((row) => <span key={row.days}>{row.days}: {row.hours}</span>) : draft.contactBusinessHours}</p></div>
            ) : null}
            {hideButtons ? null : (
              <div className="fx-actions">
                {primary?.leadEnabled ? <button type="button" className="fx-btn fx-btn-white" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button> : null}
                {t.contactPageEnabled ? <button type="button" className="fx-btn fx-btn-line" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
              </div>
            )}
          </div>
          {draft?.mapUrl ? (
            <iframe title="Map" src={draft.mapUrl} loading="lazy" />
          ) : image ? (
            <div className="fx-photo"><img src={image} alt="" loading="lazy" decoding="async" /></div>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
};

/** Label and value rows under a mustard heading row, then any rules or notes. */
export const FxFacts: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { draft, c } = useTpl();
  const { rows, rules, note } = serviceFacts(draft, service.kind, item, groupOpeningHours(draft?.openingHours));
  const all = [["Price", priceOf(item) || c("item.onRequest", "Price on request")], ...(item.category ? [["Category", item.category]] : []), ...rows];
  return (
    <Reveal>
      <table className="fx-table">
        <caption className="fx-h1">{c("services.policy.title", "Good to know")}</caption>
        <thead><tr><th scope="col">{c("item.table.detail", "Detail")}</th><th scope="col">{item.title}</th></tr></thead>
        <tbody>{all.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
      </table>
      {rules.length ? <ul className="fx-list">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : null}
      {note ? <p className="fx-note">{note}</p> : null}
    </Reveal>
  );
};
