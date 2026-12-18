import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { initAuth } from "./lib/keycloak";
import "./style.css";

if (location.hash.startsWith("#/")) {
  history.replaceState(null, "", location.hash.slice(1));
}

await initAuth();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
