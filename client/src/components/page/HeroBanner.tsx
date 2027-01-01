import type { ReactNode } from "react";

/**
 * Shared dashboard hero banner (image + gradient tint + title + tags) so every
 * dashboard landing page shares one look instead of each page styling its own.
 * Pages add their own spacing through PageShell's gap. On phones the photo is a
 * strip on top and the text sits below it, so nothing is cut off or overlapped.
 */
const HeroBanner = ({
  image,
  titlePrimary,
  titleAccent,
  description,
  tags,
  meta,
  tourId,
  rightSlot,
}: {
  image: string;
  titlePrimary: string;
  titleAccent: string;
  description: ReactNode;
  tags: string[];
  meta?: ReactNode;
  tourId?: string;
  /** Optional control shown in the banner's top-right corner, e.g. a unit selector. */
  rightSlot?: ReactNode;
}) => (
  <div
    data-tour={tourId}
    className="relative overflow-hidden rounded-xl border border-blue-100 bg-white shadow-[0_12px_30px_rgba(37,99,235,0.1)]"
  >
    <div className="relative w-full sm:h-[12rem]">
      <img
        src={image}
        alt=""
        aria-hidden="true"
        className="h-24 w-full object-cover object-center sm:absolute sm:inset-0 sm:h-full sm:[mask-image:linear-gradient(to_right,transparent_32%,black_62%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-24 overflow-hidden bg-gradient-to-br from-[#2563EB]/45 via-[#3b82f6]/25 to-[#60a5fa]/15 sm:h-full"
      >
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/15 blur-3xl" />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-12 h-12 bg-gradient-to-t from-white to-transparent sm:hidden"
      />
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 hidden w-[66%] bg-white/90 sm:block"
        style={{
          WebkitMaskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
          maskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
        }}
      />
      {rightSlot ? (
        <div className="absolute right-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-2 max-sm:rounded-lg max-sm:bg-[#1E3D73]/50 sm:right-4 sm:top-4">{rightSlot}</div>
      ) : null}
      <div className="relative flex flex-col gap-2 px-4 pb-4 pt-1 sm:absolute sm:inset-y-0 sm:left-0 sm:w-[70%] sm:justify-center sm:gap-2.5 sm:px-6 sm:py-6">
        <h1 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[20px] font-pbold uppercase leading-[1.05] tracking-tight sm:text-[28px] sm:leading-[0.95]">
          <span className="text-primary">{titlePrimary}</span>
          <span className="text-accent">{titleAccent}</span>
        </h1>
        <p className="text-[12px] font-pmedium leading-5 text-slate-500 sm:max-w-sm sm:text-[11px]">{description}</p>
        {meta}
        <div className="mt-1 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em] text-blue-600"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default HeroBanner;
