import React from "react";
import { Reveal, Stagger } from "../motion";
import { highlightLines } from "../templateKit";
import { getCareersJobMeta, getCareersJobTitle } from "../useWebsiteTemplateData";
import { LeadFormPanel } from "../shared/TplLead";
import { ApplyForm, MessageForm, RoleSection } from "../shared/TplForms";
import { FaqSection } from "../shared/TplParts";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { imageOf, RyCta, RyImage, RyPageHead, RyPoints } from "./RealtyUI";

/* ───────────────────────── about ───────────────────────── */

export const RealtyAbout: React.FC = () => {
  const { t, draft, navLabel, c, photo } = useTpl();
  const intro: string[] = t.aboutIntroBlocks;
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const photos: string[] = [...new Set<string>([...pagePhotos, ...t.galleryItems])];
  const wide = photo("about.wide.image", photos[7] || photos[0] || "");
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];

  return (
    <>
      <section className="ry-section">
        <div className="ry-shell">
          <RyPageHead title={draft?.aboutTitle || navLabel("about", c("about.title", "About us"))} text={intro[0]} />
        </div>
        {photos.length >= 7 ? (
          <div className="ry-collage-clip">
            <Reveal className="ry-collage">
              <div className="ry-collage-edge"><img src={photos[5]} alt="" loading="lazy" /></div>
              <div>
                <img src={photos[1]} alt="" loading="lazy" />
                <img className="ry-short" src={photos[2]} alt="" loading="lazy" />
              </div>
              <div><img src={photos[0]} alt="" /></div>
              <div>
                <img className="ry-short" src={photos[3]} alt="" loading="lazy" />
                <img src={photos[4]} alt="" loading="lazy" />
              </div>
              <div className="ry-collage-edge"><img src={photos[6]} alt="" loading="lazy" /></div>
            </Reveal>
          </div>
        ) : null}
      </section>

      {intro.length > 1 ? (
        <section className="ry-section" style={{ paddingTop: 0 }}>
          <div className="ry-shell" style={{ maxWidth: 850, textAlign: "center" }}>
            <p className="ry-statement">{intro.slice(1).join("\n\n")}</p>
          </div>
        </section>
      ) : null}

      {wide ? (
        <div className="ry-shell ry-cover">
          <img className="ry-wide" src={wide} alt="" loading="lazy" />
        </div>
      ) : null}

      {t.aboutNarrativeBlocks.length ? (
        <section className="ry-section">
          <div className="ry-shell">
            <Reveal><h2 className="ry-h4">{c("about.values.title", "How we look after the place")}</h2></Reveal>
            <RyPoints points={t.aboutNarrativeBlocks} />
          </div>
        </section>
      ) : null}

      {founders.length ? (
        <section className="ry-section" style={{ paddingTop: t.aboutNarrativeBlocks.length ? 0 : undefined }}>
          <div className="ry-shell">
            <Reveal><h2 className="ry-h4" style={{ marginBottom: 32 }}>{c("about.founders.title", "Meet the founders")}</h2></Reveal>
            <Stagger className={founders.length > 1 ? "ry-split" : undefined}>
              {founders.map((founder: any, index: number) => (
                <article key={index} className="ry-card ry-founder">
                  <div className="ry-founder-photo"><RyImage src={imageOf(founder.image)} label={founder.name} /></div>
                  <div>
                    <h3 className="ry-h5">{founder.name}</h3>
                    {founder.role ? <p className="ry-muted">{founder.role}</p> : null}
                    {founder.bio ? <p style={{ marginTop: 16 }}>{founder.bio}</p> : null}
                    {highlightLines(founder.highlights).length ? (
                      <ul className="ry-list" style={{ marginTop: 16 }}>
                        {highlightLines(founder.highlights).map((line: string) => <li key={line}>{Icon.check(16)} {line}</li>)}
                      </ul>
                    ) : null}
                  </div>
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}

      {team.length ? (
        <section className="ry-section" style={{ paddingTop: founders.length || t.aboutNarrativeBlocks.length ? 0 : undefined }}>
          <div className="ry-shell">
            <Reveal className="ry-center">
              <h2 className="ry-h2">{draft?.aboutPageTeamHeading || c("about.team.title", "Our team")}</h2>
            </Reveal>
            <Stagger className="ry-team">
              {team.map((card: any, index: number) => (
                <article key={index}>
                  <div className="ry-team-photo"><RyImage src={imageOf(card.image)} label={card.title} /></div>
                  <h3 className="ry-h6">{card.title}</h3>
                  {card.description ? <p className="ry-muted">{card.description}</p> : null}
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}

      <RyCta />
    </>
  );
};

/* ───────────────────────── gallery ───────────────────────── */

export const RealtyGallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <section className="ry-section">
        <div className="ry-shell">
          <RyPageHead
            title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")}
            text={items.length ? c("gallery.sub", "The rooms, the shared spaces and the corners guests like best.") : c("gallery.empty", "Photos are on their way.")}
          />
          {items.length ? (
            <div className="ry-gallery" style={{ marginTop: 56 }}>
              {items.map((src, index) => (
                <button key={`${src}-${index}`} type="button" className="ry-gallery-item" onClick={() => t.openGalleryViewer(index)} aria-label={`Open photo ${index + 1}`}>
                  <img src={src} alt="" loading={index < 6 ? "eager" : "lazy"} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>
      <RyCta />
    </>
  );
};

/* ───────────────────────── contact ───────────────────────── */

export const RealtyContact: React.FC = () => {
  const { t, draft, primary, navLabel, c, photo } = useTpl();
  const showForm = draft?.contactEnableInquiryForm !== false;
  const image = photo("contact.image", t.galleryItems[0] || imageOf(t.heroImages[0]));
  const phone = t.contactPhone;
  const cards = [
    t.contactEmail && { icon: Icon.mail(22), title: "Email", body: <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> },
    phone && { icon: Icon.phone(22), title: "Phone", body: <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> },
    t.contactAddress && { icon: Icon.pin(22), title: "Address", body: <p>{t.contactAddress}</p> },
  ].filter(Boolean) as { icon: React.ReactNode; title: string; body: React.ReactNode }[];

  return (
    <>
      <section className="ry-section">
        <div className="ry-shell">
          <RyPageHead
            title={draft?.contactPageHeading || navLabel("contact", "Contact us")}
            text={draft?.contactPageIntro || c("contact.intro", "Ask about a room, your dates or anything else. We usually reply within a day.")}
          />
          {cards.length ? (
            <Stagger className="ry-contact-cards ry-contact-top">
              {cards.map((card) => (
                <div key={card.title} className="ry-contact-card">
                  <h2 className="ry-h6">{card.icon} {card.title}</h2>
                  {card.body}
                </div>
              ))}
            </Stagger>
          ) : null}
          {showForm ? (
            <Reveal className={image ? "ry-split" : undefined}>
              <div className="ry-cta-card">
                <h2 className="ry-h4">{c("contact.form.title", "Send us a message")}</h2>
                <div className="ry-form">
                  {primary?.leadEnabled ? (
                    <LeadFormPanel service={primary} />
                  ) : (
                    <MessageForm
                      inquiryType="General Enquiry"
                      submitLabel={c("contact.form.submit", "Send message")}
                      success={draft?.contactInquirySuccessMessage || "Thank you. Your inquiry has been submitted successfully."}
                    />
                  )}
                </div>
              </div>
              {image ? <div className="ry-cta-photo"><img src={image} alt="" loading="lazy" /></div> : null}
            </Reveal>
          ) : null}
          {draft?.mapUrl ? (
            <div className="ry-map" style={{ marginTop: 16 }}>
              <iframe title="Map" src={draft.mapUrl} loading="lazy" />
            </div>
          ) : null}
        </div>
      </section>
      <FaqSection faqs={draft?.faqs} />
    </>
  );
};

/* ───────────────────────── partner ───────────────────────── */

export const RealtyPartner: React.FC = () => {
  const { t, c } = useTpl();
  const paragraphs = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  const lines = paragraphs.length
    ? paragraphs
    : [c("partner.intro", "Travel agents, local businesses and community groups: tell us what you do and how we could work together.")];
  return (
    <section className="ry-section">
      <div className="ry-shell ry-split ry-enter">
        <div className="ry-cta-card">
          <h1 className="ry-h2">{t.partnerPageHeading || c("partner.title", "Partner with us")}</h1>
          <div className="ry-prose" style={{ marginTop: 24 }}>
            {lines.map((line, index) => <p key={index}>{line}</p>)}
          </div>
        </div>
        <div className="ry-cta-card">
          <h2 className="ry-h4">{t.partnerFormTitle || c("partner.form.title", "Start a conversation")}</h2>
          <div className="ry-form">
            <MessageForm
              inquiryType="Partnership"
              submitLabel={c("partner.form.submit", "Send to our team")}
              success={c("partner.form.success", "Thank you. We've received your note and will be in touch soon.")}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── careers ───────────────────────── */

export const RealtyCareers: React.FC = () => {
  const { t, draft, c } = useTpl();
  const job = t.careersApplyJob;

  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="ry-section">
        <div className="ry-shell">
          <button type="button" className="ry-btn ry-btn-ghost ry-btn-small" style={{ marginBottom: 32 }} onClick={t.closeCareersJob}>
            {c("careers.back", "Back to careers")}
          </button>
          <RyPageHead
            title={applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)}
            text={applyOnly ? undefined : getCareersJobMeta(job)}
          />
          <div className={applyOnly ? undefined : "ry-detail"} style={{ marginTop: 48 }}>
            {!applyOnly ? (
              <div className="ry-card ry-prose">
                <RoleSection title="About this role" text={job.aboutTheJob} />
                <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
                <RoleSection title="Requirements" text={job.requirements} asList />
                <RoleSection title="Soft skills" text={job.softSkills} asList />
              </div>
            ) : null}
            <div className="ry-card" style={applyOnly ? { maxWidth: 720, marginInline: "auto" } : undefined}>
              <h2 className="ry-h5">{c("careers.apply.title", "Apply now")}</h2>
              <div className="ry-form"><ApplyForm centered /></div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const intro = String(draft?.careersPageIntro || "").split("\n").filter(Boolean);
  const lines: string[] = intro.length ? intro : t.careersFallbackIntro;
  const hasJobs = t.careersJobs.length > 0;
  const applyLabel = draft?.careersApplyButtonText || c("careers.general", "General application");
  return (
    <section className="ry-section">
      <div className="ry-shell">
        <RyPageHead title={draft?.careersPageHeading || c("careers.title", "Work with us")} text={lines[0]} />
        {lines.length > 1 ? (
          <div className="ry-center ry-prose">{lines.slice(1).map((line, index) => <p key={index}>{line}</p>)}</div>
        ) : null}
        {t.careersJobsLoading ? (
          <p role="status" style={{ marginTop: 48, textAlign: "center" }}>Loading open roles…</p>
        ) : (
          <>
            {hasJobs ? (
              <Stagger className={t.careersDepartmentSections.length > 1 ? "ry-split ry-departments" : "ry-departments"}>
                {t.careersDepartmentSections.map((dept: any) => (
                  <article className="ry-card" key={dept.department}>
                    <h2 className="ry-h5">{dept.department}</h2>
                    <ul className="ry-jobs">
                      {dept.jobs.map((item: any, index: number) => (
                        <li key={index}>
                          <button type="button" onClick={() => t.openCareersJob(item)}>
                            <span>
                              <strong>{getCareersJobTitle(item)}</strong>
                              <small>{getCareersJobMeta(item)}</small>
                            </span>
                            {Icon.arrow(17)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </Stagger>
            ) : null}
            <div style={{ marginTop: hasJobs ? 16 : 56 }}>
              <Reveal className="ry-cta-card ry-cta-center">
                <h2 className="ry-h4">
                  {hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")}
                </h2>
                <p>
                  {hasJobs
                    ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to contribute.")
                    : c("careers.empty.copy", "Check back soon, or send us a general application.")}
                </p>
                <div className="ry-actions">
                  <button type="button" className="ry-btn" onClick={t.openCareersGeneralApply}>{applyLabel}</button>
                </div>
              </Reveal>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
