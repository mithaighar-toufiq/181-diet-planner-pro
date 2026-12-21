"use strict";
/* ThaliPlan - #181 Diet Planner Pro (Advanced)
   Offline, no APIs. General nutrition info only, not medical advice. */

var STORAGE_KEY = "tousi181.thaliplan.v1";
var MEALS = ["breakfast", "lunch", "snack", "dinner"];
var MEAL_LABELS = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", dinner: "Dinner" };
var MACRO_SPLITS = {
  loss: { protein: 0.35, carbs: 0.35, fat: 0.30 },
  maintain: { protein: 0.25, carbs: 0.45, fat: 0.30 },
  muscle: { protein: 0.30, carbs: 0.45, fat: 0.25 }
};

function uid() { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function todayStr() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function round1(n) { return Math.round(n * 10) / 10; }

/* ---------- pure nutrition math (estimates) ---------- */
function calcBMR(weightKg, heightCm, age, sex) {
  var base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "female" ? base - 161 : base + 5;
}
function targetForGoal(tdee, goal) {
  if (goal === "loss") return tdee - 400;
  if (goal === "muscle") return tdee + 300;
  return tdee;
}
function calcMacros(targetKcal, goal) {
  var split = MACRO_SPLITS[goal] || MACRO_SPLITS.maintain;
  return {
    protein: Math.round((targetKcal * split.protein) / 4),
    carbs: Math.round((targetKcal * split.carbs) / 4),
    fat: Math.round((targetKcal * split.fat) / 9)
  };
}
function dietAllows(dietType, foodDiet) {
  if (dietType === "veg") return foodDiet === "veg";
  if (dietType === "egg") return foodDiet === "veg" || foodDiet === "egg";
  return true; /* non-veg allows everything */
}
function planTotals(meals, foods) {
  var byId = {};
  foods.forEach(function (f) { byId[f.id] = f; });
  var totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, items: 0 };
  MEALS.forEach(function (meal) {
    (meals[meal] || []).forEach(function (item) {
      var f = byId[item.foodId];
      if (!f) return;
      totals.kcal += f.kcal * item.qty;
      totals.protein += f.protein * item.qty;
      totals.carbs += f.carbs * item.qty;
      totals.fat += f.fat * item.qty;
      totals.items += 1;
    });
  });
  totals.kcal = Math.round(totals.kcal);
  totals.protein = round1(totals.protein);
  totals.carbs = round1(totals.carbs);
  totals.fat = round1(totals.fat);
  return totals;
}
function pickClosest(candidates, targetKcal, preferProtein, excludeIds) {
  var pool = candidates.filter(function (f) { return excludeIds.indexOf(f.id) < 0; });
  if (!pool.length) pool = candidates;
  if (!pool.length) return null;
  var best = null, bestScore = Infinity;
  pool.forEach(function (f) {
    var score = Math.abs(f.kcal - targetKcal) - (preferProtein ? f.protein * 4 : 0);
    if (score < bestScore) { bestScore = score; best = f; }
  });
  return best;
}
function generateDayPlan(foods, dietType, goal, targetKcal) {
  var allowed = foods.filter(function (f) { return dietAllows(dietType, f.diet); });
  var preferProtein = goal === "muscle" || goal === "loss";
  var breakfastPool = allowed.filter(function (f) { return f.cat === "Breakfast"; });
  var mainPool = allowed.filter(function (f) { return f.cat === "Main"; });
  var snackPool = allowed.filter(function (f) { return f.cat === "Snack" || f.cat === "Fruit" || f.cat === "Drink" || f.cat === "Dairy"; });
  var used = [];
  function pick(pool, share) {
    var f = pickClosest(pool.length ? pool : allowed, targetKcal * share, preferProtein, used);
    if (f) used.push(f.id);
    return f ? [{ foodId: f.id, qty: 1 }] : [];
  }
  return {
    breakfast: pick(breakfastPool, 0.25),
    lunch: pick(mainPool, 0.35),
    snack: pick(snackPool, 0.10),
    dinner: pick(mainPool, 0.30)
  };
}
function groceryFromPlan(meals, foods) {
  var byId = {};
  foods.forEach(function (f) { byId[f.id] = f; });
  var agg = {};
  MEALS.forEach(function (meal) {
    (meals[meal] || []).forEach(function (item) {
      var f = byId[item.foodId];
      if (!f) return;
      if (!agg[f.id]) agg[f.id] = { name: f.name, serving: f.serving, qty: 0 };
      agg[f.id].qty += item.qty;
    });
  });
  return Object.keys(agg).map(function (id) {
    var a = agg[id];
    return { id: uid(), name: a.name + " — " + a.qty + " x " + (a.serving || "serving"), done: false, manual: false };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}

/* ---------- seed data (sample, approximate values) ---------- */
function seedState() {
  var rows = [
    ["Idli with Sambar", "Breakfast", "veg", "2 pc + sambar", 180, 6, 32, 3],
    ["Masala Dosa", "Breakfast", "veg", "1 dosa + chutney", 320, 7, 48, 10],
    ["Poha", "Breakfast", "veg", "1 plate", 250, 5, 42, 7],
    ["Upma", "Breakfast", "veg", "1 plate", 230, 6, 38, 6],
    ["Aloo Paratha with Curd", "Breakfast", "veg", "1 paratha + curd", 340, 8, 46, 13],
    ["Moong Dal Chilla", "Breakfast", "veg", "2 chilla", 210, 11, 26, 6],
    ["Boiled Eggs", "Breakfast", "egg", "2 eggs", 156, 13, 1, 11],
    ["Dal Tadka with Rice", "Main", "veg", "1 plate", 520, 16, 82, 12],
    ["Rajma with Rice", "Main", "veg", "1 plate", 560, 18, 88, 13],
    ["Chole with Roti", "Main", "veg", "1 bowl + 2 roti", 540, 17, 80, 15],
    ["Paneer Butter Masala with Roti", "Main", "veg", "1 bowl + 2 roti", 620, 24, 52, 35],
    ["Palak Paneer with Roti", "Main", "veg", "1 bowl + 2 roti", 480, 22, 44, 24],
    ["Veg Biryani with Raita", "Main", "veg", "1 plate", 590, 13, 92, 17],
    ["Khichdi with Ghee", "Main", "veg", "1 plate", 460, 13, 72, 13],
    ["Egg Curry with Roti", "Main", "egg", "2 eggs curry + 2 roti", 520, 24, 52, 23],
    ["Chicken Curry with Rice", "Main", "non-veg", "1 plate", 640, 38, 70, 22],
    ["Fish Curry with Rice", "Main", "non-veg", "1 plate", 580, 34, 68, 18],
    ["Chicken Biryani with Raita", "Main", "non-veg", "1 plate", 720, 36, 88, 24],
    ["Grilled Chicken Breast", "Main", "non-veg", "100 g", 230, 43, 0, 5],
    ["Sprouts Salad Bowl", "Snack", "veg", "1 bowl", 190, 12, 28, 3],
    ["Roasted Makhana", "Snack", "veg", "1 cup", 120, 4, 19, 3],
    ["Mixed Nuts", "Snack", "veg", "30 g", 180, 6, 6, 15],
    ["Banana", "Fruit", "veg", "1 medium", 105, 1, 27, 0],
    ["Apple", "Fruit", "veg", "1 medium", 95, 0, 25, 0],
    ["Masala Chai", "Drink", "veg", "1 cup with milk", 90, 3, 12, 3],
    ["Buttermilk (Chaas)", "Drink", "veg", "1 glass", 60, 3, 7, 2],
    ["Whey Protein Shake", "Drink", "veg", "1 scoop in water", 130, 24, 4, 2],
    ["Curd Bowl", "Dairy", "veg", "1 bowl (150 g)", 150, 8, 11, 8]
  ];
  var foods = rows.map(function (r) {
    return { id: uid(), name: r[0], cat: r[1], diet: r[2], serving: r[3], kcal: r[4], protein: r[5], carbs: r[6], fat: r[7], custom: false };
  });
  function find(name) { return foods.filter(function (f) { return f.name === name; })[0].id; }
  var dayPlan = {
    breakfast: [{ foodId: find("Idli with Sambar"), qty: 1 }],
    lunch: [{ foodId: find("Dal Tadka with Rice"), qty: 1 }],
    snack: [{ foodId: find("Masala Chai"), qty: 1 }],
    dinner: [{ foodId: find("Palak Paneer with Roti"), qty: 1 }]
  };
  return {
    foods: foods,
    dayPlan: dayPlan,
    savedPlans: [],
    grocery: [],
    water: { date: todayStr(), glasses: 0, target: 8 },
    targetKcal: 2000,
    goal: "maintain",
    diet: "veg",
    profile: null
  };
}

/* ---------- persistence (guarded for local file use) ---------- */
var state = null;
function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.foods) && parsed.dayPlan && Array.isArray(parsed.savedPlans)) {
        if (!parsed.water || parsed.water.date !== todayStr()) {
          var target = parsed.water && parsed.water.target ? parsed.water.target : 8;
          parsed.water = { date: todayStr(), glasses: 0, target: target };
        }
        return parsed;
      }
    }
  } catch (e) { /* fall through to seed */ }
  return seedState();
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ---------- DOM helpers ---------- */
function $(id) { return document.getElementById(id); }
var editingFoodId = null;
function foodById(id) { return state.foods.filter(function (f) { return f.id === id; })[0] || null; }
function dietLabel(d) { return d === "veg" ? "Vegetarian" : d === "egg" ? "Egg" : "Non-vegetarian"; }

