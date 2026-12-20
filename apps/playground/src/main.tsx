import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { BretonBreadcrumbPage } from "./BretonBreadcrumbDemo";
import { ActionBandDemo } from "./ActionBandDemo";
import { PanelCoverDemo } from "./PanelCoverDemo";
import "./index.css";

const params = new URLSearchParams(window.location.search);
const Demo = params.has("actionBand") ? ActionBandDemo : params.has("panelCover") ? PanelCoverDemo : params.has("bretonBreadcrumb") ? BretonBreadcrumbPage : App;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
