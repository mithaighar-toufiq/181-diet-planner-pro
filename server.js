// Diet Planner Pro - Express backend
// Built by MITHAIGHAR TOUFIQ
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data.json");
const PROJECT = "181-diet-planner-pro";

const SEED = {
  "foods": [
    {
      "id": "seed-food-1",
      "name": "Idli (2 pc) with sambar",
      "category": "Breakfast",
      "dietType": "vegetarian",
      "serving": "2 idli + 1 bowl sambar",
      "kcal": 220,
      "protein": 7,
      "carbs": 40,
      "fat": 3,
      "createdAt": "2026-01-01T00:00:00.000Z"
    },
    {
      "id": "seed-food-2",
      "name": "Dal rice with sabzi",
      "category": "Lunch",
      "dietType": "vegetarian",
      "serving": "1 plate",
      "kcal": 550,
      "protein": 16,
      "carbs": 85,
      "fat": 14,
      "createdAt": "2026-01-01T00:00:00.000Z"
    },
    {
      "id": "seed-food-3",
      "name": "Boiled egg",
      "category": "Snack",
      "dietType": "egg",
      "serving": "1 egg",
      "kcal": 78,
      "protein": 6,
      "carbs": 1,
      "fat": 5,
      "createdAt": "2026-01-01T00:00:00.000Z"
    },
    {
      "id": "seed-food-4",
      "name": "Chicken curry with roti",
      "category": "Dinner",
      "dietType": "non-vegetarian",
      "serving": "1 bowl + 2 roti",
      "kcal": 520,
      "protein": 38,
      "carbs": 45,
      "fat": 18,
      "createdAt": "2026-01-01T00:00:00.000Z"
    }
  ],
  "plans": [
    {
      "id": "seed-plan-1",
      "name": "Sample balanced day",
      "goal": "maintain",
      "targetKcal": 2000,
      "meals": {
        "breakfast": [
          {
            "foodId": "seed-food-1",
            "quantity": 1
          }
        ],
        "lunch": [
          {
            "foodId": "seed-food-2",
            "quantity": 1
          }
        ],
        "snack": [
          {
            "foodId": "seed-food-3",
            "quantity": 1
          }
        ],
        "dinner": [
          {
            "foodId": "seed-food-4",
            "quantity": 1
          }
        ]
      },
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  ],
  "water": []
};

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2));
    return JSON.parse(JSON.stringify(SEED));
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    for (const key of Object.keys(SEED)) {
      if (!(key in parsed)) parsed[key] = JSON.parse(JSON.stringify(SEED[key]));
    }
    return parsed;
  } catch (err) {
    console.error("data.json is corrupt, reseeding:", err.message);
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2));
    return JSON.parse(JSON.stringify(SEED));
  }
}

let db = loadData();
function save() { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
function now() { return new Date().toISOString(); }
function isStr(v) { return typeof v === "string" && v.trim().length > 0; }
function isNum(v) { return typeof v === "number" && Number.isFinite(v); }
function bad(res, msg) { return res.status(400).json({ error: msg }); }
function notFound(res, what) { return res.status(404).json({ error: (what || "Resource") + " not found" }); }
function conflict(res, msg) { return res.status(409).json({ error: msg }); }
function tagsOf(v) {
  if (Array.isArray(v)) return [...new Set(v.filter(isStr).map((t) => t.trim().toLowerCase()))];
  if (typeof v === "string") return [...new Set(v.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))];
  return [];
}

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
  res.json({ status: "ok", project: PROJECT, uptimeSeconds: Math.round(process.uptime()), timestamp: now() });
});

const DIET_TYPES = ["vegetarian", "egg", "non-vegetarian"];
const GOALS = ["weight-loss", "maintain", "muscle-gain"];
const MEALS = ["breakfast", "lunch", "snack", "dinner"];