function renderHeader() {
  var t = planTotals(state.dayPlan, state.foods);
  $("statKcal").textContent = t.kcal;
  $("statProtein").textContent = t.protein + "g";
  $("statWater").textContent = state.water.glasses + "/" + state.water.target;
}

/* ---------- meal plan ---------- */
function foodOptions(selectedDiet) {
  return state.foods.slice().sort(function (a, b) { return a.name.localeCompare(b.name); })
    .map(function (f) {
      return '<option value="' + f.id + '">' + esc(f.name) + " (" + f.kcal + " kcal)</option>";
    }).join("");
}
function renderPlan() {
  var totals = planTotals(state.dayPlan, state.foods);
  var target = state.targetKcal || 2000;
  var macros = calcMacros(target, state.goal);
  $("targetKcal").value = target;
  $("genGoal").value = state.goal;
  $("genDiet").value = state.diet;
  var pct = target > 0 ? Math.min(100, Math.round((totals.kcal / target) * 100)) : 0;
  $("kcalBar").style.width = pct + "%";
  $("totalsText").textContent = totals.kcal + " of " + target + " kcal (" + pct + "%) · " +
    (totals.kcal <= target ? (target - totals.kcal) + " kcal remaining" : (totals.kcal - target) + " kcal over target");
  function macroRow(label, value, goalGrams) {
    var p = goalGrams > 0 ? Math.min(100, Math.round((value / goalGrams) * 100)) : 0;
    return '<div class="macro-row"><span>' + label + '</span><div class="macro-track"><div class="macro-fill" style="width:' +
      p + '%"></div></div><span>' + value + "g / " + goalGrams + "g</span></div>";
  }
  $("macroBars").innerHTML =
    macroRow("Protein", totals.protein, macros.protein) +
    macroRow("Carbs", totals.carbs, macros.carbs) +
    macroRow("Fat", totals.fat, macros.fat) +
    '<p class="muted small">Macro targets use a general split for your goal. Approximate values only.</p>';

  $("mealSections").innerHTML = MEALS.map(function (meal) {
    var items = state.dayPlan[meal] || [];
    var mealKcal = items.reduce(function (s, item) {
      var f = foodById(item.foodId);
      return s + (f ? f.kcal * item.qty : 0);
    }, 0);
    var rows = items.map(function (item, idx) {
      var f = foodById(item.foodId);
      if (!f) return "";
      return '<div class="meal-item"><span>' + esc(f.name) + '<br><span class="muted small">' +
        esc(f.serving) + " · " + Math.round(f.kcal * item.qty) + ' kcal</span></span>' +
        '<span class="qty"><button type="button" class="btn mini" data-qty="' + meal + ":" + idx + ':-1">-</button>' +
        "<strong>" + item.qty + '</strong><button type="button" class="btn mini" data-qty="' + meal + ":" + idx + ':1">+</button>' +
        '<button type="button" class="btn mini danger" data-remove-meal="' + meal + ":" + idx + '">Remove</button></span></div>';
    }).join("");
    return '<section class="meal-card"><div class="meal-head"><h3>' + MEAL_LABELS[meal] + "</h3>" +
      '<span class="muted">' + Math.round(mealKcal) + ' kcal</span></div>' +
      (rows || '<p class="muted small">Nothing planned yet.</p>') +
      '<div class="meal-add"><select id="addSel-' + meal + '" aria-label="Add food to ' + MEAL_LABELS[meal] + '">' +
      foodOptions() + '</select><input id="addQty-' + meal + '" type="number" min="0.5" max="10" step="0.5" value="1" aria-label="Servings">' +
      '<button type="button" class="btn mini primary" data-add-meal="' + meal + '">Add</button></div></section>';
  }).join("");
  renderSavedPlans();
  renderHeader();
}
function renderSavedPlans() {
  $("savedEmpty").hidden = state.savedPlans.length > 0;
  $("savedPlans").innerHTML = state.savedPlans.map(function (p) {
    var t = planTotals(p.meals, state.foods);
    return '<div class="list-item"><h4>' + esc(p.name) + "</h4><p>" + esc(dietLabel(p.diet)) + " · goal: " +
      esc(p.goal) + " · " + t.kcal + " kcal · protein " + t.protein + 'g</p>' +
      '<div class="row" style="margin-top:8px"><button type="button" class="btn mini" data-load-plan="' + p.id +
      '">Load into today</button><button type="button" class="btn mini danger" data-del-plan="' + p.id + '">Delete</button></div></div>';
  }).join("");
}

