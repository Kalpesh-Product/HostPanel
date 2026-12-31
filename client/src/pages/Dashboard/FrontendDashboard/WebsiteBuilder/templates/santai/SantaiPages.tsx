import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { highlightLines } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { getCareersJobMeta, getCareersJobTitle } from "../useWebsiteTemplateData";
import { LeadFormPanel } from "../shared/TplLead";
import { PhotoViewer } from "../shared/TplParts";
import { ApplyForm, MessageForm, RoleSection } from "../shared/TplForms";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { Focus, imageOf, photosOf, priceOf, Slash, SnBenefits, SnCards, SnContact, SnFacts, SnFaq, SnHead, SnImage, SnPills, SnReviews, SnServices, SnStack, SnThumbs, useGroups } from "./SantaiUI";

/* ───────────────────────── rooms ───────────────────────── */

export const SantaiServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { t, draft, services, c } = useTpl();
  const { search } = useLocation();
  const groups = useGroups(service);
  const [chosen, setChosen] = useState(() => new URLSearchParams(search).get("cat") || "");
  const group = groups.find((entry) => entry.key === chosen);
  const others = services.filter((entry) => entry.key !== service.key);
  return (
    <>
      <SnHead title={service.heroHeading} text={service.heroSubHeading}>
        {groups.length ? <SnPills label="Show" options={groups} value={group ? chosen : ""} onChange={setChosen} /> : null}
      </SnHead>
      <div className="sn-shell">
        {service.items.length ? (
          <SnCards key={chosen} service={service} items={group?.items || service.items} />
        ) : (
          <div className="sn-note">
            <h2 className="sn-h2">{c("services.empty.title", "Nothing listed yet")}</h2>
            <p>{c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}</p>
          </div>
        )}
      </div>
      <SnBenefits inclusions={service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions} />
      <SnReviews />
      <SnFaq faqs={service.page?.faqs} />
      {others.length && t.productsPageEnabled ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{c("home.services.title", "Our other spaces")}</h2></Focus>
            <SnServices services={others} />
          </div>
        </section>
      ) : null}
      <SnContact />
    </>
  );
};

export const SantaiServicesIndex: React.FC = () => {
  const { services, c } = useTpl();
  if (services.length === 1) return <SantaiServicePage service={services[0]} />;
  return (
    <>
      <SnHead
        title={services.length ? c("services.index.title", "Our spaces") : c("services.empty.title", "Nothing listed yet")}
        text={services.length ? c("services.index.sub", "Choose a space to see what is available and send a request.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}
      />
      <div className="sn-shell"><SnServices services={services} /></div>
      <SnContact />
    </>
  );
};

/** Photos hold still on the left while the details and the booking form scroll on the right. */
export const SantaiItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, goToService, c } = useTpl();
  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const photos = photosOf(item);
  const images = photos.map((src, index) => ({ src, label: `Photo ${index + 1} of ${item.title}` }));
  const related = service.items.filter((entry) => entry.key !== item.key).slice(0, 2);
  return (
    <>
      <div className="sn-shell sn-item sn-enter">
        <div className="sn-item-photos">
          <button type="button" className="sn-item-main" disabled={!photos.length} aria-label={c("item.gallery", "Show photos full screen")} onClick={() => setViewer(active)}>
            <SnStack active={active} images={images.length ? images : [{ src: "", label: item.title }]} />
          </button>
          <SnThumbs active={active} onChange={setActive} images={images} />
        </div>
        <div>
          <button type="button" className="sn-btn sn-btn-line sn-back" onClick={() => goToService(service)}>{Icon.arrow(18)} {service.name}</button>
          <h1 className="sn-h1">{item.title}</h1>
          <Slash>{[item.capacity ? `Up to ${item.capacity} people` : item.category || service.name, priceOf(item) || c("item.onRequest", "Price on request")].join(" · ")}</Slash>
          <p className="sn-item-text">{item.description || service.subText}</p>
          {item.features.length ? <ul className="sn-tags" aria-label={c("item.features", "Features")}>{item.features.map((feature) => <li key={feature}>{feature}</li>)}</ul> : null}
          <section id="sn-form" className="sn-form">
            <h2 className="sn-h3">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
            <p>{c("item.form.text", "Send us the details and we will confirm by phone or email. Nothing is charged on this page.")}</p>
            {service.leadEnabled ? <LeadFormPanel service={service} item={item} /> : <button type="button" className="sn-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>}
          </section>
          <section>
            <h2 className="sn-h3">{c("services.policy.title", "Good to know")}</h2>
            <SnFacts service={service} item={item} />
          </section>
        </div>
      </div>
      <PhotoViewer images={photos} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      <SnFaq faqs={service.page?.faqs} />
      {related.length ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{c("item.related.title", "You might also like")}</h2></Focus>
            <SnCards service={service} items={related} />
          </div>
        </section>
      ) : null}
    </>
  );
};

