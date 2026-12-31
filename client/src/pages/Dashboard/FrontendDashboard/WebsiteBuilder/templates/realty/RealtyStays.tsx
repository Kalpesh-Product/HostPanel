import React, { useState } from "react";
import { Reveal } from "../motion";
import type { Service, ServiceItem } from "../serviceAdapter";
import { priceWithUnit } from "../templateKit";
import { LeadFormPanel } from "../shared/TplLead";
import { FaqSection, PhotoViewer } from "../shared/TplParts";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { buildFilterGroups, filterItems } from "./realtyFilters";
import { RyAmenities, RyCta, RyHead, RyPageHead, RyPolicy, RyRoomGrid, RyServiceGrid } from "./RealtyUI";

const EnquiryCard: React.FC<{ service: Service; item?: ServiceItem }> = ({ service, item }) => {
  const { t, c } = useTpl();
  return (
    <aside className="ry-card ry-sticky">
      <h2 className="ry-h5">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
      <div className="ry-form">
        {service.leadEnabled ? (
          <LeadFormPanel service={service} item={item} />
        ) : (
          <button type="button" className="ry-btn" onClick={() => t.goToSection("contact")}>
            {c("home.contact.details", "Contact us")}
          </button>
        )}
      </div>
    </aside>
  );
};

