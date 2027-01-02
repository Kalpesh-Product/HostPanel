import React, { useRef } from "react";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { SOCIAL_ICON } from "../socialIcons";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { Sprig, tel } from "./SantaiUI";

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

const Brand: React.FC = () => {
  const { t, draft } = useTpl();
  return (
    <button type="button" className="sn-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
      {draft?.companyLogo ? <img src={draft.companyLogo} alt={draft.companyName || "Logo"} /> : <><Sprig /><span>{draft?.companyName || "Home"}</span></>}
    </button>
  );
};

export const SantaiHeader: React.FC = () => {
  const { t, draft, primary, profile, openLead, c } = useTpl();
  const drawer = useRef<HTMLDialogElement>(null);
  const enquireLabel = draft?.CTAButtonText || c("header.cta", profile.labels.cta);
  const enquire = () => {
    drawer.current?.close();
    // Pages with their own form use it, so the same form is never open twice.
    const form = document.getElementById("sn-form");
    if (form) form.scrollIntoView({ behavior: "smooth" });
    else if (primary?.leadEnabled) openLead(primary);
    else t.goToSection("contact");
  };
  return (
    <>
      <header className="sn-header">
        <button type="button" className="sn-burger" aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>{Icon.menu(24)}</button>
        <Brand />
        <nav aria-label="Main navigation"><NavLinks /></nav>
        <button type="button" className="sn-btn sn-btn-line" onClick={enquire}>{enquireLabel}</button>
      </header>
      <dialog
        ref={drawer}
        className="sn-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <button type="button" className="sn-burger" aria-label="Close menu" onClick={() => drawer.current?.close()}>{Icon.close(24)}</button>
          <nav aria-label="Mobile navigation"><NavLinks onOpen={() => drawer.current?.close()} /></nav>
          <button type="button" className="sn-btn" onClick={enquire}>{enquireLabel}</button>
        </div>
      </dialog>
    </>
  );
};

export const SantaiFooter: React.FC = () => {
  const { t, draft, services, c } = useTpl();
  const name = t.footerCompanyName || draft?.companyName || "";
  return (
    <footer className="sn-footer">
      <div className="sn-shell">
        <div className="sn-footer-top">
          <div>
            <Brand />
            <p>{c("footer.tagline", "Unhurried places for the conversations that matter.")}</p>
          </div>
          <div>
            <h2>{c("footer.explore.title", "Explore")}</h2>
            <NavLinks />
          </div>
          {services.length && t.productsPageEnabled ? (
            <div>
              <h2>{c("footer.services.title", "Our spaces")}</h2>
              {services.map((service) => <button key={service.key} type="button" onClick={() => t.goToProductPage(service.slug)}>{service.name}</button>)}
            </div>
          ) : null}
          {t.contactPhone || t.contactEmail || t.contactAddress ? (
            <div>
              <h2>{c("footer.contact.title", "Contact us")}</h2>
              {t.contactPhone ? <a href={tel(t.contactPhone)}>{t.contactPhone}</a> : null}
              {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
              {t.contactAddress ? <p>{t.contactAddress}</p> : null}
            </div>
          ) : null}
        </div>
        <div className="sn-footer-end">
          <small>{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</small>
          {t.footerSocialLinks.length ? (
            <div className="sn-social">
              {t.footerSocialLinks.map((social: any) =>
                social.href ? (
                  <a key={social.key} href={social.href} target="_blank" rel="noreferrer" aria-label={social.key}>{SOCIAL_ICON[social.key]}</a>
                ) : (
                  <span key={social.key} role="img" aria-label={social.key}>{SOCIAL_ICON[social.key]}</span>
                ),
              )}
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
};
