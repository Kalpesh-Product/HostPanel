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
import { Space128Footer, Space128Header } from "./Space128Chrome";
import { Space128Home } from "./Space128Home";
import {
  Space128About,
  Space128Careers,
  Space128Contact,
  Space128Gallery,
  Space128ItemDetail,
  Space128Partner,
  Space128ServicePage,
  Space128ServicesIndex,
} from "./Space128Pages";
import { SPACE128_CSS, SPACE128_PALETTE } from "./space128Theme";

const GENERIC_NAV_LABEL: Record<string, string> = {
  about: "About",
  products: "Services",
  gallery: "Gallery",
  partner: "Partner",
  careers: "Careers",
  contact: "Contact",
};

/**
 * Space 128: orange squares on black, sand and grey. Photos build up out of squares, names sit on
 * black tabs and a row of squares works out the price for the time the guest needs.
 */
const Space128Template: React.FC = () => {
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
      palette: { ...profile.palette, ...SPACE128_PALETTE },
    }),
    [profile],
  );
  const themeVars = useMemo(
    () => buildTemplateVars("space128", draft, visualProfile),
    [draft, visualProfile],
  );
  if (!draft)
    return (
      <div className="wf sq" style={themeVars}>
        <style>{SPACE128_CSS}</style>
        <div className="sq-shell py-24">
          <h1 className="sq-h2">Preview</h1>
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
    if (!service) return <Space128ServicesIndex />;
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
      <Space128ItemDetail key={item.key} service={service} item={item} />
    ) : (
      <Space128ServicePage key={service.key} service={service} />
    );
  };

  const renderPage = () => {
    switch (t.currentSection) {
      case "about":
        return t.aboutPageEnabled ? <Space128About /> : <Space128Home />;
      case "products":
        return t.productsPageEnabled ? renderProducts() : <Space128Home />;
      case "gallery":
        return t.galleryPageEnabled ? <Space128Gallery /> : <Space128Home />;
      case "partner":
        return t.partnerPageEnabled ? <Space128Partner /> : <Space128Home />;
      case "careers":
        return t.careersPageEnabled ? <Space128Careers /> : <Space128Home />;
      case "contact":
        return t.contactPageEnabled ? <Space128Contact /> : <Space128Home />;
      default:
        return <Space128Home />;
    }
  };

  return (
    <TplProvider value={ctx}>
      <div className="wf sq" style={themeVars}>
        <style>{SPACE128_CSS}</style>
        <Space128Header />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          {renderPage()}
        </motion.main>
        {t.isSectionEnabled("home_footer") ? <Space128Footer /> : null}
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

export default Space128Template;
