import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "../motion";
import {
  normalizeSlug,
  resolveSectionFromSlug,
  useWebsiteTemplateData,
} from "../useWebsiteTemplateData";
import {
  buildServices,
  type Service,
  type ServiceItem,
} from "../serviceAdapter";
import {
  averageRating,
  buildTemplateVars,
  openStatus,
  resolvePrimaryKind,
  resolvePrimaryService,
} from "../templateKit";
import { getServiceProfile } from "../verticalProfiles";
import { contentCopy, contentImage } from "../templateContent";
import { TplProvider, type TplCtx } from "../shared/TplContext";
import { LeadModal } from "../shared/TplLead";
import { ReviewModal } from "../shared/TplForms";
import { Lightbox, Toast } from "../shared/TplParts";
import { FlexFooter, FlexHeader } from "./FlexChrome";
import { readSearch, searchPrefill } from "./roomSearch";
import { FlexHome } from "./FlexHome";
import {
  FlexItemDetail,
  FlexServicePage,
  FlexServicesIndex,
} from "./FlexRooms";
import {
  FlexAbout,
  FlexCareers,
  FlexContact,
  FlexGallery,
  FlexPartner,
} from "./FlexPages";
import { FLEX_CSS, FLEX_PALETTE } from "./flexTheme";

const GENERIC_NAV_LABEL: Record<string, string> = {
  about: "About",
  products: "Services",
  gallery: "Gallery",
  partner: "Partner",
  careers: "Careers",
  contact: "Contact",
};

/**
 * Flex: a London workspace look with a light serif, clay bands, a mustard quote panel and a
 * room board that carries the guest's date, time and headcount into the booking form.
 */
const FlexTemplate: React.FC = () => {
  const t = useWebsiteTemplateData();
  const { draft } = t;
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname, search } = location;
  const { setLeadForm, setLeadExtras } = t;
  const onItem = Boolean(t.selectedDetailItem);
  // The date, time and headcount chosen on the room list arrive in the address. This has to stay here,
  // after useWebsiteTemplateData, because that hook empties the form each time an item opens.
  useEffect(() => {
    if (!onItem) return;
    const { form, extras } = searchPrefill(readSearch(search));
    setLeadForm((prev: any) => ({ ...prev, ...form }));
    setLeadExtras((prev: any) => ({ ...prev, ...extras }));
  }, [onItem, pathname, search, setLeadForm, setLeadExtras]);
  const [leadTarget, setLeadTarget] = useState<{
    service: Service;
    item: ServiceItem | null;
  } | null>(null);

  const services = useMemo(
    () => (draft ? buildServices(draft, t.productPages) : []),
    [draft, t.productPages],
  );
  const primary = useMemo(
    () => resolvePrimaryService(draft, services),
    [draft, services],
  );
  const kind = resolvePrimaryKind(draft, primary);
  const profile = getServiceProfile(kind);
  const visualProfile = useMemo(
    () => ({
      ...profile,
      palette: { ...profile.palette, ...FLEX_PALETTE },
    }),
    [profile],
  );
  const themeVars = useMemo(
    () => buildTemplateVars("flex", draft, visualProfile),
    [draft, visualProfile],
  );
  if (!draft)
    return (
      <div className="wf fx" style={themeVars}>
        <style>{FLEX_CSS}</style>
        <div className="fx-shell py-24">
          <h1 className="fx-h2">Preview</h1>
          <p className="mt-4">
            No preview data found. Go back to Create Website and click Preview.
          </p>
        </div>
      </div>
    );

  const openLead: TplCtx["openLead"] = (service, item = null, prefill) => {
    t.openLeadModal(
      {
        ...(service.page || {}),
        ...(item?.raw || {}),
        name: item?.title || service.name,
        heading: service.heading,
        slug: service.slug,
      },
      prefill,
    );
    setLeadTarget({ service, item });
  };

  const ctx: TplCtx = {
    t,
    draft,
    services,
    primary,
    kind,
    profile,
    rating: averageRating(t.testimonials),
    status: openStatus(draft?.openingHours),
    openLead,
    goToService: (service, opts) => {
      const q = new URLSearchParams(opts?.search || {});
      if (opts?.category) q.set("cat", opts.category);
      const qs = q.toString();
      navigate(
        `/website-preview/page/products/${service.slug}${qs ? `?${qs}` : ""}`,
      );
    },
    goToItem: (service, item, search) => {
      const qs = new URLSearchParams(search).toString();
      navigate(`/website-preview/page/products/${service.slug}/${item.slug}${qs ? `?${qs}` : ""}`);
    },
    navLabel: (section, fallback) => {
      const match = (t.navItems || []).find(
        (item: any) => resolveSectionFromSlug(item.slug) === section,
      );
      const name = String(match?.name || "").trim();
      const isGenericDefault =
        !name ||
        name.toLowerCase() === (GENERIC_NAV_LABEL[section] || "").toLowerCase();
      return isGenericDefault ? fallback : name;
    },
    c: (key, fallback) => contentCopy(draft, key, fallback),
    photo: (key, fallback) => contentImage(draft, key, fallback),
  };

  const renderProducts = () => {
    const service = services.find((s) => s.slug === t.currentProductSlug);
    if (!service) return <FlexServicesIndex />;
    let routeItemSlug = t.currentItemSlug;
    try {
      routeItemSlug = decodeURIComponent(routeItemSlug);
    } catch {
      /* Keep the original route fragment when malformed. */
    }
    const item = routeItemSlug
      ? service.items.find((i) => i.slug === normalizeSlug(routeItemSlug))
      : null;
    return item ? (
      <FlexItemDetail key={item.key} service={service} item={item} />
    ) : (
      <FlexServicePage key={service.key} service={service} />
    );
  };

  const renderPage = () => {
    switch (t.currentSection) {
      case "about":
        return t.aboutPageEnabled ? <FlexAbout /> : <FlexHome />;
      case "products":
        return t.productsPageEnabled ? renderProducts() : <FlexHome />;
      case "gallery":
        return t.galleryPageEnabled ? <FlexGallery /> : <FlexHome />;
      case "partner":
        return t.partnerPageEnabled ? <FlexPartner /> : <FlexHome />;
      case "careers":
        return t.careersPageEnabled ? <FlexCareers /> : <FlexHome />;
      case "contact":
        return t.contactPageEnabled ? <FlexContact /> : <FlexHome />;
      default:
        return <FlexHome />;
    }
  };

  // A page that is switched off falls back to the home page, so ask what is really on screen.
  const page = renderPage();
  const onHome = page.type === FlexHome;

  return (
    <TplProvider value={ctx}>
      <div className="wf fx" style={themeVars}>
        <style>{FLEX_CSS}</style>
        <FlexHeader overPhoto={onHome && t.isSectionEnabled("home_hero")} />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          {page}
        </motion.main>
        {t.isSectionEnabled("home_footer") ? <FlexFooter /> : null}
        <LeadModal
          open={Boolean(leadTarget)}
          onClose={() => {
            setLeadTarget(null);
            t.closeLeadModal();
          }}
          service={leadTarget?.service || null}
          item={leadTarget?.item || null}
        />
        <ReviewModal />
        <Lightbox />
        <Toast />
      </div>
    </TplProvider>
  );
};

export default FlexTemplate;
