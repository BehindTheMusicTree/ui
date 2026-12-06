import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { BretonBreadcrumbDemo } from "./BretonBreadcrumbDemo";
import { PanelCoverDemo } from "./PanelCoverDemo";
import "./index.css";

const params = new URLSearchParams(window.location.search);
const Demo = params.has("panelCover") ? PanelCoverDemo : params.has("bretonBreadcrumb") ? BretonBreadcrumbDemo : App;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
