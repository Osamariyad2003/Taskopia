<p align="center">
  <img src="public/favicon.svg" width="80" alt="Taskopia logo" />
</p>

<h1 align="center">Taskopia</h1>

<p align="center">
  <strong>Finish tasks. Grow a living 3D city.</strong>
</p>

<p align="center">
  <a href="https://taskopia-olive.vercel.app">
    <img src="https://img.shields.io/badge/Live_Demo-▶_taskopia--olive.vercel.app-blue?style=for-the-badge" alt="Live Demo" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-r187-000000?logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/github/license/Osamariyad2003/Taskopia" alt="License" />
</p>

---

Taskopia is a **gamified productivity app** where every completed task raises a procedural 3D landmark in your personal city. Organize work with Notion-style task pages, stay focused with deep-focus timers, and watch your skyline grow.

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Taskopia dashboard" width="720" />
</p>

<p align="center">
  <img src="docs/screenshots/city-view.png" alt="Taskopia 3D city view" width="720" />
</p>

## Features

| Feature | Description |
|---------|-------------|
| **3D Living City** | Procedurally generated city with districts (Downtown, Residential, Bistro, Botanical, Transit), day/night cycle, and walking mode |
| **Task Management** | Board & table views, inline-editable task pages with status, priority, due dates, tags, checklists, and notes |
| **Deep Focus Timer** | Countdown timer that builds landmarks on completion — stay focused, grow your city |
| **Analytics Dashboard** | Level progression, seasonal themes, CO₂ tracking, and activity breakdowns |
| **Multi-City Support** | Create and manage independent cities, each with its own skyline and task history |
| **Building Customizer** | Customize colors, roof styles, rooftop features, height, and more for every building |
| **Notion Integration** | Sync tasks from Notion databases and view Notion pages inline |
| **12 Themed Workspaces** | Work & Tech, Creative & Study, Health & Lifestyle, Nature & Exploration |

## Demo

**[taskopia-olive.vercel.app](https://taskopia-olive.vercel.app)**

## Architecture

```
src/
├── pages/              # Route pages (City, Tasks, Focus, Analytics, Dashboard, Settings)
├── scene/              # Three.js 3D engine
│   ├── WorldScene.tsx  # Main 3D canvas & render loop
│   ├── builders.ts     # Procedural building geometry generators
│   ├── cityGrid.ts     # Section-based plot placement & collision detection
│   ├── cityBuilders.ts # District-specific building factories
│   ├── cityProps.ts    # Street props, trees, decorations
│   ├── skyAndTextures  # Skybox, lighting, day/night cycle
│   └── playerCar.ts    # Driveable car & walking mode
├── components/         # Reusable UI (HUD, modals, customizers, task drawers)
├── hooks/              # Notion OAuth & sync hooks
├── store.tsx           # React Context + useReducer state management
├── types.ts            # Full TypeScript type definitions
├── constants.ts        # Game config (levels, seasons, workspaces, scoring)
└── utils.ts            # Helpers (ID generation, level/season resolution)
```

**Key design decisions:**
- **Local-first** — all data lives in `localStorage`, no backend required
- **Procedural generation** — buildings are generated from task metadata (size, category, seed) using Three.js geometry
- **Section-based layout** — the city grid uses themed districts with collision-free plot placement and `2×2` superblock plazas for epic landmarks

## Getting Started

### Prerequisites

- Node.js 18+
- npm, pnpm, or yarn

### Installation

```bash
git clone https://github.com/Osamariyad2003/Taskopia.git
cd Taskopia
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Build

```bash
npm run build
npm run preview
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run lint` | Run oxlint |
| `npm run preview` | Preview the production build |

## Tech Stack

- **Frontend:** React 19, TypeScript, React Router 7
- **3D Engine:** Three.js with custom procedural geometry
- **Build Tool:** Vite 6
- **Linting:** oxlint
- **Deployment:** Vercel

## Contributing

Contributions are welcome! Here's how:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
