import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { CountUp } from "../motion";
import { highlightLines } from "../templateKit";
import type { Service, ServiceItem } from "../serviceAdapter";
import { getCareersJobMeta, getCareersJobTitle } from "../useWebsiteTemplateData";
import { LeadFormPanel } from "../shared/TplLead";
import { PhotoViewer } from "../shared/TplParts";
import { ApplyForm, MessageForm, RoleSection } from "../shared/TplForms";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { imageOf, photosOf, priceOf, tel } from "../santai/SantaiUI";
import { Glyph, HkCard, HkDetails, HkFacts, HkFaq, HkFinder, HkHead, HkImage, HkInclusions, HkPanel, HkReviews, HkServices, HkVisit } from "./HouseMarketUI";
import { ANY_ROOM, choicesFor, findRooms, readChoice } from "./roomFinder";

/* ───────────────────────── rooms ───────────────────────── */

export const HouseMarketServicePage: React.FC<{ service: Service }> = ({ service }) => {
  const { t, draft, services, c } = useTpl();
  const { search } = useLocation();
  const [choice, setChoice] = useState(() => readChoice(service.items, search));
  const found = findRooms(service.items, choice);
  const filtered = JSON.stringify(choice) !== JSON.stringify(ANY_ROOM);
  const { types, needs, prices } = choicesFor(service.items);
  return (
    <>
      <section className="hk-hero hk-hero-page">
        <div className="hk-stack"><div data-on="true"><HkImage src={service.heroImage || service.cardImage || imageOf(t.heroImages[0])} label={service.name} eager /></div></div>
        <div className="hk-shell">
          <div className="hk-between"><h1 className="hk-h1">{service.heroHeading}</h1>{service.heroSubHeading ? <p>{service.heroSubHeading}</p> : null}</div>
          {/* Two or three rooms with nothing to tell them apart need no search bar. */}
          {service.items.length > 2 || types.length || needs.length || prices.length ? (
            <HkFinder service={service} value={choice} onChange={setChoice} onSubmit={() => document.getElementById("hk-results")?.scrollIntoView({ behavior: "smooth" })} />
          ) : null}
        </div>
      </section>
      <section className="hk-section" id="hk-results">
        <div className="hk-shell">
          {filtered && service.items.length ? (
            <div className="hk-found" role="status">
              <span>{`Showing ${found.length} of ${service.items.length}`}</span>
              <button type="button" className="hk-link" onClick={() => setChoice(ANY_ROOM)}>{c("finder.clear", "Clear search")}</button>
            </div>
          ) : null}
          {found.length ? (
            <div className="hk-cards">{found.map((item) => <HkCard key={item.key} service={service} item={item} />)}</div>
          ) : (
            <HkHead center title={service.items.length ? c("finder.empty", "No matches") : c("services.empty.title", "Nothing listed yet")} text={service.items.length ? c("finder.none", "Nothing matches that. Try fewer words.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")} />
          )}
        </div>
      </section>
      <HkInclusions inclusions={service.page?.inclusions?.length ? service.page.inclusions : draft?.inclusions} />
      <HkReviews />
      <HkFaq faqs={service.page?.faqs} />
      <HkServices services={services.filter((entry) => entry.key !== service.key)} />
    </>
  );
};

export const HouseMarketServicesIndex: React.FC = () => {
  const { services, c } = useTpl();
  if (services.length === 1) return <HouseMarketServicePage service={services[0]} />;
  return (
    <>
      <div className="hk-shell hk-page-head">
        <HkHead page title={services.length ? c("services.index.title", "Everything we offer") : c("services.empty.title", "Nothing listed yet")} text={services.length ? c("services.index.sub", "Choose one to see what is available, what it costs and how to book it.") : c("services.empty.copy", "Check back soon, or send us a message and we will help you directly.")} />
      </div>
      <HkServices services={services} />
      <HkVisit />
    </>
  );
};

