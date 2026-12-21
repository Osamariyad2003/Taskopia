import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useStore } from "./store";
import Layout from "./components/Layout";
import LandingPage from "./pages/LandingPage";
import Onboarding from "./components/Onboarding";
import DashboardPage from "./pages/DashboardPage";
import CityPage from "./pages/CityPage";
import FocusPage from "./pages/FocusPage";
import TasksPage from "./pages/TasksPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import SettingsPage from "./pages/SettingsPage";
import NotionPageView from "./pages/NotionPageView";

export default function App() {
  const { state } = useStore();

  useEffect(() => {
    document.documentElement.classList.toggle("theme-night", Boolean(state.settings.night));
  }, [state.settings.night]);

  return (
    <Routes>
      <Route path="/welcome" element={<LandingPage />} />
      <Route path="/*" element={<AuthedApp hasWorkspace={Boolean(state.workspace)} />} />
    </Routes>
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
        <Route path="notion/:pageId" element={<NotionPageView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
