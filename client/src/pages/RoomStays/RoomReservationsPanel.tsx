import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarCheck, CalendarClock, IdCard, Loader2, LogIn, Phone, Plus, ShieldCheck, Upload, Wallet, X, XCircle } from "lucide-react";
import { useAppConfirm } from "../../components/app/AppConfirmProvider";
import DatePickerField from "../../components/ui/DatePickerField";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import DataTable from "../../components/page/DataTable";
import FilterSelect from "../../components/page/FilterSelect";
import { statusPillClass } from "../../lib/status-pill";
import { getCities, getCountries, getStates } from "../../utils/locationApi";
import {
  checkInRoomStayBooking,
  createRoomBooking,
  getGuestRooms,
  getRoomBookings,
  updateRoomBookingStatus,
  type GuestRoom,
  type GuestRoomType,
  type RoomStayBooking,
  type RoomStayBookingRoom,
  type RoomStayStatus,
} from "../../services/roomStays";

const GENDERS = ["Male", "Female", "Other"];
const roomOf = (booking: RoomStayBooking): RoomStayBookingRoom | null =>
  booking.roomId && typeof booking.roomId === "object" ? booking.roomId : null;

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-pmedium uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1 text-[11px] font-pmedium text-slate-900">{value}</p>
    </div>
  );
}

const ID_PROOF_TYPES = ["Aadhaar", "Passport", "Driving License", "Voter ID", "Other"];
const PAYMENT_METHODS = ["Cash", "Card", "UPI", "Bank Transfer"];

const FIELD =
  "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";
