import { Link } from 'react-router';
import { motion } from 'framer-motion';

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-sm font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50';

const variants = {
  primary: 'bg-fg text-bg hover:bg-fg/85',
  secondary: 'border border-line bg-bg text-fg hover:bg-surface',
  ghost: 'text-fg hover:bg-surface',
};

const sizes = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
};

// eslint-disable-next-line react-refresh/only-export-components
export function buttonClass({ variant = 'primary', size = 'md', className = '' } = {}) {
  return [base, variants[variant], sizes[size], className].join(' ');
}

export function Button({ variant, size, className, children, ...props }) {
  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {children}
    </motion.button>
  );
}

const MotionLink = motion.create(Link);

export function ButtonLink({ to, variant, size, className, children, ...props }) {
  return (
    <MotionLink
      to={to}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {children}
    </MotionLink>
  );
}