import React, { useRef } from "react";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { SOCIAL_ICON } from "../socialIcons";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { tel } from "../santai/SantaiUI";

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
    <button type="button" className="hk-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
      {draft?.companyLogo ? (
        <img src={draft.companyLogo} alt={draft.companyName || "Logo"} />
      ) : (
        <>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5ZM7 21v-8l5-4 5 4v8M10 21v-5h4v5" /></svg>
          <span>{draft?.companyName || "Home"}</span>
        </>
      )}
    </button>
  );
};

/** Opens the booking form, or moves to the form that is already on the page. */
const useEnquire = () => {
  const { t, primary, openLead } = useTpl();
  return () => {
    const form = document.getElementById("hk-form");
    if (form) form.scrollIntoView({ behavior: "smooth" });
    else if (primary?.leadEnabled) openLead(primary);
    else t.goToSection("contact");
  };
};

export const HouseMarketHeader: React.FC = () => {
  const { draft, profile, c } = useTpl();
  const drawer = useRef<HTMLDialogElement>(null);
  const enquire = useEnquire();
  const label = draft?.CTAButtonText || c("header.cta", profile.labels.cta);
  return (
    <>
      <header className="hk-header">
        <button type="button" className="hk-burger" aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>{Icon.menu(24)}</button>
        <Brand />
        <nav aria-label="Main navigation"><NavLinks /></nav>
        <button type="button" className="hk-btn" onClick={enquire}>{label}</button>
      </header>
      <dialog
        ref={drawer}
        className="hk-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <div><Brand /><button type="button" className="hk-burger" aria-label="Close menu" onClick={() => drawer.current?.close()}>{Icon.close(22)}</button></div>
          <nav aria-label="Mobile navigation"><NavLinks onOpen={() => drawer.current?.close()} /></nav>
          <button type="button" className="hk-btn" onClick={() => { drawer.current?.close(); enquire(); }}>{label}</button>
        </div>
      </dialog>
    </>
  );
};

export const HouseMarketFooter: React.FC = () => {
  const { t, draft, primary, services, profile, c } = useTpl();
  const enquire = useEnquire();
  const name = t.footerCompanyName || draft?.companyName || "";
  return (
    <footer className="hk-footer">
      <div className="hk-shell">
        <div className="hk-footer-top">
          <h2 className="hk-h2">{c("footer.title", "We will leave the light on for you")}</h2>
          <button type="button" className="hk-btn hk-btn-white" onClick={enquire}>{primary?.leadEnabled ? c("footer.button", profile.labels.cta) : c("home.contact.details", "Contact us")}</button>
        </div>
        <div className="hk-footer-grid">
          <div className="hk-footer-card">
            <h3 className="hk-h3">{c("footer.card.title", "Talk to us first")}</h3>
            <p>{c("footer.card.text", "Not sure what suits you? Call or write and we will help you choose.")}</p>
            <div className="hk-actions">
              {t.contactPhone ? <a className="hk-btn hk-btn-white" href={tel(t.contactPhone)}>{c("footer.call", "Call us")}</a> : null}
              {t.contactEmail ? <a className="hk-btn hk-btn-line" href={`mailto:${t.contactEmail}`}>{c("footer.email", "Email us")}</a> : null}
            </div>
            <div className="hk-footer-brand">
              <Brand />
              {t.footerSocialLinks.length ? (
                <div className="hk-social">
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
          <div>
            <h3 className="hk-h3">{c("footer.explore.title", "Explore")}</h3>
            <NavLinks />
          </div>
          {services.length && t.productsPageEnabled ? (
            <div>
              <h3 className="hk-h3">{c("footer.services.title", "What we offer")}</h3>
              {services.map((service) => <button key={service.key} type="button" onClick={() => t.goToProductPage(service.slug)}>{service.name}</button>)}
            </div>
          ) : null}
          {t.contactAddress ? (
            <div>
              <h3 className="hk-h3">{c("footer.contact.title", "Find us")}</h3>
              <p>{t.contactAddress}</p>
            </div>
          ) : null}
        </div>
        <small>{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</small>
      </div>
    </footer>
  );
};