export const RealtyServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { t, draft, services, c } = useTpl();
  const [selected, setSelected] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { items } = service;
  // With one or two items there is nothing worth narrowing down.
  const groups = items.length > 2 ? buildFilterGroups(items) : [];
  const visible = filterItems(items, selected);
  const inclusions = service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions;
  const others = services.filter((entry) => entry.key !== service.key);
  const toggle = (value: string) =>
    setSelected((current) => (current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]));

  return (
    <>
      <section className="ry-section">
        <div className="ry-shell">
          <RyPageHead title={service.heroHeading} text={service.heroSubHeading} />
          {service.heroImages[0] ? <img className="ry-service-photo" src={service.heroImages[0]} alt="" /> : null}
          {items.length ? (
            <div className="ry-listing" data-filters={groups.length > 0}>
              {groups.length ? (
                <aside className="ry-filters" aria-label="Filters">
                  <button type="button" className="ry-btn ry-btn-ghost ry-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
                    {c("services.filters.title", "Filters")}
                    {selected.length ? ` (${selected.length})` : ""}
                  </button>
                  <div className="ry-filter-body" data-open={filtersOpen}>
                    <div className="ry-filters-head">
                      <h2 className="ry-h6">{c("services.filters.title", "Filters")}</h2>
                      {selected.length ? (
                        <button type="button" className="ry-reset" onClick={() => setSelected([])}>
                          {c("services.filters.clear", "Clear all")}
                        </button>
                      ) : null}
                    </div>
                    {groups.map((group) => (
                      <fieldset key={group.title} className="ry-filter-group">
                        <legend>{group.title}</legend>
                        <div className="ry-pills">
                          {group.options.map((option) => {
                            const on = selected.includes(option);
                            return (
                              <button
                                key={option}
                                type="button"
                                className="ry-pill"
                                aria-pressed={on}
                                disabled={!on && !filterItems(items, [...selected, option]).length}
                                onClick={() => toggle(option)}
                              >
                                {option}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    ))}
                    <p className="ry-muted" role="status" style={{ marginTop: 20, fontSize: 14 }}>
                      {`Showing ${visible.length} of ${items.length}`}
                    </p>
                  </div>
                </aside>
              ) : null}
              <RyRoomGrid service={service} items={visible} max={groups.length ? 3 : 4} />
            </div>
          ) : (
            <div className="ry-center ry-card">
              <h2 className="ry-h5">{c("services.empty.title", "Nothing listed yet")}</h2>
              <p>{c("services.empty.copy", "Check back soon, or send us a message and we'll help you directly.")}</p>
            </div>
          )}
          <RyAmenities inclusions={inclusions} title={c("home.amenities.title", "Included with every stay")} />
          <div style={{ marginTop: 48 }}>
            <RyPolicy service={service} />
          </div>
        </div>
      </section>
      <FaqSection faqs={service.page?.faqs} />
      {others.length && t.productsPageEnabled ? (
        <section className="ry-section" style={{ paddingTop: 0 }}>
          <div className="ry-shell">
            <RyHead title={c("home.services.title", "Also from us")} />
            <RyServiceGrid services={others} />
          </div>
        </section>
      ) : null}
      <RyCta />
    </>
  );
};

export const RealtyItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, c } = useTpl();
  const [viewer, setViewer] = useState<number | null>(null);
  const images = [...new Set([item.image, ...item.images].filter(Boolean))];
  const related = service.items.filter((entry) => entry.key !== item.key).slice(0, 4);

  return (
    <>
      <section className="ry-section" style={{ paddingTop: 32 }}>
        <div className="ry-shell">
          {images.length ? (
            <button type="button" className="ry-tile ry-detail-hero ry-enter" onClick={() => setViewer(0)} aria-label={`Open photos of ${item.title}`}>
              <img src={images[0]} alt={item.title} />
              {images.length > 1 ? <span className="ry-see-all">{c("item.gallery", "See all photos")}</span> : null}
            </button>
          ) : null}
          <div className="ry-detail">
            <div>
              <nav className="ry-crumbs" aria-label="Breadcrumb">
                <button type="button" onClick={() => t.goToSection("home")}>Home</button>
                {Icon.chevron(14)}
                <button type="button" onClick={() => t.goToProductPage(service.slug)}>{service.name}</button>
                {Icon.chevron(14)}
                <span aria-current="page">{item.title}</span>
              </nav>
              <h1 className="ry-h3">{item.title}</h1>
              {t.contactAddress ? <p className="ry-muted" style={{ marginTop: 8 }}>{t.contactAddress}</p> : null}
              <p className="ry-detail-price">{item.price ? priceWithUnit(item.price, item.priceUnit) : c("item.onRequest", "Price on request")}</p>
              {item.chips.length ? (
                <div className="ry-pills">
                  {item.chips.map((chip) => <span key={chip} className="ry-pill">{chip}</span>)}
                </div>
              ) : null}
              {item.description ? <p className="ry-detail-copy">{item.description}</p> : null}
              {item.features.length ? (
                <>
                  <h2 className="ry-h6" style={{ margin: "32px 0 16px" }}>{c("item.features", "What you get")}</h2>
                  <ul className="ry-list ry-list-two">
                    {item.features.map((feature) => <li key={feature}>{Icon.check(16)} {feature}</li>)}
                  </ul>
                </>
              ) : null}
              {images.length > 1 ? (
                <div className="ry-thumbs">
                  {images.slice(1, 7).map((src, index) => (
                    <button key={src} type="button" className="ry-tile" onClick={() => setViewer(index + 1)} aria-label={`Open photo ${index + 2}`}>
                      <img src={src} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              ) : null}
              <div style={{ marginTop: 40 }}>
                <RyPolicy service={service} item={item} />
              </div>
            </div>
            <EnquiryCard service={service} item={item} />
          </div>
        </div>
      </section>
      <PhotoViewer images={images} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      <FaqSection faqs={service.page?.faqs} />
      {related.length ? (
        <section className="ry-section" style={{ paddingTop: 0 }}>
          <Reveal className="ry-shell">
            <RyHead title={c("item.related.title", "You might also like")} />
            <RyRoomGrid service={service} items={related} />
          </Reveal>
        </section>
      ) : null}
    </>
  );
};

export const RealtyServicesIndex: React.FC = () => {
  const { services, c } = useTpl();
  if (services.length === 1) return <RealtyServicePage service={services[0]} />;
  return (
    <>
      <section className="ry-section">
        <div className="ry-shell">
          <RyPageHead
            title={services.length ? c("services.index.title", "Everything we offer") : c("services.empty.title", "Nothing listed yet")}
            text={services.length ? c("services.index.sub", "Choose a service to see what is available and send a request.") : undefined}
          />
          {services.length ? (
            <div style={{ marginTop: 56 }}>
              <RyServiceGrid services={services} />
            </div>
          ) : null}
        </div>
      </section>
      <RyCta />
    </>
  );
};
