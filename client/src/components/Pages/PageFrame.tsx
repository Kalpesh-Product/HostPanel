import type { ReactNode } from "react";

// The layout shell (MainLayout) draws the page panel's border, rounding and the
// single p-4 inset inside it, so a padding/border here would double up on it.
const PageFrame = ({ children }: { children: ReactNode }) => {
  return <div>{children}</div>;
};

export default PageFrame;
