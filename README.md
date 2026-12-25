# Diet Planner Pro - Backend

Indian food database, saved meal plans with nutrition totals, water tracker and calorie calculator, backed by a real REST API.

Built by MITHAIGHAR TOUFIQ

## How to run

```bash
npm install
npm start
```

Then open http://localhost:3000 in your browser.
To use a different port: `PORT=4000 npm start` (on Windows cmd: `set PORT=4000 && npm start`).

## How it works

- `server.js` - Express server. Serves the frontend from `public/` and the REST API below.
- `data.json` - JSON file store. It is auto-created with seed data on first run and updated on every write. Delete it to reset to seed data. It is gitignored.
- `public/` - frontend (`index.html`, `style.css`, `script.js`) copied from the original project.
- Errors are JSON: `400` for invalid input, `404` for missing resources, `409` for duplicates/conflicts.

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Server health check |
| GET | `/api/foods?q=&dietType=&category=&sort=name|kcal|protein` | List/search foods |
| GET | `/api/foods/:id` | Get one food |
| POST | `/api/foods` | Create food {name, kcal, category, dietType, serving, protein, carbs, fat} |
| PUT | `/api/foods/:id` | Update food (partial fields allowed) |
| DELETE | `/api/foods/:id` | Delete food (also removed from plans) |
| GET | `/api/plans` | List saved plans with nutrition totals |
| GET | `/api/plans/:id` | Get one plan with totals |
| POST | `/api/plans` | Save plan {name, goal, targetKcal, meals:{breakfast:[{foodId,quantity}],...}} |
| PUT | `/api/plans/:id` | Update plan (partial fields allowed) |
| DELETE | `/api/plans/:id` | Delete plan |
| GET | `/api/plans/:id/grocery-list` | Merged grocery list for a plan |
| GET | `/api/water?date=YYYY-MM-DD` | Water glasses for a day (default today) |
| POST | `/api/water` | Set water glasses {date, glasses} |
| POST | `/api/calculate` | Calorie target + macros {sex, age, weightKg, heightCm, activityFactor, goal} |

Example:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/foods
```

Built by MITHAIGHAR TOUFIQ