// ---- Foods ----
app.get("/api/foods", (req, res) => {
  let foods = [...db.foods];
  const { q, dietType, category, sort } = req.query;
  if (q) { const s = String(q).toLowerCase(); foods = foods.filter((f) => (f.name + " " + f.category).toLowerCase().includes(s)); }
  if (dietType) foods = foods.filter((f) => f.dietType === dietType);
  if (category) foods = foods.filter((f) => f.category === category);
  if (sort === "kcal") foods.sort((a, b) => a.kcal - b.kcal);
  else if (sort === "protein") foods.sort((a, b) => b.protein - a.protein);
  else foods.sort((a, b) => a.name.localeCompare(b.name));
  res.json({ count: foods.length, foods });
});

app.get("/api/foods/:id", (req, res) => {
  const food = db.foods.find((f) => f.id === req.params.id);
  if (!food) return notFound(res, "Food");
  res.json(food);
});

function validateFood(body, partial) {
  if ((!partial || body.name !== undefined) && !isStr(body.name)) return "name is required and must be a non-empty string";
  if (body.dietType !== undefined && !DIET_TYPES.includes(body.dietType)) return "dietType must be one of: " + DIET_TYPES.join(", ");
  for (const f of ["category", "serving"]) {
    if (body[f] !== undefined && !isStr(body[f])) return f + " must be a non-empty string";
  }
  for (const f of ["kcal", "protein", "carbs", "fat"]) {
    const required = !partial && f === "kcal";
    if ((required || body[f] !== undefined) && (!isNum(body[f]) || body[f] < 0 || body[f] > 5000)) {
      return f + " must be a number between 0 and 5000";
    }
  }
  return null;
}

app.post("/api/foods", (req, res) => {
  const err = validateFood(req.body || {}, false);
  if (err) return bad(res, err);
  const name = req.body.name.trim();
  if (db.foods.some((f) => f.name.toLowerCase() === name.toLowerCase())) return conflict(res, "Food '" + name + "' already exists");
  const food = { id: uid(), name, category: req.body.category || "Snack",
    dietType: req.body.dietType || "vegetarian", serving: req.body.serving || "1 serving",
    kcal: req.body.kcal, protein: req.body.protein || 0, carbs: req.body.carbs || 0, fat: req.body.fat || 0,
    createdAt: now() };
  db.foods.push(food); save();
  res.status(201).json(food);
});

app.put("/api/foods/:id", (req, res) => {
  const food = db.foods.find((f) => f.id === req.params.id);
  if (!food) return notFound(res, "Food");
  const err = validateFood(req.body || {}, true);
  if (err) return bad(res, err);
  if (req.body.name !== undefined) {
    const name = req.body.name.trim();
    if (db.foods.some((f) => f.id !== food.id && f.name.toLowerCase() === name.toLowerCase())) {
      return conflict(res, "Food '" + name + "' already exists");
    }
    food.name = name;
  }
  for (const f of ["category", "dietType", "serving", "kcal", "protein", "carbs", "fat"]) {
    if (req.body[f] !== undefined) food[f] = req.body[f];
  }
  save();
  res.json(food);
});

app.delete("/api/foods/:id", (req, res) => {
  const i = db.foods.findIndex((f) => f.id === req.params.id);
  if (i === -1) return notFound(res, "Food");
  const [removed] = db.foods.splice(i, 1);
  for (const p of db.plans) for (const m of MEALS) p.meals[m] = p.meals[m].filter((it) => it.foodId !== removed.id);
  save();
  res.json({ deleted: true, food: removed });
});

// ---- Meal plans ----
function planTotals(plan) {
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const meal of MEALS) {
    for (const item of plan.meals[meal]) {
      const food = db.foods.find((f) => f.id === item.foodId);
      if (!food) continue;
      totals.kcal += food.kcal * item.quantity;
      totals.protein += food.protein * item.quantity;
      totals.carbs += food.carbs * item.quantity;
      totals.fat += food.fat * item.quantity;
    }
  }
  for (const k of Object.keys(totals)) totals[k] = Math.round(totals[k] * 10) / 10;
  return totals;
}

