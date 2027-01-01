import { useState } from "react";
import type { ElementType } from "react";
import {
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  CalendarCheck,
  Printer,
  Clock,
  HandCoins,
  ReceiptIndianRupee,
  Search,
  Ticket,
  User,
  LogOut,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSidebar } from "../context/SideBarContext";
import useAuth from "../hooks/useAuth";
import { getStoredTenantRole, isTenantManagerRole } from "../lib/tenant-session";
import useLogout from "../hooks/useLogout";

interface NavNode {
  id: string;
  label: string;
  icon?: ElementType;
  route?: string;
  isRed?: boolean;
  children?: NavNode[];
  rolesAllowed?: string[];
}

interface TenantSidebarProps {
  drawerOpen?: boolean;
  onCloseDrawer?: () => void;
}

interface NavItemProps {
  icon?: ElementType;
  label: string;
  collapsed: boolean;
  depth?: number;
  hasChildren?: boolean;
  isOpen?: boolean;
  onClick?: () => void;
  isRed?: boolean;
  isActive?: boolean;
}

const NavItem = ({
  icon: Icon,
  label,
  collapsed,
  depth = 0,
  hasChildren,
  isOpen,
  onClick,
  isRed,
  isActive,
}: NavItemProps) => {
  return (
    <button
      type="button"
      aria-label={collapsed ? label : undefined}
      className={`group relative flex w-full items-center rounded-md text-left transition-all hover:bg-white ${
        collapsed ? "h-10 justify-center gap-0 p-0" : "gap-2 px-3 py-2.5"
      } ${
        isActive ? "bg-white text-black shadow-sm" : "text-black/80"
      } ${isRed ? "text-red-500 hover:text-red-600" : ""} cursor-pointer`}
      style={collapsed ? undefined : { paddingLeft: `${depth * 1.25 + 0.75}rem` }}
      onClick={onClick}
    >
      {Icon && (
        <Icon
          size={18}
          className={`shrink-0 ${isRed ? "text-red-500" : isActive ? "text-accent" : "text-black/80"}`}
        />
      )}
      {!collapsed && (
        <span className={`truncate font-['Poppins'] text-xs font-medium ${isActive ? "font-semibold" : ""}`}>
          {label}
        </span>
      )}
      {!collapsed && hasChildren && (
        isOpen
          ? <ChevronUp size={16} className="ml-auto shrink-0 text-black/50" />
          : <ChevronDown size={16} className="ml-auto shrink-0 text-black/50" />
      )}
    </button>
  );
};

