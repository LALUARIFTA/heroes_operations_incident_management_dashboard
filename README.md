# Heroes Operations & Incident Management Dashboard

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

A reusable, static dashboard for retail operations and incident triage. Explore incidents, approvals, tasks, agents, operations, insights, workflows, controls, and runbooks without an account or backend.

**[Open the public demo](https://laluarifta.github.io/heroes_operations_incident_management_dashboard/)**

## Preview

![Heroes Operations dashboard showing the Incidents view, severity breakdown, and incident table](docs/images/dashboard-preview.png)

## Run locally

Requires Node.js 20.19+ or 22.12+ (Node.js 24 recommended).

```sh
npm ci
npm run dev
```

Run `npm run build` to generate the static site in `dist/`, then `npm run preview` to inspect that build locally.

## Project structure

```text
.
├── index.html                 # Dashboard shell and page metadata
├── src/
│   ├── dashboard.js           # Views, charts, and interactions
│   ├── data/demo.js           # Sample incidents and workspace records
│   └── styles/dashboard.css   # Tailwind and dashboard styles
├── docs/images/               # README preview
├── .github/workflows/         # GitHub Pages deployment
└── vite.config.js             # Relative asset paths for static hosting
```

## Customize and publish

1. Use **Use this template** on GitHub, or clone the repository.
2. Update the example records in `src/data/demo.js`, the page shell in `index.html`, and the theme in `tailwind.config.js`.
3. In your repository, select **Settings → Pages → Source → GitHub Actions**. Push to `main` or run **Deploy to GitHub Pages** manually from the Actions tab. For other static hosts, publish `dist/`.

This is a frontend demo. Incident edits and settings are saved in the current browser, not shared with other visitors. Use **Settings → Reset Data Default** to restore the sample data. AI, notifications, and integrations are simulated; do not enter real credentials or operational data.
