// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { Country, State, City } from "country-state-city";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import { Eye, PackageCheck } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import UploadMultipleFilesInput from "../../../components/UploadMultipleFilesInput";
import WebsiteFormField from "../../../components/WebsiteFormField";
import { NOMAD_LISTING_LIMITS, WEBSITE_URL_RULE, lengthHint } from "./nomadListingFields";
import WebsiteMultiSelectField from "../../../components/WebsiteMultiSelectField";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import useAuth from "../../../hooks/useAuth";
import useNomadListingCapacity, {
  getNomadsApiBase,
  normalizeNomadListingType,
} from "../../../hooks/useNomadListingCapacity";

// Company types
const companyTypes = [
  "Coworking",
  "Meeting Room",
  "Cafe",
  // "Private Stay",
  "Workation",
  "Coliving",
  "Hostel",
];

// Fixed amenities per company type — mirrors Nomads' own public site
// (frontend/src/components/AmenitiesList.jsx). Kept as a local constant
// (like companyTypes above) instead of fetched, so it always works
// regardless of whether the Nomads backend serving this environment has
// been redeployed with the newer /api/company/amenities endpoint.
const AMENITIES_BY_TYPE = {
  coworking: [
    "Private Desk", "Private Storage", "Air Conditioning", "High Speed Wi-Fi", "Wi-Fi",
    "IT Support", "Tea & Coffee", "Reception Support", "Admin Support", "Housekeeping",
    "Community", "Maintenance", "Power Backup", "Meeting Room", "Cafeteria",
    "Printing Services", "CCTV Secure", "Purified Water", "Custom Solutions",
  ],
  coliving: [
    "Shared Space", "Private Space", "Private Storage", "Air Conditioning", "Wi-Fi",
    "High Speed Wi-Fi", "IT Support", "Tea & Coffee", "Reception Support", "Admin Support",
    "Housekeeping", "Community", "Maintenance", "Power Backup", "Cafeteria",
    "Printing Services", "Laundry Facilities", "CCTV Secure", "Swimming Pool",
  ],
  workation: [
    "Shared Space", "Private Space", "Private Storage", "Air Conditioning", "Wi-Fi",
    "High Speed Wi-Fi", "IT Support", "Tea & Coffee", "Reception Support", "Admin Support",
    "Housekeeping", "Community", "Maintenance", "Power Backup", "Cafeteria",
    "Printing Services", "Laundry Facilities", "CCTV Secure", "Swimming Pool",
  ],
  privatestay: [
    "Private Space", "Private Storage", "Television", "Air Conditioning", "Wi-Fi",
    "High Speed Wi-Fi", "IT Support", "Tea & Coffee", "Reception Support", "Admin Support",
    "Housekeeping", "Community", "Maintenance", "Power Backup", "Cafeteria",
    "Printing Services", "Washing Machine", "CCTV Secure", "Swimming Pool",
  ],
  hostel: [
    "Shared Space", "Private Space", "Private Storage", "Air Conditioning", "Wi-Fi",
    "High Speed Wi-Fi", "IT Support", "Tea & Coffee", "Reception Support", "Admin Support",
    "Housekeeping", "Community", "Maintenance", "Power Backup", "Cafeteria",
    "Printing Services", "Laundry Facilities", "CCTV Secure", "Swimming Pool",
  ],
  cafe: [
    "Private Desk", "Private Storage", "Air Conditioning", "High Speed Wi-Fi", "Wi-Fi",
    "IT Support", "Tea & Coffee", "Reception Support", "Admin Support", "Housekeeping",
    "Community", "Maintenance", "Power Backup", "Visitor allowed", "Cafeteria",
    "Printing Services", "CCTV Secure", "Water Purifier", "Custom Solutions",
  ],
  meetingroom: [
    "Private Meeting Room", "Smart Television", "Air Conditioning", "High Speed Wi-Fi", "Wi-Fi",
    "IT Support", "Tea & Coffee", "Reception Support", "Admin Support", "Housekeeping",
    "Community", "Maintenance", "Power Backup", "Visitor allowed", "Cafeteria",
    "Printing Services", "CCTV Secure", "Water Purifier", "Custom Solutions",
  ],
};

