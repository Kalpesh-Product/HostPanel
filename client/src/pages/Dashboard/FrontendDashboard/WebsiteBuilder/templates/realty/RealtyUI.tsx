import React from "react";
import { Reveal, Stagger } from "../motion";
import { getInclusionMeta } from "../inclusionIcons";
import { groupOpeningHours, priceWithUnit } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { Icon, Placeholder } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { serviceFacts } from "../shared/serviceFacts";

/** Realty-specific building blocks. Shared `tp-*` primitives remain available for forms. */

export const imageOf = (value: any): string =>
  typeof value === "string" ? value : value?.url || "";

export const RyImage: React.FC<{ src: string; label: string; eager?: boolean }> = ({ src, label, eager }) =>
  src ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Placeholder text={label} />;

export const RyHead: React.FC<{ title: string; action?: React.ReactNode }> = ({ title, action }) => (
  <Reveal className="ry-head">
    <h2 className="ry-h4">{title}</h2>
    {action}
  </Reveal>
);

export const RyPageHead: React.FC<{ title: string; text?: string }> = ({ title, text }) => (
  <div className="ry-center ry-enter">
    <h1 className="ry-h2">{title}</h1>
    {text ? <p>{text}</p> : null}
  </div>
);

export const RyPoints: React.FC<{ points: { title: string; body: string }[] }> = ({ points }) => (
  <Stagger className="ry-points">
    {points.map((point, index) => (
      <article key={`${point.title}-${index}`} className="ry-point">
        <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <h3>{point.title}</h3>
        <p>{point.body}</p>
      </article>
    ))}
  </Stagger>
);

export const RyAmenities: React.FC<{ inclusions?: any[]; title: string }> = ({ inclusions, title }) => {
  const list = (inclusions || []).filter((item) => item?.enabled !== false);
  if (!list.length) return null;
  return (
    <Reveal className="ry-amenities">
      <h3 className="ry-h6">{title}</h3>
      <div className="ry-pills">
        {list.map((item, index) => {
          const meta = getInclusionMeta(item);
          return (
            <span className="ry-pill" key={item?.key || index}>
              {meta.icon}
              {meta.label}
            </span>
          );
        })}
      </div>
    </Reveal>
  );
};

export const RyRoomGrid: React.FC<{ service: Service; items: ServiceItem[]; max?: number }> = ({ service, items, max = 4 }) => {
  const { goToItem } = useTpl();
  const columns = Math.min(max, Math.max(2, items.length));
  return (
    <div className="ry-rooms" data-wide={columns < 3} style={{ "--ry-cols": columns } as React.CSSProperties}>
      {items.map((item, index) => {
        const specs = (item.chips.length ? item.chips : item.features).slice(0, 3);
        return (
          <Reveal key={item.key} delay={Math.min(index * 0.06, 0.3)} className="ry-room">
            <button type="button" className="ry-tile ry-room-media" onClick={() => goToItem(service, item)} aria-label={`View ${item.title}`}>
              <RyImage src={item.image} label={item.title} />
              {item.badge ? <span className="ry-room-badge">{item.badge}</span> : null}
              <span className="ry-plus" aria-hidden="true">{Icon.plus(20)}</span>
              {item.description ? (
                <span className="ry-room-over">
                  <span className="tp-clamp3">{item.description}</span>
                </span>
              ) : null}
            </button>
            <div className="ry-room-foot">
              <h3>{item.title}</h3>
              {item.price ? <strong>{priceWithUnit(item.price, item.priceUnit)}</strong> : null}
            </div>
            {specs.length ? <p className="ry-room-specs">{specs.join(" · ")}</p> : null}
          </Reveal>
        );
      })}
    </div>
  );
};

export const RyServiceGrid: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t } = useTpl();
  const columns = Math.min(4, Math.max(2, services.length));
  return (
    <div className="ry-rooms" data-wide={columns < 3} style={{ "--ry-cols": columns } as React.CSSProperties}>
      {services.map((service) => (
        <Reveal key={service.key} className="ry-room">
          <button type="button" className="ry-tile ry-room-media" onClick={() => t.goToProductPage(service.slug)} aria-label={`View ${service.name}`}>
            <RyImage src={service.cardImage || service.heroImage} label={service.name} />
            <span className="ry-plus" aria-hidden="true">{Icon.plus(20)}</span>
          </button>
          <div className="ry-room-foot">
            <h3>{service.name}</h3>
          </div>
          {service.subText ? <p className="ry-room-specs">{service.subText}</p> : null}
        </Reveal>
      ))}
    </div>
  );
};

/** Text card beside a photo: the closing band on most pages. */
export const RyCta: React.FC = () => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.contact.image", t.galleryItems[t.galleryItems.length - 1] || imageOf(t.heroImages[0]));
  const address = t.contactAddress;
  return (
    <section className="ry-section">
      <Reveal className={`ry-shell ${image ? "ry-split" : ""}`.trim()}>
        <div className="ry-cta-card">
          <h2 className="ry-h2">{draft?.contactTitle || c("home.contact.title", "Your next stay starts here")}</h2>
          <p>{c("home.contact.copy", "Tell us your dates and who's coming. We'll check availability and get back to you with everything you need.")}</p>
          {address ? <p>{address}</p> : null}
          <div className="ry-actions">
            {primary?.leadEnabled ? (
              <button type="button" className="ry-btn" onClick={() => openLead(primary)}>
                {c("home.contact.button", profile.labels.cta)}
              </button>
            ) : null}
            {t.contactPageEnabled ? (
              <button type="button" className={`ry-btn${primary?.leadEnabled ? " ry-btn-ghost" : ""}`} onClick={() => t.goToSection("contact")}>
                {c("home.contact.details", "Contact us")}
              </button>
            ) : null}
          </div>
        </div>
        {image ? (
          <div className="ry-cta-photo">
            <img src={image} alt="" loading="lazy" decoding="async" />
          </div>
        ) : null}
      </Reveal>
    </section>
  );
};

/** The practical details that suit this service, or one offering of it, from the builder's settings. */
export const RyPolicy: React.FC<{ service: Service; item?: ServiceItem }> = ({ service, item }) => {
  const { draft, c } = useTpl();
  const { rows: facts, rules, note } = serviceFacts(draft, service.kind, item || { raw: {} }, groupOpeningHours(draft?.openingHours));
  if (!facts.length && !rules.length && !note) return null;
  return (
    <Reveal className="ry-card">
      <h2 className="ry-h5">{c("services.policy.title", "Before you arrive")}</h2>
      {facts.length ? (
        <dl className="ry-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {rules.length ? (
        <ul className="ry-list" style={{ marginTop: 20 }}>
          {rules.map((rule) => (
            <li key={rule}>{Icon.check(16)} {rule}</li>
          ))}
        </ul>
      ) : null}
      {note ? <p className="ry-muted" style={{ marginTop: 20 }}>{note}</p> : null}
    </Reveal>
  );
};
