import { motion } from 'framer-motion';

// Screen mein aate waqt neeche se upar slide karta hai aur fade in hota hai
export default function Reveal({
  as = 'div',
  delay = 0,
  y = 18,
  once = true,
  className,
  children,
  ...props
}) {
  const Component = motion[as] || motion.div;
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: '-40px' }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay }}
      {...props}
    >
      {children}
    </Component>
  );
}