function planView(plan) {
  const meals = {};
  for (const meal of MEALS) {
    meals[meal] = plan.meals[meal].map((it) => ({ ...it, food: db.foods.find((f) => f.id === it.foodId) || null }));
  }
  return { ...plan, meals, totals: planTotals(plan) };
}

function validateMeals(meals) {
  if (meals === undefined) return null;
  if (typeof meals !== "object" || meals === null || Array.isArray(meals)) return "meals must be an object with breakfast/lunch/snack/dinner arrays";
  for (const meal of MEALS) {
    if (meals[meal] === undefined) continue;
    if (!Array.isArray(meals[meal])) return "meals." + meal + " must be an array";
    for (const item of meals[meal]) {
      if (!item || !isStr(item.foodId)) return "each meal item needs a foodId";
      if (!db.foods.some((f) => f.id === item.foodId)) return "Unknown foodId: " + item.foodId;
      if (!isNum(item.quantity) || item.quantity <= 0 || item.quantity > 20) return "quantity must be a number between 0.5 and 20";
    }
  }
  return null;
}

function normaliseMeals(meals) {
  const out = { breakfast: [], lunch: [], snack: [], dinner: [] };
  if (!meals) return out;
  for (const meal of MEALS) {
    if (Array.isArray(meals[meal])) out[meal] = meals[meal].map((it) => ({ foodId: it.foodId, quantity: it.quantity }));
  }
  return out;
}

app.get("/api/plans", (req, res) => res.json({ count: db.plans.length, plans: db.plans.map(planView) }));

app.get("/api/plans/:id", (req, res) => {
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) return notFound(res, "Plan");
  res.json(planView(plan));
});

app.post("/api/plans", (req, res) => {
  const body = req.body || {};
  if (!isStr(body.name) || body.name.trim().length < 3) return bad(res, "name is required (at least 3 characters)");
  if (body.goal !== undefined && !GOALS.includes(body.goal)) return bad(res, "goal must be one of: " + GOALS.join(", "));
  if (body.targetKcal !== undefined && (!isNum(body.targetKcal) || body.targetKcal < 800 || body.targetKcal > 6000)) {
    return bad(res, "targetKcal must be a number between 800 and 6000");
  }
  const mealsErr = validateMeals(body.meals);
  if (mealsErr) return bad(res, mealsErr);
  const meals = normaliseMeals(body.meals);
  if (MEALS.every((m) => meals[m].length === 0)) return bad(res, "plan must contain at least one food item");
  const name = body.name.trim();
  if (db.plans.some((p) => p.name.toLowerCase() === name.toLowerCase())) return conflict(res, "Plan '" + name + "' already exists");
  const plan = { id: uid(), name, goal: body.goal || "maintain",
    targetKcal: body.targetKcal || 2000, meals, createdAt: now(), updatedAt: now() };
  db.plans.push(plan); save();
  res.status(201).json(planView(plan));
});

app.put("/api/plans/:id", (req, res) => {
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) return notFound(res, "Plan");
  const body = req.body || {};
  if (body.name !== undefined && (!isStr(body.name) || body.name.trim().length < 3)) return bad(res, "name must be at least 3 characters");
  if (body.goal !== undefined && !GOALS.includes(body.goal)) return bad(res, "goal must be one of: " + GOALS.join(", "));
  if (body.targetKcal !== undefined && (!isNum(body.targetKcal) || body.targetKcal < 800 || body.targetKcal > 6000)) {
    return bad(res, "targetKcal must be a number between 800 and 6000");
  }
  const mealsErr = validateMeals(body.meals);
  if (mealsErr) return bad(res, mealsErr);
  if (body.name !== undefined) {
    const name = body.name.trim();
    if (db.plans.some((p) => p.id !== plan.id && p.name.toLowerCase() === name.toLowerCase())) {
      return conflict(res, "Plan '" + name + "' already exists");
    }
    plan.name = name;
  }
  if (body.goal !== undefined) plan.goal = body.goal;
  if (body.targetKcal !== undefined) plan.targetKcal = body.targetKcal;
  if (body.meals !== undefined) plan.meals = normaliseMeals(body.meals);
  plan.updatedAt = now(); save();
  res.json(planView(plan));
});

