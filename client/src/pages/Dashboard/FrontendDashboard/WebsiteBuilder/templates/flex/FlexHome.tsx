import React, { useState } from "react";
import { CountUp, Reveal } from "../motion";
import { contentSteps } from "../templateContent";
import { todayISO } from "../leadForms";
import type { Service } from "../serviceAdapter";
import { useTpl } from "../shared/TplContext";
import { Icon } from "../shared/TplUI";
import { bestFit, EMPTY_SEARCH, groupRooms, writeSearch } from "./roomSearch";
import { FxBenefits, FxFaq, FxImage, FxLocation, FxPeople, FxPicker, FxPile, FxQuotes, FxRoomGrid, FxServiceGrid, FxStack, FxStrip, imageOf, priceOf } from "./FlexUI";

// Must match the steps defaults for "flex" in templateContent.ts.
const SETUPS = [
  { title: "Board meetings", body: "One long table, a screen everyone can see and a door that closes. Made for decisions that need the whole group." },
  { title: "Workshops", body: "Move the chairs, use the walls and spread out. These rooms suit teams that think on their feet." },
  { title: "Interviews and one-to-ones", body: "A small, quiet room with two good chairs, for conversations that should not be overheard." },
];

// Must match the home.why* placeholders in templateContent.ts.
const REASONS = [
  { title: "Ready when you arrive", text: "The table is set, the screen is on and the Wi-Fi details are waiting, so you can start on time." },
  { title: "Rooms with character", text: "Colour, daylight and comfortable chairs. Our rooms are places people are happy to spend an afternoon in." },
  { title: "Friendly service", text: "Someone will welcome your guests, sort out the small things and stay out of the way when you are busy." },
];

/** "A room for 6 people on ... at ...": the search written as a sentence. Meeting rooms only, the one service booked by the hour. */
const Sentence: React.FC<{ service: Service }> = ({ service }) => {
  const { goToService, c } = useTpl();
  const largest = Math.max(0, ...service.items.map((item) => item.capacity || 0));
  const [people, setPeople] = useState(Math.min(6, largest));
  const [date, setDate] = useState(() => {
    const day = new Date();
    day.setDate(day.getDate() + 1);
    return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
  });
  const [start, setStart] = useState("10:00");
  return (
    <form
      className="fx-sentence"
      onSubmit={(event) => {
        event.preventDefault();
        goToService(service, { search: writeSearch({ ...EMPTY_SEARCH, people, date, start }) });
      }}
    >
      <span>{c("home.hero.sentence", "A room")}</span>
      {largest ? (
        <label>for <input type="number" aria-label="People" min={1} max={largest} required value={people || ""} onChange={(event) => setPeople(Number(event.target.value))} /> people</label>
      ) : null}
      <label>on <input type="date" aria-label="Date" min={todayISO()} value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>at <input type="time" aria-label="Start time" step={900} value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <button type="submit" className="fx-btn">{c("home.hero.button", "Show rooms")} {Icon.arrow(18)}</button>
    </form>
  );
};

/** The last words of the title go on their own line in italics. */
const HeroTitle: React.FC<{ title: string }> = ({ title }) => {
  const words = title.trim().split(/\s+/);
  const split = words.length - Math.min(3, Math.floor(words.length / 2));
  const show = (list: string[], from: number) =>
    list.map((word, index) => <React.Fragment key={index}><span style={{ "--fx-i": from + index } as React.CSSProperties}>{word}</span> </React.Fragment>);
  return (
    <h1 data-long={title.length > 48}>
      {show(words.slice(0, split), 0)}
      {split < words.length ? <em>{show(words.slice(split), split)}</em> : null}
    </h1>
  );
};

