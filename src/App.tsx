import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AmbientBackground } from '@/components/AmbientBackground';
import { ToastProvider } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Misc';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useTheme } from '@/hooks/useTheme';
import { Spinner } from '@/components/ui/Misc';
import { Logo } from '@/components/Logo';
import { LibraryPage } from '@/features/library/LibraryPage';

// Secondary routes are split out of the initial bundle: the library must paint
// fast, and most sessions never open Settings or the viewer's fallback UI.
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const ViewerPage = lazy(() =>
  import('@/features/viewer/ViewerPage').then((module) => ({ default: module.ViewerPage })),
);
const OnboardingPage = lazy(() =>
  import('@/features/onboarding/OnboardingPage').then((module) => ({ default: module.OnboardingPage })),
);

/** First paint while IndexedDB is being read. Deliberately calm, not a spinner wall. */
function BootScreen({ error }: { error?: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6">
      <AmbientBackground />
      <Logo size={56} className="animate-[pop_0.5s_var(--ease-spring)_both]" />
      {error ? (
        <div className="glass max-w-sm rounded-2xl p-5 text-center">
          <p className="text-[14px] font-semibold text-ink">SiteDeck could not start</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-10 w-full rounded-full bg-accent text-[13.5px] font-medium text-accent-contrast"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-[12.5px] text-ink-muted">
          <Spinner className="size-4" />
          Opening your library…
        </div>
      )}
    </div>
  );
}

/** Shown for the moment a lazily loaded route is fetched. */
function RouteFallback() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center gap-2 text-[12.5px] text-ink-muted">
      <Spinner className="size-4" />
      Loading…
    </div>
  );
}

function OnboardingGateway({ children }: { children: React.ReactNode }) {
  const onboarded = useLibraryStore((state) => state.settings.onboardedAt);
  if (!onboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

export default function App() {
  const status = useLibraryStore((state) => state.status);
  const loadError = useLibraryStore((state) => state.loadError);
  const initialize = useLibraryStore((state) => state.initialize);
  useTheme();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (status !== 'ready') {
    return (
      <ErrorBoundary>
        <ToastProvider>
          <BootScreen error={status === 'error' ? loadError : null} />
        </ToastProvider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <ToastProvider>
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/app/:id" element={<ViewerPage />} />
            <Route
              element={
                <OnboardingGateway>
                  <AppShell />
                </OnboardingGateway>
              }
            >
              <Route path="/" element={<Navigate to="/library" replace />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/favorites" element={<LibraryPage mode="favorites" />} />
              <Route path="/recent" element={<LibraryPage mode="recent" />} />
              <Route path="/collections/:collectionId" element={<LibraryPage mode="collection" />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/:section" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/library" replace />} />
            </Route>
          </Routes>
          </Suspense>
        </ToastProvider>
      </TooltipProvider>
    </ErrorBoundary>
  );
}
