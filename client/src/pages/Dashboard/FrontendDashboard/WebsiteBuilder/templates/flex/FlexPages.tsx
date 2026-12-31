import React from "react";
import { Reveal, Stagger } from "../motion";
import { highlightLines } from "../templateKit";
import { getCareersJobMeta, getCareersJobTitle } from "../useWebsiteTemplateData";
import { LeadFormPanel } from "../shared/TplLead";
import { ApplyForm, MessageForm, RoleSection } from "../shared/TplForms";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { FxBand, FxBenefits, FxFaq, FxImage, FxLocation, FxPageHead, FxQuotes, imageOf } from "./FlexUI";

export const FlexAbout: React.FC = () => {
  const { t, draft, navLabel, c, photo } = useTpl();
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const photos: string[] = [...new Set<string>([...pagePhotos, ...t.galleryItems])];
  const wide = photo("about.image", photos[0] || imageOf(t.heroImages[0]) || "");
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];
  return (
    <>
      <FxPageHead title={draft?.aboutTitle || navLabel("about", c("about.title", "About us"))} text={intro} />
      {wide ? <div className="fx-shell fx-enter"><div className="fx-photo fx-wide"><img src={wide} alt="" /></div></div> : null}
      {rest.length ? (
        <section className="fx-section">
          <div className="fx-shell fx-split">
            <Reveal><h2 className="fx-h2">{c("about.lead.title", "How we look after your meeting")}</h2></Reveal>
            <Reveal>{rest.map((line, index) => <p key={index}>{line}</p>)}</Reveal>
          </div>
        </section>
      ) : null}
      {blocks.length ? <FxBand title={c("about.values.title", "What we stand for")} cards={blocks.map((block, index) => ({ title: block.title, text: block.body, image: photos[index + 1] }))} /> : null}
      {founders.length ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{c("about.founders.title", "Meet the founders")}</h2></Reveal>
            <Stagger className="fx-founders">
              {founders.map((founder: any, index: number) => (
                <article key={index}>
                  <div className="fx-photo"><FxImage src={imageOf(founder.image)} label={founder.name} /></div>
                  <div>
                    <h3 className="fx-h3">{founder.name}</h3>
                    {founder.role ? <p className="fx-muted">{founder.role}</p> : null}
                    {founder.bio ? <p>{founder.bio}</p> : null}
                    <ul className="fx-list">{highlightLines(founder.highlights).map((line: string) => <li key={line}>{line}</li>)}</ul>
                  </div>
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}
      {team.length ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{draft?.aboutPageTeamHeading || c("about.team.title", "Our team")}</h2></Reveal>
            <Stagger className="fx-grid fx-team">
              {team.map((card: any, index: number) => (
                <article key={index} className="fx-room">
                  <div className="fx-photo"><FxImage src={imageOf(card.image)} label={card.title} /></div>
                  <h3 className="fx-h3">{card.title}</h3>
                  {card.description ? <p>{card.description}</p> : null}
                </article>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}
      <FxBenefits inclusions={draft?.inclusions} title={c("amenities.title", "Included with every booking")} />
      <FxQuotes />
      <FxFaq faqs={draft?.faqs} />
      <FxLocation />
    </>
  );
};

export const FlexGallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <FxPageHead
        title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")}
        text={items.length ? c("gallery.sub", "The rooms, the lounge and the corners people like to sit in between meetings.") : c("gallery.empty", "Photos are on their way.")}
      />
      {items.length ? (
        <div className="fx-shell fx-gallery">
          {items.map((src, index) => (
            <Reveal key={`${src}-${index}`}>
              <button type="button" className="fx-photo" onClick={() => t.openGalleryViewer(index)} aria-label={`Open photo ${index + 1}`}>
                <img src={src} alt="" loading={index < 6 ? "eager" : "lazy"} />
              </button>
            </Reveal>
          ))}
        </div>
      ) : null}
      <FxLocation />
    </>
  );
};

export const FlexContact: React.FC = () => {
  const { draft, primary, navLabel, c } = useTpl();
  return (
    <>
      <FxPageHead
        title={draft?.contactPageHeading || navLabel("contact", "Make an enquiry")}
        text={draft?.contactPageIntro || c("contact.intro", "Tell us what you are planning and we will get in touch, usually within a working day.")}
      />
      {draft?.contactEnableInquiryForm !== false ? (
        <section className="fx-shell fx-form fx-enter">
          <h2 className="fx-h3">{c("contact.form.title", "Send us the details")}</h2>
          {primary?.leadEnabled ? (
            <LeadFormPanel service={primary} />
          ) : (
            <MessageForm
              inquiryType="General Enquiry"
              submitLabel={c("contact.form.submit", "Send message")}
              success={draft?.contactInquirySuccessMessage || "Thank you. Your inquiry has been submitted successfully."}
            />
          )}
        </section>
      ) : null}
      <FxLocation hideButtons />
      <FxFaq faqs={draft?.faqs} />
    </>
  );
};

export const FlexPartner: React.FC = () => {
  const { t, c } = useTpl();
  const paragraphs = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  const lines = paragraphs.length ? paragraphs : [c("partner.intro", "Event planners, caterers and local companies: tell us what you do and how we could work together.")];
  return (
    <>
      <FxPageHead title={t.partnerPageHeading || c("partner.title", "Partner with us")} text={lines[0]} />
      <section className="fx-shell fx-form fx-enter">
        <h2 className="fx-h3">{t.partnerFormTitle || c("partner.form.title", "Start a conversation")}</h2>
        {lines.slice(1).map((line, index) => <p key={index}>{line}</p>)}
        <MessageForm
          inquiryType="Partnership"
          submitLabel={c("partner.form.submit", "Send to our team")}
          success={c("partner.form.success", "Thank you. We have your note and will be in touch soon.")}
        />
      </section>
      <FxLocation />
    </>
  );
};

export const FlexCareers: React.FC = () => {
  const { t, draft, c } = useTpl();
  const job = t.careersApplyJob;
  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="fx-item fx-shell fx-enter">
        <button type="button" className="fx-link" onClick={t.closeCareersJob}>{Icon.chevron(18)} {c("careers.back", "Back to careers")}</button>
        <h1 className="fx-h1">{applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)}</h1>
        {applyOnly ? null : <p className="fx-muted">{getCareersJobMeta(job)}</p>}
        <div className={applyOnly ? "fx-form" : "fx-split fx-job"}>
          {applyOnly ? null : (
            <div>
              <RoleSection title="About this role" text={job.aboutTheJob} />
              <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
              <RoleSection title="Requirements" text={job.requirements} asList />
              <RoleSection title="Soft skills" text={job.softSkills} asList />
            </div>
          )}
          <aside>
            <h2 className="fx-h3">{c("careers.apply.title", "Apply now")}</h2>
            <ApplyForm centered />
          </aside>
        </div>
      </section>
    );
  }

  const intro = String(draft?.careersPageIntro || "").split("\n").filter(Boolean);
  const lines: string[] = intro.length ? intro : t.careersFallbackIntro;
  const hasJobs = t.careersJobs.length > 0;
  return (
    <>
      <FxPageHead title={draft?.careersPageHeading || c("careers.title", "Work with us")} text={lines.join(" ")} />
      {t.careersJobsLoading ? <p role="status" className="fx-shell">Loading open roles…</p> : null}
      {hasJobs ? (
        <div className="fx-shell fx-jobs fx-enter">
          {t.careersDepartmentSections.map((dept: any) => (
            <div key={dept.department}>
              <h2 className="fx-h2">{dept.department}</h2>
              {dept.jobs.map((item: any, index: number) => (
                <button key={index} type="button" onClick={() => t.openCareersJob(item)}>
                  <span><strong className="fx-h4">{getCareersJobTitle(item)}</strong><small>{getCareersJobMeta(item)}</small></span>
                  {Icon.arrow(20)}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      {t.careersJobsLoading ? null : (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal className="fx-terra fx-callout">
              <h2 className="fx-h2">{hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")}</h2>
              <p>
                {hasJobs
                  ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to help.")
                  : c("careers.empty.copy", "Check back soon, or send us a general application.")}
              </p>
              <button type="button" className="fx-btn fx-btn-white" onClick={t.openCareersGeneralApply}>{draft?.careersApplyButtonText || c("careers.general", "General application")}</button>
            </Reveal>
          </div>
        </section>
      )}
    </>
  );
};
