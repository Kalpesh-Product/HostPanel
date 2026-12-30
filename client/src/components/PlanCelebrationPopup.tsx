/** Shows PlanCelebration over the dashboard once, after claiming free days. */
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import PlanCelebration from "./PlanCelebration";
import { clearCelebration, readCelebration } from "../utils/planCelebration";

const PlanCelebrationPopup = () => {
  const [celebration, setCelebration] = useState(readCelebration);
  const close = useCallback(() => setCelebration(null), []);

  // A later reload must not celebrate again.
  useEffect(clearCelebration, []);

  if (!celebration) return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-celebration-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-[1.75rem] border border-slate-200 bg-gradient-to-b from-blue-50 to-white to-40% px-5 pb-4 pt-9 shadow-2xl sm:px-7"
      >
        <PlanCelebration {...celebration} titleId="plan-celebration-title" onDone={close} />
      </div>
    </motion.div>,
    document.body,
  );
};

export default PlanCelebrationPopup;