const MULTI_SELECT_MENU_PROPS = {
  PaperProps: {
    sx: {
      mt: 0.5,
      maxHeight: 320,
      border: "1px solid #e2e8f0",
      borderRadius: "10px",
      boxShadow: "0 12px 28px rgba(15, 23, 42, 0.14)",
      "& .MuiMenu-list": {
        padding: "6px",
      },
      "& .MuiMenuItem-root": {
        minHeight: 38,
        marginBottom: "2px",
        borderRadius: "8px",
        fontSize: "0.875rem",
        whiteSpace: "normal",
        overflowWrap: "anywhere",
        "&:last-of-type": {
          marginBottom: 0,
        },
        "&.Mui-selected": {
          backgroundColor: "#eff6ff",
        },
        "&.Mui-selected:hover": {
          backgroundColor: "#dbeafe",
        },
      },
    },
  },
};
const getMultiSelectMenuProps = (anchorRef) => ({
  ...MULTI_SELECT_MENU_PROPS,
  PaperProps: {
    ...MULTI_SELECT_MENU_PROPS.PaperProps,
    ref: (paperElement) => {
      const anchorWidth = anchorRef.current?.getBoundingClientRect().width;
      if (!paperElement || !anchorWidth) return;
      const exactWidth = `${anchorWidth}px`;
      paperElement.style.width = exactWidth;
      paperElement.style.minWidth = exactWidth;
      paperElement.style.maxWidth = exactWidth;
    },
  },
});
// Best-effort extraction of coordinates from a pasted Google Maps URL.
// Handles the common "@lat,lng", "q=lat,lng", "ll=lat,lng" and embed
// "!3dlat!4dlng" formats. Short goo.gl links don't carry coordinates in
// the URL itself (they redirect), so those can't be auto-filled this way.
const extractLatLngFromMapUrl = (url) => {
  const v = String(url || "");
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&]ll=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  ];
  for (const pattern of patterns) {
    const m = v.match(pattern);
    if (m) return { lat: m[1], lng: m[2] };
  }
  return null;
};

// ✅ Default review structure
const defaultReview = {
  name: "",
  review: "",
  rating: 5,
};

