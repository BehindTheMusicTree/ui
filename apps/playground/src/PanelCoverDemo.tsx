import { useRef, useState } from "react";
import { ActionBand, ActionButton, ActionCircleButton, DetailPanel, useObscuredInset, useOpenPanelInset } from "@behindthemusictree/ui";

export function PanelCoverDemo() {
  const params = new URLSearchParams(window.location.search);
  const [expanded, setExpanded] = useState(params.has("expanded"));
  const [closed, setClosed] = useState(false);
  const [collapsed, setCollapsed] = useState(params.has("collapsed"));
  const panelRef = useRef<HTMLDivElement>(null);
  const obscuredInset = useObscuredInset(panelRef);
  const openPanelInset = useOpenPanelInset(panelRef);
  const coverHeight = params.has("tall") ? 1000 : 256;
  return (
    <main data-sheet-viewport={params.has("sheetViewport") ? "" : undefined} style={{ position: "relative", height: "100vh" }}>
      <input aria-label="Search" style={{ position: "absolute", top: 16, left: 24, zIndex: 40, width: 200, height: 40 }} />
      {params.has("insets") && (
        <div style={{ position: "absolute", top: 16, right: 16, zIndex: 40, textAlign: "right" }}>
          <button onClick={() => setCollapsed(!collapsed)}>Toggle collapsed</button>
          <output data-testid="obscured-inset" style={{ display: "block" }}>{JSON.stringify(obscuredInset)}</output>
          <output data-testid="open-panel-inset" style={{ display: "block" }}>{JSON.stringify(openPanelInset)}</output>
        </div>
      )}
      {closed ? <p>Panel closed</p> : (
        <DetailPanel ref={panelRef} collapsed={collapsed} title="Cover demo" titleInSearch onClose={() => setClosed(true)}
          expanded={expanded} onExpandedChange={setExpanded}
          headerAccent={params.has("accent") ? { background: "#6b7280", color: "#ffffff" } : undefined}
          headerActions={<ActionCircleButton aria-label="Share" icon={<span aria-hidden="true">↗</span>} />}
          edgeTab={params.has("edgeTab") ? {
            edge: { label: collapsed ? "Show panel" : "Hide panel", onClick: () => setCollapsed(!collapsed) },
            center: collapsed ? null : { label: "Extend panel", onClick: () => setExpanded(true) },
          } : undefined}
          aside={<p>Family column</p>}
          cover={params.has("noCover") ? undefined : (
            <img alt="Demo cover" style={{ display: "block", width: "100%", height: coverHeight, objectFit: "cover" }}
              src={'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#598278"/></svg>')} />
          )}
        >
          {params.has("panelActionBand") && (
            <ActionBand>
              <ActionButton compact icon={<span aria-hidden="true">▶</span>} label="Play" />
            </ActionBand>
          )}
          <p>Photo credit</p>
          {Array.from({ length: 25 }, (_, i) => <p key={i}>Panel content {i}</p>)}
          <button>Last action</button>
        </DetailPanel>
      )}
    </main>
  );
}
