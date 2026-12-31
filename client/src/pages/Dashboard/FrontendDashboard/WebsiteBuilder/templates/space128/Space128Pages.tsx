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
import { imageOf, photosOf, priceOf, useGroups } from "../santai/SantaiUI";
import { Corner, SqContact, SqFacts, SqFaq, SqHead, SqInclusions, SqLength, SqPanels, SqPhoto, SqReviews, SqTiles, usePrice } from "./Space128UI";
import { lengthUnit, withLength } from "./stayLength";

/** Page title on the left, a short text under a black bar on the right. */
const PageHead: React.FC<{ tag: string; title: string; text?: string; children?: React.ReactNode }> = ({ tag, title, text, children }) => (
  <div className="sq-shell sq-page-head sq-enter">
    <SqHead page tag={tag} title={title}>{text ? <p>{text}</p> : null}</SqHead>
    {children}
  </div>
);

const Others: React.FC<{ services: Service[] }> = ({ services }) => {
  const { t, c } = useTpl();
  if (!services.length || !t.productsPageEnabled) return null;
  return (
    <section className="sq-section">
      <div className="sq-shell">
        <SqHead tag={c("home.services.tag", "Under the same roof")} title={c("home.services.title", "What else we do")} />
        <SqTiles tiles={services.map((service) => ({ key: service.key, src: service.cardImage || service.heroImage, title: service.name, note: service.subText, go: () => t.goToProductPage(service.slug) }))} />
      </div>
    </section>
  );
};

/* ───────────────────────── rooms ───────────────────────── */

/** Each space is one ruled row: photo, facts and price. */
const Rows: React.FC<{ service: Service; items: ServiceItem[] }> = ({ service, items }) => {
  const { goToItem, openLead, c } = useTpl();
  return (
    <div className="sq-rows">
      {items.map((item) => (
        <article key={item.key}>
          <button type="button" className="sq-row-photo" aria-label={`View ${item.title}`} onClick={() => goToItem(service, item)}>
            <SqPhoto src={item.image} label={item.title} />
            {item.badge ? <b>{item.badge}</b> : null}
          </button>
          <div>
            <p className="sq-tag">{item.capacity ? `Up to ${item.capacity} people` : item.category || service.name}</p>
            <h2 className="sq-h3">{item.title}</h2>
            {item.description ? <p>{item.description}</p> : null}
            <ul className="sq-chips">{(item.features.length ? item.features : item.chips).slice(0, 4).map((feature) => <li key={feature}>{feature}</li>)}</ul>
          </div>
          <div>
            <strong className="sq-h3">{priceOf(item) || c("item.onRequest", "Price on request")}</strong>
            {service.leadEnabled ? <button type="button" className="sq-btn" onClick={() => openLead(service, item)}>{c("services.card.button", service.profile.labels.itemCta)}<Corner /></button> : null}
            <button type="button" className="sq-btn sq-btn-line" onClick={() => goToItem(service, item)}>{c("services.card.view", "View details")}</button>
          </div>
        </article>
      ))}
    </div>
  );
};

export const Space128ServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { draft, services, c } = useTpl();
  const { search } = useLocation();
  const groups = useGroups(service);
  const [chosen, setChosen] = useState(() => new URLSearchParams(search).get("cat") || "");
  const group = groups.find((entry) => entry.key === chosen);
  return (
    <>
      <PageHead tag={service.name} title={service.heroHeading} text={service.heroSubHeading}>
        {groups.length ? (
          <div className="sq-tabs" role="group" aria-label="Show">
            {groups.map((entry) => (
              <button key={entry.key} type="button" aria-pressed={entry.key === (group ? chosen : "")} onClick={() => setChosen(entry.key)}>{entry.label}<b>{entry.items.length}</b></button>
            ))}
          </div>
        ) : null}
      </PageHead>
      <div className="sq-shell">
        {service.items.length ? (
          <Rows key={chosen} service={service} items={group?.items || service.items} />
        ) : (
          <div className="sq-panel sq-solo">
            <h2 className="sq-h2">{c("services.empty.title", "Nothing listed yet")}</h2>
            <p>{c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}</p>
          </div>
        )}
      </div>
      <SqInclusions inclusions={service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions} />
      <SqReviews />
      <SqFaq faqs={service.page?.faqs} />
      <Others services={services.filter((entry) => entry.key !== service.key)} />
      <SqContact />
    </>
  );
};

