import React from "react";
import { Reveal, Stagger } from "../motion";
import { highlightLines } from "../templateKit";
import { getCareersJobMeta, getCareersJobTitle } from "../useWebsiteTemplateData";
import { LeadFormPanel } from "../shared/TplLead";
import { ApplyForm, MessageForm, RoleSection } from "../shared/TplForms";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { RsInclusionStrip } from "./RealstoHome";
import { Glyph, imageOf, RsAmenities, RsClosing, RsFaq, RsHead, RsImage, RsPageHead, RsReviews, RsStats } from "./RealstoUI";

const NARRATIVE_ICONS = [Glyph.home, Glyph.compass, Glyph.chat, Glyph.shield];

export const RealstoAbout: React.FC = () => {
  const { t, draft, navLabel, c, photo } = useTpl();
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const photos: string[] = [...new Set<string>([...pagePhotos, ...t.galleryItems])];
  const side = photo("about.side.image", photos[3] || photos[0] || "");
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead title={draft?.aboutTitle || navLabel("about", c("about.title", "About us"))} text={intro} />
          {photos.length ? (
            <div className="rs-collage rs-enter" data-full={photos.length >= 3}>
              {photos.slice(0, photos.length >= 3 ? 3 : 1).map((src) => <div key={src} className="rs-photo"><img src={src} alt="" /></div>)}
            </div>
          ) : null}
        </div>
      </section>
      <RsInclusionStrip />
      <section className="rs-section">
        <div className="rs-shell">
          {rest.length ? (
            <Reveal className={side ? "rs-lead-in" : undefined}>
              <div>
                <h2 className="rs-h2">{c("about.lead.title", "How the house works")}</h2>
                {rest.map((line, index) => <p key={index}>{line}</p>)}
              </div>
              {side ? <div className="rs-photo rs-about-photo"><img src={side} alt="" loading="lazy" /></div> : null}
            </Reveal>
          ) : null}
          <RsStats row />
        </div>
      </section>
      {blocks.length ? (
        <section className="rs-section rs-soft">
          <div className="rs-shell">
            <RsHead center title={c("about.values.title", "What we stand for")} />
            <Stagger className={`rs-features${blocks.length === 3 ? "" : " rs-features-two"}`}>
              {blocks.map((block, index) => (
                <article key={block.title} className="rs-feature">
                  <span className="rs-disc">{NARRATIVE_ICONS[index % 4]}</span>
                  <h3 className="rs-h5">{block.title}</h3>
                  <p>{block.body}</p>
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}
      {founders.length ? (
        <section className="rs-section">
          <div className="rs-shell">
            <RsHead title={c("about.founders.title", "Meet the founders")} />
            <Stagger className="rs-rooms">
              {founders.map((founder: any, index: number) => (
                <article key={index} className="rs-founder">
                  <div className="rs-photo"><RsImage src={imageOf(founder.image)} label={founder.name} /></div>
                  <div>
                    <h3 className="rs-h4">{founder.name}</h3>
                    {founder.role ? <p className="rs-muted">{founder.role}</p> : null}
                    {founder.bio ? <p>{founder.bio}</p> : null}
                    <ul className="rs-list">{highlightLines(founder.highlights).map((line: string) => <li key={line}>{Icon.check(16)} {line}</li>)}</ul>
                  </div>
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}
      {team.length ? (
        <section className="rs-section" style={founders.length ? { paddingTop: 0 } : undefined}>
          <div className="rs-shell">
            <RsHead title={draft?.aboutPageTeamHeading || c("about.team.title", "Our team")} />
            <Stagger className="rs-team">
              {team.map((card: any, index: number) => (
                <article key={index}>
                  <div className="rs-photo"><RsImage src={imageOf(card.image)} label={card.title} /></div>
                  <h3 className="rs-h5">{card.title}</h3>
                  {card.description ? <p>{card.description}</p> : null}
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}
      <RsAmenities inclusions={draft?.inclusions} />
      <RsReviews />
      <RsFaq faqs={draft?.faqs} />
      <RsClosing />
    </>
  );
};

export const RealstoGallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead
            title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")}
            text={items.length ? c("gallery.sub", "The rooms, the shared spaces and the corners guests like best.") : c("gallery.empty", "Photos are on their way.")}
          />
          <div className="rs-gallery">
            {items.map((src, index) => (
              <Reveal key={`${src}-${index}`}>
                <button type="button" className="rs-photo" onClick={() => t.openGalleryViewer(index)} aria-label={`Open photo ${index + 1}`}>
                  <img src={src} alt="" loading={index < 6 ? "eager" : "lazy"} />
                </button>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <RsClosing />
    </>
  );
};

export const RealstoContact: React.FC = () => {
  const { t, draft, primary, navLabel, c, photo } = useTpl();
  const showForm = draft?.contactEnableInquiryForm !== false;
  const image = photo("contact.image", imageOf(t.heroImages[0]) || t.galleryItems[0] || "");
  const phone = t.contactPhone;
  const cards = [
    t.contactEmail && { icon: Icon.mail(20), title: "Email", body: <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> },
    phone && { icon: Icon.phone(20), title: "Phone", body: <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> },
    t.contactAddress && { icon: Icon.pin(20), title: "Location", body: <p>{t.contactAddress}</p> },
  ].filter(Boolean) as { icon: React.ReactNode; title: string; body: React.ReactNode }[];
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead
            title={draft?.contactPageHeading || navLabel("contact", "Get in touch with us")}
            text={draft?.contactPageIntro || c("contact.intro", "Ask about a room, your dates or anything else. We usually reply within a day.")}
          />
          <div className={image ? "rs-contact-top rs-enter" : "rs-enter"}>
            {image ? <div className="rs-photo rs-wide"><img src={image} alt="" /></div> : null}
            {cards.length ? (
              <div className="rs-contact-bar">
                {cards.map((card) => (
                  <div key={card.title}><span className="rs-disc">{card.icon}</span><div><h2 className="rs-h5">{card.title}</h2>{card.body}</div></div>
                ))}
              </div>
            ) : null}
          </div>
          {showForm || draft?.mapUrl ? (
            <Reveal className={showForm && draft?.mapUrl ? "rs-contact-body" : undefined}>
              {showForm ? (
                <div>
                  <h2 className="rs-h4">{c("contact.form.title", "Send us a message")}</h2>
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
              ) : null}
              {draft?.mapUrl ? (
                <div className="rs-panel rs-map">
                  <h2 className="rs-h4">{c("contact.map.title", "Where to find us")}</h2>
                  {t.contactAddress ? <p>{t.contactAddress}</p> : null}
                  <iframe title="Map" src={draft.mapUrl} loading="lazy" />
                </div>
              ) : null}
            </Reveal>
          ) : null}
        </div>
      </section>
      <RsFaq faqs={draft?.faqs} />
      <RsClosing />
    </>
  );
};

export const RealstoPartner: React.FC = () => {
  const { t, c } = useTpl();
  const paragraphs = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  const lines = paragraphs.length
    ? paragraphs
    : [c("partner.intro", "Travel agents, local businesses and community groups: tell us what you do and how we could work together.")];
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead title={t.partnerPageHeading || c("partner.title", "Partner with us")} text={lines[0]} />
          <div className="rs-panel rs-narrow rs-enter">
            <h2 className="rs-h4">{t.partnerFormTitle || c("partner.form.title", "Start a conversation")}</h2>
            {lines.slice(1).map((line, index) => <p key={index}>{line}</p>)}
            <MessageForm
              inquiryType="Partnership"
              submitLabel={c("partner.form.submit", "Send to our team")}
              success={c("partner.form.success", "Thank you. We've received your note and will be in touch soon.")}
            />
          </div>
        </div>
      </section>
      <RsClosing />
    </>
  );
};

export const RealstoCareers: React.FC = () => {
  const { t, draft, c } = useTpl();
  const job = t.careersApplyJob;
  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <button type="button" className="rs-back" onClick={t.closeCareersJob}>{Icon.arrow(18)} {c("careers.back", "Back to careers")}</button>
          <RsPageHead title={applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)} text={applyOnly ? undefined : getCareersJobMeta(job)} />
          <div className={applyOnly ? "rs-narrow" : "rs-detail"}>
            {!applyOnly ? (
              <div className="rs-detail-copy">
                <RoleSection title="About this role" text={job.aboutTheJob} />
                <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
                <RoleSection title="Requirements" text={job.requirements} asList />
                <RoleSection title="Soft skills" text={job.softSkills} asList />
              </div>
            ) : null}
            <aside className="rs-request">
              <h2 className="rs-h4">{c("careers.apply.title", "Apply now")}</h2>
              <ApplyForm centered />
            </aside>
          </div>
        </div>
      </section>
    );
  }

  const intro = String(draft?.careersPageIntro || "").split("\n").filter(Boolean);
  const lines: string[] = intro.length ? intro : t.careersFallbackIntro;
  const hasJobs = t.careersJobs.length > 0;
  return (
    <>
      <section className="rs-section rs-page">
        <div className="rs-shell">
          <RsPageHead title={draft?.careersPageHeading || c("careers.title", "Work with us")} text={lines.join(" ")} />
          {t.careersJobsLoading ? (
            <p role="status" className="rs-center">Loading open roles…</p>
          ) : (
            <>
              {hasJobs ? (
                <div className="rs-jobs">
                  {t.careersDepartmentSections.map((dept: any) => (
                    <Reveal key={dept.department}>
                      <h2 className="rs-h4">{dept.department}</h2>
                      {dept.jobs.map((item: any, index: number) => (
                        <button key={index} type="button" onClick={() => t.openCareersJob(item)}>
                          <span><strong>{getCareersJobTitle(item)}</strong><small>{getCareersJobMeta(item)}</small></span>
                          <span className="rs-dot">{Icon.arrow(17)}</span>
                        </button>
                      ))}
                    </Reveal>
                  ))}
                </div>
              ) : null}
              <Reveal className="rs-panel rs-center">
                <h2 className="rs-h4">
                  {hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")}
                </h2>
                <p>
                  {hasJobs
                    ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to contribute.")
                    : c("careers.empty.copy", "Check back soon, or send us a general application.")}
                </p>
                <button type="button" className="rs-btn" onClick={t.openCareersGeneralApply}>{draft?.careersApplyButtonText || c("careers.general", "General application")}</button>
              </Reveal>
            </>
          )}
        </div>
      </section>
      <RsClosing />
    </>
  );
};
