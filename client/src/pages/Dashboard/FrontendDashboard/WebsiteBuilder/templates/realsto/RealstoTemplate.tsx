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
import { RealstoFooter, RealstoHeader } from "./RealstoChrome";
import { RealstoHome } from "./RealstoHome";
import {
  RealstoItemDetail,
  RealstoServicePage,
  RealstoServicesIndex,
} from "./RealstoStays";
import {
  RealstoAbout,
  RealstoCareers,
  RealstoContact,
  RealstoGallery,
  RealstoPartner,
} from "./RealstoPages";
import { REALSTO_CSS, REALSTO_PALETTE } from "./realstoTheme";

const GENERIC_NAV_LABEL: Record<string, string> = {
  about: "About",
  products: "Services",
  gallery: "Gallery",
  partner: "Partner",
  careers: "Careers",
  contact: "Contact",
};

/**
 * Realsto: a calm hostel look with a wide photo hero, a room finder and lavender cards.
 * Rooms take the place of the reference site's property listings.
 */
const RealstoTemplate: React.FC = () => {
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
      palette: { ...profile.palette, ...REALSTO_PALETTE },
    }),
    [profile],
  );
  const themeVars = useMemo(
    () => buildTemplateVars("realsto", draft, visualProfile),
    [draft, visualProfile],
  );
  if (!draft)
    return (
      <div className="wf rs" style={themeVars}>
        <style>{REALSTO_CSS}</style>
        <div className="rs-shell py-24">
          <h1 className="rs-h2">Preview</h1>
          <p className="rs-lead mt-4">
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
    if (!service) return <RealstoServicesIndex />;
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
      <RealstoItemDetail key={item.key} service={service} item={item} />
    ) : (
      <RealstoServicePage key={service.key} service={service} />
    );
  };

  const renderPage = () => {
    switch (t.currentSection) {
      case "about":
        return t.aboutPageEnabled ? <RealstoAbout /> : <RealstoHome />;
      case "products":
        return t.productsPageEnabled ? renderProducts() : <RealstoHome />;
      case "gallery":
        return t.galleryPageEnabled ? <RealstoGallery /> : <RealstoHome />;
      case "partner":
        return t.partnerPageEnabled ? <RealstoPartner /> : <RealstoHome />;
      case "careers":
        return t.careersPageEnabled ? <RealstoCareers /> : <RealstoHome />;
      case "contact":
        return t.contactPageEnabled ? <RealstoContact /> : <RealstoHome />;
      default:
        return <RealstoHome />;
    }
  };

  return (
    <TplProvider value={ctx}>
      <div className="wf rs" style={themeVars}>
        <style>{REALSTO_CSS}</style>
        <RealstoHeader />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          {renderPage()}
        </motion.main>
        {t.isSectionEnabled("home_footer") ? <RealstoFooter /> : null}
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

export default RealstoTemplate;