const NavGroup = ({ item, collapsed, depth = 0, pathname, onNavigate }: {
  item: NavNode;
  collapsed: boolean;
  depth?: number;
  pathname: string;
  onNavigate: (item: NavNode) => void;
}) => {
  const [isOpen, setIsOpen] = useState(Boolean(item.route && pathname.startsWith(item.route)));
  const hasChildren = Boolean(item.children?.length);
  const isActive = item.route
    ? item.id === "tenant-dashboard"
      ? pathname === "/dashboard/tenant"
      : pathname.startsWith(item.route.replace(/\/dashboard$/, ""))
    : false;

  const handleClick = () => {
    if (hasChildren) {
      if (collapsed && item.children?.[0]) {
        onNavigate(item.children[0]);
        return;
      }
      setIsOpen((prev) => !prev);
      return;
    }
    onNavigate(item);
  };

  return (
    <div>
      <NavItem
        icon={item.icon}
        label={item.label}
        collapsed={collapsed}
        depth={depth}
        hasChildren={hasChildren}
        isOpen={isOpen}
        onClick={handleClick}
        isRed={item.isRed}
        isActive={isActive}
      />
      {hasChildren && isOpen && !collapsed && item.children && (
        <div className="mt-1 flex flex-col gap-1">
          {item.children.map((child) => (
            <NavGroup
              key={child.id}
              item={child}
              collapsed={collapsed}
              depth={depth + 1}
              pathname={pathname}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const tenantNavNodes: NavNode[] = [
  { id: "tenant-dashboard", label: "Dashboard", icon: LayoutDashboard, route: "/dashboard/tenant" },
  { id: "tenant-meeting-room-booking", label: "Meeting Rooms", icon: CalendarCheck, route: "/dashboard/tenant/meeting-room-booking/dashboard" },
  { id: "tenant-booking-history", label: "Booking History", icon: Clock, route: "/dashboard/tenant/booking-history/dashboard" },
  { id: "tenant-printouts", label: "Printouts", icon: Printer, route: "/dashboard/tenant/printouts/dashboard" },
  { id: "tenant-tickets", label: "Tickets", icon: Ticket, route: "/dashboard/tenant/tickets/dashboard" },
  { id: "tenant-buy-credits", label: "Buy Credits", icon: HandCoins, route: "/dashboard/tenant/buy-credits/dashboard", rolesAllowed: ["manager", "admin"] },
  { id: "tenant-rent-payments", label: "Rent Payments", icon: ReceiptIndianRupee, route: "/dashboard/tenant/rent-payments/dashboard", rolesAllowed: ["manager", "admin"] },
];

const generalData: NavNode[] = [
  { id: "tenant-profile", label: "Profile", icon: User, route: "/profile/my-profile" },
  { id: "logout", label: "Log Out", icon: LogOut, isRed: true },
];

const SECTION_ABBR: Record<string, string> = {
  tenant: "TNT",
};

const TenantSidebar = ({ onCloseDrawer }: TenantSidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isSidebarOpen } = useSidebar();
  const logout = useLogout();
  // Only the mobile drawer passes onCloseDrawer, and it always shows the full sidebar.
  const collapsed = !isSidebarOpen && !onCloseDrawer;
  const [moduleSearch, setModuleSearch] = useState("");

  const { auth } = useAuth();
  const tenantRole = String(auth?.user?.tenantRole || getStoredTenantRole() || "");
  const isManager = isTenantManagerRole(tenantRole);

  const searchQuery = moduleSearch.trim().toLowerCase();
  const visibleNavNodes = tenantNavNodes
    .filter((node) => {
      if (!node.rolesAllowed) return true;
      if (node.rolesAllowed.includes("admin") && tenantRole === "tenant-admin") return true;
      if (node.rolesAllowed.includes("manager") && isManager) return true;
      return false;
    })
    .filter((node) => !searchQuery || node.label.toLowerCase().includes(searchQuery));

  const onNavigate = (item: NavNode) => {
    if (item.id === "logout") {
      void logout();
      onCloseDrawer?.();
      return;
    }
    if (item.route) {
      navigate(item.route);
      onCloseDrawer?.();
    }
  };

  return (
    <div
      className={`${
        collapsed ? "w-16" : "w-64"
      } ${onCloseDrawer ? "h-full" : "h-[90vh]"} bg-[#efefef] flex flex-col border-r border-black/10 overflow-hidden transition-all duration-300`}
    >
      <div className="px-4 py-3 flex justify-center">
        <span className="text-[10px] font-semibold tracking-wide text-black/70 bg-white px-3 py-1 rounded-full uppercase">
          {collapsed ? "T" : "Tenant Panel"}
        </span>
      </div>

      {!collapsed ? (
        <div className="px-4 pb-2">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              name="tenant-sidebar-module-search"
              value={moduleSearch}
              onChange={(event) => setModuleSearch(event.target.value)}
              placeholder="Search modules"
              aria-label="Search tenant modules"
              autoComplete="off"
              className="h-9 w-full rounded-md border border-black/15 bg-white pl-9 pr-8 font-pmedium text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            {moduleSearch ? (
              <button
                type="button"
                onClick={() => setModuleSearch("")}
                aria-label="Clear module search"
                className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:bg-black/5 hover:text-black/70"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto pb-3 space-y-0 hideScrollBar">
        <div className="px-4 pt-3">
          <div className="border-t border-black/10 pt-2">
            {!collapsed ? (
              <p className="font-['Poppins'] text-xs font-semibold uppercase tracking-wide text-black/80"></p>
            ) : (
              <div className="space-y-1">
                <div className="text-[10px] font-pbold tracking-wide text-black/80 uppercase text-center">
                  {SECTION_ABBR.tenant}
                </div>
              </div>
            )}
            <div className="mt-1 space-y-1">
                {visibleNavNodes.map((item) => (
                  <NavGroup
                    key={item.id}
                    item={item}
                    collapsed={collapsed}
                    pathname={location.pathname}
                    onNavigate={onNavigate}
                  />
                ))}
                {visibleNavNodes.length === 0 && !collapsed && (
                  <p className="px-3 py-2 text-[11px] font-pmedium text-slate-500">
                    No modules match your search.
                  </p>
                )}
            </div>
          </div>
        </div>

        <div className="px-4 pt-2">
          <div className="border-t border-black/10 pt-2 space-y-1">
            {generalData.map((item) => (
              <NavGroup
                key={item.id}
                item={item}
                collapsed={collapsed}
                pathname={location.pathname}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenantSidebar;
