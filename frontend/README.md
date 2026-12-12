# RERA INSIGHT — Frontend

Enterprise web interface for **RERA INSIGHT**, the Maharashtra Real Estate Data Intelligence Platform for exploring, validating, and monitoring MahaRERA-registered projects.

## Tech Stack

- **Framework:** [Next.js 14](https://nextjs.org/) (App Router, `next@14.2.5`)
- **Language:** TypeScript (`^5.5.4`)
- **UI & Styling:** React 18, Tailwind CSS (`^3.4.7`), Lucide React (`^0.408.0`), Framer Motion (`^11.3.19`)
- **Charts & Maps:** Recharts (`^2.12.7`), Leaflet (`^1.9.4`) + React Leaflet (`^4.2.1`)

## Prerequisites

- **Node.js** (18+ recommended) and **npm**
- **Backend API** running on `http://127.0.0.1:8000` (or configured via `NEXT_PUBLIC_API_URL`)

## Getting Started

1. **Install dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Configure environment (optional):**
   By default, browser requests use relative `/api/...` paths and Next.js proxies `/api/:path*` to `http://127.0.0.1:8000/api/:path*` (see `next.config.js`). Server-side requests fall back to `http://127.0.0.1:8000`.

   To point to a different backend URL, create a `.env.local` file in `frontend/`:
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run dev:clean` | Remove `.next` cache and start the dev server |
| `npm run clean` | Delete the `.next` build directory |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server (after `build`) |
| `npm run lint` | Run ESLint (`next lint`) |

## Pages & Routes

| Route | Section | Description |
| --- | --- | --- |
| `/` | Overview | High-level KPIs and platform summary |
| `/projects` | Project Explorer | Searchable, filterable, paginated list of projects |
| `/projects/[reraId]` | Project Detail | Detailed view and map for an individual MahaRERA project |
| `/analytics` | Analytics | Charts for districts, project types, status, and trends |
| `/map` | Interactive Map | Full Maharashtra Leaflet map of project locations |
| `/scraper` | Scraper Control | Trigger, preview, and monitor scrape jobs and logs |
| `/captcha` | CAPTCHA Health | Monitor CAPTCHA solver performance and health |
| `/data-quality` | Data Quality | Validation and completeness metrics |
| `/system` | System Status | Backend and MahaRERA website health status |

## Project Structure

```text
frontend/
├── app/                   # Next.js App Router pages and layouts
│   ├── analytics/         # Analytics page
│   ├── captcha/           # CAPTCHA Health page
│   ├── data-quality/      # Data Quality page
│   ├── map/               # Interactive Map page
│   ├── projects/          # Project Explorer & [reraId] detail pages
│   ├── scraper/           # Scraper Control page
│   ├── system/            # System Status page
│   ├── layout.tsx         # Root layout with Sidebar
│   └── page.tsx           # Overview page
├── components/
│   ├── layout/            # PageHeader, Sidebar
│   ├── map/               # FullMaharashtraMap, SingleProjectMap
│   └── ui/                # Reusable UI components (Badge, StatCard, Pagination, etc.)
├── lib/
│   ├── api.ts             # API client helpers
│   ├── maharashtraDistricts.ts
│   └── status-colors.ts
├── types/
│   └── index.ts           # Shared TypeScript interfaces
├── next.config.js         # API rewrite (/api/* -> 127.0.0.1:8000) & security headers
├── tailwind.config.ts
└── tsconfig.json
```
