import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useStore } from "./store";
import Layout from "./components/Layout";
import InstallPrompt from "./components/InstallPrompt";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const Onboarding = lazy(() => import("./components/Onboarding"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const CityPage = lazy(() => import("./pages/CityPage"));
const FocusPage = lazy(() => import("./pages/FocusPage"));
const TasksPage = lazy(() => import("./pages/TasksPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const NotionPageView = lazy(() => import("./pages/NotionPageView"));
const SocialPage = lazy(() => import("./pages/SocialPage"));

export default function App() {
  const { state, isHydrated } = useStore();

  useEffect(() => {
    document.documentElement.classList.toggle("theme-night", Boolean(state.settings.night));
  }, [state.settings.night]);

  if (!isHydrated) {
    return <div className="page-loading" role="status">Restoring your workspace...</div>;
  }

  return (
    <>
    <Suspense fallback={<div className="page-loading">Loading...</div>}>
      <Routes>
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/visit/:token" element={<CityPage />} />
        <Route path="/join/:code" element={<CityPage />} />
        <Route path="/*" element={<AuthedApp hasWorkspace={Boolean(state.workspace)} />} />
      </Routes>
    </Suspense>
    <InstallPrompt />
    </>
  );
}

function AuthedApp({ hasWorkspace }: { hasWorkspace: boolean }) {
  const { state } = useStore();

  if (!hasWorkspace) {
    if (!state.settings.onboarded) {
      return <Onboarding />;
    }
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="city" element={<CityPage />} />
        <Route path="focus" element={<FocusPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="social" element={<SocialPage />} />
        <Route path="notion/:pageId" element={<NotionPageView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