/* ───────────────────────── other pages ───────────────────────── */

export const SantaiAbout: React.FC = () => {
  const { t, draft, navLabel, c, photo } = useTpl();
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const wide = photo("about.image", pagePhotos[0] || t.galleryItems[0] || imageOf(t.heroImages[0]) || "");
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];
  return (
    <>
      <SnHead title={draft?.aboutTitle || navLabel("about", c("about.title", "About us"))} text={intro} />
      {wide ? <div className="sn-shell sn-enter"><div className="sn-photo sn-wide"><img src={wide} alt="" /></div></div> : null}
      {rest.length ? <section className="sn-section"><div className="sn-shell sn-story"><Focus>{rest.map((line, index) => <p key={index}>{line}</p>)}</Focus></div></section> : null}
      {blocks.length ? (
        <section className="sn-section sn-tint">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{c("about.values.title", "How we do things")}</h2></Focus>
            <div className="sn-values">
              {blocks.map((block, index) => <Focus key={index} delay={index * 0.08}><h3 className="sn-h3">{block.title}</h3><p>{block.body}</p></Focus>)}
            </div>
          </div>
        </section>
      ) : null}
      {founders.length ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{c("about.founders.title", "Who started it")}</h2></Focus>
            <div className="sn-founders">
              {founders.map((founder: any, index: number) => (
                <Focus key={index}>
                  <div className="sn-photo"><SnImage src={imageOf(founder.image)} label={founder.name} /></div>
                  <div>
                    <h3 className="sn-h3">{founder.name}</h3>
                    {founder.role ? <p className="sn-muted">{founder.role}</p> : null}
                    {founder.bio ? <p>{founder.bio}</p> : null}
                    <ul className="sn-list">{highlightLines(founder.highlights).map((line: string) => <li key={line}>{line}</li>)}</ul>
                  </div>
                </Focus>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      {team.length ? (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus><h2 className="sn-h2 sn-caps">{draft?.aboutPageTeamHeading || c("about.team.title", "Our team")}</h2></Focus>
            <div className="sn-team">
              {team.map((card: any, index: number) => (
                <Focus key={index} delay={(index % 3) * 0.08}>
                  <div className="sn-photo"><SnImage src={imageOf(card.image)} label={card.title} /></div>
                  <h3 className="sn-h3">{card.title}</h3>
                  {card.description ? <p>{card.description}</p> : null}
                </Focus>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <SnBenefits inclusions={draft?.inclusions} />
      <SnReviews />
      <SnFaq faqs={draft?.faqs} />
      <SnContact />
    </>
  );
};

export const SantaiGallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <SnHead
        title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")}
        text={items.length ? c("gallery.sub", "The rooms, the corners and the light at different times of day.") : c("gallery.empty", "Photos are on their way.")}
      />
      {items.length ? (
        <div className="sn-shell sn-gallery">
          {items.map((src, index) => (
            <Focus key={`${src}-${index}`}>
              <button type="button" className="sn-photo" onClick={() => t.openGalleryViewer(index)} aria-label={`Open photo ${index + 1}`}><img src={src} alt="" loading={index < 6 ? "eager" : "lazy"} /></button>
            </Focus>
          ))}
        </div>
      ) : null}
      <SnContact />
    </>
  );
};

/** Form on the left, a tall photo that holds still on the right. */
const FormPage: React.FC<{ title: string; lines: string[]; heading: string; image: string; children: React.ReactNode }> = ({ title, lines, heading, image, children }) => (
  <div className="sn-shell sn-form-page sn-enter">
    <div>
      <h1 className="sn-h1">{title}</h1>
      {lines.map((line, index) => <p key={index}>{line}</p>)}
      {children ? <section id="sn-form"><h2 className="sn-h3">{heading}</h2>{children}</section> : null}
    </div>
    {image ? <div className="sn-photo"><img src={image} alt="" /></div> : null}
  </div>
);

export const SantaiContact: React.FC = () => {
  const { t, draft, primary, navLabel, photo, c } = useTpl();
  return (
    <>
      <FormPage
        title={draft?.contactPageHeading || navLabel("contact", "Let's talk")}
        lines={[draft?.contactPageIntro || c("contact.intro", "Tell us what you are planning and we will get back to you within a working day.")]}
        heading={c("contact.form.title", "Send us the details")}
        image={photo("contact.image", t.galleryItems[1] || imageOf(t.heroImages[0]))}
      >
        {draft?.contactEnableInquiryForm === false ? null : primary?.leadEnabled ? (
          <LeadFormPanel service={primary} />
        ) : (
          <MessageForm
            inquiryType="General Enquiry"
            submitLabel={c("contact.form.submit", "Send message")}
            success={draft?.contactInquirySuccessMessage || "Thank you. Your inquiry has been submitted successfully."}
          />
        )}
      </FormPage>
      <SnContact hideButtons />
      <SnFaq faqs={draft?.faqs} />
    </>
  );
};

export const SantaiPartner: React.FC = () => {
  const { t, photo, c } = useTpl();
  const lines = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  return (
    <>
      <FormPage
        title={t.partnerPageHeading || c("partner.title", "Work alongside us")}
        lines={lines.length ? lines : [c("partner.intro", "Caterers, facilitators and neighbours: tell us what you do and how we could help each other.")]}
        heading={t.partnerFormTitle || c("partner.form.title", "Start a conversation")}
        image={photo("partner.image", t.galleryItems[3] || imageOf(t.heroImages[0]))}
      >
        <MessageForm
          inquiryType="Partnership"
          submitLabel={c("partner.form.submit", "Send to our team")}
          success={c("partner.form.success", "Thank you. We have your note and will be in touch soon.")}
        />
      </FormPage>
      <SnContact hideButtons />
    </>
  );
};

export const SantaiCareers: React.FC = () => {
  const { t, draft, c } = useTpl();
  const job = t.careersApplyJob;
  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="sn-shell sn-job sn-enter">
        <button type="button" className="sn-btn sn-btn-line sn-back" onClick={t.closeCareersJob}>{Icon.arrow(18)} {c("careers.back", "Back to careers")}</button>
        <h1 className="sn-h1">{applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)}</h1>
        {applyOnly ? null : (
          <>
            <Slash>{getCareersJobMeta(job)}</Slash>
            <RoleSection title="About this role" text={job.aboutTheJob} />
            <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
            <RoleSection title="Requirements" text={job.requirements} asList />
            <RoleSection title="Soft skills" text={job.softSkills} asList />
          </>
        )}
        <div id="sn-form" className="sn-form">
          <h2 className="sn-h3">{c("careers.apply.title", "Apply now")}</h2>
          <ApplyForm centered />
        </div>
      </section>
    );
  }

  const intro = String(draft?.careersPageIntro || "").split("\n").filter(Boolean);
  const lines: string[] = intro.length ? intro : t.careersFallbackIntro;
  const hasJobs = t.careersJobs.length > 0;
  return (
    <>
      <SnHead title={draft?.careersPageHeading || c("careers.title", "Work with us")} text={lines.join(" ")} />
      {t.careersJobsLoading ? <p role="status" className="sn-shell sn-center">Loading open roles…</p> : null}
      {hasJobs ? (
        <div className="sn-shell sn-jobs sn-enter">
          {t.careersDepartmentSections.map((dept: any) => (
            <section key={dept.department}>
              <h2 className="sn-h3">{dept.department}</h2>
              <div>
                {dept.jobs.map((item: any, index: number) => (
                  <button key={index} type="button" onClick={() => t.openCareersJob(item)}>
                    <span><strong className="sn-h3">{getCareersJobTitle(item)}</strong><small>{getCareersJobMeta(item)}</small></span>
                    <i className="sn-round" aria-hidden="true">{Icon.arrow(20)}</i>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
      {t.careersJobsLoading ? null : (
        <section className="sn-section">
          <div className="sn-shell">
            <Focus className="sn-glow sn-note">
              <h2 className="sn-h2">{hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")}</h2>
              <p>
                {hasJobs
                  ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to help.")
                  : c("careers.empty.copy", "Check back soon, or send us a general application.")}
              </p>
              <button type="button" className="sn-btn" onClick={t.openCareersGeneralApply}>{draft?.careersApplyButtonText || c("careers.general", "General application")}</button>
            </Focus>
          </div>
        </section>
      )}
    </>
  );
};
