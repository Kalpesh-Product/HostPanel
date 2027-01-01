// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { Popover } from "@mui/material";
import { GiHamburgerMenu } from "react-icons/gi";
import { Bell, ChevronDown, LogOut, UserRound } from "lucide-react";
import { useSidebar } from "../context/SideBarContext";
import useAuth from "../hooks/useAuth";
import { useNavigate } from "react-router-dom";
import useIsMobile from "../hooks/useIsMobile";
import useLogout from "../hooks/useLogout";
import useAxiosPrivate from "../hooks/useAxiosPrivate";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryClient } from "../main";
import WoNoLogo from "../assets/WONO_LOGO_Black_TP.svg";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import NotificationPanel from "./NotificationPanel";
import HeaderSearchPalette from "./HeaderSearchPalette";

interface HeaderProps {
  notifications?: Array<any>;
  unseenCount?: number;
  onRefreshNotifications?: () => void;
  isRefreshingNotifications?: boolean;
}

const Header = ({
  notifications = [],
  unseenCount,
  onRefreshNotifications,
  isRefreshingNotifications = false,
}: HeaderProps) => {
  const getStoredUser = () => {
    try {
      // sessionStorage only — see auth-session.ts for why localStorage (shared
      // across tabs) must not be used as a fallback for the cached user.
      const raw = sessionStorage.getItem("hostpanel_auth_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const axios = useAxiosPrivate();
  const { isSidebarOpen, setIsSidebarOpen } = useSidebar();
  const navigate = useNavigate();
  const { auth } = useAuth();
  const logout = useLogout();
  const isMobile = useIsMobile();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const profileAvatarRef = useRef<HTMLSpanElement | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [departmentName, setDepartmentName] = useState<string>("");
  const storedUser = getStoredUser();

  const brandingLogo = auth?.user?.tenantRole
    ? auth?.user?.tenantCompanyLogo
    : auth?.user?.logo;
  const headerLogoUrl = (typeof brandingLogo === "string" ? brandingLogo : brandingLogo?.url) || WoNoLogo;

  const { mutate: updateRead } = useMutation({
    mutationKey: ["updateRead"],
    mutationFn: async (notificationId: string) => {
      const response = await axios.patch(
        `/api/notifications/mark-as-read/${notificationId}`,
      );
      return response.data;
    },
    onSuccess: (data: { message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Error");
    },
  });

  const { mutate: markAllRead } = useMutation({
    mutationKey: ["markAllRead"],
    mutationFn: async () => {
      const response = await axios.patch("/api/notifications/mark-all-read");
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Error marking all as read");
    },
  });

  useEffect(() => {
    const fetchDepartmentName = async () => {
      try {
        const orgResult = await axios.get("/api/organization/overview");
        const orgPayload = orgResult?.data?.data || {};
        const teamMembers = Array.isArray(orgPayload?.teamMembers) ? orgPayload.teamMembers : [];
        const currentUserId = String(auth?.user?.id || auth?.user?._id || "").trim();
        const currentUserEmail = String(auth?.user?.email || "").trim().toLowerCase();
        const me = teamMembers.find((member: any) => {
          const memberUserId = String(member?.userId || member?.id || "").trim();
          const memberEmail = String(member?.email || "").trim().toLowerCase();
          return (
            (memberUserId && memberUserId === currentUserId) ||
            (currentUserEmail && memberEmail === currentUserEmail)
          );
        });
        if (me?.departmentNames && Array.isArray(me.departmentNames) && me.departmentNames.length === 1) {
          setDepartmentName(me.departmentNames[0]);
        } else {
          setDepartmentName("");
        }
      } catch {
        // Ignore errors
      }
    };
    void fetchDepartmentName();
  }, [axios, auth?.user]);

  const handleAvatarClick = () => {
    setAnchorEl(profileAvatarRef.current);
  };

  const handleNotificationClick = () => {
    setIsNotificationOpen((current) => !current);
  };

  const handlePopoverClose = () => {
    setAnchorEl(null);
  };

  const handleSignOut = async () => {
    await logout();
  };

  const handleProfileClick = () => {
    navigate("/profile/my-profile");
    handlePopoverClose();
  };

  const open = Boolean(anchorEl);
  const id = open ? "avatar-popover" : undefined;

  const computedUnseenCount =
    typeof unseenCount === "number"
      ? unseenCount
      : notifications.filter((item) => !item?.isRead && !item?.read).length;
  const storedTenantRole = (() => {
    try {
      return localStorage.getItem("hostpanel_tenant_role") || null;
    } catch { return null; }
  })();
  const hasTenantRole = Boolean(auth?.user?.tenantRole);

  const roleArrayTitles = Array.isArray(auth?.user?.role)
    ? auth.user.role
      .map((entry) => entry?.roleTitle || entry?.title || entry?.name)
      .filter(Boolean)
    : [];

  const roleCandidates = [
    auth?.user?.tenantRole,
    auth?.user?.workspaceMembership?.role,
    auth?.user?.role,
    storedUser?.workspaceMembership?.role,
    storedUser?.role,
    auth?.user?.designation,
    storedUser?.designation,
    auth?.user?.title,
    storedUser?.title,
    auth?.user?.workspaceRole,
    storedUser?.workspaceRole,
    auth?.user?.workspaceMembership?.designation,
    storedUser?.workspaceMembership?.designation,
    ...roleArrayTitles,
  ]
    .filter((v) => v != null && v !== "" && !(typeof v === "number" && isNaN(v)))
    .map((value) => {
      if (typeof value === "object") return "";
      return String(value).trim().toLowerCase().replace(/_/g, "-");
    })
    .filter(Boolean);

  const normalizedRole = roleCandidates[0] || "";
  const rawPermissions = Array.isArray(auth?.user?.permissions?.permissions)
    ? auth.user.permissions.permissions
    : [];
  const hasFounderPermission = rawPermissions.some((permission) => {
    const value = String(permission || "").toLowerCase();
    return value.includes("owner") || value.includes("founder");
  });
  const isFounderByFlag = Boolean(
    auth?.user?.isOwner ||
    auth?.user?.isFounder ||
    auth?.user?.workspaceMembership?.isOwner ||
    auth?.user?.workspaceMembership?.isFounder ||
    storedUser?.isOwner ||
    storedUser?.isFounder ||
    storedUser?.workspaceMembership?.isOwner ||
    storedUser?.workspaceMembership?.isFounder,
  );
  const isFounderRole = roleCandidates.some((role) => {
    if (role === "owner" || role === "founder") {
      return true;
    }
    return role.includes("founder");
  });

  const formatRoleLabel = (role: string, dept: string) => {
    const normalized = String(role || "").trim().toLowerCase().replace(/_/g, "-");

    const fixedLabels: Record<string, string> = {
      owner: "Founder",
      founder: "Founder",
      "founder-&-ceo": "Founder",
      "co-founder-&-coo": "Founder",
      "co-founder": "Founder",
      "master-admin": "Founder",
      "super-admin": "Super Admin",
      "tenant-admin": "Tenant Admin",
      "tenant-manager": "Tenant Manager",
      "tenant-employee": "Tenant Employee",
    };

    if (fixedLabels[normalized]) return fixedLabels[normalized];

    const roleParts = normalized.split("-");
    const roleType = roleParts.pop() || "";
    const roleDepartment = roleParts
      .map((part) =>
        part.toUpperCase() === "HR"
          ? "HR"
          : part.toUpperCase() === "IT"
            ? "IT"
            : part.charAt(0).toUpperCase() + part.slice(1),
      )
      .join(" ");

    if (["admin", "manager", "employee"].includes(roleType)) {
      const department = dept || roleDepartment;
      return department
        ? `${department} ${roleType.charAt(0).toUpperCase() + roleType.slice(1)}`
        : roleType.charAt(0).toUpperCase() + roleType.slice(1);
    }

    return normalized
      ? normalized
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ")
      : "";
  };

  const tenantRoleFromAuth = auth?.user?.tenantRole || '';
  const roleLabel = hasTenantRole
    ? tenantRoleFromAuth === "tenant-admin"
      ? "Tenant Admin"
      : tenantRoleFromAuth === "tenant-manager"
        ? "Tenant Manager"
        : "Tenant Employee"
    : isFounderRole || isFounderByFlag || hasFounderPermission
      ? "Founder"
      : formatRoleLabel(normalizedRole, departmentName);

  return (
    <>
      <div className="flex w-full justify-between gap-x-3 lg:gap-x-6 items-center py-2">
        <div>
          <div>
            <div className={`flex justify-between items-center h-full transition-all duration-100 ${isMobile ? "w-auto" : isSidebarOpen ? "w-60 gap-16" : "w-16 gap-0"}`}>
              <img
                onClick={() => navigate(auth?.user?.tenantRole ? "/dashboard/tenant" : "/company-settings")}
                className={`h-12 object-contain cursor-pointer transition-all duration-100 ${isMobile ? "max-w-[88px] sm:max-w-[140px]" : isSidebarOpen ? "max-w-[70%]" : "max-w-[36px] mx-auto"}`}
                src={headerLogoUrl}
                alt="logo"
              />
              {!isMobile && (
                <button type="button"
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 text-gray-500 text-xl"
                >
                  {isSidebarOpen ? <GiHamburgerMenu /> : <GiHamburgerMenu />}
                </button>
              )}
            </div>
          </div>
        </div>
        <div className={isMobile ? "ml-auto flex items-center" : "w-full flex items-center pl-8"}>
          <HeaderSearchPalette compact={isMobile} />
        </div>
        <div className="flex items-center gap-3 md:w-fit w-fit">
          <WorkspaceSwitcher />
          <button
            type="button"
            data-notification-trigger
            onClick={handleNotificationClick}
            className={`relative h-9 w-9 rounded-xl transition-colors flex items-center justify-center ${
              isNotificationOpen
                ? "bg-blue-50 text-[#2563EB] ring-1 ring-blue-100"
                : "text-slate-600 hover:text-[#2563EB] hover:bg-slate-100"
            }`}
            aria-label="Open notifications"
          >
            <Bell size={18} strokeWidth={2} />
            {computedUnseenCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-pmedium leading-[18px] text-center ring-2 ring-white">
                {computedUnseenCount > 99 ? "99+" : computedUnseenCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleAvatarClick}
            aria-label="Open profile menu"
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={id}
            className={`group flex h-11 items-center rounded-[14px] border py-1.5 pl-1.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:ring-offset-2 ${
              isMobile ? "pr-1.5" : "gap-2 pr-2.5"
            } ${
              open
                ? "border-blue-100 bg-blue-50/80 shadow-[0_6px_18px_rgba(37,99,235,0.10)]"
                : "border-slate-200/80 bg-white/70 shadow-[0_3px_12px_rgba(15,23,42,0.06)] hover:border-blue-100 hover:bg-white hover:shadow-[0_8px_22px_rgba(15,23,42,0.10)]"
            }`}
          >
            <span
              ref={profileAvatarRef}
              className={`relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] text-[13px] font-pmedium ring-2 ring-white ${
                auth?.user?.profilePicture?.url
                  ? "bg-slate-100"
                  : "bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] text-white shadow-[0_4px_10px_rgba(37,99,235,0.28)]"
              }`}
            >
              {auth?.user?.profilePicture?.url ? (
                <img
                  src={auth?.user?.profilePicture?.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                auth?.user?.name?.charAt(0) || "\u2014"
              )}
            </span>
            {!isMobile && (
              <>
                <span className="min-w-0 text-left leading-tight">
                  <span className="block max-w-[118px] truncate text-[13px] font-semibold text-slate-900">
                    {auth?.user?.name?.split(" ")[0] || "\u2014"}
                  </span>
                  <span className="mt-0.5 block max-w-[118px] truncate text-[11px] font-pmedium text-slate-500">
                    {roleLabel || "\u2014"}
                  </span>
                </span>
                <ChevronDown
                  size={14}
                  strokeWidth={2.25}
                  className={`shrink-0 transition-transform duration-200 ${
                    open
                      ? "rotate-180 text-[#2563EB]"
                      : "text-slate-400 group-hover:text-[#2563EB]"
                  }`}
                />
              </>
            )}
          </button>
        </div>
      </div>

      <Popover
        id={id}
        open={open}
        anchorEl={anchorEl}
        onClose={handlePopoverClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "center",
        }}
        slotProps={{
          paper: {
            elevation: 0,
            className:
              "mt-1.5 !rounded-2xl bg-white !shadow-[0_25px_60px_rgba(15,23,42,0.18),0_0_0_1px_rgba(15,23,42,0.04)] overflow-hidden",
          },
        }}
      >
        {/* Profile dropdown — identity row mirrors the navbar's user block
            (rounded-full avatar, same name/role type), then the two pill
            actions on the app palette. */}
        <div className="w-52">
          {/* <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-200 text-slate-700 flex items-center justify-center font-pmedium text-[14px] shrink-0">
              {auth?.user?.profilePicture?.url ? (
                <img
                  src={auth?.user?.profilePicture?.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                auth?.user?.name?.charAt(0) || "—"
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-[14px] font-semibold text-slate-900 truncate">
                {auth?.user?.name || "—"}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                {roleLabel || "\u2014"}
              </p>
            </div>
          </div> */}
          <div className="p-1.5">
            <button
              type="button"
              onClick={handleProfileClick}
              className="group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-pmedium text-slate-600 transition-colors hover:bg-blue-50 hover:text-[#2563EB]"
            >
              <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center transition-colors group-hover:bg-blue-100">
                <UserRound size={15} />
              </span>
              Profile
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-pmedium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center transition-colors group-hover:bg-red-100">
                <LogOut size={15} />
              </span>
              Log Out
            </button>
          </div>
        </div>
      </Popover>

      <NotificationPanel
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        notifications={notifications}
        isLoading={isRefreshingNotifications}
        onMarkRead={(notificationId) => updateRead(notificationId)}
        onMarkAllRead={() => markAllRead()}
      />
    </>
  );
};

export default Header;