export const HouseMarketItemDetail: React.FC<{ service: Service; item: ServiceItem }> = ({ service, item }) => {
  const { t, goToService, c } = useTpl();
  const [viewer, setViewer] = useState<number | null>(null);
  const photos = photosOf(item);
  const at = service.items.findIndex((entry) => entry.key === item.key);
  const related = [...service.items.slice(at + 1), ...service.items.slice(0, at)].slice(0, 2);
  return (
    <>
      <div className="hk-shell hk-item">
        <div>
          <button type="button" className="hk-link hk-back" onClick={() => goToService(service)}>{Icon.arrow(16)}{service.name}</button>
          <h1 className="hk-h1">{item.title}</h1>
          <p className="hk-price">{priceOf(item) || c("item.onRequest", "Price on request")}</p>
          <p>{item.description || service.subText}</p>
          {item.features.length ? (
            <section>
              <h2 className="hk-h3">{c("item.features", "What you get")}</h2>
              <ul className="hk-chips">{item.features.map((feature) => <li key={feature}>{Icon.check(18)}<span>{feature}</span></li>)}</ul>
            </section>
          ) : null}
          <section>
            <h2 className="hk-h3">{c("services.policy.title", "Good to know")}</h2>
            <HkDetails service={service} item={item} />
          </section>
        </div>
        <div>
          <div className="hk-item-photos" data-count={Math.min(photos.length, 3)}>
            {photos.length ? photos.slice(0, 3).map((src, index) => (
              <button key={src} type="button" aria-label={`${c("item.gallery", "Show photo full screen")} ${index + 1}`} onClick={() => setViewer(index)}>
                <HkImage src={src} label={item.title} eager />
                {index ? null : <HkFacts item={item} />}
              </button>
            )) : <div><HkImage src="" label={item.title} /></div>}
          </div>
          <section id="hk-form" className="hk-form">
            <h2 className="hk-h3">{c("item.form.title", service.profile.labels.leadTitle)}</h2>
            <p>{c("item.form.text", "Send us the details and we will confirm by phone or email. Nothing is charged on this page.")}</p>
            {service.leadEnabled ? <LeadFormPanel service={service} item={item} /> : <button type="button" className="hk-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button>}
          </section>
        </div>
      </div>
      <PhotoViewer images={photos} index={viewer} onClose={() => setViewer(null)} onChange={setViewer} />
      {related.length ? (
        <section className="hk-section hk-soft">
          <div className="hk-shell">
            <div className="hk-between">
              <HkHead title={c("item.related.title", "You might also like")} />
              <button type="button" className="hk-btn" onClick={() => goToService(service)}>{c("home.range.button", "See them all")}</button>
            </div>
            <div className="hk-cards">{related.map((entry) => <HkCard key={entry.key} service={service} item={entry} />)}</div>
          </div>
        </section>
      ) : null}
      <HkFaq faqs={service.page?.faqs} />
    </>
  );
};

/* ───────────────────────── other pages ───────────────────────── */

const VALUE_ICONS = [Glyph.home, Glyph.sparkle, Glyph.people, Glyph.key, Glyph.door, Glyph.tag];

export const HouseMarketAbout: React.FC = () => {
  const { t, draft, primary, profile, rating, photo, c } = useTpl();
  const [intro, ...rest] = t.aboutIntroBlocks as string[];
  const pagePhotos: string[] = (Array.isArray(draft?.aboutPageImages) ? draft.aboutPageImages : []).map(imageOf).filter(Boolean);
  const photos = [...new Set([...pagePhotos, ...t.galleryItems, ...t.heroImages.map(imageOf)])].filter(Boolean) as string[];
  const blocks = t.aboutNarrativeBlocks as { title: string; body: string }[];
  const founders = t.isSectionEnabled("about_founders") ? t.founders : [];
  const team = t.isSectionEnabled("about_team") ? t.aboutPageImageCards : [];
  const rooms = primary?.items.length || 0;
  // Both figures come from the site itself, so nothing is claimed that the owner has not entered.
  const stats = [
    [rooms ? String(rooms) : "", c("about.stat1", `${rooms === 1 ? profile.labels.item : profile.labels.items} to choose from`)],
    [rating.count ? rating.avg.toFixed(1) : "", c("about.stat2", "average guest rating")],
  ].filter(([value]) => value);
  const second = photo("about.image", photos[3] || photos[0] || "");
  return (
    <>
      <div className="hk-shell hk-about">
        <div>
          <HkHead page title={draft?.aboutTitle || c("about.title", "The people and the place")} text={intro}>
            {t.contactPageEnabled ? <button type="button" className="hk-btn" onClick={() => t.goToSection("contact")}>{c("home.contact.details", "Contact us")}</button> : null}
          </HkHead>
          {stats.length ? <ul className="hk-stats">{stats.map(([value, label]) => <li key={label}><strong>{value.includes(".") ? value : <CountUp value={value} />}</strong><span>{label}</span></li>)}</ul> : null}
        </div>
        {photos.length ? <div className="hk-trio" data-count={Math.min(photos.length, 3)}>{photos.slice(0, 3).map((src) => <div key={src}><HkImage src={src} eager /></div>)}</div> : null}
      </div>
      {rest.length || blocks.length ? (
        <section className="hk-section hk-soft">
          <div className="hk-shell hk-values" data-photo={Boolean(second)}>
            {second ? <div className="hk-values-photo"><HkImage src={second} /></div> : null}
            <div>
              <HkHead title={c("about.values.title", "What matters to us")} />
              {rest.map((line, index) => <p key={index}>{line}</p>)}
              <ul>{blocks.map((block, index) => <li key={block.title}><h3 className="hk-h3">{VALUE_ICONS[index % VALUE_ICONS.length]}{block.title}</h3><p>{block.body}</p></li>)}</ul>
            </div>
          </div>
        </section>
      ) : null}
      <HkPanel image={photo("about.goal.image", photos[4] || photos[0] || "")} className="hk-story">
        <h2 className="hk-h2">{c("about.goal.title", "We have one goal: that you leave already planning your next visit")}</h2>
        <div>
          <p>{c("about.goal.text", "Everything else follows from that: the place, the details and the people who look after them.")}</p>
          {t.galleryPageEnabled ? <button type="button" className="hk-btn hk-btn-line" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button> : null}
        </div>
      </HkPanel>
      {founders.length ? (
        <section className="hk-section">
          <div className="hk-shell">
            <HkHead center title={c("about.founders.title", "Who started it")} />
            {founders.map((founder: any, index: number) => (
              <div className="hk-founder" key={index}>
                <div><HkImage src={imageOf(founder.image)} label={founder.name} /></div>
                <div>
                  <h3 className="hk-h2">{founder.name}</h3>
                  {founder.role ? <small>{founder.role}</small> : null}
                  {founder.bio ? <p>{founder.bio}</p> : null}
                  <ul className="hk-list">{highlightLines(founder.highlights).map((line: string) => <li key={line}>{line}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {team.length ? (
        <section className={`hk-section ${founders.length ? "hk-tight" : ""}`}>
          <div className="hk-shell">
            <HkHead title={draft?.aboutPageTeamHeading || c("about.team.title", "Meet the team")} />
            <div className="hk-team">
              {team.map((card: any, index: number) => (
                <figure key={index}><div><HkImage src={imageOf(card.image)} label={card.title} /></div><figcaption><strong className="hk-h3">{card.title}</strong>{card.description ? <small>{card.description}</small> : null}</figcaption></figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <HkInclusions inclusions={draft?.inclusions} />
      <HkReviews />
      <HkFaq faqs={draft?.faqs} />
      <HkVisit />
    </>
  );
};

export const HouseMarketGallery: React.FC = () => {
  const { t, draft, navLabel, c } = useTpl();
  const items: string[] = t.galleryItems;
  return (
    <>
      <div className="hk-shell hk-page-head">
        <HkHead page center title={draft?.galleryPageHeading || navLabel("gallery", "Gallery")} text={items.length ? c("gallery.sub", "Press any photo to see it full screen.") : c("gallery.empty", "Photos are on their way.")} />
        <div className="hk-gallery">{items.map((src, index) => <button key={src + index} type="button" aria-label={`Open photo ${index + 1}`} onClick={() => t.openGalleryViewer(index)}><HkImage src={src} eager={index < 5} /></button>)}</div>
      </div>
      <HkVisit />
    </>
  );
};

/** A soft panel: title and ways to reach us on the left, the form on a white card on the right. */
const FormPage: React.FC<{ title: string; lines: string[]; heading: string; children: React.ReactNode }> = ({ title, lines, heading, children }) => {
  const { t, c } = useTpl();
  return (
    <section className="hk-soft hk-form-page">
      <div className="hk-shell" data-form={Boolean(children)}>
        <div>
          <h1 className="hk-h1">{title}</h1>
          {lines.map((line, index) => <p key={index}>{line}</p>)}
          {t.contactPhone || t.contactEmail ? (
            <div className="hk-reach">
              {t.contactPhone ? <a href={tel(t.contactPhone)}>{Glyph.phone}<span><small>{c("contact.phone", "Call us")}</small>{t.contactPhone}</span></a> : null}
              {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{Glyph.mail}<span><small>{c("contact.email", "Write to us")}</small>{t.contactEmail}</span></a> : null}
            </div>
          ) : null}
        </div>
        {children ? <section id="hk-form" className="hk-form"><h2 className="hk-h3">{heading}</h2>{children}</section> : null}
      </div>
    </section>
  );
};

export const HouseMarketContact: React.FC = () => {
  const { draft, primary, c } = useTpl();
  return (
    <>
      <FormPage title={draft?.contactPageHeading || c("contact.title", "Say hello")} lines={[draft?.contactPageIntro || c("contact.intro", "Tell us when you would like to come and what you need. We usually reply the same day.")]} heading={c("contact.form.title", "Send us the details")}>
        {draft?.contactEnableInquiryForm === false ? null : primary?.leadEnabled ? (
          <LeadFormPanel service={primary} />
        ) : (
          <MessageForm inquiryType="General Enquiry" submitLabel={c("contact.form.submit", "Send message")} success={draft?.contactInquirySuccessMessage || "Thank you. Your inquiry has been submitted successfully."} />
        )}
      </FormPage>
      <div className="hk-visit-plain"><HkVisit /></div>
      <HkFaq faqs={draft?.faqs} />
    </>
  );
};

export const HouseMarketPartner: React.FC = () => {
  const { t, c } = useTpl();
  const lines = String(t.partnerPageContent || "").split("\n").filter((line) => line.trim());
  return (
    <>
      <FormPage title={t.partnerPageHeading || c("partner.title", "Work with us")} lines={lines.length ? lines : [c("partner.intro", "Guides, makers and local businesses: tell us what you do and where we could fit in.")]} heading={t.partnerFormTitle || c("partner.form.title", "Start a conversation")}>
        <MessageForm inquiryType="Partnership" submitLabel={c("partner.form.submit", "Send to our team")} success={c("partner.form.success", "Thank you. We have your note and will be in touch soon.")} />
      </FormPage>
      <div className="hk-visit-plain"><HkVisit /></div>
    </>
  );
};

export const HouseMarketCareers: React.FC = () => {
  const { t, draft, c } = useTpl();
  const job = t.careersApplyJob;
  if (job) {
    const applyOnly = t.careersDirectApply;
    return (
      <section className="hk-shell hk-page-head hk-job">
        <button type="button" className="hk-link hk-back" onClick={t.closeCareersJob}>{Icon.arrow(16)}{c("careers.back", "Back to careers")}</button>
        <h1 className="hk-h1">{applyOnly ? c("careers.general", "General application") : getCareersJobTitle(job)}</h1>
        {applyOnly ? null : (
          <>
            <p>{getCareersJobMeta(job)}</p>
            <RoleSection title="About this role" text={job.aboutTheJob} />
            <RoleSection title="Key responsibilities" text={job.keyResponsibilities} asList />
            <RoleSection title="Requirements" text={job.requirements} asList />
            <RoleSection title="Soft skills" text={job.softSkills} asList />
          </>
        )}
        <div id="hk-form" className="hk-form"><h2 className="hk-h3">{c("careers.apply.title", "Apply now")}</h2><ApplyForm centered /></div>
      </section>
    );
  }

  const intro = String(draft?.careersPageIntro || "").split("\n").filter(Boolean);
  const lines: string[] = intro.length ? intro : t.careersFallbackIntro;
  const hasJobs = t.careersJobs.length > 0;
  return (
    <div className="hk-shell hk-page-head hk-careers">
      <HkHead page center title={draft?.careersPageHeading || c("careers.title", "Come and work here")} text={lines.join(" ")} />
      {t.careersJobsLoading ? <p role="status">Loading open roles…</p> : null}
      {hasJobs ? t.careersDepartmentSections.map((dept: any) => (
        <section key={dept.department}>
          <h2 className="hk-h3">{dept.department}</h2>
          {dept.jobs.map((item: any, index: number) => (
            <button key={index} type="button" onClick={() => t.openCareersJob(item)}>
              <strong className="hk-h3">{getCareersJobTitle(item)}</strong><small>{getCareersJobMeta(item)}</small><i className="hk-round">{Icon.arrow(18)}</i>
            </button>
          ))}
        </section>
      )) : null}
      {t.careersJobsLoading ? null : (
        <div className="hk-form hk-careers-end">
          <HkHead center title={hasJobs ? draft?.careersClosingHeading || c("careers.closing.title", "Don't see your role?") : c("careers.empty.title", "No openings right now")} text={hasJobs ? draft?.careersClosingText || c("careers.closing.copy", "Send us a general application and tell us how you'd like to help.") : c("careers.empty.copy", "Check back soon, or send us a general application.")}>
            <button type="button" className="hk-btn" onClick={t.openCareersGeneralApply}>{draft?.careersApplyButtonText || c("careers.general", "General application")}</button>
          </HkHead>
        </div>
      )}
    </div>
  );
};
