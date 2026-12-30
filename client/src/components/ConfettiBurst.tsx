import { motion } from "framer-motion";

const CONFETTI = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * 2 * Math.PI;
  return {
    x: Math.cos(angle) * (index % 2 ? 105 : 80),
    y: Math.sin(angle) * (index % 2 ? 62 : 48),
    color: ["bg-[#2563EB]", "bg-emerald-400", "bg-amber-400", "bg-cyan-400"][index % 4],
  };
});

/** One burst from the middle of its parent, which must be `relative`. */
const ConfettiBurst = ({ delay = 0 }: { delay?: number }) =>
  CONFETTI.map((piece, index) => (
    <motion.span
      key={index}
      aria-hidden="true"
      initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
      animate={{ x: piece.x, y: piece.y, opacity: [0, 1, 0], scale: [0, 1, 0.6] }}
      transition={{ delay, duration: 1.1, ease: "easeOut" }}
      className={`pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 rounded-full ${piece.color}`}
    />
  ));

export default ConfettiBurst;
