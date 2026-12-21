import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bot, X } from 'lucide-react';
import ChatBox from './ChatBox.jsx';

// Report page ke neeche right corner mein floating AI button aur chat panel.
// ChatBox hamesha mounted rehta hai taake panel band karne par baat-cheet na jaye.
export default function ChatWidget({ auditId, open, onOpenChange, externalAsk }) {
  const reduce = useReducedMotion();

  return (
    <>
      <div
        className={`fixed bottom-24 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm sm:right-6 ${open ? '' : 'hidden'}`}
      >
        <AnimatePresence>
          {open && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-label="Ask about this report"
              className="flex max-h-[75vh] flex-col border border-line bg-bg shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-sm font-medium">Ask about this report</p>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close chat"
                  className="flex h-8 w-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface hover:text-fg"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ChatBox
                auditId={auditId}
                externalAsk={externalAsk}
                className="min-h-0 flex-1 overflow-y-auto border-0"
                bodyClass="max-h-[40vh] min-h-32"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <motion.button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={open}
        whileHover={reduce ? undefined : { y: -2 }}
        whileTap={reduce ? undefined : { scale: 0.96 }}
        className="fixed bottom-6 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-fg text-bg shadow-sm sm:right-6"
      >
        {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Bot className="h-6 w-6" aria-hidden="true" />}
      </motion.button>
    </>
  );
}