import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// Capture Android/Chrome's native install prompt immediately (before React
// mounts), so tapping Install in the app can trigger it directly.
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  window.__deferredInstallPrompt = e;
});
window.addEventListener("appinstalled", () => {
  window.__deferredInstallPrompt = null;
});

createRoot(document.getElementById("root")).render(<App />);

// Register service worker -> makes the app installable on mobile (PWA)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