export const Space128ServicesIndex: React.FC = () => {
  const { t, services, c } = useTpl();
  if (services.length === 1) return <Space128ServicePage service={services[0]} />;
  return (
    <>
      <PageHead
        tag={c("services.index.tag", "What we offer")}
        title={services.length ? c("services.index.title", "Our spaces") : c("services.empty.title", "Nothing listed yet")}
        text={services.length ? c("services.index.sub", "Choose one to see what is available, what it costs and how to book it.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")}
      />
      <div className="sq-shell"><SqTiles tiles={services.map((service) => ({ key: service.key, src: service.cardImage || service.heroImage, title: service.name, note: service.subText, go: () => t.goToProductPage(service.slug) }))} /></div>
      <SqContact />
    </>
  );
};

export const Space128ItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, goToService, goToItem, c } = useTpl();
  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [count, setCount] = useState(1);
  const price = usePrice();
  const photos = photosOf(item);
  const unit = lengthUnit(item.priceUnit);
  const { main, note } = price(item, unit, count);
  const at = service.items.findIndex((entry) => entry.key === item.key);
  const related = [...service.items.slice(at + 1), ...service.items.slice(0, at)].slice(0, 2);
  const choose = (next: number) => {
    setCount(next);
    if (unit) t.setLeadExtras((prev: any) => ({ ...prev, notes: withLength(prev?.notes, next, unit) }));
  };
  return (
    <>
      <div className="sq-shell sq-item-photo sq-enter">
        <button type="button" disabled={!photos.length} aria-label={c("item.gallery", "Show photos full screen")} onClick={() => setViewer(active)}>
          <SqPhoto src={photos[active] || ""} label={item.title} eager />
        </button>
        {photos.length > 1 ? (
          <div className="sq-dots" role="group" aria-label="Choose a photo">
            {photos.map((_, index) => <button key={index} type="button" aria-label={`Photo ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)}>{index + 1}</button>)}
          </div>
        ) : null}
      </div>
      <div className="sq-shell sq-item">
        <div>
          <button type="button" className="sq-back" onClick={() => goToService(service)}>{Icon.arrow(18)} {service.name}</button>
          <h1 className="sq-h1">{item.title}</h1>
          <p className="sq-item-text">{item.description || service.subText}</p>
          {item.features.length ? (
            <section>
              <h2 className="sq-h3">{c("item.features", "In this space")}</h2>
              <ul className="sq-chips">{item.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            </section>
          ) : null}
          <section>
            <h2 className="sq-h3">{c("services.policy.title", "Good to know")}</h2>
            <SqFacts service={service} item={item} />
          </section>
        </div>
        <section id="sq-form" className="sq-form">
          <p className="sq-tag">{c("item.price.tag", "Your price")}</p>
          <strong className="sq-h1 sq-tick" key={main}>{main}</strong>
          {note ? <small>{note}</small> : null}
          {unit ? <SqLength unit={unit} value={count} onChange={choose} /> : null}
          <h2 className="sq-h3">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
          <p>{c("item.form.text", "Send us the details and we will confirm by phone or email. Nothing is charged on this page.")}</p>
          {service.leadEnabled ? <LeadFormPanel service={service} item={item} /> : <button type="button" className="sq-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}<Corner /></button>}
        </section>
      </div>
      <PhotoViewer images={photos} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      <SqFaq faqs={service.page?.faqs} />
      {related.length ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("item.related.tag", "Not quite right?")} title={c("item.related.title", "Try one of these")} />
            <SqTiles tiles={related.map((entry) => ({ key: entry.key, src: entry.image, title: entry.title, badge: entry.badge, note: [entry.capacity ? `Up to ${entry.capacity} people` : "", priceOf(entry)].filter(Boolean).join(" · "), go: () => goToItem(service, entry) }))} />
          </div>
        </section>
      ) : null}
    </>
  );
};

/* ───────────────────────── other pages ───────────────────────── */

export const Space128About: React.FC = () => {
  const { t, draft, navLabel, c, photo } = useTpl();
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const wide = photo("about.image", pagePhotos[0] || t.galleryItems[0] || imageOf(t.heroImages[0]) || "");
  const second = pagePhotos[1] || t.galleryItems[1] || "";
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];
  return (
    <>
      <PageHead tag={navLabel("about", c("about.tag", "About us"))} title={draft?.aboutTitle || c("about.title", "The people and the place")} text={intro} />
      {wide ? <div className="sq-shell"><SqPhoto className="sq-wide" src={wide} eager /></div> : null}
      {rest.length ? (
        <section className="sq-section">
          <div className="sq-shell sq-split">
            {second ? <SqPhoto src={second} /> : null}
            <div>{rest.map((line, index) => <p key={index}>{line}</p>)}</div>
          </div>
        </section>
      ) : null}
      {blocks.length ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("about.values.tag", "Our way of working")} title={c("about.values.title", "What we care about")} />
            <SqPanels items={blocks.map((block) => ({ title: block.title, text: block.body }))} />
          </div>
        </section>
      ) : null}
      {founders.length ? (
        <section className="sq-section sq-black">
          <div className="sq-shell">
            <SqHead tag={c("about.founders.tag", "Where it began")} title={c("about.founders.title", "The founders")} />
            {founders.map((founder: any, index: number) => (
              <div className="sq-split" key={index}>
                <SqPhoto src={imageOf(founder.image)} label={founder.name} />
                <div>
                  <h3 className="sq-h2">{founder.name}</h3>
                  {founder.role ? <p className="sq-tag">{founder.role}</p> : null}
                  {founder.bio ? <p>{founder.bio}</p> : null}
                  <ul className="sq-list">{highlightLines(founder.highlights).map((line: string) => <li key={line}>{line}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {team.length ? (
        <section className="sq-section">
          <div className="sq-shell">
            <SqHead tag={c("about.team.tag", "Who you will meet")} title={draft?.aboutPageTeamHeading || c("about.team.title", "Our team")} />
            <div className="sq-team">
              {team.map((card: any, index: number) => (
                <figure key={index}>
                  <SqPhoto src={imageOf(card.image)} label={card.title} />
                  <figcaption><strong>{card.title}</strong>{card.description ? <small>{card.description}</small> : null}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <SqInclusions inclusions={draft?.inclusions} />
      <SqReviews />
      <SqFaq faqs={draft?.faqs} />
      <SqContact />
    </>
  );
};

export const Space128Gallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <PageHead
        tag={c("home.gallery.tag", "Pictures")}
        title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")}
        text={items.length ? c("gallery.sub", "Press any photo to see it full screen.") : c("gallery.empty", "Photos are on their way.")}
      />
      {items.length ? (
        <div className="sq-shell sq-grid sq-grid-page">
          {items.map((src, index) => <button key={src + index} type="button" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}><SqPhoto src={src} eager={index < 6} /></button>)}
        </div>
      ) : null}
      <SqContact />
    </>
  );
};

/** Title and photo on the left, the form on a sand block on the right. */
const FormPage: React.FC<{ tag: string; title: string; lines: string[]; heading: string; image: string; children: React.ReactNode }> = ({ tag, title, lines, heading, image, children }) => (
  <div className="sq-shell sq-form-page sq-enter">
    <div>
      <p className="sq-tag">{tag}</p>
      <h1 className="sq-h1">{title}</h1>
      {lines.map((line, index) => <p key={index}>{line}</p>)}
      {image ? <SqPhoto src={image} eager /> : null}
    </div>
    {children ? <section id="sq-form" className="sq-form"><h2 className="sq-h3">{heading}</h2>{children}</section> : null}
  </div>
);

export const Space128Contact: React.FC = () => {
  const { t, draft, primary, navLabel, photo, c } = useTpl();
  return (
    <>
      <FormPage
        tag={navLabel("contact", "Contact")}
        title={draft?.contactPageHeading || c("contact.title", "Let's set a time")}
        lines={[draft?.contactPageIntro || c("contact.intro", "Tell us what you are planning. We answer within one working day, and usually much sooner.")]}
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
      <SqContact hideButtons />
      <SqFaq faqs={draft?.faqs} />
    </>
  );
};

export const Space128Partner: React.FC = () => {
  const { t, navLabel, photo, c } = useTpl();
  const lines = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  return (
    <>
      <FormPage
        tag={navLabel("partner", "Partner")}
        title={t.partnerPageHeading || c("partner.title", "Build something with us")}
        lines={lines.length ? lines : [c("partner.intro", "Event teams, caterers and local companies: tell us what you do and where we could fit in.")]}
        heading={t.partnerFormTitle || c("partner.form.title", "Start a conversation")}
        image={photo("partner.image", t.galleryItems[4] || imageOf(t.heroImages[0]))}
      >
        <MessageForm
          inquiryType="Partnership"
          submitLabel={c("partner.form.submit", "Send to our team")}
          success={c("partner.form.success", "Thank you. We have your note and will be in touch soon.")}
        />
      </FormPage>
      <SqContact hideButtons />
    </>
  );
};

export const Space128Careers: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const job = t.careersApplyJob;
  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="sq-shell sq-job sq-enter">
        <button type="button" className="sq-back" onClick={t.closeCareersJob}>{Icon.arrow(18)} {c("careers.back", "Back to careers")}</button>
        <h1 className="sq-h1">{applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)}</h1>
        {applyOnly ? null : (
          <>
            <p className="sq-tag">{getCareersJobMeta(job)}</p>
            <RoleSection title="About this role" text={job.aboutTheJob} />
            <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
            <RoleSection title="Requirements" text={job.requirements} asList />
            <RoleSection title="Soft skills" text={job.softSkills} asList />
          </>
        )}
        <div id="sq-form" className="sq-form">
          <h2 className="sq-h3">{c("careers.apply.title", "Apply now")}</h2>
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
      <PageHead tag={navLabel("careers", "Careers")} title={draft?.careersPageHeading || c("careers.title", "Come and work here")} text={lines.join(" ")} />
      {t.careersJobsLoading ? <p role="status" className="sq-shell">Loading open roles…</p> : null}
      {hasJobs ? (
        <div className="sq-shell sq-jobs">
          {t.careersDepartmentSections.map((dept: any) => (
            <section key={dept.department}>
              <h2 className="sq-tag">{dept.department}</h2>
              {dept.jobs.map((item: any, index: number) => (
                <button key={index} type="button" onClick={() => t.openCareersJob(item)}>
                  <span><strong className="sq-h3">{getCareersJobTitle(item)}</strong><small>{getCareersJobMeta(item)}</small></span>
                  <Corner size={30} />
                </button>
              ))}
            </section>
          ))}
        </div>
      ) : null}
      {t.careersJobsLoading ? null : (
        <div className="sq-shell sq-careers-end">
          <div className="sq-panel sq-solo">
            <h2 className="sq-h2">{hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")}</h2>
            <p>
              {hasJobs
                ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to help.")
                : c("careers.empty.copy", "Check back soon, or send us a general application.")}
            </p>
            <button type="button" className="sq-btn" onClick={t.openCareersGeneralApply}>{draft?.careersApplyButtonText || c("careers.general", "General application")}<Corner /></button>
          </div>
        </div>
      )}
    </>
  );
};
