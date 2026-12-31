import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { Reveal, Stagger } from "../motion";
import type { Service, ServiceItem } from "../serviceAdapter";
import { priceWithUnit } from "../templateKit";
import { LeadFormPanel } from "../shared/TplLead";
import { PhotoViewer } from "../shared/TplParts";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { filterItems } from "../realty/realtyFilters";
import { finderGroups, readFinderChoice } from "./realstoFinder";
import { RsAmenities, RsClosing, RsFaq, RsFinder, RsHead, RsPageHead, RsReviews, RsRoomGrid, RsServiceGrid, RsSpecs, RsFacts } from "./RealstoUI";

export const RealstoServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { t, draft, services, c } = useTpl();
  const { search } = useLocation();
  const { items } = service;
  const groups = finderGroups(items);
  const [choice, setChoice] = useState(() => readFinderChoice(groups, search));
  const selected = Object.values(choice).filter(Boolean);
  const visible = filterItems(items, selected);
  const inclusions = service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions;
  const others = services.filter((entry) => entry.key !== service.key);
  const clear = () => setChoice({});

  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead title={service.heroHeading} text={service.heroSubHeading} />
          {service.heroImages[0] ? <div className="rs-photo rs-wide rs-enter"><img src={service.heroImages[0]} alt="" /></div> : null}
          {groups.length ? (
            <RsFinder groups={groups} value={choice} onChange={setChoice}>
              <p role="status">{`Showing ${visible.length} of ${items.length}`}</p>
              {selected.length ? <button type="button" className="rs-btn rs-btn-ghost" onClick={clear}>{c("services.finder.clear", "Clear all")}</button> : null}
            </RsFinder>
          ) : null}
          {visible.length ? (
            <RsRoomGrid service={service} items={visible} />
          ) : (
            <div className="rs-panel rs-center">
              <h2 className="rs-h4">{items.length ? c("services.nomatch.title", "Nothing matches those choices") : c("services.empty.title", "Nothing listed yet")}</h2>
              <p>{items.length ? c("services.nomatch.copy", "Try removing one of them, or ask us directly.") : c("services.empty.copy", "Check back soon, or send us a message and we'll help you directly.")}</p>
              {items.length ? <button type="button" className="rs-btn" onClick={clear}>{c("services.finder.clear", "Clear all")}</button> : null}
            </div>
          )}
        </div>
      </section>
      <RsAmenities inclusions={inclusions} />
      <RsReviews />
      <RsFaq faqs={service.page?.faqs} />
      {others.length && t.productsPageEnabled ? (
        <section className="rs-section">
          <div className="rs-shell">
            <RsHead center title={c("home.services.title", "Also from us")} />
            <RsServiceGrid services={others} />
          </div>
        </section>
      ) : null}
      <RsClosing />
    </>
  );
};

export const RealstoItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, c } = useTpl();
  const [viewer, setViewer] = useState<number | null>(null);
  const images = [...new Set([item.image, ...item.images].filter(Boolean))];
  const related = service.items.filter((entry) => entry.key !== item.key).slice(0, 2);
  const rows = [
    ["Price", item.price ? priceWithUnit(item.price, item.priceUnit) : c("item.onRequest", "Price on request")],
    item.category ? ["Category", item.category] : [],
  ].filter((row) => row.length);

  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <button type="button" className="rs-back" onClick={() => t.goToProductPage(service.slug)}>{Icon.arrow(18)} {service.name}</button>
          <RsPageHead title={item.title} text={t.contactAddress} />
          {images.length ? (
            <button type="button" className="rs-photo rs-wide rs-enter" onClick={() => setViewer(0)} aria-label={`Open photos of ${item.title}`}>
              <img src={images[0]} alt={item.title} />
            </button>
          ) : null}
          <div className="rs-detail">
            <div className="rs-detail-copy">
              <Reveal>
                <h2 className="rs-h4">{c("item.overview", "Overview")}</h2>
                {item.description ? <p>{item.description}</p> : null}
                <RsSpecs specs={item.chips} />
              </Reveal>
              {item.features.length ? (
                <div>
                  <Reveal><h2 className="rs-h4">{c("item.features", "What you get")}</h2></Reveal>
                  <Stagger className="rs-amenity-grid rs-amenity-two">
                    {item.features.map((feature) => (
                      <div key={feature} className="rs-amenity">{feature}<span className="rs-dot">{Icon.check(18)}</span></div>
                    ))}
                  </Stagger>
                </div>
              ) : null}
              <RsFacts service={service} item={item} rows={rows} />
              {images.length > 1 ? (
                <div>
                  <Reveal><h2 className="rs-h4">{c("item.gallery", "More photos")}</h2></Reveal>
                  <Stagger className="rs-thumbs">
                    {images.slice(1, 7).map((src, index) => (
                      <button key={src} type="button" className="rs-photo" onClick={() => setViewer(index + 1)} aria-label={`Open photo ${index + 2}`}>
                        <img src={src} alt="" loading="lazy" />
                      </button>
                    ))}
                  </Stagger>
                </div>
              ) : null}
            </div>
            <aside className="rs-request">
              <h2 className="rs-h4">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
              {service.leadEnabled ? (
                <LeadFormPanel service={service} item={item} />
              ) : (
                <button type="button" className="rs-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>
              )}
            </aside>
          </div>
        </div>
      </section>
      <PhotoViewer images={images} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      <RsFaq faqs={service.page?.faqs} />
      {related.length ? (
        <section className="rs-section rs-soft">
          <div className="rs-shell">
            <RsHead title={c("item.related.title", "You might also like")} />
            <RsRoomGrid service={service} items={related} />
          </div>
        </section>
      ) : null}
      <RsClosing />
    </>
  );
};

export const RealstoServicesIndex: React.FC = () => {
  const { services, c } = useTpl();
  if (services.length === 1) return <RealstoServicePage service={services[0]} />;
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead
            title={services.length ? c("services.index.title", "Everything we offer") : c("services.empty.title", "Nothing listed yet")}
            text={services.length ? c("services.index.sub", "Choose a service to see what is available and send a request.") : undefined}
          />
          <RsServiceGrid services={services} />
        </div>
      </section>
      <RsClosing />
    </>
  );
};