/* ---------- food database ---------- */
function fillCatOptions() {
  var cats = [];
  state.foods.forEach(function (f) { if (cats.indexOf(f.cat) < 0) cats.push(f.cat); });
  cats.sort();
  var sel = $("foodCat"), val = sel.value;
  sel.innerHTML = '<option value="">All categories</option>' + cats.map(function (c) {
    return '<option value="' + esc(c) + '">' + esc(c) + "</option>";
  }).join("");
  sel.value = val;
}
function renderFoods() {
  fillCatOptions();
  var q = $("foodSearch").value.trim().toLowerCase();
  var diet = $("foodDiet").value, cat = $("foodCat").value, sort = $("foodSort").value;
  var list = state.foods.filter(function (f) {
    if (diet && f.diet !== diet) return false;
    if (cat && f.cat !== cat) return false;
    if (q && f.name.toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  if (sort === "kcal-asc") list.sort(function (a, b) { return a.kcal - b.kcal; });
  else if (sort === "kcal-desc") list.sort(function (a, b) { return b.kcal - a.kcal; });
  else if (sort === "protein-desc") list.sort(function (a, b) { return b.protein - a.protein; });
  else list.sort(function (a, b) { return a.name.localeCompare(b.name); });
  $("foodCount").textContent = "Showing " + list.length + " of " + state.foods.length +
    " foods. Values are approximate per serving.";
  $("foodEmpty").hidden = list.length > 0;
  $("foodGrid").innerHTML = list.map(function (f) {
    return '<article class="card"><h3>' + esc(f.name) + '</h3>' +
      '<div class="tags"><span class="tag">' + esc(f.cat) + '</span><span class="tag' +
      (f.diet === "veg" ? "" : " terra") + '">' + esc(dietLabel(f.diet)) + "</span>" +
      (f.custom ? '<span class="tag terra">Custom</span>' : "") + "</div>" +
      "<p>Serving: " + esc(f.serving || "1 serving") + "</p>" +
      '<p class="macro-line"><strong>' + f.kcal + " kcal</strong> · Protein " + f.protein + "g · Carbs " +
      f.carbs + "g · Fat " + f.fat + 'g</p>' +
      '<div class="row"><select id="mealSel-' + f.id + '" aria-label="Meal for ' + esc(f.name) + '">' +
      MEALS.map(function (m) { return '<option value="' + m + '">' + MEAL_LABELS[m] + "</option>"; }).join("") +
      '</select><button type="button" class="btn mini primary" data-add-food="' + f.id + '">Add to plan</button></div>' +
      '<div class="row"><button type="button" class="btn mini" data-edit-food="' + f.id + '">Edit</button>' +
      '<button type="button" class="btn mini danger" data-del-food="' + f.id + '">Delete</button></div></article>';
  }).join("");
}

/* ---------- grocery + water ---------- */
function renderGrocery() {
  $("groceryEmpty").hidden = state.grocery.length > 0;
  $("groceryList").innerHTML = state.grocery.map(function (g) {
    return '<div class="grocery-item' + (g.done ? " done" : "") + '">' +
      '<input type="checkbox" data-grocery-done="' + g.id + '"' + (g.done ? " checked" : "") +
      ' aria-label="Mark done"><span>' + esc(g.name) + "</span>" +
      '<button type="button" class="btn mini danger" data-del-grocery="' + g.id + '">Delete</button></div>';
  }).join("");
}
function renderWater() {
  var w = state.water;
  $("waterCount").textContent = w.glasses;
  $("waterTargetText").textContent = w.target;
  $("waterTarget").value = String(w.target);
  $("waterBar").style.width = Math.min(100, Math.round((w.glasses / w.target) * 100)) + "%";
  $("waterNote").textContent = w.glasses >= w.target
    ? "Target reached for today. Do not force extra water beyond thirst."
    : (w.target - w.glasses) + " glass(es) to reach today's target (about " + ((w.target - w.glasses) * 250) + " ml).";
  renderHeader();
}

/* ---------- calculator ---------- */
function renderCalcResult(p) {
  var bmr = calcBMR(p.weight, p.height, p.age, p.sex);
  var tdee = bmr * p.activity;
  var target = Math.round(targetForGoal(tdee, p.goal));
  var macros = calcMacros(target, p.goal);
  var warn = target < 1200
    ? '<p class="error">This target is below 1,200 kcal/day. Do not follow it without a doctor or registered dietitian.</p>' : "";
  $("calcResult").innerHTML =
    "<h2>Your estimate</h2>" +
    '<div class="stat-grid">' +
    '<div class="stat-box"><strong>' + Math.round(bmr) + "</strong><span>BMR kcal/day (est.)</span></div>" +
    '<div class="stat-box"><strong>' + Math.round(tdee) + "</strong><span>Maintenance kcal/day (est.)</span></div>" +
    '<div class="stat-box"><strong>' + target + "</strong><span>Goal target kcal/day</span></div>" +
    '<div class="stat-box"><strong>' + macros.protein + "g</strong><span>Protein target</span></div>" +
    '<div class="stat-box"><strong>' + macros.carbs + "g</strong><span>Carbs target</span></div>" +
    '<div class="stat-box"><strong>' + macros.fat + "g</strong><span>Fat target</span></div></div>" +
    warn +
    '<p class="muted small">General estimate only, not a prescribed diet.</p>' +
    '<button type="button" class="btn primary" id="btnUseTarget">Use ' + target + " kcal as my planner target</button>";
  $("btnUseTarget").addEventListener("click", function () {
    state.targetKcal = target;
    state.goal = p.goal;
    saveState();
    renderPlan();
    switchTab("plan");
  });
}

/* ---------- tabs ---------- */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach(function (t) {
    t.classList.toggle("active", t.getAttribute("data-tab") === name);
  });
  document.querySelectorAll(".tabpage").forEach(function (p) {
    p.classList.toggle("active", p.id === "tab-" + name);
  });
}

/* ---------- events ---------- */
function init() {
  state = loadState();
  saveState();
  document.querySelectorAll(".tab").forEach(function (t) {
    t.addEventListener("click", function () { switchTab(t.getAttribute("data-tab")); });
  });

  $("btnGenerate").addEventListener("click", function () {
    var target = parseInt($("targetKcal").value, 10);
    if (isNaN(target) || target < 1000 || target > 5000) {
      $("genError").textContent = "Daily target must be between 1,000 and 5,000 kcal.";
      return;
    }
    $("genError").textContent = "";
    state.targetKcal = target;
    state.goal = $("genGoal").value;
    state.diet = $("genDiet").value;
    state.dayPlan = generateDayPlan(state.foods, state.diet, state.goal, target);
    saveState(); renderPlan();
  });
  $("targetKcal").addEventListener("change", function () {
    var target = parseInt($("targetKcal").value, 10);
    if (!isNaN(target) && target >= 1000 && target <= 5000) {
      state.targetKcal = target;
      $("genError").textContent = "";
      saveState(); renderPlan();
    } else {
      $("genError").textContent = "Daily target must be between 1,000 and 5,000 kcal.";
    }
  });
  $("genGoal").addEventListener("change", function () { state.goal = $("genGoal").value; saveState(); renderPlan(); });
  $("genDiet").addEventListener("change", function () { state.diet = $("genDiet").value; saveState(); });
  $("btnClearDay").addEventListener("click", function () {
    state.dayPlan = { breakfast: [], lunch: [], snack: [], dinner: [] };
    saveState(); renderPlan();
  });

  $("mealSections").addEventListener("click", function (ev) {
    var addMeal = ev.target.getAttribute("data-add-meal");
    var qtyAttr = ev.target.getAttribute("data-qty");
    var removeAttr = ev.target.getAttribute("data-remove-meal");
    if (addMeal) {
      var foodId = $("addSel-" + addMeal).value;
      var qty = parseFloat($("addQty-" + addMeal).value);
      if (!foodById(foodId)) { $("genError").textContent = "Add a food to the database first."; return; }
      if (isNaN(qty) || qty < 0.5 || qty > 10) { $("genError").textContent = "Servings must be between 0.5 and 10."; return; }
      $("genError").textContent = "";
      var existing = state.dayPlan[addMeal].filter(function (i) { return i.foodId === foodId; })[0];
      if (existing) existing.qty = round1(existing.qty + qty);
      else state.dayPlan[addMeal].push({ foodId: foodId, qty: qty });
      saveState(); renderPlan();
    } else if (qtyAttr) {
      var parts = qtyAttr.split(":");
      var item = state.dayPlan[parts[0]][parseInt(parts[1], 10)];
      if (item) {
        item.qty = round1(item.qty + parseInt(parts[2], 10) * 0.5);
        if (item.qty < 0.5) state.dayPlan[parts[0]].splice(parseInt(parts[1], 10), 1);
        saveState(); renderPlan();
      }
    } else if (removeAttr) {
      var rp = removeAttr.split(":");
      state.dayPlan[rp[0]].splice(parseInt(rp[1], 10), 1);
      saveState(); renderPlan();
    }
  });

  $("savePlanForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = $("fSaveName").value.trim();
    var totals = planTotals(state.dayPlan, state.foods);
    if (name.length < 2) { $("saveError").textContent = "Plan name must be at least 2 characters."; return; }
    if (totals.items === 0) { $("saveError").textContent = "Your day plan is empty. Add some meals first."; return; }
    $("saveError").textContent = "";
    state.savedPlans.push({
      id: uid(), name: name, goal: state.goal, diet: state.diet,
      meals: JSON.parse(JSON.stringify(state.dayPlan))
    });
    $("fSaveName").value = "";
    saveState(); renderSavedPlans();
  });
  $("savedPlans").addEventListener("click", function (ev) {
    var load = ev.target.getAttribute("data-load-plan");
    var del = ev.target.getAttribute("data-del-plan");
    if (load) {
      var p = state.savedPlans.filter(function (x) { return x.id === load; })[0];
      if (p) {
        state.dayPlan = JSON.parse(JSON.stringify(p.meals));
        state.goal = p.goal; state.diet = p.diet;
        saveState(); renderPlan();
      }
    } else if (del) {
      state.savedPlans = state.savedPlans.filter(function (x) { return x.id !== del; });
      saveState(); renderSavedPlans();
    }
  });

  ["foodSearch", "foodDiet", "foodCat", "foodSort"].forEach(function (id) {
    $(id).addEventListener("input", renderFoods);
    $(id).addEventListener("change", renderFoods);
  });
  $("btnToggleFoodForm").addEventListener("click", function () {
    editingFoodId = null;
    $("foodForm").reset();
    $("foodFormTitle").textContent = "Add custom food";
    $("foodError").textContent = "";
    $("foodForm").hidden = !$("foodForm").hidden;
  });
  $("btnCancelFood").addEventListener("click", function () { $("foodForm").hidden = true; editingFoodId = null; });
  $("foodForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = $("fFoodName").value.trim();
    var kcal = parseFloat($("fFoodKcal").value);
    var protein = parseFloat($("fFoodProtein").value);
    var carbs = parseFloat($("fFoodCarbs").value);
    var fat = parseFloat($("fFoodFat").value);
    if (name.length < 2) { $("foodError").textContent = "Food name must be at least 2 characters."; return; }
    if ([kcal, protein, carbs, fat].some(function (n) { return isNaN(n) || n < 0; })) {
      $("foodError").textContent = "Kcal, protein, carbs and fat must be numbers of 0 or more."; return;
    }
    if (kcal > 2000) { $("foodError").textContent = "Kcal per serving looks too high (max 2,000). Check the serving size."; return; }
    var dup = state.foods.some(function (f) {
      return f.name.toLowerCase() === name.toLowerCase() && f.id !== editingFoodId;
    });
    if (dup) { $("foodError").textContent = "A food with this name already exists."; return; }
    var data = { name: name, cat: $("fFoodCat").value, diet: $("fFoodDiet").value,
      serving: $("fFoodServing").value.trim() || "1 serving",
      kcal: kcal, protein: protein, carbs: carbs, fat: fat };
    if (editingFoodId) {
      var target = foodById(editingFoodId);
      if (target) Object.assign(target, data);
    } else {
      state.foods.push(Object.assign({ id: uid(), custom: true }, data));
    }
    editingFoodId = null;
    $("foodForm").hidden = true;
    saveState(); renderFoods(); renderPlan();
  });
  $("foodGrid").addEventListener("click", function (ev) {
    var add = ev.target.getAttribute("data-add-food");
    var edit = ev.target.getAttribute("data-edit-food");
    var del = ev.target.getAttribute("data-del-food");
    if (add) {
      var meal = $("mealSel-" + add).value;
      var existing = state.dayPlan[meal].filter(function (i) { return i.foodId === add; })[0];
      if (existing) existing.qty = round1(existing.qty + 1);
      else state.dayPlan[meal].push({ foodId: add, qty: 1 });
      saveState(); renderPlan();
      switchTab("plan");
    } else if (edit) {
      var f = foodById(edit);
      if (!f) return;
      editingFoodId = edit;
      $("fFoodName").value = f.name; $("fFoodCat").value = f.cat; $("fFoodDiet").value = f.diet;
      $("fFoodServing").value = f.serving; $("fFoodKcal").value = f.kcal;
      $("fFoodProtein").value = f.protein; $("fFoodCarbs").value = f.carbs; $("fFoodFat").value = f.fat;
      $("foodFormTitle").textContent = "Edit food";
      $("foodError").textContent = "";
      $("foodForm").hidden = false;
    } else if (del) {
      state.foods = state.foods.filter(function (x) { return x.id !== del; });
      MEALS.forEach(function (m) {
        state.dayPlan[m] = state.dayPlan[m].filter(function (i) { return i.foodId !== del; });
      });
      saveState(); renderFoods(); renderPlan();
    }
  });

  $("calcForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var height = parseFloat($("fHeight").value);
    var weight = parseFloat($("fWeight").value);
    var age = parseInt($("fAge").value, 10);
    if (isNaN(height) || height < 100 || height > 250) { $("calcError").textContent = "Height must be between 100 and 250 cm."; return; }
    if (isNaN(weight) || weight < 25 || weight > 350) { $("calcError").textContent = "Weight must be between 25 and 350 kg."; return; }
    if (isNaN(age) || age < 10 || age > 100) { $("calcError").textContent = "Age must be between 10 and 100 years."; return; }
    $("calcError").textContent = "";
    var profile = { height: height, weight: weight, age: age, sex: $("fSex").value,
      activity: parseFloat($("fActivity").value), goal: $("fGoal").value };
    state.profile = profile;
    saveState();
    renderCalcResult(profile);
  });
  if (state.profile) {
    $("fHeight").value = state.profile.height;
    $("fWeight").value = state.profile.weight;
    $("fAge").value = state.profile.age;
    $("fSex").value = state.profile.sex;
    $("fActivity").value = String(state.profile.activity);
    $("fGoal").value = state.profile.goal;
    renderCalcResult(state.profile);
  }

  $("btnGenGrocery").addEventListener("click", function () {
    var generated = groceryFromPlan(state.dayPlan, state.foods);
    if (!generated.length) {
      $("groceryError").textContent = "Your meal plan is empty. Add meals first, then generate the list.";
      return;
    }
    $("groceryError").textContent = "";
    var manual = state.grocery.filter(function (g) { return g.manual; });
    state.grocery = generated.concat(manual);
    saveState(); renderGrocery();
  });
  $("groceryForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = $("fGroceryName").value.trim();
    if (name.length < 2) { $("groceryError").textContent = "Item name must be at least 2 characters."; return; }
    $("groceryError").textContent = "";
    state.grocery.push({ id: uid(), name: name, done: false, manual: true });
    $("fGroceryName").value = "";
    saveState(); renderGrocery();
  });
  $("btnClearDone").addEventListener("click", function () {
    state.grocery = state.grocery.filter(function (g) { return !g.done; });
    saveState(); renderGrocery();
  });
  $("groceryList").addEventListener("click", function (ev) {
    var del = ev.target.getAttribute("data-del-grocery");
    if (del) {
      state.grocery = state.grocery.filter(function (g) { return g.id !== del; });
      saveState(); renderGrocery();
    }
  });
  $("groceryList").addEventListener("change", function (ev) {
    var doneId = ev.target.getAttribute("data-grocery-done");
    if (doneId) {
      var item = state.grocery.filter(function (g) { return g.id === doneId; })[0];
      if (item) { item.done = ev.target.checked; saveState(); renderGrocery(); }
    }
  });

  $("btnWaterPlus").addEventListener("click", function () {
    if (state.water.glasses < 30) state.water.glasses += 1;
    saveState(); renderWater();
  });
  $("btnWaterMinus").addEventListener("click", function () {
    if (state.water.glasses > 0) state.water.glasses -= 1;
    saveState(); renderWater();
  });
  $("btnWaterReset").addEventListener("click", function () {
    state.water.glasses = 0;
    saveState(); renderWater();
  });
  $("waterTarget").addEventListener("change", function () {
    state.water.target = parseInt($("waterTarget").value, 10) || 8;
    saveState(); renderWater();
  });

  renderPlan();
  renderFoods();
  renderGrocery();
  renderWater();
}

document.addEventListener("DOMContentLoaded", init);

/* exposed for automated checks */
window.DietApp = {
  calcBMR: calcBMR, targetForGoal: targetForGoal, calcMacros: calcMacros,
  dietAllows: dietAllows, planTotals: planTotals, generateDayPlan: generateDayPlan,
  groceryFromPlan: groceryFromPlan,
  getState: function () { return state; }
};
