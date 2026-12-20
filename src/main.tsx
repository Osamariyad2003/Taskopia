import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { StoreProvider } from "./store";
import { ToastProvider } from "./ToastContext";
import { PhoneViewProvider } from "./PhoneViewContext";
import App from "./App";
import "./styles.css";

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ClerkProvider publishableKey={clerkKey} afterSignOutUrl="/">
        <StoreProvider>
          <ToastProvider>
            <PhoneViewProvider>
              <App />
            </PhoneViewProvider>
          </ToastProvider>
        </StoreProvider>
      </ClerkProvider>
    </BrowserRouter>
  </StrictMode>,
);