const EditNomadListing = () => {
  const navigate = useNavigate();
  const axiosPriv = useAxiosPrivate();
  const formRef = useRef(null);
  // Removed: services/units selectors no longer needed
  // const servicesSelectRef = useRef(null);
  // const unitsSelectRef = useRef(null);
  const location = useLocation();
  const navState = location?.state || {};

  console.log("edit nomad listing");
  const isViewMode = navState.mode === "view";
  // Pull IDs from state or sessionStorage (works after refresh/back)
  const companyId =
    navState.companyId || sessionStorage.getItem("companyId") || "";
  const companyType = navState.website?.companyType || "";
  const businessId =
    navState.website?.businessId || sessionStorage.getItem("businessId") || "";

  const { addedTypes, canAddNewType, typeLimitMessage } = useNomadListingCapacity(companyId);

  const { auth } = useAuth();
  // Fallback preview when the listing has no logo of its own — it then
  // just uses this, the host's own company profile logo.
  const profileLogoUrl =
    (typeof auth?.user?.logo === "object" ? auth?.user?.logo?.url : auth?.user?.logo) || "";

  // Removed: Services/Units field options no longer needed
  // const { data: serviceOptions = [] } = useQuery({
  //   queryKey: ["nomad-field-options", "services"],
  //   queryFn: async () => {
  //     const res = await axios.get("https://wono.co/api/company/field-options", {
  //       params: { field: "services" },
  //     });
  //     return Array.isArray(res.data) ? res.data : [];
  //   },
  // });
  // const { data: unitOptions = [] } = useQuery({
  //   queryKey: ["nomad-field-options", "units"],
  //   queryFn: async () => {
  //     const res = await axios.get("https://wono.co/api/company/field-options", {
  //       params: { field: "units" },
  //     });
  //     return Array.isArray(res.data) ? res.data : [];
  //   },
  // });

  const {
    control,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors },
  } = useForm({
    mode: "onChange",
    defaultValues: {
      businessId: `BIZ_${Date.now()}`,
      companyType: "",
      companyTitle: "",
      website: "",
      ratings: "",
      totalReviews: "",
      // totalSeats: "",
      latitude: "",
      longitude: "",
      country: "",
      state: "",
      city: "",
      inclusions: [],
      // services: [],
      // units: [],
      about: "",
      address: "",
      images: [],
      logo: [],
      googleMap: "",
      // reviews: [defaultReview],
      reviews: [],
    },
  });

  // Removed: "Add new" boxes beside the Services/Units dropdowns no longer needed
  // const [newServiceText, setNewServiceText] = useState("");
  // const [newUnitText, setNewUnitText] = useState("");
  // const handleAddService = () => {
  //   const trimmed = newServiceText.trim();
  //   if (!trimmed) return;
  //   const current = getValues("services") || [];
  //   if (!current.includes(trimmed)) setValue("services", [...current, trimmed]);
  //   setNewServiceText("");
  // };
  // const handleAddUnit = () => {
  //   const trimmed = newUnitText.trim();
  //   if (!trimmed) return;
  //   const current = getValues("units") || [];
  //   if (!current.includes(trimmed)) setValue("units", [...current, trimmed]);
  //   setNewUnitText("");
  // };

  // ✅ Field Array for reviews
  const {
    fields: reviewFields,
    append: appendReview,
    remove: removeReview,
  } = useFieldArray({ control, name: "reviews" });

  // ---- Prefill logic -------------------------------------------------

  const { data: fetchedListing } = useQuery({
    queryKey: ["nomad-listing-detail", companyId, businessId],
    enabled: !!companyId && !!businessId,
    queryFn: async () => {
      const res = await axios.get(
        `${getNomadsApiBase()}/api/company/get-listings/${companyId}?companyType=${companyType}`,
      );
      const all = Array.isArray(res.data) ? res.data : [];
      return all.find((x) => x.businessId === businessId) || null;
    },
  });

  useEffect(() => {
    const src = fetchedListing || navState.website;
    if (!src) return;

    const reviews =
      Array.isArray(src.reviews) && src.reviews.length
        ? src.reviews.map((r) => ({
            ...(r._id ? { _id: r._id } : {}),
            name: r.name || "",
            review: r.description || r.review || r.testimony || "",

            rating: Number(r.starCount ?? r.rating ?? r.rate ?? 5),
          }))
        : [];

    const splitCommaList = (value) =>
      Array.isArray(value)
        ? value
        : typeof value === "string" && value.trim()
          ? value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

    reset({
      businessId: src.businessId || businessId || `BIZ_${Date.now()}`,
      companyTitle: src.companyTitle || "",
      website: src.website || "",
      companyType: src.companyType || "",
      ratings: src.ratings ?? "",
      totalReviews: src.totalReviews ?? "",
      // totalSeats: src.totalSeats ?? "",
      latitude: src.latitude != null ? String(src.latitude) : "",
      longitude: src.longitude != null ? String(src.longitude) : "",
      country: src.country || "",
      state: src.state || "",
      city: src.city || "",
      inclusions: splitCommaList(src.inclusions),
      // services: splitCommaList(src.services),
      // units: splitCommaList(src.units),
      about: src.about || "",
      address: src.address || "",
      images: [],
      logo: [],
      googleMap: src.googleMap || "",
      reviews,
    });
  }, [navState.website, fetchedListing, businessId, reset]);

  // The listing's own logo (if it has one) — otherwise the form falls back
  // to the host's profile logo, shown separately below the upload control.
  const existingLogoUrl = (fetchedListing || navState.website)?.logo?.url || "";

  // --------------------------------------------------------------------

  // The listing's own type stays selectable; other already-added types are blocked
  const originalType = normalizeNomadListingType(
    fetchedListing?.companyType || navState.website?.companyType || companyType,
  );

  const { mutate: saveListing, isPending: isSaving } = useMutation({
    mutationFn: async (fd) => {
      const res = await axiosPriv.patch(
        "/api/listings/edit-company-listing",
        fd,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return res.data;
    },
    onSuccess: () => {
      toast.success("Listing updated successfully!");
      reset();
      navigate("/key-apps/nomad-listings");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update");
    },
  });

  const onSubmit = (values, e) => {
    const normalizedSelected = normalizeNomadListingType(values.companyType);
    const isBrandNewType =
      normalizedSelected !== originalType && !addedTypes.has(normalizedSelected);
    if (isBrandNewType && !canAddNewType) {
      toast.error(typeLimitMessage, { position: "bottom-right" });
      return;
    }

    const formEl = e?.target || formRef.current;
    const fd = new FormData(formEl);

    // required IDs
    fd.set("companyId", companyId);
    fd.set("businessId", values.businessId);

    // Falls back to "city, state, country" when left blank.
    fd.set(
      "address",
      values.address?.trim() ||
        [values.city, values.state, values.country].filter(Boolean).join(", "),
    );

    // normalize inclusions (services/units removed)
    const toCommaString = (value) =>
      (Array.isArray(value)
        ? value
        : typeof value === "string"
          ? value.split(",").map((s) => s.trim()).filter(Boolean)
          : []
      ).join(", ");
    fd.set("inclusions", toCommaString(values.inclusions));
    // fd.set("services", toCommaString(values.services));
    // fd.set("units", toCommaString(values.units));

    // normalize reviews
    const mappedReviews = (values.reviews || []).map((r) => ({
      ...(r._id ? { _id: r._id } : {}),
      name: r.name,
      review: r.review,
      starCount: Number(r.rating ?? 0),
    }));
    fd.set("reviews", JSON.stringify(mappedReviews));

    // cleanup noise from RHF fieldArray
    for (const key of Array.from(fd.keys())) {
      if (/^reviews\.\d+\./.test(key)) fd.delete(key);
    }

    if (values.images?.length) {
      values.images.forEach((file) => fd.append("images", file));
    }

    // Optional per-listing logo replacement — omitted when unchanged, so
    // the server keeps whatever logo the listing already had.
    fd.delete("logo");
    if (values.logo?.[0] instanceof File) {
      fd.append("logo", values.logo[0]);
    }

    saveListing(fd);
  };

  const handleReset = () => {
    const node = formRef.current;
    node && node.reset();
    reset();
  };

  const resetFormToEmpty = () => {
    formRef.current?.reset(); // clears native inputs (files, etc.)

    reset({
      businessId: "",
      companyType: "",
      companyTitle: "",
      website: "",
      ratings: "",
      totalReviews: "",
      // totalSeats: "",
      latitude: "",
      longitude: "",
      country: "",
      state: "",
      city: "",
      inclusions: [],
      // services: [],
      // units: [],
      about: "",
      address: "",
      images: [],
      logo: [],
      googleMap: "",
      reviews: [], // no reviews by default — business may not have any yet
    });
  };

  return (
    <div>
      <PageShell>
        {/* HEADER */}
        <ModuleHeader
          tourId="nomad-listing-header"
          icon={isViewMode ? Eye : PackageCheck}
          title={isViewMode ? "View Product" : "Edit Product"}
          subtitle={isViewMode
            ? "Viewing the details of this Wono Nomads listing."
            : "Update the details of your Wono Nomads listing."}
        />
        <form
          ref={formRef}
          data-tour="nomad-listing-form"
          encType="multipart/form-data"
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm max-md:gap-1 max-md:p-4 md:grid-cols-2"
        >
          <div className="mb-4 md:mb-0" data-tour="nomad-listing-identity">
            {/* Company Title */}
            <Controller
              name="companyTitle"
              control={control}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Company Title"
                  disabled={isViewMode}
                  maxLength={NOMAD_LISTING_LIMITS.companyTitle}
                  helperText={isViewMode ? undefined : lengthHint(field.value, NOMAD_LISTING_LIMITS.companyTitle)}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* Website URL */}
            <Controller
              name="website"
              control={control}
              rules={WEBSITE_URL_RULE}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Website URL"
                  disabled={isViewMode}
                  maxLength={NOMAD_LISTING_LIMITS.website}
                  error={!!errors.website}
                  helperText={errors?.website?.message || "Defaults to your company's registered website if left blank"}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0" data-tour="nomad-listing-company-type">
            {/* Company Type */}
            <Controller
              name="companyType"
              control={control}
              rules={{ required: "Company Type is required" }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  select
                  label="Company Type"
                  disabled={isViewMode}
                  onChange={(e) => {
                    field.onChange(e);
                    // Inclusions are fixed per company type — drop any
                    // selected ones that don't apply to the new type.
                    const allowed = new Set(AMENITIES_BY_TYPE[e.target.value] || []);
                    const current = getValues("inclusions") || [];
                    setValue("inclusions", current.filter((v) => allowed.has(v)));
                  }}
                >
                  <option value="" disabled>
                    Select Company Type
                  </option>
                  {companyTypes.map((type) => {
                    const normalized = normalizeNomadListingType(type);
                    const isBrandNewType =
                      normalized !== originalType && !addedTypes.has(normalized);
                    const disabledForTypeLimit = isBrandNewType && !canAddNewType;
                    return (
                      <option
                        key={type}
                        value={type.toLowerCase().replace(/\s+/g, "")}
                        disabled={disabledForTypeLimit}
                      >
                        {type}
                        {disabledForTypeLimit ? " (Type limit reached)" : ""}
                      </option>
                    );
                  })}
                </WebsiteFormField>
              )}
            />
          </div>
          <div className="mb-4 md:mb-0" data-tour="nomad-listing-inclusions">
            {/* Inclusions — fixed list per company type, curated on Nomads;
                can be picked but not added to. */}
            <Controller
              name="inclusions"
              control={control}
              render={({ field }) => {
                const selectedType = watch("companyType");
                const options = AMENITIES_BY_TYPE[selectedType] || [];
                return (
                  <WebsiteMultiSelectField
                    label="Inclusions"
                    value={Array.isArray(field.value) ? field.value : []}
                    onChange={field.onChange}
                    options={options}
                    disabled={isViewMode || !selectedType}
                    placeholder="Select inclusions"
                  />
                );
              }}
            />
          </div>
          {/* ===== Services / Units / Total Seats (removed — not needed) =====
          <div className="mb-4 md:mb-0">
            Services — pick from what other hosts have already used, or
            type a new one below and click Add.
            <Controller
              name="services"
              control={control}
              render={({ field }) => {
                const options = Array.from(
                  new Set([...(serviceOptions || []), ...(field.value || [])]),
                ).sort((a, b) => a.localeCompare(b));
                return (
                  <FormControl size="small" fullWidth disabled={isViewMode} ref={servicesSelectRef}>
                    <InputLabel>Services</InputLabel>
                    <Select
                      {...field}
                      multiple
                      value={field.value || []}
                      input={<OutlinedInput label="Services" />}
                      MenuProps={getMultiSelectMenuProps(servicesSelectRef)}
                      renderValue={(selected) =>
                        Array.isArray(selected) ? selected.join(", ") : ""
                      }
                    >
                      {options.map((option) => (
                        <MenuItem key={option} value={option}>
                          <Checkbox checked={field.value?.includes(option)} />
                          <ListItemText primary={option} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                );
              }}
            />
            {!isViewMode && (
              <div className="mt-1.5 flex items-center gap-2">
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Type a new service, then click Add"
                  value={newServiceText}
                  onChange={(e) => setNewServiceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddService();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddService}
                  className="shrink-0 px-3 py-2 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg text-[11px] font-pmedium uppercase tracking-wide"
                >
                  Add
                </button>
              </div>
            )}
          </div>
          <div className="mb-4 md:mb-0">
            Units — same dropdown + add-new pattern as Services.
            <Controller
              name="units"
              control={control}
              render={({ field }) => {
                const options = Array.from(
                  new Set([...(unitOptions || []), ...(field.value || [])]),
                ).sort((a, b) => a.localeCompare(b));
                return (
                  <FormControl size="small" fullWidth disabled={isViewMode} ref={unitsSelectRef}>
                    <InputLabel>Units</InputLabel>
                    <Select
                      {...field}
                      multiple
                      value={field.value || []}
                      input={<OutlinedInput label="Units" />}
                      MenuProps={getMultiSelectMenuProps(unitsSelectRef)}
                      renderValue={(selected) =>
                        Array.isArray(selected) ? selected.join(", ") : ""
                      }
                    >
                      {options.map((option) => (
                        <MenuItem key={option} value={option}>
                          <Checkbox checked={field.value?.includes(option)} />
                          <ListItemText primary={option} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                );
              }}
            />
            {!isViewMode && (
              <div className="mt-1.5 flex items-center gap-2">
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Type a new unit, then click Add"
                  value={newUnitText}
                  onChange={(e) => setNewUnitText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddUnit();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddUnit}
                  className="shrink-0 px-3 py-2 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg text-[11px] font-pmedium uppercase tracking-wide"
                >
                  Add
                </button>
              </div>
            )}
          </div>
          <div className="mb-4 md:mb-0">
            Total Seats
            <Controller
              name="totalSeats"
              control={control}
              rules={{
                min: { value: 0, message: "Total seats cannot be negative" },
              }}
              render={({ field }) => (
                <TextField
                  {...field}
                  size="small"
                  label="Total Seats"
                  type="number"
                  inputProps={{ min: 0, step: 1 }}
                  disabled={isViewMode}
                  error={!!errors.totalSeats}
                  helperText={errors?.totalSeats?.message}
                  fullWidth
                />
              )}
            />
          </div>
          */}

          <div className="mb-4 md:mb-0" data-tour="nomad-listing-address">
            {/* Address */}
            <Controller
              name="address"
              control={control}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Address"
                  multiline
                  minRows={3}
                  disabled={isViewMode}
                  maxLength={NOMAD_LISTING_LIMITS.address}
                  helperText={isViewMode ? undefined : lengthHint(field.value, NOMAD_LISTING_LIMITS.address)}
                />
              )}
            />
          </div>

          <div className="mb-4 md:mb-0">
            {/* About */}
            <Controller
              name="about"
              control={control}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="About"
                  multiline
                  minRows={3}
                  disabled={isViewMode}
                  maxLength={NOMAD_LISTING_LIMITS.about}
                  helperText={isViewMode ? undefined : lengthHint(field.value, NOMAD_LISTING_LIMITS.about)}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* Ratings */}
            <Controller
              name="ratings"
              control={control}
              rules={{
                min: { value: 1, message: "Rating must be between 1 and 5" },
                max: { value: 5, message: "Rating must be between 1 and 5" },
              }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Ratings"
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  error={!!errors.ratings}
                  helperText={errors?.ratings?.message}
                  disabled={isViewMode}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* Total Reviews */}
            <Controller
              name="totalReviews"
              control={control}
              rules={{
                min: { value: 0, message: "Total reviews cannot be negative" },
                max: { value: 500000, message: "Total reviews cannot exceed 500,000" },
                validate: (value) =>
                  value === "" ||
                  Number.isInteger(Number(value)) ||
                  "Total reviews must be a whole number",
              }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Total Reviews"
                  type="number"
                  min={0}
                  max={500000}
                  step={1}
                  error={!!errors.totalReviews}
                  helperText={errors?.totalReviews?.message}
                  disabled={isViewMode}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0" data-tour="nomad-listing-country">
            {/* Country — each listing has its own location, independent of
                the host's registered company address. */}
            <Controller
              name="country"
              control={control}
              rules={{ required: "Country is required" }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  select
                  label="Country"
                  disabled={isViewMode}
                  error={!!errors.country}
                  helperText={errors?.country?.message}
                  onChange={(e) => {
                    field.onChange(e);
                    setValue("state", "");
                    setValue("city", "");
                  }}
                >
                  <option value="" disabled>
                    Select Country
                  </option>
                  {Country.getAllCountries().map((c) => (
                    <option key={c.isoCode} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </WebsiteFormField>
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* State */}
            <Controller
              name="state"
              control={control}
              rules={{ required: "State is required" }}
              render={({ field }) => {
                const countryName = watch("country");
                const countryObj = Country.getAllCountries().find(
                  (c) => c.name === countryName,
                );
                const states = countryObj
                  ? State.getStatesOfCountry(countryObj.isoCode)
                  : [];
                return (
                  <WebsiteFormField
                    field={field}
                    select
                    label="State"
                    disabled={isViewMode || !countryObj}
                    error={!!errors.state}
                    helperText={errors?.state?.message}
                    onChange={(e) => {
                      field.onChange(e);
                      setValue("city", "");
                    }}
                  >
                    <option value="" disabled>
                      Select State
                    </option>
                    {states.map((s) => (
                      <option key={s.isoCode} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </WebsiteFormField>
                );
              }}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* City */}
            <Controller
              name="city"
              control={control}
              rules={{ required: "City is required" }}
              render={({ field }) => {
                const countryName = watch("country");
                const stateName = watch("state");
                const countryObj = Country.getAllCountries().find(
                  (c) => c.name === countryName,
                );
                const stateObj =
                  countryObj &&
                  State.getStatesOfCountry(countryObj.isoCode).find(
                    (s) => s.name === stateName,
                  );
                const cities =
                  countryObj && stateObj
                    ? City.getCitiesOfState(countryObj.isoCode, stateObj.isoCode)
                    : [];
                return (
                  <WebsiteFormField
                    field={field}
                    select
                    label="City"
                    disabled={isViewMode || !stateObj}
                    error={!!errors.city}
                    helperText={errors?.city?.message}
                  >
                    <option value="" disabled>
                      Select City
                    </option>
                    {cities.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </WebsiteFormField>
                );
              }}
            />
          </div>

          <div className="mb-4 md:mb-0" data-tour="nomad-listing-map">
            {/* Google Map URL */}
            <Controller
              name="googleMap"
              control={control}
              rules={{
                validate: (val) => {
                  const v = (val || "").trim();
                  if (!v) return true; // optional
                  const GOOGLE_MAP_REGEX =
                    /^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i;
                  return GOOGLE_MAP_REGEX.test(v) || "Enter a valid Google Maps URL";
                },
              }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  onChange={(e) => {
                    field.onChange(e);
                    const coords = extractLatLngFromMapUrl(e.target.value);
                    if (coords) {
                      setValue("latitude", coords.lat);
                      setValue("longitude", coords.lng);
                    }
                  }}
                  label="Google Map URL"
                  disabled={isViewMode}
                  helperText={errors?.googleMap?.message}
                  error={!!errors.googleMap}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* Latitude — auto-filled from the Google Map URL above when possible */}
            <Controller
              name="latitude"
              control={control}
              rules={{
                min: { value: -90, message: "Latitude must be between -90 and 90" },
                max: { value: 90, message: "Latitude must be between -90 and 90" },
              }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Latitude"
                  type="number"
                  min={-90}
                  max={90}
                  step="any"
                  error={!!errors.latitude}
                  helperText={errors?.latitude?.message}
                  disabled={isViewMode}
                />
              )}
            />
          </div>
          <div className="mb-4 md:mb-0">
            {/* Longitude — auto-filled from the Google Map URL above when possible */}
            <Controller
              name="longitude"
              control={control}
              rules={{
                min: { value: -180, message: "Longitude must be between -180 and 180" },
                max: { value: 180, message: "Longitude must be between -180 and 180" },
              }}
              render={({ field }) => (
                <WebsiteFormField
                  field={field}
                  label="Longitude"
                  type="number"
                  min={-180}
                  max={180}
                  step="any"
                  error={!!errors.longitude}
                  helperText={errors?.longitude?.message}
                  disabled={isViewMode}
                />
              )}
            />
          </div>

          {/* Images */}
          <div className="mb-4 md:mb-0" data-tour="nomad-listing-images">
            {fetchedListing?.images?.length > 0 && (
              <div className="flex gap-3 flex-wrap mb-3">
                {fetchedListing.images.map((img) => (
                  <div
                    key={img._id}
                    className="relative w-24 h-24 border rounded overflow-hidden"
                  >
                    <img
                      src={img.url}
                      alt={`Image ${img.index}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
            {!isViewMode && (
              <Controller
                name="images"
                control={control}
                render={({ field }) => (
                  <UploadMultipleFilesInput
                    {...field}
                    label="Upload New Images"
                    maxFiles={10}
                    allowedExtensions={["jpg", "jpeg", "png", "webp"]}
                    id="images"
                  />
                )}
              />
            )}
          </div>

          <div className="mb-4 md:mb-0">
            {/* Logo — optional; falls back to the company profile logo */}
            {(existingLogoUrl || profileLogoUrl) && !watch("logo")?.length && (
              <div className="mb-2 flex items-center gap-3">
                <img
                  src={existingLogoUrl || profileLogoUrl}
                  alt="Listing logo"
                  className="h-24 w-24 rounded-lg object-contain border p-1"
                />
                <p className="text-[11px] font-pmedium text-slate-500">
                  {existingLogoUrl
                    ? "This listing's current logo."
                    : "Using your company profile logo."}
                </p>
              </div>
            )}
            {!isViewMode && (
              <Controller
                name="logo"
                control={control}
                render={({ field }) => (
                  <UploadMultipleFilesInput
                    {...field}
                    label="Replace Company Logo (optional)"
                    maxFiles={1}
                    allowedExtensions={["jpg", "jpeg", "png", "webp"]}
                    id="logo"
                  />
                )}
              />
            )}
          </div>

          {/* Reviews */}
          <div className="md:col-span-2" data-tour="nomad-listing-reviews">
            <div className="py-4 border-b border-gray-300">
              <span className="text-lg font-pmedium text-primary">Reviews</span>
            </div>
            {reviewFields.map((field, index) => (
              <div
                key={field.id}
                className="rounded-lg border border-gray-300 p-4 my-3"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-pmedium">Review {index + 1}</span>
                  {!isViewMode && (
                    <button
                      type="button"
                      onClick={() => removeReview(index)}
                      className="text-red-500 hover:text-red-700 text-xs font-pmedium"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Controller
                    name={`reviews.${index}.name`}
                    control={control}
                    rules={{ required: "Name is required" }}
                    render={({ field }) => (
                      <WebsiteFormField
                        field={field}
                        label="Reviewer Name"
                        disabled={isViewMode}
                        helperText={errors?.reviews?.[index]?.name?.message}
                        error={!!errors?.reviews?.[index]?.name}
                      />
                    )}
                  />
                  <Controller
                    name={`reviews.${index}.rating`}
                    control={control}
                    rules={{
                      min: { value: 1, message: "Rating must be between 1 and 5" },
                      max: { value: 5, message: "Rating must be between 1 and 5" },
                    }}
                    render={({ field }) => (
                      <WebsiteFormField
                        field={field}
                        type="number"
                        label="Rating (1-5)"
                        disabled={isViewMode}
                        min={1}
                        max={5}
                        error={!!errors?.reviews?.[index]?.rating}
                        helperText={errors?.reviews?.[index]?.rating?.message}
                      />
                    )}
                  />
                </div>
                <div className="mt-4">
                  <Controller
                    name={`reviews.${index}.review`}
                    control={control}
                    // rules={{ required: "Review is required" }}
                    render={({ field }) => (
                      <WebsiteFormField
                        field={field}
                        label="Review"
                        multiline
                        minRows={3}
                        disabled={isViewMode}
                        helperText={errors?.reviews?.[index]?.review?.message}
                        error={!!errors?.reviews?.[index]?.review}
                      />
                    )}
                  />
                </div>
              </div>
            ))}
            {!isViewMode && (
              <div>
                <button
                  type="button"
                  onClick={() => appendReview({ ...defaultReview })}
                  className="text-[#2563EB] text-sm font-pmedium hover:underline inline-flex items-center gap-1"
                >
                  + Add Review
                </button>
              </div>
            )}
          </div>

          {/* Submit / Reset */}
          <div className="flex items-center justify-center gap-4 max-md:mt-4 max-sm:gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-3 md:col-span-2">
            {isViewMode ? (
              <button
                type="button"
                data-tour="nomad-listing-back"
                onClick={() => navigate(-1)}
                className="px-8 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50"
              >
                Back
              </button>
            ) : (
              <>
                <button data-readonly-write
                  type="submit"
                  data-tour="nomad-listing-submit"
                  disabled={isSaving}
                  className="px-8 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? "Submitting..." : "Submit"}
                </button>
                <button
                  type="button"
                  data-tour="nomad-listing-reset"
                  onClick={() => {
                    if (window.confirm("All entered data will be reset. Are you sure you want to continue?")) {
                      resetFormToEmpty();
                    }
                  }}
                  className="px-8 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/key-apps/nomad-listings")}
                  className="px-8 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider hover:bg-slate-50"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </form>
      </PageShell>
    </div>
  );
};

export default EditNomadListing;
