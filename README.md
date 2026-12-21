# #181 Diet Planner Pro — Advanced

**ThaliPlan** — an offline Indian diet planner: a food database with
approximate nutrition values, a day meal-plan builder with a sample-day
generator, calorie/macro estimates, grocery list generation and a water
tracker.

Built by MITHAIGHAR TOUFIQ

## How to run

Double-click `index.html`. It works fully offline via `file://` — no server,
no internet, no CDN, no external fonts or images. Your data is stored in your
browser's localStorage on this device only.

## Features

- **Indian food database** — 28 seeded foods (idli, dosa, poha, dal-rice,
  rajma, chole, paneer dishes, egg/chicken/fish options, snacks, chai,
  chaas and more) with category, diet type (vegetarian / egg /
  non-vegetarian), serving description and approximate kcal, protein, carbs
  and fat. Search, filter by diet type and category, sort by name, kcal or
  protein. Full CRUD for custom foods with validation and duplicate-name
  rejection; deleting a food also removes it from the day plan. Any food can
  be added straight into a chosen meal.
- **Meal plan builder** — breakfast, lunch, snack and dinner sections; add
  foods with serving quantities (0.5 steps), adjust quantities, remove
  items. Live day totals against your kcal target with a progress bar and
  protein/carbs/fat bars against goal-based macro targets.
- **Sample day generator** — pick goal (weight loss / maintain / muscle
  gain), diet type (vegetarian / eggitarian / non-vegetarian) and daily
  target; the generator picks database meals near 25/35/10/30 percent of
  the target, preferring higher-protein options for loss/muscle goals and
  never repeating a food in the same day.
- **Saved plans** — save the current day under a name, reload it into today,
  or delete it. Empty days and short names are rejected.
- **Calorie calculator** — BMR (Mifflin-St Jeor), maintenance TDEE, goal
  target (-400 / maintain / +300 kcal) and macro gram targets, with a
  warning when a target falls below 1,200 kcal/day. One click sends the
  target into the planner.
- **Grocery list** — generate from the meal plan (quantities aggregated per
  food, manual items preserved), add manual items, tick off, delete, clear
  ticked items.
- **Water tracker** — glasses today against a selectable target, progress
  bar, automatic reset on a new day.
- All user text is HTML-escaped before rendering (XSS-safe). localStorage
  access is guarded with try/catch so the app still runs where storage is
  unavailable.

## Architecture

- `index.html` — structure, inline SVG thali logo, disclaimer banner, tabs.
- `style.css` — warm cream + deep green + terracotta design, responsive.
- `script.js` — single-file app: seed data, guarded persistence, pure
  functions for BMR/macros/plan totals/day generation/grocery aggregation,
  render functions per tab. `window.DietApp` exposes the pure functions for
  automated checks.

## Honest limits

- **Not medical advice.** General nutrition information only; not a
  substitute for a doctor or registered dietitian. People with diabetes,
  kidney, heart or other conditions need a personal professional plan.
- All kcal/macro values are approximate per serving and vary widely with
  recipe, oil, ghee and portion size. The generated day is a sample starting
  point, not a prescribed diet.
- No barcode scanning, no food-photo recognition, no accounts or sync; data
  lives in one browser's localStorage.
