import React, { useRef } from "react";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { groupOpeningHours } from "../templateKit";
import { SOCIAL_ICON } from "../socialIcons";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";
import { tel } from "../santai/SantaiUI";
import { Corner } from "./Space128UI";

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
          {/* The second copy rolls up into place on hover. */}
          <span data-text={item.name}>{item.name}</span>
        </button>
      );
    });
};

const Socials: React.FC = () => {
  const { t } = useTpl();
  if (!t.footerSocialLinks.length) return null;
  return (
    <div className="sq-social">
      {t.footerSocialLinks.map((social: any) =>
        social.href ? (
          <a key={social.key} href={social.href} target="_blank" rel="noreferrer" aria-label={social.key}>{SOCIAL_ICON[social.key]}</a>
        ) : (
          <span key={social.key} role="img" aria-label={social.key}>{SOCIAL_ICON[social.key]}</span>
        ),
      )}
    </div>
  );
};

const Brand: React.FC = () => {
  const { t, draft } = useTpl();
  return (
    <button type="button" className="sq-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
      {draft?.companyLogo ? <img src={draft.companyLogo} alt={draft.companyName || "Logo"} /> : <span>{draft?.companyName || "Home"}</span>}
    </button>
  );
};

export const Space128Header: React.FC = () => {
  const { t, draft, primary, profile, openLead, c } = useTpl();
  const drawer = useRef<HTMLDialogElement>(null);
  const label = draft?.CTAButtonText || c("header.cta", profile.labels.cta);
  const hours = groupOpeningHours(draft?.openingHours).map((row) => `${row.days} ${row.hours}`).join(", ") || draft?.contactBusinessHours || "";
  const enquire = () => {
    drawer.current?.close();
    // Pages with their own form use it, so the same form is never open twice.
    const form = document.getElementById("sq-form");
    if (form) form.scrollIntoView({ behavior: "smooth" });
    else if (primary?.leadEnabled) openLead(primary);
    else t.goToSection("contact");
  };
  return (
    <>
      {t.contactEmail || hours || t.footerSocialLinks.length ? (
        <div className="sq-top">
          <Socials />
          <p>
            {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
            {hours ? <span>{hours}</span> : null}
          </p>
        </div>
      ) : null}
      <header className="sq-header">
        <button type="button" className="sq-burger" aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>{Icon.menu(24)}</button>
        <Brand />
        <nav aria-label="Main navigation"><NavLinks /></nav>
        <button type="button" className="sq-btn" onClick={enquire}>{label}<Corner size={18} /></button>
      </header>
      <dialog
        ref={drawer}
        className="sq-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <button type="button" className="sq-burger" aria-label="Close menu" onClick={() => drawer.current?.close()}>{Icon.close(24)}</button>
          <nav aria-label="Mobile navigation"><NavLinks onOpen={() => drawer.current?.close()} /></nav>
          <button type="button" className="sq-btn" onClick={enquire}>{label}<Corner size={18} /></button>
        </div>
      </dialog>
    </>
  );
};

export const Space128Footer: React.FC = () => {
  const { t, draft, services, c } = useTpl();
  const name = t.footerCompanyName || draft?.companyName || "";
  return (
    <footer className="sq-footer">
      <div className="sq-shell">
        {t.contactEmail ? <a className="sq-mail" href={`mailto:${t.contactEmail}`}><span>{t.contactEmail}</span>{Icon.arrow(40)}</a> : null}
        <div className="sq-footer-grid">
          <div>
            <p className="sq-tag">{c("footer.tag", "Until next time")}</p>
            <h2 className="sq-h2">{c("footer.title", "Your next visit starts here")}</h2>
            <Brand />
          </div>
          <div>
            <h3>{c("footer.explore.title", "Explore")}</h3>
            <NavLinks />
          </div>
          <div>
            {services.length && t.productsPageEnabled ? (
              <>
                <h3>{c("footer.services.title", "Our spaces")}</h3>
                {services.map((service) => <button key={service.key} type="button" onClick={() => t.goToProductPage(service.slug)}>{service.name}</button>)}
              </>
            ) : null}
            {t.contactPhone || t.contactAddress ? <h3>{c("footer.contact.title", "Contact us")}</h3> : null}
            {t.contactPhone ? <a href={tel(t.contactPhone)}>{t.contactPhone}</a> : null}
            {t.contactAddress ? <p>{t.contactAddress}</p> : null}
          </div>
        </div>
        <div className="sq-footer-end">
          <small>{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</small>
          <Socials />
        </div>
      </div>
    </footer>
  );
};
