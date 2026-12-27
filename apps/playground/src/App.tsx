import { useRef, useState } from "react";
import {
  Button,
  IconTextButton,
  Input,
  Select,
  Slider,
  Textarea,
  Checkbox,
  Field,
  Card,
  Alert,
  EmptyState,
  StepList,
  TextLink,
  Page,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
  RingLoader,
  Pagination,
  DetailPanel,
  Breadcrumb,
  BranchingBreadcrumb,
  PanelSection,
  PanelBleed,
  useObscuredInset,
} from "@behindthemusictree/ui";
import { FaStar } from "react-icons/fa";
import { FaEarthEurope } from "react-icons/fa6";
import { BreadcrumbDemoCanvas } from "./BreadcrumbDemoCanvas";
import { BretonBreadcrumbDemo } from "./BretonBreadcrumbDemo";
import { GrowTreeMarkDemoIcon } from "./GrowTreeMarkDemoIcon";

function DetailPanelDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [side, setSide] = useState<"left" | "right">("left");
  const inset = useObscuredInset(ref);

  return (
    <div className="space-y-2">
      <div className="space-x-2">
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Button variant="outline" onClick={() => setSide(side === "left" ? "right" : "left")}>
          Side: {side}
        </Button>
        <Button variant="outline" onClick={() => setExpanded(!expanded)}>
          Expanded: {String(expanded)}
        </Button>
        <span className="text-sm">inset {JSON.stringify(inset)}</span>
      </div>
      <div className="relative h-[28rem] overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
        {open && (
          <DetailPanel
            ref={ref}
            title="Rock"
            side={side}
            collapsed={collapsed}
            expanded={expanded}
            onExpandedChange={setExpanded}
            onClose={() => setOpen(false)}
            aside={<PanelSection title="Aside">Artists</PanelSection>}
            edgeTab={{
              edge: { label: collapsed ? "Show panel" : "Hide panel", onClick: () => setCollapsed(!collapsed) },
              center: collapsed ? null : { label: "Extend panel", onClick: () => setExpanded(true) },
            }}
          >
            <PanelSection title="About">Detail panel body.</PanelSection>
            <PanelBleed padded className="border-y border-[var(--color-border)] py-2">
              Bleed band
            </PanelBleed>
            <PanelSection title="History">Second section.</PanelSection>
          </DetailPanel>
        )}
      </div>
    </div>
  );
}

function PageAndFormDemo() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Page and form primitives</h2>
      <div className="relative h-96 overflow-hidden rounded-lg border border-[var(--color-border)]">
        <Page
          title="Curation"
          description="Document layout, default width"
          actions={<Button>New edge</Button>}
          className="!pt-4"
        >
          <Card title="Edge" description="Form fields" actions={<TextLink href="#top">Docs</TextLink>}>
            <Field label="Name" hint="Shown publicly">
              <Input placeholder="Genre name" />
            </Field>
            <Field label="Kind" error="Pick a kind">
              <Select defaultValue="">
                <option value="">Choose…</option>
                <option value="parent">Parent</option>
              </Select>
            </Field>
            <Field label="Notes">
              <Textarea />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox /> Mark as reviewed
            </label>
          </Card>
          <Alert variant="info">Info message</Alert>
          <Alert variant="error">Error message</Alert>
          <Alert variant="success">Success message</Alert>
          <EmptyState title="No results" description="Try another filter" />
          <StepList
            aria-label="Steps"
            statusLabels={{ pending: "upcoming", current: "in progress", done: "done", failed: "failed" }}
            steps={[
              { key: "fetch", label: "Fetch", status: "done" },
              { key: "upload", label: "Upload", status: "current", detail: "3/10" },
              { key: "merge", label: "Merge", status: "pending" },
            ]}
          />
        </Page>
      </div>
    </section>
  );
}

function BreadcrumbDemo() {
  const path = ["Rock", "Punk", "Hardcore", "Crust", "D-beat"];
  const [depth, setDepth] = useState(path.length);
  const items = path.slice(0, depth).map((name) => ({ id: name, label: name }));
  return (
    <BreadcrumbDemoCanvas>
      {depth > 0 && (
        <Breadcrumb
          className="absolute left-1/2 top-3 max-w-[calc(100%-24px)] -translate-x-1/2"
          home={{ label: "All genres", onSelect: () => setDepth(0), icon: <GrowTreeMarkDemoIcon /> }}
          items={items}
          onSelect={(id) => setDepth(path.indexOf(id) + 1)}
          onSelectCurrent={() => setDepth(path.length)}
        />
      )}
    </BreadcrumbDemoCanvas>
  );
}

const ancestryRoutes = [
  { occurrenceId: "one", items: [
    { key: "origin", id: "origin-one", label: "Origin" },
    { key: "parent-a", id: "parent-a", label: "Parent A" },
    { key: "genre", id: "one", label: "Shared genre" },
  ] },
  { occurrenceId: "two", items: [
    { key: "origin", id: "origin-two", label: "Origin" },
    { key: "parent-b", id: "parent-b", label: "Parent B" },
    { key: "genre", id: "two", label: "Shared genre" },
  ] },
];

function BranchingBreadcrumbDemo() {
  const [selected, setSelected] = useState("two");
  return (
    <section aria-label="Branching breadcrumb demo" className="space-y-2">
      <BreadcrumbDemoCanvas>
        <BranchingBreadcrumb
          home={{ label: "All genres", onSelect: () => setSelected("home"), icon: <FaEarthEurope aria-hidden="true" size={14} /> }}
          routes={ancestryRoutes}
          activeOccurrenceId="two"
          onSelect={setSelected}
          onSelectCurrent={() => setSelected("two")}
        />
      </BreadcrumbDemoCanvas>
      <output>Selected: {selected}</output>
    </section>
  );
}

function SliderDemo() {
  const [year, setYear] = useState(1900);
  const [committedYear, setCommittedYear] = useState(year);
  return (
    <section aria-label="Slider demo" className="space-y-2">
      <Slider label="Year" min={1800} max={2000} value={year} onChange={setYear} onChangeEnd={setCommittedYear} />
      <output aria-label="Committed year">{committedYear}</output>
    </section>
  );
}

export function App() {
  const [page, setPage] = useState(1);

  return (
    <div className="p-8 space-y-8 max-w-2xl mx-auto">
      <section className="space-x-2">
        <Button>Default</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="secondary">Secondary</Button>
        <Button pending>Pending</Button>
        <Button disabled>Disabled</Button>
        <IconTextButton icon={FaStar} text="Favorite" />
      </section>

      <section>
        <Input placeholder="Type something..." />
      </section>

      <section>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Foo</TableCell>
              <TableCell>Bar</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </section>

      <section className="flex items-center gap-4">
        <Skeleton className="h-8 w-32" />
        <RingLoader />
      </section>

      <SliderDemo />

      <PageAndFormDemo />

      <div className="relative left-1/2 w-[min(calc(100vw-4rem),72rem)] -translate-x-1/2 space-y-8">
        <BreadcrumbDemo />
        <BranchingBreadcrumbDemo />
        <BretonBreadcrumbDemo />
        <a href="?bretonBreadcrumb" className="underline">Open the Breton example on its own</a>
      </div>

      <DetailPanelDemo />

      <section>
        <Pagination currentPage={page} totalPages={5} onPageChange={setPage} />
      </section>
    </div>
  );
}
