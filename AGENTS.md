# Project guidance

`@behindthemusictree/ui` provides generic, styled React primitives without
business logic. It owns primitive sizing, touch targets and focus rings; app-kit-ui and
Grow consume it. Source lives in `packages/ui/src`.

Use the `@behindthemusictree/brand` tokens for colors, spacing and radii. Keep
authentication, transport and domain-specific behavior in the appropriate
consumer or shared business-logic package.

Read `CONTRIBUTING.md` for branching, validation and releases. Branch from
`main` and open a pull request with a Conventional Commit title. `publish.yml`
manages release-please, release tags and npm Trusted Publishing; do not edit
`CHANGELOG.md` by hand, release-please generates it from commit titles.

`pnpm build` and `pnpm lint` validate the workspace. `pnpm test` runs the Vitest
suite with coverage, which CI checks against the organization thresholds, and
`pnpm test:browser` runs the Playwright specs. For visual checks use the project
launch skill in `.agents/skills/launch/SKILL.md`.
