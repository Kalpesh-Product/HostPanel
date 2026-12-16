import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, FileText, Paperclip, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Country, State } from "country-state-city";
import { Autocomplete, TextField } from "@mui/material";
import Footer from "../../components/Footer";
import logo from "../../assets/WONO_LOGO_Black_TP.svg";
import { toast } from "sonner";
import useAuth from "../../hooks/useAuth";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import { readInviteOnboardingState } from "../../utils/inviteOnboarding";
import { getCountryBillingDefaults } from "../../lib/workspaceBilling";
import { inferWorkspaceTimeZone } from "../../lib/workspaceLocalization";
import { getCities, getStates, INVALID_CURRENCY_CODES } from "../../utils/locationApi";

interface CountryTimeZoneOption {
  zoneName: string;
  gmtOffsetName?: string;
}

interface CountryOption {
  name: string;
  isoCode: string;
  flag: string;
  currency: string;
  timezones: CountryTimeZoneOption[];
}

const getFlagUrl = (isoCode: string) =>
  `https://flagcdn.com/w40/${String(isoCode || "").toLowerCase()}.png`;

const normalizeCountryName = (value: unknown) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const countries = Country.getAllCountries();
  const byName = countries.find(
    (item) => item.name.toLowerCase() === raw.toLowerCase(),
  );
  if (byName) return byName.name;
  const byIso = countries.find(
    (item) => item.isoCode.toLowerCase() === raw.toLowerCase(),
  );
  return byIso?.name || raw;
};

const normalizeStateName = (countryName: string, value: unknown) => {
  const raw = String(value || "").trim();
  if (!raw || !countryName) return "";
  const country = Country.getAllCountries().find(
    (item) => item.name.toLowerCase() === countryName.toLowerCase(),
  );
  if (!country?.isoCode) return raw;
  const statesOfCountry = State.getStatesOfCountry(country.isoCode);
  const byName = statesOfCountry.find(
    (item) => item.name.toLowerCase() === raw.toLowerCase(),
  );
  if (byName) return byName.name;
  const byIso = statesOfCountry.find(
    (item) => item.isoCode.toLowerCase() === raw.toLowerCase(),
  );
  return byIso?.name || raw;
};

const normalizeBusinessTypes = (values: unknown): string[] => {
  const input = Array.isArray(values)
    ? values
    : String(values || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

  const aliasMap: Record<string, string> = {
    coworking: "Co-Working",
    "co-working": "Co-Working",
    "co working": "Co-Working",
    "co-working space": "Co-Working",
    "coworking space": "Co-Working",
    coliving: "Co-Living",
    "co-living": "Co-Living",
    "co living": "Co-Living",
    workation: "Workation",
    cafe: "Cafe",
    hostels: "Hostels",
    hostel: "Hostels",
    "hostel stay": "Hostels",
    "meeting room": "Meeting Rooms",
    "meeting rooms": "Meeting Rooms",
    meetings: "Meeting Rooms",
  };

  const normalized = input
    .map((item) => {
      const original = String(item || "").trim();
      const lower = original.toLowerCase();
      if (aliasMap[lower]) return aliasMap[lower];
      if (lower.includes("cowork")) return "Co-Working";
      if (lower.includes("co-work")) return "Co-Working";
      if (lower.includes("co liv") || lower.includes("coliv")) return "Co-Living";
      if (lower.includes("workation")) return "Workation";
      if (lower.includes("cafe")) return "Cafe";
      if (lower.includes("hostel")) return "Hostels";
      if (lower.includes("meeting")) return "Meeting Rooms";
      return original;
    })
    .filter(Boolean);

  return Array.from(new Set(normalized));
};

interface SetupDocument {
  url: string;
  id: string;
  name: string;
}

type SetupDocumentKind = "signedAgreement" | "businessDocument";

const SETUP_DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp";
const SETUP_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
const MAX_BUSINESS_DOCUMENTS = 5;

const workspaceSelectClassName =
  "w-full h-[42px] appearance-none rounded-xl border border-[#d2d9e5] bg-[#f2f4f8] px-3.5 pr-10 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#bcd0ff] disabled:bg-[#f2f4f8] disabled:opacity-100";

const WorkspaceSelectChevron = () => (
  <ChevronDown
    aria-hidden="true"
    size={16}
    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8d99ad]"
  />
);

const CreateWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const initialWorkspaceDetails = location.state?.workspaceDetails || {};
  const authUserEmail = String(
    ((auth.user as { email?: string } | null)?.email || ""),
  );
  const inviteOnboarding = readInviteOnboardingState();
  const activeInviteOnboarding =
    inviteOnboarding?.email &&
    inviteOnboarding.email === authUserEmail
      ? inviteOnboarding
      : null;
  const normalizedInviteCountry = normalizeCountryName(
    activeInviteOnboarding?.country || "",
  );
  const normalizedInviteState = normalizeStateName(
    normalizedInviteCountry,
    activeInviteOnboarding?.state || "",
  );
  const normalizedInviteBusinessTypes = normalizeBusinessTypes(
    activeInviteOnboarding?.businessTypes || [],
  );
  const normalizedInitialCountry = normalizeCountryName(
    location.state?.workspaceDetails?.country || normalizedInviteCountry || "",
  );
  const normalizedInitialState = normalizeStateName(
    normalizedInitialCountry,
    location.state?.workspaceDetails?.state || normalizedInviteState || "",
  );
  const initialCountryValue = String(normalizedInitialCountry).trim();
  const initialStateValue = String(normalizedInitialState).trim();
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);

  const [country, setCountry] = useState(
    normalizedInitialCountry || "",
  );
  const [stateName, setStateName] = useState(
    normalizedInitialState || "",
  );
  const [city, setCity] = useState(
    location.state?.workspaceDetails?.city || activeInviteOnboarding?.city || "",
  );
  const [timezone, setTimezone] = useState(
    String(initialWorkspaceDetails.timezone || "").trim(),
  );
  const [currency, setCurrency] = useState(
    String(initialWorkspaceDetails.currency || "").trim().toUpperCase(),
  );
  const [address, setAddress] = useState(
    location.state?.workspaceDetails?.address || "",
  );
  const [workspaceName, setWorkspaceName] = useState(
    location.state?.workspaceDetails?.workspaceName || "",
  );
  const [businessName, setBusinessName] = useState(
    location.state?.workspaceDetails?.businessName ||
      activeInviteOnboarding?.businessName ||
      "",
  );
  const [brandName, setBrandName] = useState(
    location.state?.workspaceDetails?.brandName || "",
  );
  const [businessTypes, setBusinessTypes] = useState<string[]>(
    Array.isArray(location.state?.workspaceDetails?.businessTypes)
      ? normalizeBusinessTypes(location.state.workspaceDetails.businessTypes)
      : Array.isArray(normalizedInviteBusinessTypes)
      ? normalizedInviteBusinessTypes
      : [],
  );
  const [isBusinessTypeOpen, setIsBusinessTypeOpen] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const businessTypeDropdownRef = useRef<HTMLDivElement | null>(null);
  const timezoneTouchedRef = useRef(false);
  const [workspaceNameStatus, setWorkspaceNameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const [workspaceNameMessage, setWorkspaceNameMessage] = useState("");
  const initialAgreementState = location.state?.workspaceDetails?.agreement || {};
  const [agreementInfo, setAgreementInfo] = useState<{ url: string; name: string } | null>(
    null,
  );
  const [isAgreementLoaded, setIsAgreementLoaded] = useState(false);
  const [agreementAccepted, setAgreementAccepted] = useState(
    Boolean(initialAgreementState.accepted),
  );
  const [signedDocument, setSignedDocument] = useState<SetupDocument | null>(
    initialAgreementState.signedDocument || null,
  );
  const [businessDocuments, setBusinessDocuments] = useState<SetupDocument[]>(
    Array.isArray(initialAgreementState.businessDocuments)
      ? initialAgreementState.businessDocuments
      : [],
  );
  const [uploadingKind, setUploadingKind] = useState<SetupDocumentKind | "">("");
  const selectedPlanFromInviteOrState =
    location.state?.selectedPlan || activeInviteOnboarding?.selectedPlan || "basic";
  const billingCycleFromInviteOrState =
    location.state?.billingCycle || activeInviteOnboarding?.billingCycle || "monthly";
  const isAdditionalWorkspaceMode = Boolean(location.state?.additionalWorkspaceMode);
  // An additional unit belongs to a company that already accepted, so the
  // agreement/documents section is only for the founder's first unit.
  const showAgreementSection = !isAdditionalWorkspaceMode;
  const selectedCountryOption =
    countries.find((item) => item.name === country) || null;
  const timezoneOptions = Array.from(
    new Map(
      (selectedCountryOption?.timezones || [])
        .filter((item) => item?.zoneName)
        .map((item) => [item.zoneName, item]),
    ).values(),
  );
  const currencyOptions = Array.from(
    new Set(
      countries
        .map((item) => item.currency)
        .filter((code) => Boolean(code) && !INVALID_CURRENCY_CODES.has(code)),
    ),
  ).sort((a, b) => a.localeCompare(b));
  const hasLockedInviteCountry = Boolean(normalizedInviteCountry);
  const hasLockedInviteState = Boolean(
    normalizedInviteState &&
      states.some((item) => item.toLowerCase() === normalizedInviteState.toLowerCase()),
  );
  const hasLockedInviteCity = Boolean(
    activeInviteOnboarding?.city &&
      cities.some(
        (item) =>
          item.toLowerCase() ===
          String(activeInviteOnboarding.city || "").trim().toLowerCase(),
      ),
  );
  const hasLockedInviteBusinessTypes = Boolean(
    activeInviteOnboarding?.businessTypes?.length &&
      businessTypes.length,
  );
  const isCompanyNameLocked = Boolean(
    activeInviteOnboarding?.businessName ||
      (isAdditionalWorkspaceMode && businessName.trim()),
  );

  const [isCountriesLoading, setIsCountriesLoading] = useState(false);
  const [isStatesLoading, setIsStatesLoading] = useState(false);
  const [isCitiesLoading, setIsCitiesLoading] = useState(false);
  const allBusinessTypes = [
    "Co-Working",
    "Co-Living",
    "Workation",
    "Cafe",
    "Hostels",
    "Meeting Rooms",
  ];

  const toggleBusinessType = (type: string) => {
    setBusinessTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
  };

  const businessTypeLabel =
    businessTypes.length > 0
      ? businessTypes.join(", ")
      : "Select your Business Types";

  const requiredFieldValues = {
    workspaceName: workspaceName.trim(),
    businessName: businessName.trim(),
    brandName: brandName.trim(),
    address: address.trim(),
    country: country.trim(),
    stateName: stateName.trim(),
    city: city.trim(),
    businessTypes: businessTypes.length ? businessTypes.join(",") : "",
    timezone: timezone.trim(),
    currency: currency.trim(),
    // Only required when staff attached an agreement to the invite.
    agreementAccepted: showAgreementSection && agreementInfo && !agreementAccepted ? "" : "yes",
    signedAgreement: showAgreementSection && agreementInfo && !signedDocument ? "" : "yes",
    // At least one document that verifies the business is always required.
    businessDocument: showAgreementSection && businessDocuments.length === 0 ? "" : "yes",
  };

  const isFieldMissing = (field: keyof typeof requiredFieldValues) =>
    showValidationErrors && !requiredFieldValues[field];

  const requiredMark = <span className="text-rose-600" aria-hidden="true"> *</span>;

  const focusField = (field: keyof typeof requiredFieldValues) => {
    const target = document.getElementById(`workspace-${field}`);
    target?.focus();
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  useEffect(() => {
    let active = true;
    const loadCountries = async () => {
      try {
        setIsCountriesLoading(true);
        const result = Country.getAllCountries()
          .map((item) => ({
            name: item.name,
            isoCode: item.isoCode,
            flag: item.flag,
            currency: String(item.currency || "").trim().toUpperCase(),
            timezones: Array.isArray(item.timezones)
              ? item.timezones.map((entry) => ({
                  zoneName: String(entry.zoneName || "").trim(),
                  gmtOffsetName: String(entry.gmtOffsetName || "").trim(),
                }))
              : [],
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (active) setCountries(result);
      } catch (error: unknown) {
        if (active) {
          toast.error(
            error instanceof Error ? error.message : "Failed to load countries.",
          );
        }
      } finally {
        if (active) setIsCountriesLoading(false);
      }
    };
    loadCountries();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedCountryOption) {
      setTimezone("");
      setCurrency("");
      return;
    }

    const availableZones = selectedCountryOption.timezones
      .map((item) => item.zoneName)
      .filter(Boolean);
    const shouldResetForCountry = country !== initialCountryValue;
    const inferredTimezone = inferWorkspaceTimeZone({
      countryCode: selectedCountryOption.isoCode,
      countryName: selectedCountryOption.name,
      stateName,
      cityName: city,
      availableTimeZones: availableZones,
    });
    const nextTimezone = availableZones.includes(inferredTimezone)
      ? inferredTimezone
      : availableZones[0] || "UTC";
    if (shouldResetForCountry || !availableZones.includes(timezone) || !timezoneTouchedRef.current) {
      setTimezone(nextTimezone);
    }
    if (shouldResetForCountry || !currency) {
      setCurrency(selectedCountryOption.currency || "USD");
    }
  }, [city, country, currency, initialCountryValue, selectedCountryOption, stateName, timezone]);

  useEffect(() => {
    let active = true;
    if (!country) {
      setStates([]);
      setStateName("");
      setCities([]);
      setCity("");
      return;
    }

    const loadStates = async () => {
      try {
        setIsStatesLoading(true);
        setStates([]);
        if (country !== initialCountryValue) {
          setStateName("");
          setCities([]);
          setCity("");
        }
        const result = await getStates(country);
        if (active) setStates(result);
      } catch (error: unknown) {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Failed to load states.");
        }
      } finally {
        if (active) setIsStatesLoading(false);
      }
    };
    loadStates();

    return () => {
      active = false;
    };
  }, [country, initialCountryValue]);

  useEffect(() => {
    let active = true;
    if (!country || !stateName) {
      setCities([]);
      setCity("");
      return;
    }

    const loadCities = async () => {
      try {
        setIsCitiesLoading(true);
        setCities([]);
        if (stateName !== initialStateValue) {
          setCity("");
        }
        const result = await getCities(country, stateName);
        if (active) setCities(result);
      } catch (error: unknown) {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Failed to load cities.");
        }
      } finally {
        if (active) setIsCitiesLoading(false);
      }
    };
    loadCities();

    return () => {
      active = false;
    };
  }, [country, stateName, initialStateValue]);

  useEffect(() => {
    const normalized = workspaceName.trim();
    if (!normalized) {
      setWorkspaceNameStatus("idle");
      setWorkspaceNameMessage("");
      return;
    }
    setWorkspaceNameStatus("checking");
    const timeoutId = setTimeout(async () => {
      try {
        const response = await axiosPrivate.get("/api/workspaces/validate-name", {
          params: { workspaceName: normalized },
        });
        const apiAvailable = response?.data?.data?.available;
        const rootAvailable = response?.data?.available;
        const available =
          typeof apiAvailable === "boolean"
            ? apiAvailable
            : typeof rootAvailable === "boolean"
            ? rootAvailable
            : null;
        if (available === null) {
          setWorkspaceNameStatus("idle");
          setWorkspaceNameMessage(
            "Could not confirm name availability right now. We'll re-check on continue.",
          );
          return;
        }
        setWorkspaceNameStatus(available ? "available" : "taken");
        setWorkspaceNameMessage(
          available ? "Unit name is available." : "Unit name already taken.",
        );
      } catch (error: unknown) {
        const message = (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message;
        setWorkspaceNameStatus("idle");
        setWorkspaceNameMessage(
          message || "Unable to validate unit name right now. We'll re-check on continue.",
        );
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [axiosPrivate, workspaceName]);

  useEffect(() => {
    if (!showAgreementSection) {
      setIsAgreementLoaded(true);
      return;
    }
    let active = true;
    const loadAgreement = async () => {
      try {
        const response = await axiosPrivate.get("/api/workspaces/setup-agreement");
        if (active) setAgreementInfo(response?.data?.agreement || null);
      } catch {
        if (active) {
          toast.error("Couldn't load your agreement. Refresh the page to try again.");
        }
      } finally {
        if (active) setIsAgreementLoaded(true);
      }
    };
    loadAgreement();
    return () => {
      active = false;
    };
  }, [axiosPrivate, showAgreementSection]);

  const uploadSetupDocument = async (
    kind: SetupDocumentKind,
    file: File | undefined,
  ): Promise<SetupDocument | null> => {
    if (!file) return null;
    if (file.size > SETUP_DOCUMENT_MAX_BYTES) {
      toast.error("Each file must be 10 MB or smaller.");
      return null;
    }
    const formData = new FormData();
    formData.append("kind", kind);
    formData.append("file", file);
    try {
      setUploadingKind(kind);
      const response = await axiosPrivate.post("/api/workspaces/setup-documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return (response?.data?.document as SetupDocument) || null;
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } }; message?: string })
        ?.response?.data?.message;
      toast.error(message || "Failed to upload the file. Please try again.");
      return null;
    } finally {
      setUploadingKind("");
    }
  };

  const handleSignedAgreementPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const uploaded = await uploadSetupDocument("signedAgreement", file);
    if (uploaded) setSignedDocument(uploaded);
  };

  const handleBusinessDocumentPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (businessDocuments.length >= MAX_BUSINESS_DOCUMENTS) {
      toast.error(`You can add up to ${MAX_BUSINESS_DOCUMENTS} business documents.`);
      return;
    }
    const uploaded = await uploadSetupDocument("businessDocument", file);
    if (uploaded) setBusinessDocuments((prev) => [...prev, uploaded]);
  };

  useEffect(() => {
    if (!isBusinessTypeOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        businessTypeDropdownRef.current &&
        !businessTypeDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBusinessTypeOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isBusinessTypeOpen]);

  return (
    <div className="min-h-screen bg-white text-[#0f172a] font-['Poppins'] flex flex-col">
      <div className="shadow-md bg-white/80 backdrop-blur-md">
        <div className="max-w-[80rem] mx-auto px-4 sm:px-6 lg:px-0">
          <div className="flex items-center py-3">
            <a href="https://wono.co">
              <img src={logo} alt="wono" className="w-28 sm:w-36 h-auto" />
            </a>
          </div>
        </div>
      </div>

      <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 pb-12">
        <div className="w-full max-w-[900px] mx-auto">
          <div className="mb-8 sm:mb-10">
          <p className="text-[10px] font-pmedium tracking-[0.22em] text-[#8da0bd] uppercase mb-4">
            Progress
          </p>
          <div className="flex flex-col md:flex-row md:items-center w-full gap-4 md:gap-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#dce9ff] flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#2d67f0] text-white text-sm font-bold flex items-center justify-center">
                  1
                </div>
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-pmedium text-[#233552]">Business Location</span>
                <span className="text-[11px] text-[#6d9bff] font-pmedium">
                  Current step
                </span>
              </div>
            </div>

            <div className="hidden md:block flex-1 h-px bg-[#2d67f0] mx-4 md:mx-6" />

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border border-[#c8cfda] bg-transparent text-[#c8cfda] text-sm font-pmedium flex items-center justify-center">
                2
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-pmedium text-[#233552]">Finalize Setup</span>
                <span className="text-[11px] text-[#9aa8bc] font-pmedium">Next</span>
              </div>
            </div>

          </div>
        </div>

          <div className="text-center mb-6 sm:mb-7">
            <h1 className="text-center text-3xl font-play min-h-[3.5rem]">
              CREATE NEW BUSINESS LOCATION
            </h1>
          <p className="text-sm md:text-[15px] font-pmedium text-[#63738d]">
            Start with the main identity of your business location. You can still refine and
            expand it after setup.
          </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setShowValidationErrors(true);
              const firstMissingField = (Object.keys(requiredFieldValues) as Array<
                keyof typeof requiredFieldValues
              >).find((field) => !requiredFieldValues[field]);
              if (firstMissingField) {
                focusField(firstMissingField);
                toast.error("Please complete the highlighted required field.");
                return;
              }
              if (showAgreementSection && !isAgreementLoaded) {
                toast.error("Please wait while we load your agreement.");
                return;
              }
              if (uploadingKind) {
                toast.error("Please wait for the upload to finish.");
                return;
              }
              if (workspaceNameStatus === "checking") {
                focusField("workspaceName");
                toast.error("Please wait while we check the unit name.");
                return;
              }
              if (workspaceNameStatus === "taken") {
                focusField("workspaceName");
                toast.error("Unit name already taken.");
                return;
              }
              navigate("/create-workspace/finalize", {
                state: {
                  workspaceDetails: {
                    workspaceName,
                    businessName,
                    brandName,
                    country,
                    countryCode: selectedCountryOption?.isoCode || "",
                    state: stateName,
                    city,
                    timezone,
                    currency,
                    billing: getCountryBillingDefaults(selectedCountryOption?.isoCode || "", stateName),
                    address,
                    businessTypes,
                    ...(showAgreementSection
                      ? {
                          agreement: {
                            accepted: Boolean(agreementInfo && agreementAccepted),
                            agreementName: agreementInfo?.name || "",
                            agreementUrl: agreementInfo?.url || "",
                            signedDocument,
                            businessDocuments,
                          },
                        }
                      : {}),
                  },
                  selectedPlan: selectedPlanFromInviteOrState,
                  billingCycle: billingCycleFromInviteOrState,
                  additionalWorkspaceMode: isAdditionalWorkspaceMode,
                },
              });
            }}
            className="space-y-4"
          >
          <div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-5">
              <div className="flex flex-col">
                <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                  Unit Name{requiredMark}
                </label>
                <input
                  id="workspace-workspaceName"
                  type="text"
                  placeholder="Enter Company Name Unit - 1"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  aria-required="true"
                  aria-invalid={isFieldMissing("workspaceName") || workspaceNameStatus === "taken"}
                  className={`w-full h-[42px] rounded-xl border bg-[#f2f4f8] px-3.5 text-[13px] placeholder:text-slate-500 font-pmedium text-slate-700 focus:outline-none focus:ring-2 ${isFieldMissing("workspaceName") || workspaceNameStatus === "taken" ? "border-rose-500 focus:ring-rose-200" : "border-[#d2d9e5] focus:ring-[#bcd0ff]"}`}
                />
                {isFieldMissing("workspaceName") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Unit name is required.</p> : null}
                {workspaceNameStatus !== "idle" ? (
                  <p
                    className={`mt-1 text-[11px] font-pmedium ${
                      workspaceNameStatus === "available" ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {workspaceNameStatus === "checking" ? "Checking unit name..." : workspaceNameMessage}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col">
                <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                  Company Name{requiredMark}
                </label>
                <input
                  id="workspace-businessName"
                  type="text"
                  placeholder="Enter company name"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  disabled={isCompanyNameLocked}
                  aria-required="true"
                  aria-invalid={isFieldMissing("businessName")}
                  className={`w-full h-[42px] rounded-xl border bg-[#f2f4f8] px-3.5 text-[13px] placeholder:text-slate-500 font-pmedium text-slate-700 focus:outline-none focus:ring-2 ${isFieldMissing("businessName") ? "border-rose-500 focus:ring-rose-200" : "border-[#d2d9e5] focus:ring-[#bcd0ff]"}`}
                />
                {isFieldMissing("businessName") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Company name is required.</p> : null}
              </div>

              <div className="flex flex-col">
                <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                  Brand Name{requiredMark}
                </label>
                <input
                  id="workspace-brandName"
                  type="text"
                  placeholder="Enter brand name"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  aria-required="true"
                  aria-invalid={isFieldMissing("brandName")}
                  className={`w-full h-[42px] rounded-xl border bg-[#f2f4f8] px-3.5 text-[13px] placeholder:text-slate-500 font-pmedium text-slate-700 focus:outline-none focus:ring-2 ${isFieldMissing("brandName") ? "border-rose-500 focus:ring-rose-200" : "border-[#d2d9e5] focus:ring-[#bcd0ff]"}`}
                />
                {isFieldMissing("brandName") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Brand name is required.</p> : null}
              </div>
            </div>
            <p className="text-[13px] font-pmedium text-[#63738d] mt-3">
              This is the main name your members will see throughout the platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
            <div className="flex flex-col md:col-span-2">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                Address{requiredMark}
              </label>
              <input
                id="workspace-address"
                type="text"
                placeholder="Enter your address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-required="true"
                aria-invalid={isFieldMissing("address")}
                className={`w-full h-[42px] rounded-xl border bg-[#f2f4f8] px-3.5 text-[13px] placeholder:text-slate-500 font-pmedium text-slate-700 focus:outline-none focus:ring-2 ${isFieldMissing("address") ? "border-rose-500 focus:ring-rose-200" : "border-[#d2d9e5] focus:ring-[#bcd0ff]"}`}
              />
              {isFieldMissing("address") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Address is required.</p> : null}
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                Country{requiredMark}
              </label>
                <Autocomplete
                    options={countries}
                    value={selectedCountryOption}
                    onChange={(_, newValue) => {
                      timezoneTouchedRef.current = false;
                      setCountry(newValue?.name || "");
                    }}
                  disabled={isCountriesLoading || hasLockedInviteCountry}
                  popupIcon={<ChevronDown size={16} />}
                  getOptionLabel={(option) => option.name}
                  isOptionEqualToValue={(option, value) => option.isoCode === value.isoCode}
                  noOptionsText="No countries found"
                  sx={{
                    "& .MuiAutocomplete-paper": {
                      marginTop: "6px",
                      borderRadius: "8px",
                      boxShadow: "0 8px 32px rgba(15, 23, 42, 0.15)",
                    },
                    "& .MuiAutocomplete-endAdornment": {
                      right: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      gap: "2px",
                    },
                    "& .MuiAutocomplete-clearIndicator, & .MuiAutocomplete-popupIndicator": {
                      padding: "4px",
                    },
                    "& .MuiAutocomplete-listbox": {
                      padding: "8px 0px",
                    },
                    "& .MuiAutocomplete-option": {
                      minHeight: "44px !important",
                      padding: "8px 16px 8px 24px !important",
                      borderRadius: "12px",
                      // 1. THIS ADDS THE VERTICAL GAP BETWEEN ROWS
                      marginBottom: "8px !important", 
                    },
                    "& .MuiAutocomplete-option:last-of-type": {
                      marginBottom: "0 !important",
                    },
                  }}
                    renderOption={(props, option) => (
                      <li
                        {...props}
                        key={option.isoCode}
                        // 2. ADDED ${props.className} SO THE MARGIN-BOTTOM ABOVE ACTUALLY APPLIES
                        className={`${props.className} flex items-center font-pmedium gap-4 text-[13px] text-[#334155]`}
                      >
                        <img
                          src={getFlagUrl(option.isoCode)}
                          alt={`${option.name} flag`}
                          className="h-4 w-6 shrink-0 rounded-[3px] object-cover shadow-sm"
                          loading="lazy"
                        />
                        <span className="leading-none font-pmedium tracking-[0.01em]">{option.name}</span>
                      </li>
                    )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    id="workspace-country"
                    placeholder={isCountriesLoading ? "Loading countries..." : "Select country"}
                    variant="outlined"
                    error={isFieldMissing("country")}
                    helperText={isFieldMissing("country") ? "Country is required." : undefined}
                    inputProps={{ ...params.inputProps, "aria-required": true }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        minHeight: "32px",
                        height: "42px",
                        borderRadius: "12px",
                        backgroundColor: "#f2f4f8",
                        fontSize: "13px",
                        fontFamily: "Poppins-SemiBold",
                        fontWeight: 700,
                        color: "#334155",
                        paddingLeft: "6px",
                        paddingRight: "8px",
                        alignItems: "center",
                        "& fieldset": {
                          borderColor: "#d2d9e5",
                        },
                        "&:hover fieldset": {
                          borderColor: "#d2d9e5",
                        },
                        "&.Mui-focused fieldset": {
                          borderColor: "#bcd0ff",
                          boxShadow: "0 0 0 2px rgba(188, 208, 255, 0.45)",
                        },
                        "&.Mui-disabled": {
                          opacity: 1,
                        },
                      },
                      "& .MuiOutlinedInput-input": {
                        padding: "4px 8px",
                        fontFamily: "Poppins-SemiBold",
                        fontWeight: 600,
                        color: "#334155",
                        "&::placeholder": {
                          color: "#64748b",
                          opacity: 1,
                          fontFamily: "Poppins-SemiBold",
                        },
                      },
                      "& .MuiInputBase-input.Mui-disabled": {
                        WebkitTextFillColor: "#334155",
                        color: "#334155",
                        opacity: 1,
                        fontWeight: 600,
                      },
                      "& .MuiAutocomplete-input": {
                        minWidth: "36px",
                      },
                    }}
                    InputProps={{
                      ...params.InputProps,
                      startAdornment: selectedCountryOption ? (
                        <div className="flex font-pmedium items-center gap-2 pl-1">
                          <img
                            src={getFlagUrl(selectedCountryOption.isoCode)}
                            alt={`${selectedCountryOption.name} flag`}
                            className="h-4 w-6 shrink-0 rounded-[2px] font-pmedium object-cover shadow-sm"
                          />
                          {params.InputProps.startAdornment}
                        </div>
                      ) : (
                        params.InputProps.startAdornment
                      ),
                    }}
                  />
                )}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                State{requiredMark}
              </label>
              <div className="relative">
                <select
                  id="workspace-stateName"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  disabled={!country || isStatesLoading || hasLockedInviteState}
                  aria-required="true"
                  aria-invalid={isFieldMissing("stateName")}
                  className={`${workspaceSelectClassName} text-slate-700 font-pmedium ${isFieldMissing("stateName") ? "border-rose-500 ring-2 ring-rose-200" : ""}`}
                  style={{
                    WebkitTextFillColor: "",
                  }}
                >
                  <option value="">
                    {!country
                      ? "Select country first"
                      : isStatesLoading
                      ? "Loading states..."
                      : "Select state"}
                  </option>
                  {states.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <WorkspaceSelectChevron />
              </div>
              {isFieldMissing("stateName") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">State is required.</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                City{requiredMark}
              </label>
              <div className="relative">
                <select
                  id="workspace-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={
                    !country || !stateName || isCitiesLoading || hasLockedInviteCity
                  }
                  aria-required="true"
                  aria-invalid={isFieldMissing("city")}
                  className={`${workspaceSelectClassName} text-slate-700 font-pmedium ${isFieldMissing("city") ? "border-rose-500 ring-2 ring-rose-200" : ""}`}
                  style={{
                    WebkitTextFillColor: "",
                  }}
                >
                  <option value="">
                    {!country || !stateName
                      ? "Select country and state first"
                      : isCitiesLoading
                      ? "Loading cities..."
                      : "Select city"}
                  </option>
                  {cities.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <WorkspaceSelectChevron />
              </div>
              {isFieldMissing("city") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">City is required.</p> : null}
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                Type of Vertical{requiredMark}
              </label>
              <div ref={businessTypeDropdownRef} className="relative">
                <button
                  id="workspace-businessTypes"
                  type="button"
                  aria-required="true"
                  aria-invalid={isFieldMissing("businessTypes")}
                  onClick={() => {
                    if (hasLockedInviteBusinessTypes) return;
                    setIsBusinessTypeOpen((prev) => !prev);
                  }}
                  disabled={hasLockedInviteBusinessTypes}
                  className={`w-full h-[42px] rounded-xl border bg-[#f2f4f8] px-3.5 text-[13px] text-slate-700 font-pmedium text-left flex items-center justify-between focus:outline-none focus:ring-2 ${isFieldMissing("businessTypes") ? "border-rose-500 focus:ring-rose-200" : "border-[#d2d9e5] focus:ring-[#bcd0ff]"}`}
                >
                  <span className="text-slate-700">
                    {businessTypeLabel}
                  </span>
                  <ChevronDown size={16} className="shrink-0 text-[#8d99ad]" />
                </button>

                {isBusinessTypeOpen && (
                  <div className="absolute z-20 mt-1 w-full rounded-xl border font-pmedium border-[#d2d9e5] bg-white shadow-lg p-3 max-h-52 overflow-auto">
                    <div className="grid grid-cols-1 gap-y-2">
                      {allBusinessTypes.map((type) => (
                        <label
                          key={type}
                          className="inline-flex items-center gap-2 text-[13px] text-[#334155] cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={businessTypes.includes(type)}
                            onChange={() => toggleBusinessType(type)}
                            className="h-3.5 w-3.5 accent-[#7d9de8]"
                          />
                          <span>{type}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {isFieldMissing("businessTypes") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Select at least one business vertical.</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                Timezone{requiredMark}
              </label>
              <div className="relative">
                  <select
                    id="workspace-timezone"
                    value={timezone}
                    onChange={(event) => {
                      timezoneTouchedRef.current = true;
                      setTimezone(event.target.value);
                    }}
                    disabled={!country}
                    aria-required="true"
                    aria-invalid={isFieldMissing("timezone")}
                  className={`${workspaceSelectClassName} text-slate-700 font-pmedium ${isFieldMissing("timezone") ? "border-rose-500 ring-2 ring-rose-200" : ""}`}
                >
                  <option value="">Select timezone</option>
                  {timezoneOptions.map((item) => (
                    <option key={item.zoneName} value={item.zoneName}>
                      {item.zoneName}{item.gmtOffsetName ? ` (${item.gmtOffsetName})` : ""}
                    </option>
                  ))}
                  {!timezoneOptions.length && country ? <option value="UTC">UTC</option> : null}
                </select>
                <WorkspaceSelectChevron />
              </div>
              {isFieldMissing("timezone") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Timezone is required.</p> : null}
              <p className="mt-1 text-[11px] font-pmedium text-[#7b8ba3]">
                Used for bookings, attendance, reminders, and reports regardless of the server timezone.
              </p>
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                Currency{requiredMark}
              </label>
              <div className="relative">
                <select
                  id="workspace-currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  disabled={!country}
                  aria-required="true"
                  aria-invalid={isFieldMissing("currency")}
                  className={`${workspaceSelectClassName} text-slate-700 font-pmedium ${isFieldMissing("currency") ? "border-rose-500 ring-2 ring-rose-200" : ""}`}
                >
                  <option value="">Select currency</option>
                  {currencyOptions.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
                <WorkspaceSelectChevron />
              </div>
              {isFieldMissing("currency") ? <p className="mt-1 text-[11px] font-pmedium text-rose-600">Currency is required.</p> : null}
              <p className="mt-1 text-[11px] font-pmedium text-[#7b8ba3]">
                Defaults from the selected country and can be confirmed by the founder.
              </p>
            </div>
          </div>

          {showAgreementSection ? (
            <div className="rounded-2xl border border-[#d9e1ec] bg-[#f7f9fc] p-4 md:p-5 space-y-4">
              <div>
                <p className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67]">
                  Agreement &amp; Documents
                </p>
                <p className="mt-1 text-[12px] font-pmedium text-[#63738d]">
                  {agreementInfo
                    ? "Read the agreement, fill it in, then upload the completed copy below. Also upload a document that verifies your business."
                    : "Upload a document that verifies your business, such as a registration certificate or licence."}
                </p>
              </div>

              {agreementInfo ? (
                <a
                  href={agreementInfo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#c8d6f2] bg-white px-3.5 py-2.5 text-[13px] font-pmedium text-[#2d67f0] hover:bg-[#eef3ff]"
                >
                  <FileText size={16} />
                  <span className="break-all">View agreement (PDF) · {agreementInfo.name}</span>
                </a>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                <div className="flex flex-col">
                  <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                    {agreementInfo ? "Filled-in Agreement" : "Agreement Document"}
                    {agreementInfo ? requiredMark : null}
                  </label>
                  {signedDocument ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d2d9e5] bg-white px-3.5 py-2.5">
                      <a
                        href={signedDocument.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-w-0 items-center gap-2 text-[13px] font-pmedium text-[#334155] hover:underline"
                      >
                        <Paperclip size={14} className="shrink-0 text-[#8d99ad]" />
                        <span className="truncate">{signedDocument.name}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setSignedDocument(null)}
                        aria-label="Remove agreement document"
                        className="shrink-0 text-[#8d99ad] hover:text-rose-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <label
                      className={`flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed bg-white px-3.5 text-[13px] font-pmedium text-[#63738d] hover:border-[#2d67f0] hover:text-[#2d67f0] ${isFieldMissing("signedAgreement") ? "border-rose-500" : "border-[#c2ccdc]"}`}
                    >
                      <Paperclip size={14} />
                      {uploadingKind === "signedAgreement" ? "Uploading..." : "Upload agreement"}
                      <input
                        id="workspace-signedAgreement"
                        type="file"
                        accept={SETUP_DOCUMENT_ACCEPT}
                        className="sr-only"
                        disabled={Boolean(uploadingKind)}
                        onChange={handleSignedAgreementPick}
                      />
                    </label>
                  )}
                  {isFieldMissing("signedAgreement") ? (
                    <p className="mt-1 text-[11px] font-pmedium text-rose-600">
                      Upload the filled-in agreement.
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] md:text-xs font-pmedium tracking-[0.16em] uppercase text-[#3d4d67] mb-2">
                    Business Documents{requiredMark}
                  </label>
                  <div className="space-y-2">
                    {businessDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#d2d9e5] bg-white px-3.5 py-2.5"
                      >
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-w-0 items-center gap-2 text-[13px] font-pmedium text-[#334155] hover:underline"
                        >
                          <Paperclip size={14} className="shrink-0 text-[#8d99ad]" />
                          <span className="truncate">{doc.name}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setBusinessDocuments((prev) => prev.filter((item) => item.id !== doc.id))
                          }
                          aria-label={`Remove ${doc.name}`}
                          className="shrink-0 text-[#8d99ad] hover:text-rose-600"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                    {businessDocuments.length < MAX_BUSINESS_DOCUMENTS ? (
                      <label className="flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#c2ccdc] bg-white px-3.5 text-[13px] font-pmedium text-[#63738d] hover:border-[#2d67f0] hover:text-[#2d67f0]">
                        <Paperclip size={14} />
                        {uploadingKind === "businessDocument" ? "Uploading..." : "Add a document"}
                        <input
                          id="workspace-businessDocument"
                          type="file"
                          accept={SETUP_DOCUMENT_ACCEPT}
                          className="sr-only"
                          disabled={Boolean(uploadingKind)}
                          onChange={handleBusinessDocumentPick}
                        />
                      </label>
                    ) : null}
                  </div>
                  {isFieldMissing("businessDocument") ? (
                    <p className="mt-1 text-[11px] font-pmedium text-rose-600">
                      Upload at least one business document.
                    </p>
                  ) : null}
                  <p className="mt-1 text-[11px] font-pmedium text-[#7b8ba3]">
                    Any business-related document that verifies your business. PDF, Word or image, up to 10 MB each.
                  </p>
                </div>
              </div>

              {agreementInfo ? (
                <div>
                  <label className="inline-flex items-start gap-2.5 cursor-pointer select-none text-[13px] font-pmedium text-[#334155]">
                    <input
                      id="workspace-agreementAccepted"
                      type="checkbox"
                      checked={agreementAccepted}
                      onChange={(event) => setAgreementAccepted(event.target.checked)}
                      aria-required="true"
                      aria-invalid={isFieldMissing("agreementAccepted")}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#2d67f0]"
                    />
                    <span>
                      I have read and agree to this{" "}
                      <a
                        href={agreementInfo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2d67f0] underline"
                      >
                        agreement
                      </a>
                      .{requiredMark}
                    </span>
                  </label>
                  {isFieldMissing("agreementAccepted") ? (
                    <p className="mt-1 text-[11px] font-pmedium text-rose-600">
                      You need to accept the agreement to continue.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="pt-5 border-t border-[#e1e6ef] mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-[13px] font-pmedium text-[#63738d]">
              You can update these details later from workspace settings.
            </p>
            <button
              type="submit"
              className="h-10 w-full sm:w-auto px-7 rounded-xl bg-[#2d67f0] hover:bg-[#2558d5] transition-colors text-white text-[13px] font-pmedium inline-flex items-center justify-center gap-2"
            >
              Continue <ArrowRight size={16} />
            </button>
          </div>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CreateWorkspacePage;
