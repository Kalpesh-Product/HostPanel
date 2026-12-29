const isShown = (faq: any) =>
  faq?.enabled !== false && Boolean(String(faq?.question || "").trim() && String(faq?.answer || "").trim());

/** Drops disabled and unanswered FAQs as the draft loads, so no template has to filter them itself. */
export const keepShownFaqs = (draft: any): any => {
  if (!draft || typeof draft !== "object") return draft;
  const filterFaqs = (holder: any) =>
    Array.isArray(holder?.faqs) ? { ...holder, faqs: holder.faqs.filter(isShown) } : holder;
  const next = { ...filterFaqs(draft) };
  for (const key of ["productPages", "productDropdownPages"]) {
    if (Array.isArray(next[key])) next[key] = next[key].map(filterFaqs);
  }
  return next;
};