const LABEL = "mb-1.5 block text-[10px] font-pmedium uppercase tracking-widest text-slate-400";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-50";
const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 shadow-sm transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50";
// Shared by the hostel and co-living booking pages, so guide hooks carry the
// prefix of the product the user opened.
const stayTour = (roomType: string, element: string) =>
  `${roomType === "Dorm" ? "hostel-booking" : "room-booking"}-${element}`;

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const todayInput = (offsetDays = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const dateKeyOf = (value: string | Date) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

// Same date scopes, order and default as the Cafe reservations tab, so the
// three reservation screens behave identically.
const DATE_SCOPES = ["All", "Today", "Upcoming"] as const;
type DateScope = (typeof DATE_SCOPES)[number];

// Shown identically on both the Management (owner) page and the Booking (front
// desk) page for a vertical, the same way Cafe's reservations tab appears on
// both Cafe Management and Cafe Orders — "Booked" with a future check-in date
// already acts as a reservation, so this reuses the existing booking API rather
// than a parallel reservation model.
export default function RoomReservationsPanel({
  roomType,
  noun,
  formatCurrency,
  requestParams,
}: {
  roomType: GuestRoomType;
  noun: string;
  formatCurrency: (value?: number) => string;
  requestParams?: Record<string, any>;
}) {
  const { prompt } = useAppConfirm();
  const [bookings, setBookings] = useState<RoomStayBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dateScope, setDateScope] = useState<DateScope>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | RoomStayStatus>("All");
  const [checkingIn, setCheckingIn] = useState<RoomStayBooking | null>(null);
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    try {
      const res = await getRoomBookings({ roomType, ...requestParams });
      setBookings(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load reservations."));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestParams?.unitScope, roomType]);

  const filtered = bookings.filter((booking) => {
    if (dateScope !== "All") {
      // A stay's date is its check-in. "Upcoming" is today-or-later, matching
      // the cafe tab, so nothing arriving today disappears from that view.
      const key = dateKeyOf(booking.checkIn);
      const today = todayInput();
      if (dateScope === "Today" ? key !== today : key < today) return false;
    }
    if (statusFilter !== "All" && booking.status !== statusFilter) return false;
    if (dateFilter && booking.checkIn.slice(0, 10) !== dateFilter) return false;
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return String(booking.bookingNumber).includes(needle) || booking.guestName.toLowerCase().includes(needle);
  });

  const upcoming = bookings.filter((booking) => booking.status === "Booked").length;
  const checkedIn = bookings.filter((booking) => booking.status === "Checked-in").length;
  const cancelled = bookings.filter((booking) => booking.status === "Cancelled").length;
  const reservationCards: MetricCard[] = [
    { label: "Reservations", value: bookings.length, note: "Every booking in this view", badge: `${upcoming} upcoming`, progress: bookings.length ? 100 : 0, icon: CalendarClock, tone: "blue" },
    { label: "Upcoming", value: upcoming, note: "Booked stays still to arrive", badge: upcoming ? "Arriving" : "Clear", progress: bookings.length ? Math.round((upcoming / bookings.length) * 100) : 0, icon: CalendarCheck, tone: "cyan" },
    { label: "Checked-in", value: checkedIn, note: "Guests currently in-house", badge: checkedIn ? "Active" : "None", progress: bookings.length ? Math.round((checkedIn / bookings.length) * 100) : 0, icon: LogIn, tone: "emerald" },
    { label: "Cancelled", value: cancelled, note: "Bookings closed before arrival", badge: cancelled ? "Cancelled" : "Clear", progress: bookings.length ? Math.round((cancelled / bookings.length) * 100) : 0, icon: XCircle, tone: "rose" },
  ];

  const cancelReservation = async (booking: RoomStayBooking) => {
    const result = await prompt({
      title: "Cancel reservation",
      message: `Cancel booking #${booking.bookingNumber} for ${booking.guestName}?`,
      fields: [{ name: "reason", label: "Reason", placeholder: "e.g. Guest cancelled" }],
      confirmLabel: "Cancel reservation",
    });
    if (!result) return;
    setBusyId(booking._id);
    try {
      await updateRoomBookingStatus(booking._id, "Cancelled", result.reason);
      toast.success("Reservation cancelled.");
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to cancel this reservation."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <MetricCardGrid tourId={stayTour(roomType, "reservations-summary")} columns={4} cards={reservationCards} />

      <DataTable
        tableTourId={stayTour(roomType, "reservations-table")}
        searchTourId={stayTour(roomType, "reservations-search")}
        toolbarTourId={stayTour(roomType, "reservations-toolbar")}
        rows={filtered}
        rowKey={(booking) => booking._id}
        loading={isLoading}
        emptyIcon={CalendarClock}
        emptyText={bookings.length === 0 ? "No reservations yet." : "No reservations match these filters."}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search booking # or guest..."
        filters={
          <>
            <DatePickerField value={dateFilter} onChange={setDateFilter} ariaLabel="Check-in date" placeholder="Check-in date" size="compact" className="w-[146px]" />
            <FilterSelect aria-label="Arrival dates" value={dateScope} onChange={(event) => setDateScope(event.target.value as DateScope)}>
              {DATE_SCOPES.map((value) => (
                <option key={value} value={value}>{value === "All" ? "All dates" : value}</option>
              ))}
            </FilterSelect>
            <FilterSelect aria-label="Reservation status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
              {(["All", "Booked", "Checked-in", "Cancelled"] as const).map((value) => (
                <option key={value} value={value}>{value === "All" ? "All statuses" : value}</option>
              ))}
            </FilterSelect>
          </>
        }
        toolbarActions={
          <button data-tour={stayTour(roomType, "reservations-create")} type="button" onClick={() => setShowCreate(true)} className={`${PRIMARY_BUTTON} shrink-0 whitespace-nowrap`}>
            <Plus size={14} /> New Reservation
          </button>
        }
        columns={[
          { key: "booking", header: "Booking", render: (booking) => <span className="text-slate-900">#{booking.bookingNumber}</span> },
          {
            key: "guest",
            header: "Guest",
            render: (booking) => (
              <span className="text-slate-900">
                {booking.guestName}
                {booking.guestPhone && <span className="flex items-center gap-1 text-[10px] text-slate-400"><Phone size={10} /> {booking.guestPhone}</span>}
              </span>
            ),
          },
          {
            key: "noun",
            header: noun,
            render: (booking) =>
              roomType !== "Dorm"
                ? noun
                : booking.bedNumbers?.length
                  ? `Beds ${booking.bedNumbers.join(", ")}`
                  : booking.bedNumber
                    ? `Bed ${booking.bedNumber}`
                    : "—",
          },
          { key: "dates", header: "Dates", render: (booking) => `${booking.checkIn.slice(0, 10)} → ${booking.checkOut.slice(0, 10)} (${booking.nights}n)` },
          { key: "total", header: "Total", className: "text-right", render: (booking) => <span className="text-slate-900">{formatCurrency(booking.total)}</span> },
          {
            key: "status",
            header: "Status",
            render: (booking) => (
              <span className={statusPillClass(booking.status)} title={booking.status === "Cancelled" && booking.cancelReason ? `Reason: ${booking.cancelReason}` : undefined}>
                {booking.status}
              </span>
            ),
          },
        ]}
        actions={(booking) =>
          booking.status === "Booked" ? (
            <div data-tour={stayTour(roomType, "reservations-action")} className="flex items-center justify-center gap-2">
              <button type="button" onClick={() => setCheckingIn(booking)} disabled={busyId === booking._id} className={SECONDARY_BUTTON} title="Check in">
                <LogIn size={13} /> Check-in
              </button>
              <button type="button" onClick={() => cancelReservation(booking)} disabled={busyId === booking._id} className="rounded-2xl px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-rose-600 hover:bg-rose-50">
                Cancel
              </button>
            </div>
          ) : null
        }
      />

      {showCreate && (
        <CreateRoomReservationDialog
          roomType={roomType}
          noun={noun}
          formatCurrency={formatCurrency}
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false);
            await load();
          }}
        />
      )}

      {checkingIn && (
        <CheckInDialog
          booking={checkingIn}
          noun={noun}
          formatCurrency={formatCurrency}
          onClose={() => setCheckingIn(null)}
          onCheckedIn={async () => {
            setCheckingIn(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

// Exported — the Current Guests tab (RoomStayBookingPage.tsx) also has a
// Check-in action for its own "Booked" rows and reuses this same dialog, so
// ID/deposit collection can never be skipped by checking in from either tab.
export function CheckInDialog({
  booking,
  noun,
  formatCurrency,
  onClose,
  onCheckedIn,
}: {
  booking: RoomStayBooking;
  noun: string;
  formatCurrency: (value?: number) => string;
  onClose: () => void;
  onCheckedIn: () => Promise<void>;
}) {
  const room = roomOf(booking);
  const requiresDeposit = Boolean(room?.chargesSecurityDeposit);
  const expectedDeposit = requiresDeposit ? Number(room?.securityDepositAmount || 0) : 0;
  // A multi-bed dorm booking holds one occupant per bed — the primary guest
  // fills bed 1, so one input row is needed for every additional bed.
  const extraGuestCount = Math.max(0, Math.max(Number(booking.bedCount) || 1, booking.bedNumbers?.length || 1) - 1);
  const additionalGuestRows = Math.max(extraGuestCount, booking.additionalGuests?.length || 0);
  // Prefetch every field the booking already has (walk-ins collect this at
  // creation; a website booking won't) so the receptionist only fills gaps.
  const [guestName, setGuestName] = useState(booking.guestName || "");
  const [guestPhone, setGuestPhone] = useState(booking.guestPhone || "");
  const [guestEmail, setGuestEmail] = useState(booking.guestEmail || "");
  const [additionalGuests, setAdditionalGuests] = useState(() => {
    const rows = Array.from({ length: additionalGuestRows }, () => ({ name: "", age: "", gender: "" }));
    (booking.additionalGuests || []).forEach((guest, index) => {
      if (rows[index]) rows[index] = { name: guest.name || "", age: guest.age ? String(guest.age) : "", gender: guest.gender || "" };
    });
    return rows;
  });
  const [notes, setNotes] = useState(booking.notes || "");
  const [idProofType, setIdProofType] = useState(booking.idProofType || ID_PROOF_TYPES[0]);
  const [idProofNumber, setIdProofNumber] = useState(booking.idProofNumber || "");
  const [idProofFile, setIdProofFile] = useState<File | null>(null);
  const [guestAge, setGuestAge] = useState(booking.guestAge ? String(booking.guestAge) : "");
  const [guestGender, setGuestGender] = useState(booking.guestGender || "");
  const [guestCountry, setGuestCountry] = useState(booking.guestCountry || "");
  const [guestState, setGuestState] = useState(booking.guestState || "");
  const [guestCity, setGuestCity] = useState(booking.guestCity || "");
  const [guestAddress, setGuestAddress] = useState(booking.guestAddress || "");
  const [countryOptions, setCountryOptions] = useState<string[]>([]);
  const [stateOptions, setStateOptions] = useState<string[]>([]);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [isLoadingStates, setIsLoadingStates] = useState(false);
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [emergencyContactName, setEmergencyContactName] = useState(booking.emergencyContactName || "");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(booking.emergencyContactPhone || "");
  const [collectDeposit, setCollectDeposit] = useState(Number(booking.securityDepositCollected || 0) > 0);
  const [depositCollected, setDepositCollected] = useState(
    booking.securityDepositCollected ? String(booking.securityDepositCollected) : "",
  );
  const [depositPaymentMethod, setDepositPaymentMethod] = useState(booking.securityDepositPaymentMethod || PAYMENT_METHODS[0]);
  const [depositTxn, setDepositTxn] = useState(booking.securityDepositTxn || "");
  const [depositProofFile, setDepositProofFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getCountries().then(setCountryOptions);
  }, []);

  useEffect(() => {
    if (!guestCountry) {
      setStateOptions([]);
      setGuestState("");
      return;
    }
    setIsLoadingStates(true);
    getStates(guestCountry)
      .then((result) => {
        setStateOptions(result);
        setGuestState((current) => (result.includes(current) ? current : ""));
      })
      .finally(() => setIsLoadingStates(false));
  }, [guestCountry]);

  useEffect(() => {
    if (!guestCountry || !guestState) {
      setCityOptions([]);
      setGuestCity("");
      return;
    }
    setIsLoadingCities(true);
    getCities(guestCountry, guestState)
      .then((result) => {
        setCityOptions(result);
        setGuestCity((current) => (result.includes(current) ? current : ""));
      })
      .finally(() => setIsLoadingCities(false));
  }, [guestCountry, guestState]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!guestName.trim()) return toast.error("Guest name is required.");
    if (!guestPhone.trim()) return toast.error("Guest phone number is required.");
    if (!idProofNumber.trim()) return toast.error("ID proof number is required.");
    if (!idProofFile && !booking.idProofFile) return toast.error("Attach the guest's ID proof document.");
    const numericAge = Number(guestAge);
    if (!Number.isInteger(numericAge) || numericAge < 1 || numericAge > 120) return toast.error("Enter a valid guest age.");
    if (!guestGender) return toast.error("Select the guest's gender.");
    if (!guestCountry.trim()) return toast.error("Guest country is required.");
    if (!guestState.trim()) return toast.error("Guest state is required.");
    if (!guestCity.trim()) return toast.error("Guest city is required.");
    if (!guestAddress.trim()) return toast.error("Guest address is required.");
    const invalidAdditionalGuest = additionalGuests.some((guest) => {
      const age = Number(guest.age);
      return !guest.name.trim() || !Number.isInteger(age) || age < 1 || age > 120 || !guest.gender;
    });
    if (additionalGuests.length > 0 && invalidAdditionalGuest) {
      return toast.error("Complete the name, age and gender for every additional guest.");
    }
    if (Boolean(emergencyContactName.trim()) !== Boolean(emergencyContactPhone.trim())) {
      return toast.error("Enter both emergency contact name and phone, or leave both blank.");
    }
    if (requiresDeposit && collectDeposit && !depositPaymentMethod) {
      return toast.error("Select how the security deposit was collected.");
    }

    setBusy(true);
    try {
      const res = await checkInRoomStayBooking(booking._id, {
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim(),
        additionalGuests: additionalGuests.map((guest) => ({
          name: guest.name.trim(),
          age: Number(guest.age),
          gender: guest.gender,
        })),
        notes: notes.trim(),
        idProofType,
        idProofNumber: idProofNumber.trim(),
        idProofFile,
        guestAge: numericAge,
        guestGender,
        guestCountry: guestCountry.trim(),
        guestState: guestState.trim(),
        guestCity: guestCity.trim(),
        guestAddress: guestAddress.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        ...(requiresDeposit && collectDeposit
          ? {
              securityDepositCollected: depositCollected.trim() ? Number(depositCollected) : expectedDeposit,
              securityDepositPaymentMethod: depositPaymentMethod,
              securityDepositTxn: depositTxn.trim(),
              securityDepositProof: depositProofFile,
            }
          : {}),
      });
      toast.success(res?.data?.message || "Guest checked in.");
      await onCheckedIn();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to check in this reservation."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:max-w-xl sm:rounded-[2rem]">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <p className="text-[9px] font-pmedium uppercase tracking-[0.1em] text-blue-600">
              Front desk · {booking.bookingSource}
            </p>
            <h3 className="mt-1 text-[13px] font-pmedium uppercase tracking-widest text-slate-900">Guest Check-In — #{booking.bookingNumber}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-col gap-4 overflow-y-auto p-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Stay summary — dates &amp; pricing locked</p>
              <div className="grid gap-3 text-[12px] font-pmedium text-slate-600 sm:grid-cols-2">
                <ReviewItem label="Stay dates" value={`${booking.checkIn.slice(0, 10)} → ${booking.checkOut.slice(0, 10)} (${booking.nights} night${booking.nights === 1 ? "" : "s"})`} />
                <ReviewItem label={noun} value={`${room?.name || "—"}${booking.bedNumbers && booking.bedNumbers.length > 1 ? ` · Beds ${booking.bedNumbers.join(", ")}` : booking.bedNumber ? ` · Bed ${booking.bedNumber}` : ""}`} />
              </div>
              <span className="mt-3 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-pmedium text-emerald-700">
                Total: {formatCurrency(booking.total)} — Paid via {booking.bookingSource}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Primary guest details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL}>Full name</label>
                  <input className={FIELD} value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="As shown on ID proof" />
                </div>
                <div>
                  <label className={LABEL}>Phone number</label>
                  <input type="tel" className={FIELD} value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="Guest contact number" />
                </div>
                <div>
                  <label className={LABEL}>Email address</label>
                  <input type="email" className={FIELD} value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} placeholder="guest@example.com" />
                </div>
                <div>
                  <label className={LABEL}>Age</label>
                  <input type="number" min={1} max={120} className={FIELD} value={guestAge} onChange={(event) => setGuestAge(event.target.value)} placeholder="Guest age" />
                </div>
                <div>
                  <label className={LABEL}>Gender</label>
                  <select className={FIELD} value={guestGender} onChange={(event) => setGuestGender(event.target.value)}>
                    <option value="">Select gender</option>
                    {GENDERS.map((gender) => (
                      <option key={gender} value={gender}>{gender}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Country</label>
                  <select className={FIELD} value={guestCountry} onChange={(event) => setGuestCountry(event.target.value)}>
                    <option value="">Select country</option>
                    {countryOptions.map((country) => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>State</label>
                  <select className={FIELD} value={guestState} onChange={(event) => setGuestState(event.target.value)} disabled={!guestCountry || isLoadingStates}>
                    <option value="">
                      {!guestCountry
                        ? "Select country first"
                        : isLoadingStates
                          ? "Loading states..."
                          : "Select state"}
                    </option>
                    {stateOptions.map((state) => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>City</label>
                  <select className={FIELD} value={guestCity} onChange={(event) => setGuestCity(event.target.value)} disabled={!guestCountry || !guestState || isLoadingCities}>
                    <option value="">
                      {!guestCountry || !guestState
                        ? "Select state first"
                        : isLoadingCities
                          ? "Loading cities..."
                          : "Select city"}
                    </option>
                    {cityOptions.map((city) => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL}>Address</label>
                  <textarea className={FIELD} rows={2} value={guestAddress} onChange={(event) => setGuestAddress(event.target.value)} placeholder="House, building, street and postal code" />
                </div>
              </div>
            </div>

            {additionalGuests.length > 0 && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-4">
                <p className="text-[10px] font-pmedium uppercase tracking-[0.08em] text-blue-700">Additional guests</p>
                <p className="mb-3 mt-1 font-pmedium text-[10px] text-slate-500">
                  One occupant for each additional bed in this {noun.toLowerCase()} booking.
                </p>
                <div className="space-y-3">
                  {additionalGuests.map((guest, index) => (
                    <div
                      key={`additional-guest-${index + 2}`}
                      className="grid gap-3 border-t border-blue-100 pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[1fr_110px_160px]"
                    >
                      <div>
                        <label className={LABEL}>Guest {index + 2} name</label>
                        <input
                          className={FIELD}
                          value={guest.name}
                          onChange={(event) =>
                            setAdditionalGuests((current) =>
                              current.map((entry, guestIndex) =>
                                guestIndex === index ? { ...entry, name: event.target.value } : entry,
                              ),
                            )
                          }
                          placeholder="Full name"
                        />
                      </div>
                      <div>
                        <label className={LABEL}>Age</label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          className={FIELD}
                          value={guest.age}
                          onChange={(event) =>
                            setAdditionalGuests((current) =>
                              current.map((entry, guestIndex) =>
                                guestIndex === index ? { ...entry, age: event.target.value } : entry,
                              ),
                            )
                          }
                        />
                      </div>
                      <div>
                        <label className={LABEL}>Gender</label>
                        <select
                          className={FIELD}
                          value={guest.gender}
                          onChange={(event) =>
                            setAdditionalGuests((current) =>
                              current.map((entry, guestIndex) =>
                                guestIndex === index ? { ...entry, gender: event.target.value } : entry,
                              ),
                            )
                          }
                        >
                          <option value="">Select</option>
                          {GENDERS.map((gender) => (
                            <option key={gender} value={gender}>{gender}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Identity and emergency contact</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL}><IdCard size={10} className="mr-1 inline" />ID proof type</label>
                  <select className={FIELD} value={idProofType} onChange={(event) => setIdProofType(event.target.value)}>
                    {ID_PROOF_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>ID proof number</label>
                  <input className={FIELD} value={idProofNumber} onChange={(event) => setIdProofNumber(event.target.value)} placeholder="ID number" />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL}>ID proof attachment</label>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] font-pmedium text-slate-500 hover:border-blue-300 hover:text-blue-700">
                    <Upload size={13} />
                    {idProofFile
                      ? idProofFile.name
                      : booking.idProofFile
                        ? `On file: ${booking.idProofFile.fileName} (click to replace)`
                        : "Upload photo / scan"}
                    <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf" className="hidden" onChange={(event) => setIdProofFile(event.target.files?.[0] || null)} />
                  </label>
                </div>
                <div>
                  <label className={LABEL}>Emergency contact name (optional)</label>
                  <input className={FIELD} value={emergencyContactName} onChange={(event) => setEmergencyContactName(event.target.value)} placeholder="Contact person" />
                </div>
                <div>
                  <label className={LABEL}>Emergency contact phone (optional)</label>
                  <input type="tel" className={FIELD} value={emergencyContactPhone} onChange={(event) => setEmergencyContactPhone(event.target.value)} placeholder="Emergency number" />
                </div>
              </div>
            </div>

            {requiresDeposit && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <ShieldCheck size={15} className="mt-0.5 text-amber-600" />
                    <div>
                      <p className="text-[11px] font-pmedium text-amber-900">
                        This {noun.toLowerCase()} charges a security deposit of {formatCurrency(expectedDeposit)}.
                      </p>
                      <p className="mt-0.5 text-[10px] text-amber-700">
                        Collecting it is optional — turn it off to skip straight to check-in.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={collectDeposit}
                    onClick={() => setCollectDeposit((value) => !value)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${collectDeposit ? "bg-amber-600" : "bg-slate-300"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${collectDeposit ? "translate-x-4" : "translate-x-0.5"}`} />
                  </button>
                </div>
                {collectDeposit && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={LABEL}>Deposit collected now</label>
                      <input type="number" min={0} max={expectedDeposit} className={FIELD} value={depositCollected} onChange={(event) => setDepositCollected(event.target.value)} placeholder={String(expectedDeposit)} />
                      <div className="mt-1.5 flex gap-2">
                        <button type="button" onClick={() => setDepositCollected("0")} className="text-[9px] font-pmedium text-slate-500 hover:text-blue-600">Collect later</button>
                        <button type="button" onClick={() => setDepositCollected(String(expectedDeposit))} className="text-[9px] font-pmedium text-blue-600 hover:text-blue-700">Collect full deposit</button>
                      </div>
                    </div>
                    <div>
                      <label className={LABEL}><Wallet size={10} className="mr-1 inline" />Deposit payment method</label>
                      <select className={FIELD} value={depositPaymentMethod} onChange={(event) => setDepositPaymentMethod(event.target.value)}>
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method}>{method}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL}>Transaction ref (optional)</label>
                      <input className={FIELD} value={depositTxn} onChange={(event) => setDepositTxn(event.target.value)} placeholder="UPI / card ref" />
                    </div>
                    <div>
                      <label className={LABEL}>Deposit payment proof (optional)</label>
                      <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-[11px] font-pmedium text-slate-500 hover:border-blue-300 hover:text-blue-700">
                        <Upload size={13} />
                        {depositProofFile
                          ? depositProofFile.name
                          : booking.securityDepositProof
                            ? `On file: ${booking.securityDepositProof.fileName} (click to replace)`
                            : "Upload receipt / screenshot"}
                        <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf" className="hidden" onChange={(event) => setDepositProofFile(event.target.files?.[0] || null)} />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Notes</p>
              <textarea
                className={FIELD}
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Arrival time, special requests, anything the front desk should know"
              />
            </div>
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-6 py-4">
            <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>Cancel</button>
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
              {busy && <Loader2 size={13} className="animate-spin" />} Confirm Check-In
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateRoomReservationDialog({
  roomType,
  noun,
  formatCurrency,
  onClose,
  onCreated,
}: {
  roomType: GuestRoomType;
  noun: string;
  formatCurrency: (value?: number) => string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [rooms, setRooms] = useState<GuestRoom[]>([]);
  const [roomId, setRoomId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [checkIn, setCheckIn] = useState(todayInput());
  const [checkOut, setCheckOut] = useState(todayInput(1));
  const [idProofType, setIdProofType] = useState(ID_PROOF_TYPES[0]);
  const [idProofNumber, setIdProofNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [amountPaid, setAmountPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getGuestRooms(roomType)
      .then((res) => {
        const list: GuestRoom[] = Array.isArray(res?.data?.data) ? res.data.data : [];
        setRooms(list.filter((room) => room.isActive && room.status === "Active"));
      })
      .catch(() => {
        // room picker just stays empty
      });
  }, [roomType]);

  const selectedRoom = rooms.find((room) => room._id === roomId);
  const nights = Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (24 * 60 * 60 * 1000)));
  const total = (selectedRoom?.pricePerNight || 0) * nights;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!roomId) return toast.error(`Choose a ${noun.toLowerCase()}.`);
    if (!guestName.trim()) return toast.error("Guest name is required.");
    if (!idProofNumber.trim()) return toast.error("ID proof number is required.");
    if (!checkOut || checkOut <= checkIn) return toast.error("Enter a valid check-in/check-out range.");

    setBusy(true);
    try {
      await createRoomBooking({
        roomId,
        bookingSource: "Phone",
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        checkIn,
        checkOut,
        notes: notes.trim(),
        idProofType,
        idProofNumber: idProofNumber.trim(),
        paymentMethod,
        amountPaid: amountPaid.trim() ? Number(amountPaid) : total,
      });
      toast.success("Reservation created.");
      await onCreated();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to create this reservation."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:max-w-lg sm:rounded-[2rem]">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-[13px] font-pmedium uppercase tracking-widest text-slate-900">New Reservation</h3>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-col gap-4 overflow-y-auto p-6">
            <div>
              <label className={LABEL}>{noun}</label>
              <select className={FIELD} value={roomId} onChange={(event) => setRoomId(event.target.value)}>
                <option value="">Select a {noun.toLowerCase()}</option>
                {rooms.map((room) => (
                  <option key={room._id} value={room._id}>{room.name} · {formatCurrency(room.pricePerNight)}/night</option>
                ))}
              </select>
              {roomType === "Dorm" && selectedRoom && (
                <p className="mt-1 text-[10px] font-pmedium text-slate-400">A bed will be auto-assigned from {selectedRoom.capacity} in this dorm.</p>
              )}
              {selectedRoom && selectedRoom.amenities && selectedRoom.amenities.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {selectedRoom.amenities.map((amenity) => (
                    <span key={amenity} className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-pmedium text-slate-500">{amenity}</span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Check-in date</label>
                <DatePickerField value={checkIn} min={todayInput()} onChange={setCheckIn} ariaLabel="Check-in date" placeholder="Select check-in" size="field" surface="muted" />
              </div>
              <div>
                <label className={LABEL}>Check-out date</label>
                <DatePickerField value={checkOut} min={checkIn} onChange={setCheckOut} ariaLabel="Check-out date" placeholder="Select check-out" size="field" surface="muted" />
              </div>
            </div>
            <div>
              <label className={LABEL}>Guest name</label>
              <input className={FIELD} value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Full name" />
            </div>
            <div>
              <label className={LABEL}>Phone (optional)</label>
              <input className={FIELD} value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="Contact number" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}><IdCard size={10} className="mr-1 inline" />ID proof type</label>
                <select className={FIELD} value={idProofType} onChange={(event) => setIdProofType(event.target.value)}>
                  {ID_PROOF_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>ID proof number</label>
                <input className={FIELD} value={idProofNumber} onChange={(event) => setIdProofNumber(event.target.value)} placeholder="ID number" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}><Wallet size={10} className="mr-1 inline" />Payment method</label>
                <select className={FIELD} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>Amount paid</label>
                <input type="number" min={0} className={FIELD} value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} placeholder={String(total)} />
              </div>
            </div>
            <div>
              <label className={LABEL}>Notes (optional)</label>
              <textarea className={FIELD} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            {selectedRoom && (
              <div className="flex justify-between border-t border-slate-100 pt-3 text-[13px] font-pmedium text-slate-900">
                <span>Total ({nights} night{nights === 1 ? "" : "s"})</span>
                <span>{formatCurrency(total)}</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-6 py-4">
            <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>Cancel</button>
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
              {busy && <Loader2 size={13} className="animate-spin" />} Create Reservation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
