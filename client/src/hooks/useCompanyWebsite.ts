import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import useAuth from "./useAuth";
import useAxiosPrivate from "./useAxiosPrivate";

/**
 * The signed-in company's saved website, or null when it has none. Uses the same lookup and
 * cache key as CompanyLeads / WebsiteBuilderReviews, so "has a website" agrees everywhere.
 */
const useCompanyWebsite = () => {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const user = auth?.user;
  const selectedCompany = useSelector(
    (state: { company?: { selectedCompany?: { companyId?: string; workspaceId?: string; companyName?: string } } }) =>
      state.company?.selectedCompany,
  );

  const companyId = String(selectedCompany?.companyId || user?.companyId || "");
  const workspaceId = String(
    selectedCompany?.workspaceId ||
      user?.primaryWorkspace ||
      (user?.workspaceMembership as { workspace?: string } | undefined)?.workspace ||
      user?.workspaceId ||
      "",
  );
  const companyName = String(selectedCompany?.companyName || user?.companyName || "");
  const enabled = Boolean(companyId || workspaceId || companyName);

  const { data: website = null, isPending, isError, isFetchedAfterMount } = useQuery({
    queryKey: ["companyWebsite", companyId, workspaceId, companyName],
    enabled,
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/editor/get-websites", {
        params: { companyId, workspaceId, businessName: companyName },
      });
      const websites = Array.isArray(response?.data) ? response.data : [];
      const matches = (site: any) => {
        const siteCompanyId = String(site?.companyId || "").trim();
        const siteWorkspaceId = String(site?.workspaceId || "").trim();
        const siteCompanyName = String(site?.companyName || "").trim().toLowerCase();
        if (companyId && siteCompanyId) return siteCompanyId === companyId.trim();
        if (workspaceId && siteWorkspaceId) return siteWorkspaceId === workspaceId.trim();
        return Boolean(companyName) && siteCompanyName === companyName.trim().toLowerCase();
      };
      return websites.find(matches) || null;
    },
  });

  return {
    website,
    companyId,
    workspaceId,
    isPending,
    isError,
    /** The lookup has finished since this page opened, so a cached "no website" is never trusted. */
    isChecked: !enabled || isFetchedAfterMount,
  };
};

export default useCompanyWebsite;
