import { useState } from "react";
import { FaEarthEurope } from "react-icons/fa6";
import { BranchingBreadcrumb, Button, type BreadcrumbRoute } from "@behindthemusictree/ui";
import { BreadcrumbDemoCanvas } from "./BreadcrumbDemoCanvas";

const europe = ["world music", "music of Europe"];
const france = [...europe, "music of Western Europe", "music of France"];
const current = "Breton folk music";
const examples = [
  { id: "staging", label: "Staging path", path: [...france, "French folk music", current] },
  { id: "geography", label: "Fictional geography path", path: [...france, "music of Brittany", current] },
  { id: "celtic", label: "Fictional Celtic path", path: [...europe, "Celtic music", "Celtic folk music", current] },
];

const routes: BreadcrumbRoute[] = examples.map(({ id, path }) => ({
  occurrenceId: id,
  items: path.map((label) => ({ key: label, id: `${id}: ${label}`, label })),
}));

export function BretonBreadcrumbPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <a href="/" className="underline">Back to playground</a>
      <BretonBreadcrumbDemo />
    </main>
  );
}

export function BretonBreadcrumbDemo() {
  const [active, setActive] = useState(examples[0].id);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <section id="breton-breadcrumb" aria-label="Breton folk music example" className="space-y-4">
      <h2 className="text-xl font-semibold">Breton folk music</h2>
      <p>
        The staging path goes through French folk music. The two fictional paths through music of Brittany and Celtic folk music
        demonstrate forks at different depths and a single shared endpoint.
      </p>
      <div role="group" aria-label="Active ancestry route" className="flex flex-wrap gap-2">
        {examples.map(({ id, label }) => (
          <Button key={id} type="button" variant={active === id ? "default" : "outline"} aria-pressed={active === id} onClick={() => {
            setActive(id);
            setSelected(null);
          }}>
            {label}
          </Button>
        ))}
      </div>
      <BreadcrumbDemoCanvas>
        <BranchingBreadcrumb
          home={{ label: "All genres", onSelect: () => setSelected("home"), icon: <FaEarthEurope aria-hidden="true" size={14} /> }}
          routes={routes}
          activeOccurrenceId={active}
          onSelect={setSelected}
          onSelectCurrent={() => setSelected(`${active}: ${current}`)}
        />
      </BreadcrumbDemoCanvas>
      <p className="text-sm">On narrow screens, scroll inside the diagram to reach each fork.</p>
      <output>{selected === null ? "Select a segment to inspect its occurrence." : `Selected: ${selected}`}</output>
    </section>
  );
}
