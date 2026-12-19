# Taskopia

**Finish tasks. Grow a living 3D city.**

Taskopia is a local-first 3D productivity app built with React, TypeScript, Vite, and Three.js. Every task you complete raises a procedural landmark in your evolving 3D city—organized into themed districts, customizable in 3D, and paired with Notion-style task pages, Deep Focus timers, analytics, and multi-city support.

## Features

- **Landing Page & Fast Start**: Clean onboarding with 12 themed cities across 4 sections (*Work & Tech*, *Creative & Study*, *Health & Lifestyle*, *Nature & Exploration*).
- **Multi-City Support**: Create, rename, switch, and manage independent cities—each with its own skyline, tasks, score, and focus history.
- **3D Living City (`/city`)**:
  - Section-based city districts (*Downtown Core*, *Residential Hills*, *Bistro Quarter*, *Botanical Greenbelt*, *Transit Hub*).
  - Full `2×2` superblock plazas for `epic` landmarks with collision-free spacing and perimeter roads.
  - Interactive 3D hover tooltips, Task Details inspector, Human View walking mode, Day/Night mode, and 3D Building Customizer.
- **Notion-Style Tasks (`/tasks`)**: Board and Table views plus a Side-Peek Task Page with inline-editable title, status, priority, district, size, due date, tags, checklist subtasks, and notes.
- **Deep Focus (`/focus`) & Analytics (`/analytics`)**: Countdown focus timer that builds landmarks on completion, plus level, season, CO₂, and activity breakdowns.

## Live Demo

**[taskopia-olive.vercel.app](https://taskopia-olive.vercel.app)**

## Getting Started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run lint` — Run `oxlint`
- `npm run build` — Type-check with `tsc -b` and build production assets to `dist/`
- `npm run preview` — Preview the production build locally
