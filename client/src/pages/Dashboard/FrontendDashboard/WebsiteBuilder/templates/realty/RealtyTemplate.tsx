import React, { useMemo, useState } from "react";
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
import { introDelay } from "../shared/TemplateIntroLoader";
import { RealtyFooter, RealtyHeader } from "./RealtyChrome";
import { RealtyHome } from "./RealtyHome";
import {
  RealtyItemDetail,
  RealtyServicePage,
  RealtyServicesIndex,
} from "./RealtyStays";
import {
  RealtyAbout,
  RealtyCareers,
  RealtyContact,
  RealtyGallery,
  RealtyPartner,
} from "./RealtyPages";
import { REALTY_CSS, REALTY_PALETTE } from "./realtyTheme";

const GENERIC_NAV_LABEL: Record<string, string> = {
  about: "About",
  products: "Services",
  gallery: "Gallery",
  partner: "Partner",
  careers: "Careers",
  contact: "Contact",
};

/**
 * Realty: a bright, photo-led hostel template with a bento hero, soft grey cards and pill buttons.
 * Rooms take the place of the reference site's property listings.
 */
const RealtyTemplate: React.FC = () => {
  const t = useWebsiteTemplateData();
  const { draft } = t;
  const location = useLocation();
  const navigate = useNavigate();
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
      palette: { ...profile.palette, ...REALTY_PALETTE },
    }),
    [profile],
  );
  const themeVars = useMemo(
    () => buildTemplateVars("realty", draft, visualProfile),
    [draft, visualProfile],
  );
  // Entrances wait for the loader to open on the first visit, then run at once on later pages.
  // Read again for every page, because the wait is over by the time anyone navigates.
  const introStyle = useMemo(
    () => ({ "--ry-intro": `${introDelay("realty")}s` }) as React.CSSProperties,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [location.pathname],
  );

  if (!draft)
    return (
      <div className="wf ry" style={themeVars}>
        <style>{REALTY_CSS}</style>
        <div className="ry-shell py-24">
          <h1 className="ry-h2">Preview</h1>
          <p className="ry-lead mt-4">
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
    goToItem: (service, item) => t.goToProductItem(service.slug, item.slug),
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
    if (!service) return <RealtyServicesIndex />;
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
      <RealtyItemDetail key={item.key} service={service} item={item} />
    ) : (
      <RealtyServicePage key={service.key} service={service} />
    );
  };

  const renderPage = () => {
    switch (t.currentSection) {
      case "about":
        return t.aboutPageEnabled ? <RealtyAbout /> : <RealtyHome />;
      case "products":
        return t.productsPageEnabled ? renderProducts() : <RealtyHome />;
      case "gallery":
        return t.galleryPageEnabled ? <RealtyGallery /> : <RealtyHome />;
      case "partner":
        return t.partnerPageEnabled ? <RealtyPartner /> : <RealtyHome />;
      case "careers":
        return t.careersPageEnabled ? <RealtyCareers /> : <RealtyHome />;
      case "contact":
        return t.contactPageEnabled ? <RealtyContact /> : <RealtyHome />;
      default:
        return <RealtyHome />;
    }
  };

  return (
    <TplProvider value={ctx}>
      <div className="wf ry" style={{ ...themeVars, ...introStyle }}>
        <style>{REALTY_CSS}</style>
        <RealtyHeader />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          {renderPage()}
        </motion.main>
        {t.isSectionEnabled("home_footer") ? <RealtyFooter /> : null}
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

export default RealtyTemplate;
