import React, { useRef } from "react";
import { motion, Reveal, useReducedMotion } from "../motion";
import { resolveSectionFromSlug } from "../useWebsiteTemplateData";
import { SOCIAL_ICON } from "../socialIcons";
import { groupOpeningHours } from "../templateKit";
import { Icon } from "../shared/TplUI";
import { useTpl } from "../shared/TplContext";

/** Reviews live on the home page here, so they get no page of their own in the menus. */
const navItems = (t: any): any[] =>
  ((t.navItems || []) as any[]).filter((item) => resolveSectionFromSlug(item.slug) !== "testimonials");

const NavLinks: React.FC<{ className?: string; onOpen?: () => void }> = ({ className, onOpen }) => {
  const { t, services } = useTpl();
  const current = t.currentSection || "home";
  return navItems(t).map((item) => {
    const section = resolveSectionFromSlug(item.slug);
    return (
      <button
        key={item.slug}
        type="button"
        className={className}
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

export const RealstoHeader: React.FC = () => {
  const { t, draft, primary, profile, openLead, c } = useTpl();
  const drawer = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header className="rs-header rs-shell">
        <button type="button" className="rs-burger" aria-label="Open menu" aria-haspopup="dialog" aria-controls="rs-menu" onClick={() => drawer.current?.showModal()}>
          {Icon.menu(24)}
        </button>
        <button type="button" className="rs-brand" onClick={() => t.goToSection("home")} aria-label="Go to home">
          {draft?.companyLogo ? <img src={draft.companyLogo} alt={draft.companyName || "Logo"} /> : draft?.companyName || "Home"}
        </button>
        <nav className="rs-nav" aria-label="Main navigation"><NavLinks className="rs-navlink" /></nav>
        <button type="button" className="rs-btn rs-header-cta" onClick={() => (primary?.leadEnabled ? openLead(primary) : t.goToSection("contact"))}>
          {draft?.CTAButtonText || c("header.cta", profile.labels.cta)}
        </button>
      </header>
      <dialog
        ref={drawer}
        id="rs-menu"
        className="rs-drawer"
        aria-label="Site menu"
        onClick={(event) => {
          // A click on the dialog element itself is a click on the dimmed page beside the menu.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="rs-drawer-inner">
          <div className="rs-drawer-head">
            <strong>{draft?.companyName || "Menu"}</strong>
            <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()}>{Icon.close(24)}</button>
          </div>
          <nav aria-label="Mobile navigation"><NavLinks onOpen={() => drawer.current?.close()} /></nav>
        </div>
      </dialog>
    </>
  );
};

/** Giant company name whose letters rise one by one at the end of the page. */
const BigName: React.FC<{ name: string }> = ({ name }) => {
  const reduce = useReducedMotion();
  // Only Latin names are split: joined scripts such as Devanagari or Arabic break apart letter by letter.
  const letters = /^[\u0020-\u024f]+$/.test(name) ? [...name] : [name];
  return (
    <motion.div
      className="rs-bigname"
      aria-hidden="true"
      style={{ "--rs-letters": Math.max(name.length, 5) } as React.CSSProperties}
      initial={reduce ? false : "hidden"}
      whileInView="shown"
      viewport={{ once: true }}
      transition={{ staggerChildren: 0.08 }}
    >
      {letters.map((letter, index) => (
        <motion.span key={index} variants={{ hidden: { y: "105%" }, shown: { y: "0%" } }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          {letter}
        </motion.span>
      ))}
    </motion.div>
  );
};

export const RealstoFooter: React.FC = () => {
  const { t, draft, c } = useTpl();
  const name = t.footerCompanyName || draft?.companyName || "";
  const hours = groupOpeningHours(draft?.openingHours);
  return (
    <footer className="rs-footer rs-shell">
      <Reveal className="rs-footer-grid">
        <div>
          {draft?.companyLogo ? <img className="rs-footer-logo" src={draft.companyLogo} alt={name || "Logo"} loading="lazy" /> : <p className="rs-footer-brand">{name}</p>}
          <p className="rs-footer-tag">{c("footer.tagline", "Good beds, open doors and a house full of people worth meeting.")}</p>
          {t.footerSocialLinks.length ? (
            <div className="rs-social">
              {t.footerSocialLinks.map((social: any) =>
                social.href ? (
                  <a key={social.key} className="rs-circle" href={social.href} target="_blank" rel="noreferrer" aria-label={social.key}>{SOCIAL_ICON[social.key]}</a>
                ) : (
                  <span key={social.key} className="rs-circle" role="img" aria-label={social.key}>{SOCIAL_ICON[social.key]}</span>
                ),
              )}
            </div>
          ) : null}
        </div>
        <div>
          <h3 className="rs-h5">{c("footer.explore.title", "Pages")}</h3>
          <div className="rs-footer-list"><NavLinks /></div>
        </div>
        {t.contactPhone || t.contactEmail || t.contactAddress ? (
          <div>
            <h3 className="rs-h5">{c("footer.contact.title", "Contact")}</h3>
            <div className="rs-footer-list">
              {t.contactPhone ? <a href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}>{t.contactPhone}</a> : null}
              {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
              {t.contactAddress ? <p>{t.contactAddress}</p> : null}
            </div>
          </div>
        ) : null}
        {hours.length || draft?.contactBusinessHours ? (
          <div>
            <h3 className="rs-h5">{c("footer.hours.title", "Opening hours")}</h3>
            <div className="rs-footer-list">
              {hours.length ? hours.map((row) => <p key={row.days}>{row.days}: {row.hours}</p>) : <p>{draft.contactBusinessHours}</p>}
            </div>
          </div>
        ) : null}
      </Reveal>
      {name ? <BigName name={name} /> : null}
      <p className="rs-footer-bottom">{t.footerCopyrightText || `© ${new Date().getFullYear()} ${name}`}</p>
    </footer>
  );
};
