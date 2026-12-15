import { motion, useReducedMotion } from 'framer-motion';

export default function ScoreBar({ label, value, delay = 0 }) {
  const reduce = useReducedMotion();
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium tabular-nums">{value}</span>
      </div>
      <div className="mt-2 h-1 w-full bg-surface-2">
        <motion.div
          className="h-full bg-fg"
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1], delay }}
        />
      </div>
    </div>
  );
}