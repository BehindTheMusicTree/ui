import { useState } from "react";
import { ActionBand, ActionButton } from "@behindthemusictree/ui";

const icon = (d: string) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}>
    <path d={d} />
  </svg>
);

const PLAY = "M6 4l14 8-14 8z";
const SHARE = "M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M15.4 6.5L8.6 10.5M15.4 17.5L8.6 13.5";
const PLUS = "M12 5v14M5 12h14";
const PENCIL = "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5ZM15 5l4 4";

/** Same band twice, default and compact, with identical data; resize the window across md (768px) to compare. */
export function ActionBandDemo() {
  const [playing, setPlaying] = useState(false);
  const band = (compact: boolean) => (
    <ActionBand
      section={{
        title: "Admin",
        label: "Admin actions",
        children: [
          <ActionButton key="add" icon={icon(PLUS)} label="Add" compact={compact} />,
          <ActionButton key="rename" icon={icon(PENCIL)} label="Rename" compact={compact} />,
        ],
      }}
    >
      <ActionButton key="play" icon={icon(PLAY)} label={playing ? "Pause" : "Genre"} caption="12" onClick={() => setPlaying(!playing)} compact={compact} />
      <ActionButton key="global" icon={icon(PLAY)} label="Global" caption="6" compact={compact} />
      <ActionButton key="regional" icon={icon(PLAY)} label="Make core" caption="0" disabled title="No playable songs" compact={compact} />
      <ActionButton key="share" icon={icon(SHARE)} label="Share" compact={compact} />
    </ActionBand>
  );
  return (
    <main className="p-6 space-y-8 bg-[var(--color-surface)] text-[var(--color-text)]">
      <section className="space-y-2">
        <h2 className="text-sm font-medium">Default (desktop size at every width)</h2>
        <div className="w-[22rem] max-w-full border border-[var(--color-border)]">{band(false)}</div>
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-medium">Compact (below md)</h2>
        <div className="w-[22rem] max-w-full border border-[var(--color-border)]">{band(true)}</div>
      </section>
    </main>
  );
}
