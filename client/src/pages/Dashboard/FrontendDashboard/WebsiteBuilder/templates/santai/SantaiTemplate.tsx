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
import { SantaiFooter, SantaiHeader } from "./SantaiChrome";
import { SantaiHome } from "./SantaiHome";
import {
  SantaiAbout,
  SantaiCareers,
  SantaiContact,
  SantaiGallery,
  SantaiItemDetail,
  SantaiPartner,
  SantaiServicePage,
  SantaiServicesIndex,
} from "./SantaiPages";
import { SANTAI_CSS, SANTAI_PALETTE } from "./santaiTheme";

const GENERIC_NAV_LABEL: Record<string, string> = {
  about: "About",
  products: "Services",
  gallery: "Gallery",
  partner: "Partner",
  careers: "Careers",
  contact: "Contact",
};

/**
 * Santai: a calm black and white look with very round photos sliding past a large centred name,
 * soft gradient cards and booking steps that are thrown off a pile as the page scrolls.
 */
const SantaiTemplate: React.FC = () => {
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
      palette: { ...profile.palette, ...SANTAI_PALETTE },
    }),
    [profile],
  );
  const themeVars = useMemo(
    () => buildTemplateVars("santai", draft, visualProfile),
    [draft, visualProfile],
  );
  if (!draft)
    return (
      <div className="wf sn" style={themeVars}>
        <style>{SANTAI_CSS}</style>
        <div className="sn-shell py-24">
          <h1 className="sn-h2">Preview</h1>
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
    if (!service) return <SantaiServicesIndex />;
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
      <SantaiItemDetail key={item.key} service={service} item={item} />
    ) : (
      <SantaiServicePage key={service.key} service={service} />
    );
  };

  const renderPage = () => {
    switch (t.currentSection) {
      case "about":
        return t.aboutPageEnabled ? <SantaiAbout /> : <SantaiHome />;
      case "products":
        return t.productsPageEnabled ? renderProducts() : <SantaiHome />;
      case "gallery":
        return t.galleryPageEnabled ? <SantaiGallery /> : <SantaiHome />;
      case "partner":
        return t.partnerPageEnabled ? <SantaiPartner /> : <SantaiHome />;
      case "careers":
        return t.careersPageEnabled ? <SantaiCareers /> : <SantaiHome />;
      case "contact":
        return t.contactPageEnabled ? <SantaiContact /> : <SantaiHome />;
      default:
        return <SantaiHome />;
    }
  };

  return (
    <TplProvider value={ctx}>
      <div className="wf sn" style={themeVars}>
        <style>{SANTAI_CSS}</style>
        <SantaiHeader />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          {renderPage()}
        </motion.main>
        {t.isSectionEnabled("home_footer") ? <SantaiFooter /> : null}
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

export default SantaiTemplate;
