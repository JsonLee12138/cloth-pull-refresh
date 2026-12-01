# cloth-pull-refresh

[![npm version](https://img.shields.io/npm/v/cloth-pull-refresh?color=cb3837)](https://www.npmjs.com/package/cloth-pull-refresh)
[![CI](https://github.com/JsonLee12138/cloth-pull-refresh/actions/workflows/ci.yml/badge.svg)](https://github.com/JsonLee12138/cloth-pull-refresh/actions/workflows/ci.yml)
[![Storybook Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?logo=storybook&logoColor=white)](https://cloth-pull-refresh.pages.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

Interactive **React 3D hand + cloth-wrinkle pull-to-refresh** component with a built-in pre-decoded Canvas 2D sequence painter, optional Rive state machine adapter, automatic nearest scroll-parent detection, and **zero external CSS**.

## Live Demo

<p align="center">
  <a href="https://cloth-pull-refresh.pages.dev">
    <img
      src="https://raw.githubusercontent.com/JsonLee12138/cloth-pull-refresh/main/docs/demo.gif"
      alt="cloth-pull-refresh mobile showcase demo"
      width="320"
    />
  </a>
</p>

- **Interactive Storybook & Bilingual Docs (EN / 中文)**: [https://cloth-pull-refresh.pages.dev](https://cloth-pull-refresh.pages.dev)

## Features

- **3D Hand + Cloth-Wrinkle Physics**: Pulls down with tactile resistance, swings a 3D hand during loading, and grabs/retracts the content with dynamic cloth-fold shadows.
- **Zero External CSS**: Self-contained styles with bundled WebP sequence assets—no stylesheet imports required.
- **Automatic Scroll-Parent Detection**: Finds the nearest scrollable container automatically for nested lists, drawers, and full-page feeds.
- **Dual Renderer Backends**: Works out-of-the-box with the built-in Canvas 2D sequence painter (`"sequence"`), or delegates to a custom `.riv` state machine (`"rive"`).
- **Controlled & Uncontrolled Modes**: Supports Promise-returning `onRefresh` as well as controlled `loading` + `onLoadingChange`.
- **Imperative Ref API & Telemetry**: Programmatic `triggerRefresh()`, realistic `simulatePull()`, `getState()`, and `onStateChange` telemetry.
- **Full TypeScript Support**: Strict ESM bundle with generated `.d.mts` type declarations.

## Installation

```bash
pnpm add cloth-pull-refresh
```

Optional Rive backend:

```bash
pnpm add @rive-app/canvas
```

> Peer dependencies: `react >= 18.0.0`, `react-dom >= 18.0.0` (optional `@rive-app/canvas >= 2.0.0`).

## Quick Start

### Uncontrolled (Async Promise)

```tsx
import { ClothPullRefresh } from "cloth-pull-refresh";

export function FeedList() {
  const handleRefresh = async () => {
    await fetch("/api/feed");
  };

  return (
    <ClothPullRefresh onRefresh={handleRefresh}>
      <div>Your scrollable content</div>
    </ClothPullRefresh>
  );
}
```

### Controlled Mode

```tsx
import { useState } from "react";
import { ClothPullRefresh } from "cloth-pull-refresh";

export function ControlledFeed() {
  const [loading, setLoading] = useState(false);

  const handleRefresh = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 1500);
  };

  return (
    <ClothPullRefresh loading={loading} onLoadingChange={setLoading} onRefresh={handleRefresh}>
      <div>Your scrollable content</div>
    </ClothPullRefresh>
  );
}
```

### Programmatic Ref API

```tsx
import { useRef } from "react";
import { ClothPullRefresh, type ClothPullRefreshRef } from "cloth-pull-refresh";

export function DemoFeed() {
  const refreshRef = useRef<ClothPullRefreshRef>(null);

  return (
    <>
      <button onClick={() => refreshRef.current?.simulatePull()}>Simulate Pull</button>
      <ClothPullRefresh ref={refreshRef} onRefresh={async () => {}}>
        <div>Your scrollable content</div>
      </ClothPullRefresh>
    </>
  );
}
```

### Rive State Machine Backend

```tsx
import { ClothPullRefresh } from "cloth-pull-refresh";

export function RiveFeed() {
  return (
    <ClothPullRefresh
      renderer="rive"
      riveOptions={{
        src: "/animations/cloth-pull-refresh.riv",
        stateMachine: "PullRefreshSM",
      }}
      onRefresh={async () => {}}
    >
      <div>Your scrollable content</div>
    </ClothPullRefresh>
  );
}
```

## API Reference

### `ClothPullRefreshProps`

| Prop              | Type                                    | Default      | Description                                                                                      |
| ----------------- | --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------ |
| `loading`         | `boolean`                               | —            | Controlled loading state. Switching `true` -> `false` triggers the cloth-grab retract animation. |
| `onLoadingChange` | `(loading: boolean) => void`            | —            | Invoked when a gesture changes loading state in controlled mode.                                 |
| `onRefresh`       | `() => Promise<void> \| void`           | —            | Refresh handler invoked when pull reaches `pullDistance` and is released.                        |
| `disabled`        | `boolean`                               | `false`      | Disables pull-to-refresh gestures.                                                               |
| `headHeight`      | `number`                                | `144`        | Resting height (px) of the header stage while loading.                                           |
| `pullDistance`    | `number`                                | `128`        | Pull distance (px) required to arm and trigger a refresh.                                        |
| `clothOpacity`    | `number`                                | `1`          | Shadow opacity multiplier (`0..1`) for cloth wrinkle folds during grab retraction.               |
| `topInset`        | `number`                                | `0`          | Top inset (px) reserved for a fixed status bar, Dynamic Island, or sticky header.                |
| `renderer`        | `"sequence" \| "rive"`                  | `"sequence"` | Renderer backend (`"sequence"` Canvas 2D or `"rive"` state machine).                             |
| `riveOptions`     | `RiveRendererOptions`                   | —            | Configuration for the Rive state machine renderer (when `renderer="rive"`).                      |
| `onStateChange`   | `(telemetry: RefreshTelemetry) => void` | —            | Listener for state machine and pull-progress telemetry.                                          |
| `children`        | `ReactNode`                             | —            | Scrollable page or list content inside the wrapper.                                              |
| `className`       | `string`                                | —            | Optional class name applied to the root wrapper element.                                         |
| `style`           | `CSSProperties`                         | —            | Optional inline styles applied to the root wrapper element.                                      |

### `ClothPullRefreshRef`

| Method           | Signature                                          | Description                                                                                                        |
| ---------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `triggerRefresh` | `() => Promise<void>`                              | Programmatically enter loading and run a refresh cycle.                                                            |
| `simulatePull`   | `(options?: SimulatePullOptions) => Promise<void>` | Simulate a finger pull from rest -> armed -> loading -> cloth grab.                                                |
| `getState`       | `() => PullRefreshState`                           | Read the current state machine phase (`idle`, `pulling`, `armed`, `loading`, `centering`, `grabbing`, `settling`). |

## Development & Storybook

- Start Storybook dev server (with EN / 中文 bilingual docs):

```bash
pnpm storybook
```

- Build static Storybook:

```bash
pnpm build-storybook
```

- Run tests, checks & build:

```bash
pnpm test
pnpm check
pnpm build
```

## License

[MIT](./LICENSE) © 2026 [JsonLee12138](https://github.com/JsonLee12138)
