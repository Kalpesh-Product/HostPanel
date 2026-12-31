import axios from "axios";
import { shareInFlightGets } from "./shareInFlightGets";

const baseURL = import.meta.env.MODE === "production"
  ? import.meta.env.VITE_PROD_LINK
  : import.meta.env.VITE_DEV_LINK;

export const api = axios.create({
  baseURL,
});

export const axiosPrivate = axios.create({
  baseURL,
  withCredentials: true,
});

// Pages show error.message, which axios sets to "Request failed with status code 409".
// Use the server's explanation instead. 500s keep the generic text: theirs can be raw internals.
axiosPrivate.interceptors.response.use(undefined, (error) => {
  const message = error?.response?.data?.message;
  if (typeof message === "string" && message && error.response.status !== 500) error.message = message;
  return Promise.reject(error);
});

// The sidebar, header and page each load these on their own at the same moment.
shareInFlightGets(axiosPrivate, [api], [
  "/api/profile/me",
  "/api/workspaces/module-access-map",
  "/api/workspaces/settings",
  "/api/organization/overview",
]);
