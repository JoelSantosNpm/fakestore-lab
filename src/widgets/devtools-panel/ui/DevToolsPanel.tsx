import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import * as m from 'framer-motion/m';
import { X } from 'lucide-react';
import { useDevToolsStore } from '@/features/toggle-devtools';
import { Button } from '@/shared/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { AnalyticsTab } from './AnalyticsTab';
import { ExperimentsTab } from './ExperimentsTab';
import { FlagsTab } from './FlagsTab';

export function DevToolsPanel() {
  const isOpen = useDevToolsStore((state) => state.isOpen);
  const close = useDevToolsStore((state) => state.close);

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {isOpen && (
            <m.aside
              aria-label="DevTools"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="fixed right-4 bottom-4 z-50 w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">DevTools</h2>
                <Button variant="ghost" size="icon-sm" aria-label="Cerrar DevTools" onClick={close}>
                  <X />
                </Button>
              </div>

              <Tabs defaultValue="flags">
                <TabsList className="w-full">
                  <TabsTrigger value="flags">Flags</TabsTrigger>
                  <TabsTrigger value="experiments">Experimentos</TabsTrigger>
                  <TabsTrigger value="analytics">Analytics</TabsTrigger>
                </TabsList>
                <TabsContent value="flags" className="pt-2">
                  <FlagsTab />
                </TabsContent>
                <TabsContent value="experiments" className="pt-2">
                  <ExperimentsTab />
                </TabsContent>
                <TabsContent value="analytics" className="pt-2">
                  <AnalyticsTab />
                </TabsContent>
              </Tabs>
            </m.aside>
          )}
        </AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}
