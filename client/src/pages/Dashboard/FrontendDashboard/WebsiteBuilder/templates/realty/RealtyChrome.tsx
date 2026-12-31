import React, { useRef } from "react";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { SOCIAL_ICON } from "../socialIcons";
import { groupOpeningHours } from "../templateKit";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";

/** Reviews live on the home page here, so they get no page of their own in the menus. */
const navItems = (t: any): any[] =>
  ((t.navItems || []) as any[]).filter((item) => resolveSectionFromSlug(item.slug) !== "testimonials");

const useOpenNav = () => {
  const { t, services } = useTpl();
  return (item: any) => {
    if (resolveSectionFromSlug(item.slug) === "products" && services.length === 1) t.goToProductPage(services[0].slug);
    else t.goToSection(item.slug);
  };
};

export const RealtyHeader: React.FC = () => {
  const { t, draft, primary, profile, openLead, c } = useTpl();
  const openNav = useOpenNav();
  const drawer = useRef<HTMLDialogElement>(null);
  const current = t.currentSection || "home";
  const cta = () => {
    if (primary?.leadEnabled) openLead(primary);
    else t.goToSection("contact");
  };

  return (
    <>
      <header className="ry-header">
        <div className="ry-shell ry-header-inner">
          <button
            type="button"
            className="ry-burger"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-controls="ry-menu"
            onClick={() => drawer.current?.showModal()}
          >
            {Icon.menu(24)}
          </button>
          <button type="button" className="ry-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
            {draft?.companyLogo ? <img src={draft.companyLogo} alt={draft.companyName || "Logo"} /> : draft?.companyName || "Home"}
          </button>
          <nav className="ry-nav" aria-label="Main navigation">
            {navItems(t).map((item) => (
              <button
                key={item.slug}
                type="button"
                className="ry-navlink"
                aria-current={current === resolveSectionFromSlug(item.slug) ? "page" : undefined}
                onClick={() => openNav(item)}
              >
                {item.name}
              </button>
            ))}
          </nav>
          <div className="ry-header-actions">
            <button type="button" className="ry-btn ry-btn-small" onClick={cta}>
              {draft?.CTAButtonText || c("header.cta", profile.labels.cta)}
            </button>
          </div>
        </div>
      </header>
      <dialog
        ref={drawer}
        id="ry-menu"
        className="ry-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="ry-drawer-inner">
          <div className="ry-drawer-head">
            <strong>{draft?.companyName || "Menu"}</strong>
            <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()}>
              {Icon.close(24)}
            </button>
          </div>
          <nav aria-label="Mobile navigation">
            {navItems(t).map((item) => (
              <button
                key={item.slug}
                type="button"
                aria-current={current === resolveSectionFromSlug(item.slug) ? "page" : undefined}
                onClick={() => {
                  drawer.current?.close();
                  openNav(item);
                }}
              >
                {item.name}
              </button>
            ))}
          </nav>
        </div>
      </dialog>
    </>
  );
};

export const RealtyFooter: React.FC = () => {
  const { t, draft, c } = useTpl();
  const openNav = useOpenNav();
  const name = t.footerCompanyName || draft?.companyName || "";
  const hours = groupOpeningHours(draft?.openingHours);

  return (
    <footer className="ry-footer">
      <div className="ry-footer-grid">
        <div>
          {draft?.companyLogo ? (
            <span className="ry-footer-logo">
              <img src={draft.companyLogo} alt={name || "Logo"} loading="lazy" />
            </span>
          ) : (
            <p className="ry-footer-brand">{name}</p>
          )}
          <p className="ry-footer-tag">{c("footer.tagline", "Comfortable rooms, good company and a team that looks after you.")}</p>
        </div>

        <div>
          <h3>{c("footer.explore.title", "Explore")}</h3>
          <div className="ry-footer-list">
            {navItems(t).map((item) => (
              <button key={item.slug} type="button" onClick={() => openNav(item)}>
                {item.name}
              </button>
            ))}
          </div>
        </div>

        {t.contactPhone || t.contactEmail || t.contactAddress ? (
          <div>
            <h3>{c("footer.contact.title", "Contact")}</h3>
            <div className="ry-footer-list">
              {t.contactPhone ? <a href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}>{t.contactPhone}</a> : null}
              {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
              {t.contactAddress ? <p>{t.contactAddress}</p> : null}
            </div>
          </div>
        ) : null}

        {hours.length || draft?.contactBusinessHours ? (
          <div>
            <h3>{c("footer.hours.title", "Opening hours")}</h3>
            <div className="ry-footer-list">
              {hours.length ? (
                hours.map((row) => (
                  <p key={row.days}>
                    {row.days}: {row.hours}
                  </p>
                ))
              ) : (
                <p>{draft.contactBusinessHours}</p>
              )}
            </div>
          </div>
        ) : null}

        {t.footerSocialLinks.length ? (
          <div>
            <h3>{c("footer.social.title", "Follow us")}</h3>
            <div className="ry-footer-list">
              {t.footerSocialLinks.map((social: any) => {
                const label = social.key.charAt(0).toUpperCase() + social.key.slice(1);
                const content = (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    {SOCIAL_ICON[social.key]} {label}
                  </span>
                );
                return social.href ? (
                  <a key={social.key} href={social.href} target="_blank" rel="noreferrer">{content}</a>
                ) : (
                  <span key={social.key}>{content}</span>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
      <div className="ry-footer-bottom">
        <span>{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</span>
      </div>
    </footer>
  );
};
