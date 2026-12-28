<div align="center">

<img src="public/favicon.svg" width="100" alt="Taskopia logo" />

# Taskopia

### Finish tasks. Grow a living 3D city.

Every completed task raises a procedural 3D landmark in your personal skyline. Organize work with Notion-style pages, stay focused with deep timers, and watch your city come alive.

[![Live Demo](https://img.shields.io/badge/Live_Demo-▶_Play_Now-00C853?style=for-the-badge&logo=vercel&logoColor=white)](https://taskopia-olive.vercel.app)
[![GitHub Stars](https://img.shields.io/github/stars/Osamariyad2003/Taskopia?style=for-the-badge&logo=github&color=yellow)](https://github.com/Osamariyad2003/Taskopia/stargazers)
[![License](https://img.shields.io/github/license/Osamariyad2003/Taskopia?style=for-the-badge)](LICENSE)

<br />

<img src="docs/screenshots/03-city-3d-day.png" alt="Taskopia 3D city" width="800" />

<sub>Your productivity, visualized as a city that grows with you</sub>

---

![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on_Vercel-000?logo=vercel&logoColor=white)

</div>

<br />

## Why Taskopia?

Most to-do apps give you a checkbox. Taskopia gives you a **city**.

- **Complete a task** &rarr; a new building rises in your 3D skyline
- **Stay focused** &rarr; deep-focus timer rewards you with epic landmarks
- **Track progress** &rarr; your city's growth *is* your productivity history
- **Share your city** &rarr; visit friends' cities and explore their skylines

No backend, no signup. Everything runs in your browser and stays on your device.

<br />

## Highlights

<table>
<tr>
<td width="50%">

<img src="docs/screenshots/02-dashboard.png" alt="Dashboard" width="100%" />

**Dashboard & Quick Build**
<br /><sub>See your stats, recent tasks, and jump straight into building</sub>

</td>
<td width="50%">

<img src="docs/screenshots/04-city-3d-night.png" alt="Night mode" width="100%" />

**Day & Night Cycle**
<br /><sub>Your city transforms with a stunning night mode and dynamic lighting</sub>

</td>
</tr>
<tr>
<td width="50%">

<img src="docs/screenshots/06-city-drive-mode.png" alt="Drive mode" width="100%" />

**Drive Through Your City**
<br /><sub>Hop in a car and cruise through the streets you built</sub>

</td>
<td width="50%">

<img src="docs/screenshots/05-building-customizer.png" alt="Building customizer" width="100%" />

**Building Studio**
<br /><sub>Customize colors, roofs, heights, and rooftop features for every landmark</sub>

</td>
</tr>
<tr>
<td width="50%">

<img src="docs/screenshots/07-tasks-board.png" alt="Task board" width="100%" />

**Kanban & Table Views**
<br /><sub>Manage tasks with drag-and-drop boards, inline editing, and filters</sub>

</td>
<td width="50%">

<img src="docs/screenshots/09-deep-focus-timer.png" alt="Focus timer" width="100%" />

**Deep Focus Timer**
<br /><sub>Countdown sessions that reward you with landmark buildings on completion</sub>

</td>
</tr>
<tr>
<td width="50%">

<img src="docs/screenshots/10-analytics.png" alt="Analytics" width="100%" />

**Analytics & Progression**
<br /><sub>Levels, seasons, CO2 tracking, and activity heatmaps</sub>

</td>
<td width="50%">

<img src="docs/screenshots/11-social-cities.png" alt="Social cities" width="100%" />

**Social City Visits**
<br /><sub>Share your city with a link and explore what others have built</sub>

</td>
</tr>
</table>

<br />

## Features at a Glance

| | Feature | What it does |
|---|---------|-------------|
| 🏙️ | **Procedural 3D City** | 5 themed districts (Downtown, Residential, Bistro, Botanical, Transit), day/night cycle, walking & driving modes |
| 📋 | **Full Task Manager** | Board, table & calendar views with status, priority, due dates, tags, checklists, and rich notes |
| 🎯 | **Deep Focus Timer** | Pomodoro-style sessions that physically build landmarks when you stay focused |
| 📊 | **Analytics Dashboard** | Level progression, seasonal themes, CO2 tracking, streaks, and activity breakdowns |
| 🏗️ | **Building Customizer** | Full 3D studio: colors, roof styles, rooftop objects, height, and material |
| 🌍 | **Multi-City Support** | Create independent cities, each with their own skyline, theme, and task history |
| 🔗 | **Notion Integration** | Sync tasks from Notion databases, view pages inline, create recap journeys |
| 🎨 | **12 Workspace Themes** | Work & Tech, Creative & Study, Health & Lifestyle, Nature & Exploration |
| 🚗 | **Drive & Walk Mode** | Explore your city from street level in a driveable car or on foot |
| 📱 | **Installable PWA** | Install on desktop or mobile, works offline |

<br />

## Quick Start

```bash
# Clone
git clone https://github.com/Osamariyad2003/Taskopia.git
cd Taskopia

# Install & run
npm install
npm run dev
```

Open **[localhost:5173](http://localhost:5173)** and start building your city.

<br />

## Architecture

```
src/
├── pages/              Route pages (City, Tasks, Focus, Analytics, Dashboard, Settings)
├── scene/              Three.js 3D engine
│   ├── WorldScene.tsx    Main canvas & render loop
│   ├── builders.ts       Procedural building geometry
│   ├── cityGrid.ts       Section-based plot placement & collision detection
│   ├── cityBuilders.ts   District-specific building factories
│   ├── cityProps.ts      Street props, trees, decorations
│   ├── skyAndTextures    Skybox, lighting, day/night cycle
│   └── playerCar.ts      Driveable car & walking mode
├── components/         Reusable UI (HUD, modals, customizers, drawers)
├── hooks/              Notion OAuth & sync hooks
├── store.tsx           React Context + useReducer state management
└── utils.ts            Helpers (ID gen, level/season resolution)
```

**Design principles:**

- **Local-first** &mdash; all data in `localStorage`, zero backend
- **Procedural generation** &mdash; buildings generated from task metadata (size, category, seed)
- **Section-based layout** &mdash; themed districts with collision-free placement and superblock plazas

<br />

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI | React 19, TypeScript 5, React Router 7 |
| 3D | Three.js with custom procedural geometry |
| Build | Vite 6, oxlint |
| Deploy | Vercel, PWA-ready |

<br />

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Type-check + production build |
| `npm run lint` | Run oxlint |
| `npm run preview` | Preview production build locally |

<br />

## Contributing

Contributions are welcome! Whether it's a new building type, a UI improvement, or a bug fix:

1. **Fork** the repository
2. **Branch** &mdash; `git checkout -b feature/my-feature`
3. **Commit** &mdash; `git commit -m 'Add my feature'`
4. **Push** &mdash; `git push origin feature/my-feature`
5. **Open a Pull Request**

<br />

## License

MIT &mdash; see [LICENSE](LICENSE) for details.

---

<div align="center">

**[Try the live demo &rarr;](https://taskopia-olive.vercel.app)**

<sub>If you found this useful, a star helps others discover it too</sub>

</div>
