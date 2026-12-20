# Study Sprint

A dependency-free study planner that turns deadlines into sessions and tells you what will not fit. Add a few tasks, budget your time, and get a plan you can adjust rather than a list that silently overbooks you.

## Run it

Serve the repository over HTTP rather than opening the HTML directly:

```sh
python3 -m http.server 8000
```

Open **http://localhost:8000**, then choose **Load example semester** for a fictional workload with a deliberately overloaded deadline. Alternatively, add your own task title, due date and estimated effort in minutes.

- Set your daily capacity, maximum session length, planning window and weekend availability.
- Mark individual sessions done on the current day. The recorded minutes reduce remaining task effort **and** today's available time.
- Edit or remove tasks at any time; the schedule recalculates. Removing a task does not erase time already recorded.
- **Needs attention** shows overdue work, deadline overflow, and remaining work that lies beyond the planning window.

## How planning works

The scheduler allocates available minutes in earliest-deadline order, breaking ties by entry order. It splits effort into blocks no larger than the selected session length, permits work on the due date, and never schedules unscheduled work after a due date. It does not interrupt existing calendar events or model dependencies, break lengths or the difficulty of a task. Daily capacity is a single setting, with an optional zero-capacity weekend.

The interface presents dates according to your browser locale and plans from your local calendar day. There is no API, backend, account or analytics. The workspace is stored in this browser's local storage, not synced between devices. Clearing site data also clears the plan. On HTTPS or localhost, the service worker caches the app shell after its first successful load for offline reopening.

## Development

```sh
npm test
```

Requires Node.js 22+ for the test command, but no npm packages. The pure scheduling logic lives in `planner.mjs`; `app.mjs` handles rendering, forms and persistence. The repository includes a GitHub Actions workflow for unit tests. Any static host can serve the app from its root or a project subpath.
