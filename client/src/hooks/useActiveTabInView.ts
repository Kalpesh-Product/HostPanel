import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/** Keeps the current NavLink visible when a tab strip scrolls sideways on small screens. */
export default function useActiveTabInView(tabCount: number) {
  const { pathname } = useLocation();
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    stripRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname, tabCount]);

  return stripRef;
}