const Hero: React.FC = () => {
  const { t, draft, primary, profile, openLead, photo, c } = useTpl();
  const image = photo("home.hero.image", imageOf(t.heroImages[0]) || t.galleryItems[0] || "");
  const listed = Boolean(primary?.items.length) && t.productsPageEnabled;
  return (
    <section className="fx-hero">
      <FxImage src={image} label={draft?.companyName || ""} eager />
      <div className="fx-shell">
        <HeroTitle title={draft?.title || draft?.companyName || ""} />
        {draft?.subTitle ? <p>{draft.subTitle}</p> : null}
        {primary && listed && primary.kind === "meeting" ? (
          <Sentence service={primary} />
        ) : primary ? (
          <div className="fx-actions">
            {listed ? <button type="button" className="fx-btn" onClick={() => t.goToProductPage(primary.slug)}>{c("home.spaces.button", "See everything and prices")}</button> : null}
            {primary.leadEnabled ? <button type="button" className="fx-btn fx-btn-white" onClick={() => openLead(primary)}>{c("home.contact.button", profile.labels.cta)}</button> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
};

/** Opening text whose words darken as the reader scrolls, with figures taken from the site's own data. */
const Intro: React.FC = () => {
  const { t, draft, primary, rating, c } = useTpl();
  const [lead = "", second] = t.aboutIntroBlocks as string[];
  const words = lead.split(/\s+/).filter(Boolean);
  const items = primary?.items || [];
  const largest = Math.max(0, ...items.map((item) => item.capacity || 0));
  const figures = [
    items.length > 1 && [String(items.length), c("home.figure1", primary?.kind === "meeting" ? "rooms to choose from" : "to choose from")],
    largest > 0 && [String(largest), c("home.figure2", primary?.kind === "meeting" ? "seats in our largest room" : "people at most")],
    rating.count > 0 && [rating.avg.toFixed(1), c("home.figure3", "average guest rating")],
  ].filter(Boolean) as string[][];
  return (
    <section className="fx-section">
      <div className="fx-shell fx-intro">
        <Reveal><h2 className="fx-h4">{draft?.aboutTitle || c("home.about.title", "A better place to meet")}</h2></Reveal>
        <p className="fx-h2 fx-fill">
          {words.map((word, index) => <React.Fragment key={index}><span style={{ "--fx-w": index / words.length } as React.CSSProperties}>{word}</span> </React.Fragment>)}
        </p>
        <div className="fx-intro-foot">
          {figures.length ? (
            <ul className="fx-figures">
              {figures.map(([value, label]) => (
                // CountUp rounds as it counts, so the rating's decimal is shown as it is.
                <li key={label}><strong>{value.includes(".") ? value : <CountUp value={value} />}</strong><span>{label}</span></li>
              ))}
            </ul>
          ) : null}
          <Reveal>
            {second ? <p>{second}</p> : null}
            {t.aboutPageEnabled ? <button type="button" className="fx-link" onClick={() => t.goToSection("about")}>{c("home.about.button", "Read more about us")}</button> : null}
          </Reveal>
        </div>
      </div>
    </section>
  );
};

/** Slide to the number of people and the smallest room that holds them comes forward. */
const RoomMatcher: React.FC<{ service: Service }> = ({ service }) => {
  const { goToItem, openLead, c } = useTpl();
  const rooms = service.items.filter((item) => item.capacity);
  const largest = Math.max(...rooms.map((item) => item.capacity!));
  const [people, setPeople] = useState(Math.min(6, largest));
  const room = bestFit(rooms, people)!;
  const search = writeSearch({ ...EMPTY_SEARCH, people });
  return (
    <div className="fx-match">
      <div>
        <label htmlFor="fx-people">{c("home.choose.question", "How many of you are meeting?")}</label>
        <output htmlFor="fx-people" className="fx-match-count">{people}<small> {people === 1 ? "person" : "people"}</small></output>
        <input
          id="fx-people"
          type="range"
          min={1}
          max={largest}
          value={people}
          aria-valuetext={`${people} people: ${room.title}`}
          style={{ "--fx-at": `${((people - 1) / Math.max(1, largest - 1)) * 100}%` } as React.CSSProperties}
          onChange={(event) => setPeople(Number(event.target.value))}
        />
        <div className="fx-match-room" key={room.key}>
          <h3 className="fx-h3">{room.title}</h3>
          <p className="fx-room-meta"><FxPeople item={room} />{priceOf(room)}</p>
          {room.features.length ? <p>{room.features.slice(0, 4).join(" · ")}</p> : null}
        </div>
        <div className="fx-actions">
          {service.leadEnabled ? <button type="button" className="fx-btn" onClick={() => openLead(service, room, { form: { people: String(people) } })}>{service.profile.labels.itemCta}</button> : null}
          <button type="button" className="fx-btn fx-btn-line" onClick={() => goToItem(service, room, search)}>{c("home.choose.view", "See this room")}</button>
        </div>
      </div>
      <FxStack active={rooms.indexOf(room)} images={rooms.map((item) => ({ src: item.image, label: item.title }))} />
    </div>
  );
};

const Choose: React.FC<{ service: Service }> = ({ service }) => {
  const { t, goToItem, c } = useTpl();
  const matcher = service.kind === "meeting" && service.items.some((item) => (item.capacity || 0) > 1);
  return (
    <section className="fx-section fx-choose">
      <div className="fx-shell">
        <Reveal><h2 className="fx-h1">{c("home.choose.title", matcher ? "Find your fit" : "A few to start with")}</h2></Reveal>
        <Reveal>
          {matcher ? (
            <RoomMatcher service={service} />
          ) : (
            <FxPicker
              entries={service.items.slice(0, 5).map((item) => ({
                title: item.title,
                image: item.image,
                text: <><p>{item.description || item.features.slice(0, 4).join(" · ")}</p><button type="button" className="fx-link" onClick={() => goToItem(service, item)}>{[c("services.card.view", "View details"), priceOf(item)].filter(Boolean).join(" · ")}</button></>,
              }))}
            />
          )}
        </Reveal>
        {t.contactEmail || t.contactPhone ? (
          <p className="fx-ask">
            <strong>{c("home.choose.ask", "Not sure which is right for you?")}</strong>{" "}
            {c("home.choose.contact", "Tell us what you are planning and we will suggest one:")}{" "}
            {t.contactEmail ? <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a> : null}
            {t.contactEmail && t.contactPhone ? " or " : null}
            {t.contactPhone ? <a href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}>{t.contactPhone}</a> : null}
          </p>
        ) : null}
      </div>
    </section>
  );
};

const Rooms: React.FC<{ service: Service }> = ({ service }) => {
  const { t, profile, c } = useTpl();
  const [filter, setFilter] = useState("");
  const groups = groupRooms(service.items, service.kind === "meeting");
  // A category the owner entered is used as its own name.
  const names: Record<string, string> = {
    small: c("rooms.small.title", "Up to four"),
    medium: c("rooms.medium.title", "Five to ten"),
    large: c("rooms.large.title", "More than ten"),
    other: c("rooms.other.title", "Others"),
  };
  const items = groups.find((group) => group.key === filter)?.items || service.items;
  return (
    <section className="fx-section">
      <div className="fx-shell">
        <Reveal className="fx-row fx-rooms-head">
          <h2 className="fx-h1">{c("home.spaces.title", profile.labels.listing)}</h2>
          {groups.length > 1 ? (
            <div className="fx-filters" role="group" aria-label="Filter">
              {[{ key: "", items: service.items }, ...groups].map((group) => (
                <button key={group.key} type="button" aria-pressed={filter === group.key} onClick={() => setFilter(group.key)}>
                  {group.key ? names[group.key] || group.key : c("rooms.all", "All")} <small>{group.items.length}</small>
                </button>
              ))}
            </div>
          ) : null}
        </Reveal>
        {/* A new key replays the entrance for each filter. */}
        <FxRoomGrid key={filter} service={service} items={items.slice(0, 6)} />
        <Reveal className="fx-rooms-foot"><button type="button" className="fx-btn" onClick={() => t.goToProductPage(service.slug)}>{c("home.spaces.button", "See everything and prices")}</button></Reveal>
      </div>
    </section>
  );
};

export const FlexHome: React.FC = () => {
  const { t, draft, services, primary, c, photo } = useTpl();
  const shown = t.isSectionEnabled;
  const others = services.filter((service) => service.key !== primary?.key);
  const gallery: string[] = t.galleryItems;
  const listed = t.productsPageEnabled && primary?.items.length ? primary : null;
  return (
    <>
      {shown("home_hero") ? <Hero /> : null}
      {shown("home_about") ? <Intro /> : null}
      {shown("home_choose") && listed ? <Choose service={listed} /> : null}
      {shown("home_products") && listed ? <Rooms service={listed} /> : null}
      {shown("home_features") ? (
        <FxPile
          title={c("home.why.title", `Why choose ${draft?.companyName || "us"}?`)}
          cards={REASONS.map((reason, index) => ({
            title: c(`home.why${index + 1}.title`, reason.title),
            text: c(`home.why${index + 1}.text`, reason.text),
            image: photo(`home.why${index + 1}.image`, gallery[index] || ""),
          }))}
        />
      ) : null}
      {shown("home_inclusions") ? <FxBenefits inclusions={draft?.inclusions} title={c("amenities.title", "Included with every booking")} /> : null}
      {shown("home_steps") ? (
        <section className="fx-section fx-clay">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{c("home.steps.title", "Choose the set-up that's right for you")}</h2></Reveal>
            <FxPicker entries={contentSteps(draft, SETUPS).map((step: any, index: number) => ({ title: step.title, text: <p>{step.body}</p>, image: step.image || gallery[index + 3] || gallery[index] || "" }))} />
          </div>
        </section>
      ) : null}
      {shown("home_testimonials") ? <FxQuotes /> : null}
      {shown("home_services") && t.productsPageEnabled && others.length ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal><h2 className="fx-h1">{c("home.services.title", "Explore our other spaces")}</h2></Reveal>
            <FxServiceGrid services={others} />
          </div>
        </section>
      ) : null}
      {shown("home_gallery") && t.galleryPageEnabled && gallery.length ? (
        <section className="fx-section">
          <div className="fx-shell">
            <Reveal className="fx-row">
              <h2 className="fx-h1">{c("home.gallery.title", "Take a look around")}</h2>
              <button type="button" className="fx-link" onClick={() => t.goToSection("gallery")}>{c("home.gallery.button", "See all photos")}</button>
            </Reveal>
            <FxStrip images={gallery.slice(0, 8)} onOpen={t.openGalleryViewer} label="Photos" />
          </div>
        </section>
      ) : null}
      {shown("home_faq") ? <FxFaq faqs={draft?.faqs} /> : null}
      {shown("home_contact") ? <FxLocation /> : null}
    </>
  );
};
