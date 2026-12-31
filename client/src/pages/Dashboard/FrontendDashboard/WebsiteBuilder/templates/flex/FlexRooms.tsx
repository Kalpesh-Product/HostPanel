import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { Reveal } from "../motion";
import type { Service, ServiceItem } from "../serviceAdapter";
import { LeadFormPanel } from "../shared/TplLead";
import { PhotoViewer } from "../shared/TplParts";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { EMPTY_SEARCH, findRooms, readSearch, searchPrefill, writeSearch } from "./roomSearch";
import { canSearch, FxBenefits, FxBoardCard, FxFacts, FxFaq, FxLocation, FxPageHead, FxPeople, FxQuotes, FxRoomGrid, FxSearchFields, FxServiceGrid, FxStrip, imageOf, priceOf } from "./FlexUI";

export const FlexServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { search: query } = useLocation();
  // A new search from the header lands on the same page, so the query decides when to start afresh.
  return (
    <>
      <FxPageHead title={service.heroHeading} text={service.heroSubHeading} />
      <RoomBoard key={query} service={service} query={query} />
      <ServiceExtras service={service} />
    </>
  );
};

/** Search panel beside the room cards, on a dark photo that holds still while the list scrolls. */
const RoomBoard: React.FC<{ service: Service; query: string }> = ({ service, query }) => {
  const { t, openLead, goToItem, photo, c } = useTpl();
  const [search, setSearch] = useState(() => readSearch(query));
  const { items } = service;
  const visible = findRooms(items, search);
  const searching = Object.keys(writeSearch(search)).length > 0;
  const clear = () => setSearch(EMPTY_SEARCH);
  const withPanel = canSearch(service);
  const backdrop = photo("services.board.image", service.heroImages[0] || imageOf(t.heroImages[1]) || imageOf(t.heroImages[0]));

  return (
    <section className="fx-board">
      {backdrop ? <div className="fx-board-photo"><img src={backdrop} alt="" /></div> : null}
      <div className="fx-shell" data-panel={withPanel}>
        {withPanel ? (
          <aside className="fx-panel">
            <h2 className="fx-h4">{c("services.panel.title", service.kind === "meeting" ? "Find the right room" : "Narrow it down")}</h2>
            <FxSearchFields service={service} value={search} onChange={setSearch} />
            <p role="status">{`Showing ${visible.length} of ${items.length}`}</p>
            {searching ? <button type="button" className="fx-link" onClick={clear}>{c("services.panel.clear", "Clear search")}</button> : null}
            {service.kind === "meeting" ? <small>{c("services.panel.note", "Your date and time are added to the booking form. We confirm availability after you send it.")}</small> : null}
          </aside>
        ) : null}
        {visible.length ? (
          <div className="fx-cards">
            {visible.map((item) => (
              <FxBoardCard
                key={item.key}
                service={service}
                item={item}
                onOpen={() => goToItem(service, item, writeSearch(search))}
                onBook={service.leadEnabled ? () => openLead(service, item, searchPrefill(search)) : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="fx-panel fx-empty">
            <h2 className="fx-h3">{items.length ? c("services.nomatch.title", "Nothing fits that search") : c("services.empty.title", "Nothing listed yet")}</h2>
            <p>{items.length ? c("services.nomatch.copy", "Try fewer people or a different feature, or ask us and we will help.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}</p>
            {items.length ? <button type="button" className="fx-btn" onClick={clear}>{c("services.panel.clear", "Clear search")}</button> : null}
          </div>
        )}
      </div>
    </section>
  );
};

const ServiceExtras: React.FC<{ service: Service }> = ({ service }) => {
  const { t, draft, services, c } = useTpl();
  const others = services.filter((entry) => entry.key !== service.key);
  return (
    <>
      <FxBenefits inclusions={service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions} title={c("amenities.title", "Included with every booking")} />
      <FxQuotes />
      <FxFaq faqs={service.page?.faqs} />
      {others.length && t.productsPageEnabled ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{c("home.services.title", "Explore our other spaces")}</h2></Reveal>
            <FxServiceGrid services={others} />
          </div>
        </section>
      ) : null}
      <FxLocation />
    </>
  );
};

export const FlexItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, draft, goToService, c } = useTpl();
  const { search: query } = useLocation();
  const [viewer, setViewer] = useState<number | null>(null);
  const images = [...new Set([item.image, ...item.images].filter(Boolean))];
  const related = service.items.filter((entry) => entry.key !== item.key).slice(0, 3);
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const hasLocation = Boolean(t.contactAddress || draft?.mapUrl);

  return (
    <>
      <section className="fx-shell fx-item fx-enter">
        <button type="button" className="fx-link" onClick={() => goToService(service, { search: writeSearch(readSearch(query)) })}>{Icon.chevron(18)} {service.name}</button>
        <h1 className="fx-h1">{item.title}</h1>
        <div className="fx-row">
          <p className="fx-item-meta"><FxPeople item={item} />{item.category || service.name}</p>
          <button type="button" className="fx-btn" onClick={() => goTo("fx-book")}>{service.profile.labels.itemCta}</button>
        </div>
        <div className="fx-row">
          <p className="fx-h3">{priceOf(item) || c("item.onRequest", "Price on request")}</p>
          {images.length ? <button type="button" className="fx-link" onClick={() => setViewer(0)}>{c("item.gallery", "Show photos full screen")}</button> : null}
        </div>
        {images.length ? <FxStrip images={images} onOpen={setViewer} label={`Photos of ${item.title}`} /> : null}
      </section>
      <nav className="fx-anchors" aria-label="On this page">
        <div className="fx-shell">
          <button type="button" onClick={() => goTo("fx-about")}>{c("item.nav.about", service.kind === "meeting" ? "About the room" : "About")}</button>
          <button type="button" onClick={() => goTo("fx-details")}>{c("item.nav.details", "Details")}</button>
          <button type="button" onClick={() => goTo("fx-book")}>{c("item.nav.book", "Booking")}</button>
          {hasLocation ? <button type="button" onClick={() => goTo("fx-location")}>{c("item.nav.location", "Location")}</button> : null}
        </div>
      </nav>
      <section className="fx-section fx-clay" id="fx-about">
        <div className={item.features.length ? "fx-shell fx-split" : "fx-shell"}>
          <Reveal>
            <h2 className="fx-h2">{c("item.overview", "Description")}</h2>
            <p>{item.description || service.subText}</p>
          </Reveal>
          {item.features.length ? (
            <Reveal className="fx-key">
              <h2 className="fx-h3">{c("item.features", "Key features")}</h2>
              <ul className="fx-list">{item.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            </Reveal>
          ) : null}
        </div>
      </section>
      <section className="fx-section" id="fx-details"><div className="fx-shell"><FxFacts service={service} item={item} /></div></section>
      <section className="fx-section" id="fx-book">
        <div className="fx-shell fx-split">
          <Reveal>
            <h2 className="fx-h1">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
            <p>{c("item.form.text", "Send us the details and we will confirm by phone or email. Nothing is charged on this page.")}</p>
          </Reveal>
          <div>
            {service.leadEnabled ? <LeadFormPanel service={service} item={item} /> : <button type="button" className="fx-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>}
          </div>
        </div>
      </section>
      <PhotoViewer images={images} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      {hasLocation ? <FxLocation id="fx-location" hideButtons /> : null}
      <FxFaq faqs={service.page?.faqs} />
      {related.length ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{c("item.related.title", service.kind === "meeting" ? "Discover more rooms" : "You might also like")}</h2></Reveal>
            <FxRoomGrid service={service} items={related} />
          </div>
        </section>
      ) : null}
    </>
  );
};

export const FlexServicesIndex: React.FC = () => {
  const { services, c } = useTpl();
  if (services.length === 1) return <FlexServicePage service={services[0]} />;
  return (
    <>
      <FxPageHead
        title={services.length ? c("services.index.title", "Our spaces") : c("services.empty.title", "Nothing listed yet")}
        text={services.length ? c("services.index.sub", "Choose a space to see what is available and send a request.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}
      />
      {services.length ? <section className="fx-section fx-after-head"><div className="fx-shell"><FxServiceGrid services={services} /></div></section> : null}
      <FxLocation />
    </>
  );
};