app.delete("/api/plans/:id", (req, res) => {
  const i = db.plans.findIndex((p) => p.id === req.params.id);
  if (i === -1) return notFound(res, "Plan");
  const [removed] = db.plans.splice(i, 1); save();
  res.json({ deleted: true, plan: removed });
});

app.get("/api/plans/:id/grocery-list", (req, res) => {
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) return notFound(res, "Plan");
  const merged = {};
  for (const meal of MEALS) {
    for (const item of plan.meals[meal]) merged[item.foodId] = (merged[item.foodId] || 0) + item.quantity;
  }
  const items = Object.entries(merged).map(([foodId, quantity]) => {
    const food = db.foods.find((f) => f.id === foodId);
    return { foodId, name: food ? food.name : foodId, serving: food ? food.serving : "", totalQuantity: quantity };
  });
  res.json({ planId: plan.id, planName: plan.name, items });
});

// ---- Water tracker ----
app.get("/api/water", (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return bad(res, "date must be YYYY-MM-DD");
  const entry = db.water.find((w) => w.date === date);
  res.json({ date, glasses: entry ? entry.glasses : 0, goalGlasses: 8 });
});

app.post("/api/water", (req, res) => {
  const { date, glasses } = req.body || {};
  const day = date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return bad(res, "date must be YYYY-MM-DD");
  if (!Number.isInteger(glasses) || glasses < 0 || glasses > 30) return bad(res, "glasses must be an integer between 0 and 30");
  let entry = db.water.find((w) => w.date === day);
  if (!entry) { entry = { id: uid(), date: day, glasses: 0 }; db.water.push(entry); }
  entry.glasses = glasses; save();
  res.json({ date: day, glasses: entry.glasses, goalGlasses: 8 });
});

// ---- Calorie calculator ----
app.post("/api/calculate", (req, res) => {
  const { sex, age, weightKg, heightCm, activityFactor, goal } = req.body || {};
  if (!["male", "female"].includes(sex)) return bad(res, "sex must be 'male' or 'female'");
  if (!isNum(age) || age < 5 || age > 120) return bad(res, "age must be a number between 5 and 120");
  if (!isNum(weightKg) || weightKg < 20 || weightKg > 400) return bad(res, "weightKg must be a number between 20 and 400");
  if (!isNum(heightCm) || heightCm < 80 || heightCm > 260) return bad(res, "heightCm must be a number between 80 and 260");
  const factor = activityFactor === undefined ? 1.55 : activityFactor;
  if (!isNum(factor) || factor < 1.1 || factor > 2.2) return bad(res, "activityFactor must be a number between 1.1 and 2.2");
  const g = goal || "maintain";
  if (!GOALS.includes(g)) return bad(res, "goal must be one of: " + GOALS.join(", "));
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const maintenance = bmr * factor;
  const target = maintenance + (g === "weight-loss" ? -400 : g === "muscle-gain" ? 300 : 0);
  res.json({
    bmr: Math.round(bmr), maintenanceKcal: Math.round(maintenance), goal: g,
    targetKcal: Math.round(target),
    macrosGrams: {
      protein: Math.round((target * 0.3) / 4),
      carbs: Math.round((target * 0.45) / 4),
      fat: Math.round((target * 0.25) / 9),
    },
    warning: target < 1200 ? "Target is below 1200 kcal/day. Consult a professional before eating this little." : null,
    note: "General estimates only (Mifflin-St Jeor), not medical advice. Food values are approximate.",
  });
});

app.use("/api", (req, res) => notFound(res, "API route"));
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") return bad(res, "Invalid JSON body");
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => console.log(PROJECT + " listening on http://localhost:" + PORT));
