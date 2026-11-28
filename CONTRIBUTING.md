# Contributing to YA-Grid

Thanks for your interest in contributing to **YA-Grid**!

## Development Setup

Requirements:
- **Node.js** `>= 20`
- **pnpm** `10+` (`corepack enable`)

```bash
git clone https://github.com/eriky/ya-grid.git
cd ya-grid
pnpm install
pnpm build
pnpm test
```

## Useful Scripts

| Command | Description |
| --- | --- |
| `pnpm build` | Build `@ya-grid/core`, `@ya-grid/angular`, `@ya-grid/react`, and `@ya-grid/vue` |
| `pnpm build:demos` | Production-build all four playground apps |
| `pnpm test` | Run Vitest unit & integration test suites |
| `pnpm typecheck` | Run TypeScript checks across all packages and demos |
| `pnpm lint` | Run Biome linter and formatter checks |
| `pnpm lint:fix` | Auto-fix safe Biome lint and formatting issues |
| `pnpm dev:angular` | Start the Angular 19 playground (`http://localhost:4200`) |
| `pnpm dev:react` | Start the React 19 playground (`http://localhost:5173`) |
| `pnpm dev:vue` | Start the Vue 3 playground (`http://localhost:5174`) |
| `pnpm dev:vanilla` | Start the Vanilla TypeScript playground |

## Architecture Guidelines

- **`@ya-grid/core` stays zero-dependency.** Keep all grid logic, data pipelines, DOM rendering, and theme tokens inside `packages/core`.
- **Framework adapters stay thin.** `@ya-grid/angular` and `@ya-grid/react` should delegate grid behavior to `@ya-grid/core` and focus on idiomatic reactivity and custom component/template mounting.
- **Playground parity.** All three demo apps (`demo-angular`, `demo-react`, `demo-vanilla`) showcase the exact same dataset and feature set. When adding a demo feature, update all three.

## Pull Requests

1. Fork the repository and create a feature branch from `main`.
2. Add or update unit tests in `packages/core/tests/` for new behavior or bug fixes.
3. Ensure `pnpm lint`, `pnpm build`, `pnpm test`, `pnpm typecheck`, and `pnpm build:demos` all pass.
4. Open a pull request describing the change and why it helps.
