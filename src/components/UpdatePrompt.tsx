import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, X } from 'lucide-react';
import { applyUpdate, subscribeToUpdates } from '@/services/pwa';
import { Button, IconButton } from './ui/Button';

export function UpdatePrompt() {
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => subscribeToUpdates(setAvailable), []);

  return (
    <AnimatePresence>
      {available && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="glass-strong fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-[92] flex w-[min(460px,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-2xl px-3 py-2.5"
          role="status"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
            <Download className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">A new version is ready</p>
            <p className="text-[11.5px] text-ink-muted">Reload to get the latest build.</p>
          </div>
          <Button size="sm" variant="primary" onClick={applyUpdate}>
            Reload
          </Button>
          <IconButton label="Dismiss" size="sm" onClick={() => setDismissed(true)}>
            <X className="size-3.5" />
          </IconButton>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
