# Urban Resume 3D

An interactive 3D portfolio experience built with React Three Fiber. Explore a city where each building represents a section of your resume, then drive vehicles into the project farm to browse GitHub projects as interactive crops.

## Features

- **3D City** — Walk around a city where buildings, signboards, and landmarks map to resume sections (Experience, Education, Skills, Projects, Contact)
- **Project Farm** — Each programming language is a crop field; individual projects grow as interactive plants with hover tooltips and GitHub links
- **Vehicles** — Ride cars, motorcycles, and bicycles around the city and into the farm
- **Mobile Support** — Virtual joystick and touch buttons for movement, vehicle controls, and camera view switching
- **Dynamic Day/Night** — Auto-cycle or manual environment control (day, evening, night)
- **GitHub Integration** — Fetches and displays real GitHub project data in the farm

## Tech Stack

- **Framework:** React 19
- **3D Engine:** Three.js + React Three Fiber
- **Physics:** Rapier (via @react-three/rapier)
- **Styling:** Tailwind CSS + Motion (framer-motion)
- **State:** Zustand
- **Build:** Vite
- **CI/CD:** GitHub Actions → GitHub Pages

## Run Locally

```bash
npm install
npm run dev
```

### Environment Variables

Copy `.env.example` to `.env` and fill in:

| Variable | Description |
|---|---|
| `VITE_GITHUB_TOKEN` | GitHub PAT with `repo` scope (for fetching project data) |
| `VITE_SHOW_POSITION_BUTTON` | Set to `true` to show debug position button |

## CI/CD

On every push to `main`, the GitHub Actions workflow:
1. Installs dependencies
2. Builds with Vite
3. Deploys to GitHub Pages

Env vars are passed via **GitHub Repository Secrets**. Add them in your repo at **Settings → Secrets and variables → Actions → Repository secrets**.

## Controls

| Key | Action |
|---|---|
| WASD / Arrow keys | Move |
| Space | Jump |
| F | Enter/Exit vehicle |
| V | Cycle camera view |
| Mouse drag | Orbit camera (third-person) |

On mobile: Left joystick to move, right buttons for Ride/View.
