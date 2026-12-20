import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { SignIn, SignUp, useAuth, RedirectToSignIn, ClerkLoaded } from "@clerk/react";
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

function ClerkSignInPage() {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "var(--bg-primary, #0f0f14)" }}>
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
    </div>
  );
}

function ClerkSignUpPage() {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "var(--bg-primary, #0f0f14)" }}>
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
    </div>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  if (!isLoaded) return null;
  if (!isSignedIn) return <RedirectToSignIn />;
  return <>{children}</>;
}

export default function App() {
  const { state } = useStore();

  useEffect(() => {
    document.documentElement.classList.toggle("theme-night", Boolean(state.settings.night));
  }, [state.settings.night]);

  return (
    <ClerkLoaded>
      <Routes>
        <Route path="/sign-in/*" element={<ClerkSignInPage />} />
        <Route path="/sign-up/*" element={<ClerkSignUpPage />} />
        <Route path="/welcome" element={<LandingPage />} />
        <Route
          path="/*"
          element={
            <AuthGate>
              <AuthedApp hasWorkspace={Boolean(state.workspace)} />
            </AuthGate>
          }
        />
      </Routes>
    </ClerkLoaded>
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
