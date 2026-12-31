import React, { useRef, useState } from "react";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { SOCIAL_ICON } from "../socialIcons";
import { groupOpeningHours } from "../templateKit";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { EMPTY_SEARCH, writeSearch } from "./roomSearch";
import { canSearch, FxSearchFields } from "./FlexUI";

/** Reviews live on the home page here, so they get no page of their own in the menus. */
const NavLinks: React.FC<{ onOpen?: () => void }> = ({ onOpen }) => {
  const { t, services } = useTpl();
  const current = t.currentSection || "home";
  return ((t.navItems || []) as any[])
    .filter((item) => resolveSectionFromSlug(item.slug) !== "testimonials")
    .map((item) => {
      const section = resolveSectionFromSlug(item.slug);
      return (
        <button
          key={item.slug}
          type="button"
          aria-current={current === section ? "page" : undefined}
          onClick={() => {
            onOpen?.();
            if (section === "products" && services.length === 1) t.goToProductPage(services[0].slug);
            else t.goToSection(item.slug);
          }}
        >
          {item.name}
        </button>
      );
    });
};

export const FlexHeader: React.FC<{ overPhoto: boolean }> = ({ overPhoto }) => {
  const { t, draft, primary, profile, openLead, goToService, c } = useTpl();
  const drawer = useRef<HTMLDialogElement>(null);
  const finder = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState(EMPTY_SEARCH);
  const showFind = t.productsPageEnabled && canSearch(primary);
  const enquire = () => (primary?.leadEnabled ? openLead(primary) : t.goToSection("contact"));
  const enquireLabel = draft?.CTAButtonText || c("header.cta", profile.labels.cta);
  return (
    <>
      <header className="fx-header" data-over={overPhoto}>
        <div className="fx-shell">
          <button type="button" className="fx-burger" aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>{Icon.menu(24)}</button>
          <button type="button" className="fx-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
            {draft?.companyLogo ? <img src={draft.companyLogo} alt={draft.companyName || "Logo"} /> : draft?.companyName || "Home"}
          </button>
          <nav aria-label="Main navigation"><NavLinks /></nav>
          <button type="button" className={`fx-btn ${showFind ? "fx-btn-line fx-header-enquire" : ""}`} onClick={enquire}>{enquireLabel}</button>
          {showFind ? (
            <button type="button" className="fx-btn" aria-haspopup="dialog" onClick={() => finder.current?.showModal()}>{c("header.find", primary?.kind === "meeting" ? "Find a room" : "Search")}</button>
          ) : null}
        </div>
      </header>

      <dialog
        ref={drawer}
        className="fx-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <div className="fx-drawer-head">
            <strong>{draft?.companyName || "Menu"}</strong>
            <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()}>{Icon.close(24)}</button>
          </div>
          <nav aria-label="Mobile navigation"><NavLinks onOpen={() => drawer.current?.close()} /></nav>
          <button type="button" className="fx-btn" onClick={() => { drawer.current?.close(); enquire(); }}>{enquireLabel}</button>
        </div>
      </dialog>

      {showFind && primary ? (
        // Closes with its button only: a click beside it must not throw the choices away.
        <dialog ref={finder} className="fx-finder" aria-labelledby="fx-finder-title">
          <button type="button" className="fx-finder-close" aria-label="Close search" onClick={() => finder.current?.close()}>{Icon.close(20)}</button>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              finder.current?.close();
              goToService(primary, { search: writeSearch(search) });
            }}
          >
            <h2 id="fx-finder-title" className="fx-h3">{c("header.find.title", primary.kind === "meeting" ? "Search our rooms" : "What are you looking for?")}</h2>
            <FxSearchFields service={primary} value={search} onChange={setSearch} />
            <button type="submit" className="fx-btn">{c("header.find.button", "Search")}</button>
          </form>
        </dialog>
      ) : null}
    </>
  );
};

export const FlexFooter: React.FC = () => {
  const { t, draft, services, c } = useTpl();
  const name = t.footerCompanyName || draft?.companyName || "";
  const hours = groupOpeningHours(draft?.openingHours);
  return (
    <footer className="fx-footer">
      <div className="fx-shell">
        <div className="fx-footer-grid">
          {services.length && t.productsPageEnabled ? (
            <div>
              <h2>{c("footer.services.title", "Our spaces")}</h2>
              {services.map((service) => <button key={service.key} type="button" onClick={() => t.goToProductPage(service.slug)}>{service.name}</button>)}
            </div>
          ) : null}
          <div>
            <h2>{c("footer.explore.title", "Explore")}</h2>
            <NavLinks />
          </div>
          {t.contactPhone || t.contactEmail || t.contactAddress ? (
            <div>
              <h2>{c("footer.contact.title", "Contact us")}</h2>
              {t.contactPhone ? <a href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}>{t.contactPhone}</a> : null}
              {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
              {t.contactAddress ? <p>{t.contactAddress}</p> : null}
            </div>
          ) : null}
          {hours.length || draft?.contactBusinessHours ? (
            <div>
              <h2>{c("footer.hours.title", "Opening hours")}</h2>
              {hours.length ? hours.map((row) => <p key={row.days}>{row.days}: {row.hours}</p>) : <p>{draft.contactBusinessHours}</p>}
            </div>
          ) : null}
        </div>
        <div className="fx-footer-end">
          {draft?.companyLogo ? <img src={draft.companyLogo} alt={name || "Logo"} loading="lazy" /> : <strong>{name}</strong>}
          <p>{c("footer.tagline", "Rooms for good meetings, looked after by people who care how they go.")}</p>
          {t.footerSocialLinks.length ? (
            <div className="fx-social">
              {t.footerSocialLinks.map((social: any) =>
                social.href ? (
                  <a key={social.key} href={social.href} target="_blank" rel="noreferrer" aria-label={social.key}>{SOCIAL_ICON[social.key]}</a>
                ) : (
                  <span key={social.key} role="img" aria-label={social.key}>{SOCIAL_ICON[social.key]}</span>
                ),
              )}
            </div>
          ) : null}
          <small>{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</small>
        </div>
      </div>
    </footer>
  );
};
