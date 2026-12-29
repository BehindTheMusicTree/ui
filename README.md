# ui

`@behindthemusictree/ui` — generic, business-logic-free UI components for BehindTheMusicTree
React apps. Extracted from `@behindthemusictree/app-kit`'s `./ui` subpath so the design-system
layer could be versioned independently from `app-kit`'s auth/transport/player/genre-tree plumbing.

## Package

See [`packages/ui`](packages/ui). Published to npm as `@behindthemusictree/ui`:

```tsx
import { Button, Input, Table, Skeleton, Pagination, RingLoader, IconTextButton, UploadButtons, PanelSection, DetailPanel, PanelEdgeTab, useObscuredInset, FieldList, Chip, Page, Field, Label, Select, Textarea, Checkbox, Card, Alert, EmptyState, TextLink, cn } from "@behindthemusictree/ui";
```

This package contains **only** generic, stateless-or-self-contained UI components — no auth,
transport, or domain-specific (track/genre) logic. Business modules that assemble these primitives
into app features live in the consuming apps (the former `app-kit` moved into
[`grow-the-music-tree-frontend`](https://github.com/BehindTheMusicTree/grow-the-music-tree-frontend)
and is archived), which depend on this package rather than the other way around.

Components are styled with Tailwind utility classes referencing CSS custom properties
(`--color-*`, `--space-*`, `--radius-*`). **Consumers must also load
`@behindthemusictree/brand`'s `tokens/theme.css`** — this package does not ship or import it.
`brand` is an optional peer dependency (`^12.7.0`): the app installs and owns its version. Outside
BTMT, define the variables yourself instead; the ones currently read are `--color-primary`,
`--color-neutral-{100,200,300,700}`, `--color-red-{600,700}`, `--color-green-600` and, on touch screens, `--layout-touch-target`. `DetailPanel` also reads the `--layout-*` panel tokens (`--layout-panel-edge`, `--layout-sheet-peek`, `--layout-panel-aside-w`, `--layout-center-*`), which need brand ≥ 12.10. `Page` reads `--layout-page-max-w`, `--layout-page-max-w-narrow`, `--layout-gutter`, `--layout-band-top` and `--layout-panel-gap`, and the form components read `--color-surface`, `--color-surface-muted`, `--color-border`, `--color-text`, `--color-text-muted` and `--color-focus-ring`; the page width tokens need brand ≥ 12.13. Load `@behindthemusictree/brand/styles` to give `body` its background and text colour.

### Slider

Use `Slider` for a controlled numeric value. Update `value` in `onChange` to show the preview;
use `onChangeEnd` for work that should wait for pointer or keyboard release. Repeated key presses
preview continuously and commit once when their keys are released (or when focus leaves). A
cancelled pointer gesture does not commit. The slider accepts a `label` for assistive technology
and an optional `formatValue` for both the bubble and the announced value.

Pass `min`, `max` and `step` for a linear scale, or `stops` for an uneven one: the increasing list of
selectable values, spaced evenly on the track. A `value` between two stops is shown in between, and the
arrow keys move to the next stop. `marks` draws graduations below the track, longer when they have a
`label`; leave enough room between labels, as they are not hidden when they overlap.

### Canvas breadcrumbs

Use `Breadcrumb` for one ordered route. `BranchingBreadcrumb` accepts `routes` of the form
`{ occurrenceId, items: [{ key, id, label }, ...] }` and an `activeOccurrenceId`. Supply routes
root-first (without the separate `home` item). Give equivalent segments the same `key` and each
selectable occurrence its own `id`. All routes must end at one shared key, which must not also
appear as an ancestor. `onSelect(id)` receives the clicked occurrence; on shared segments it
prefers the active route when present. `onSelectCurrent`, when provided, handles the one current
item separately. Both components draw the root crumb as a house; pass `home.icon` to replace it with
your own decorative (`aria-hidden`), caller-sized icon.

The diagram uses its allocated width to choose a layout. Between forks and joins, nodes are spaced
evenly on their lane, with one chevron per horizontal connecting segment where it fits. The floating
card follows each lane, leaving a gap between parallel branches. Below 480 px of container width it
initially shows the active route; each fork on that route can reveal its alternatives. A large diagram scrolls within
that width. The playground shows both breadcrumbs together, followed by a Breton example with one
real path through French folk music and two fictional alternatives. The Breton example is also
available at `/?bretonBreadcrumb`.

Both can sit over a pannable canvas: the `BranchingBreadcrumb` landmark spans its container but takes pointer input
only on the centred, scrollable box around the diagram. `Breadcrumb` and that box set `pointer-events: auto`, so they
stay clickable inside a `pointer-events-none` parent; override it with `className` on `Breadcrumb` to disable the trail.

## Development

```bash
pnpm install
pnpm dev     # builds the package in watch mode + runs apps/playground
```

`apps/playground` is a small Vite app for manually exercising exported components — not published.

## Release

Releases are automated with release-please: merging a `feat:` or `fix:` pull request into
`main` opens a release PR that auto-merges once checks pass, then CI tags the version and
publishes it on npm.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow.

`DetailPanel` accepts a `cover` slot for a full-width image above its body. With `titleInSearch`, from `md` (outside a `data-sheet-viewport` host) the title moves into the host’s floating search field: the header drops its Close button, the cover starts at the panel’s top edge behind the field, and the header overlays it; the title stays available to assistive technology. Below `md`, and at every width inside a `data-sheet-viewport` host, the header keeps the title and a Close button, and sits above the cover. Below `md`, or inside a `data-sheet-viewport` host, a `sheet` panel shows `headerActions` and Close as one group of circles colored from `headerAccent`, so pass `ActionCircleButton`s there; every other layout keeps plain controls. With `headerAccent`, those circles and the header's own icon buttons turn a lighter shade of the accent while active. With `onExpandedChange` and no `edgeTab`, the header also shows “Extend panel” / “Shrink panel” before Close, outside the sheet layout. With an `edgeTab`, keep offering “Extend panel” there; while expanded the tab shows “Shrink panel” only. A `sheet` panel below `md` or inside a host has no expand control: its drag handle is the only way to resize it, and it calls `onExpandedChange(false)` if it enters that layout while expanded. Remove any expand button of your own from `headerActions`. The rest of the breakpoint is CSS-only on the panel side. Put image credits in the body. Below `md`, or inside a `data-sheet-viewport` host, the panel is a bottom sheet resting at title-only, peek or full height: a drag settles at the nearest rest and never closes it; Close and Escape still close it, and reopening returns to peek.

`useSheetViewport()` returns whether the viewport is below `md` (the `DetailPanel` sheet breakpoint, `SHEET_VIEWPORT_QUERY`), for host code that must match the panel's layout in JavaScript, such as a search field whose value cannot be responsive in CSS. It returns `false` during server rendering. Inside a `data-sheet-viewport` host it reports the viewport width, not the sheet layout. Content rendered inside a `DetailPanel` (children, `headerActions`, `aside`, `cover`) should call `useDetailPanelSheetLayout()` instead: it returns whether that panel is laid out as a sheet, host included, and `false` outside a panel, in a `sheet={false}` panel and during server rendering.

Run `pnpm test:browser` after `pnpm build` for Chromium panel layout regressions (install the browser with `pnpm exec playwright install chromium`). The playground fixture is available at `/?panelCover`; `expanded`, `tall` and `noCover` query flags exercise its variants.

### Host-specific detail panel placement

A host that tells a phone in landscape from a desktop with its own media query sets `data-sheet-viewport` on an ancestor of its panels: they lay out as bottom sheets at any width, and `isSheetViewport(element)` applies the same rule.

`useObscuredInset` normally follows the `DetailPanel` sheet and side props. If a host changes
panel placement through responsive CSS, set `--detail-panel-obscured-edge` to `left`, `right`
or `bottom` in those same rules (on the panel or an ancestor). The hook then measures the
actual panel rectangle against that edge, including expanded panels. Collapsed panels
still report no inset. Leave the property unset to retain the standard responsive layout.

While a sheet is dragged, the hook keeps the inset from before the drag; it measures the settled rest once the resize ends. During the drag and the settle that follows, the sheet keeps the canvas height and moves by `transform`, so read its position from its rectangle, not its `height`. A `ResizeObserver` does not report that movement. Part of the sheet then extends below the canvas, so the canvas must clip it or have an opaque layer painted over the area below.
Invalid nonempty values throw. Insets update when the panel or its canvas resizes and when
panel transitions finish.

`useOpenPanelInset(ref)` reports the same kind of inset for the space the panel will cover once open, also while it is collapsed. Use it to center content before a panel opens: `useObscuredInset` reports nothing until then.

The hook's value arrives one render after mount. For a read at the time of an action, such as content that mounts together with the panel, call `measureOpenPanelInset(ref.current)`. Unlike the hook, which holds the last settled value, a read while a sheet is being resized returns its height at that instant.
