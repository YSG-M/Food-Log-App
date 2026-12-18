const manual = $("#manual-form");

const mealSchedule = [[630,"breakfast"],[870,"lunch"],[1020,"extra"],[1260,"dinner"],[1440,"snack_drink"]];
const singaporeClock = new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Singapore",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function defaultMeal() {
  const [hours,minutes] = singaporeClock.format(new Date()).split(":").map(Number);
  return mealSchedule.find(([end]) => hours * 60 + minutes < end)[1];
}

const search = $('[data-testid="food-search"]');
let filter = "recent", manualId = 0;

function queryParts() {
  const query = search.value.trim().toLowerCase();
  const amountMatch = query.match(/^(.*?)(\d+(?:\.\d+)?)\s*(?:克|g)$/);
  return amountMatch ? {name:amountMatch[1].trim(), grams:Number(amountMatch[2])} : {name:query};
}

const results = $("#results");
const resultItems = $("#result-items");
const searchStatus = $("#search-status");
const onlineFoods = [
  {id:"online-choco-pie", name:"好丽友派", icon:"🍫", source:"off", sourceLabel:"Open Food Facts",
    portion:"1 个", grams:28, values:[120,1,5,18,null,11,55], kind:"packaged"},
  {id:"online-rolled-oats", name:"燕麦片", icon:"🥣", source:"usda",
    portion:"100 克", grams:100, values:[379,13.2,6.5,67.7,10.1,1,6], kind:"ingredient"}
];
let onlineTimer, completedQuery;

function cancelOnlineSearch() {
  clearTimeout(onlineTimer);
}

function matchingFoods(catalog,name) {
  return catalog.filter(food => food.name.toLowerCase().includes(name));
}

function renderResults() {
  cancelOnlineSearch();
  const query = search.value.trim();
  const {name,grams} = queryParts();
  for (const button of $$("#filters button")) {
    button.setAttribute("aria-pressed",String(!query && button.dataset.filter === filter));
  }
  $("#meal-context").textContent = $("#date").textContent + " · " + mealInfo[meal][0];
  results.hidden = !manual.hidden;
  const lists = {recent,favorite:favorites,recipes:[...recipes.keys()],all:Object.keys(foods)};
  const matches = query ? matchingFoods(Object.values(foods),name) : lists[filter].map(id => foods[id]);
  if (matches.length || !query) {
    completedQuery = undefined;
    showSearchState("local",matches,grams);
    return;
  }
  if (name === completedQuery) {
    showOnlineResults(name,grams);
    return;
  }
  showSearchState("searching-online");
  onlineTimer = setTimeout(() => {
    completedQuery = name;
    showOnlineResults(name,grams);
  },1000);
}

function showOnlineResults(name,grams) {
  const matches = matchingFoods(onlineFoods,name);
  showSearchState(matches.length ? "online-results" : "none",matches,grams);
}

const searchMessages = {
  "searching-online":"本地没找到，正在联网查找…",
  "online-results":"已找到线上结果，选中的食物会保存到我的食物。",
  none:"所有资料库都没找到"
};

function showSearchState(state,matches = [],grams) {
  results.dataset.searchState = state;
  searchStatus.className = searchMessages[state] ? "ui-state" : "";
  searchStatus.textContent = searchMessages[state] ?? "";
  resultItems.innerHTML = matches.map(food => renderResult(food,grams)).join("");
  if (state === "none") {
    resultItems.innerHTML = `<div class="empty-result"><div class="tools">
      <button class="chip" type="button" data-action="new-recipe">＋ 新建菜谱</button>
      <button class="chip" type="button" data-action="manual-entry">手动输入</button>
      <button class="chip" type="button" data-action="scan-barcode">扫条码</button></div></div>`;
  }
}

function renderResult(food,grams) {
  const weight = searchWeight(food,grams);
  const quantity = food.recipe ? (weight ? weight / food.recipe.cookedWeight : 1 / food.recipe.servings) : weight || food.grams;
  const label = weight ? num(weight,1) + " 克" : food.recipe ? "1 份" : food.portion + " · " + num(food.grams,1) + " 克";
  return `<button type="button" class="result" data-food-id="${food.id}" data-food-kind="${food.kind}">
    <span class="glyph" aria-hidden="true">${food.icon}</span><span class="description"><b>${escapeText(food.name)}</b>
    <small>${label} · ${num(calculate(food,quantity)[0])} 千卡</small></span>${badge(food)}</button>`;
}

function searchWeight(food, grams) {
  const maximum = food.recipe ? food.recipe.cookedWeight : 3000;
  return grams >= 1 && grams <= maximum ? grams : null;
}

function openAdd(key = defaultMeal()) {
  meal = key;
  search.value = "";
  filter = "recent";
  manual.hidden = true;
  showScreen("add");
}


function toggleManual(open) {
  manual.hidden = !open;
  $("#results").hidden = open;
  if (open) {
    manual.reset();
    manual.elements.foodName.value = queryParts().name.slice(0,40);
    manual.elements.weight.value = queryParts().grams || "";
    setManualMode("label");
    manual.elements.foodName.focus();
  }
}

let manualMode = "label";
function setManualMode(mode) {
  manualMode = mode;
  for (const button of $$("[data-manual-mode]")) button.setAttribute("aria-pressed",String(button.dataset.manualMode === mode));
  $("#label-fields").hidden = $("#label-fields").disabled = mode !== "label";
  $("#estimate-fields").hidden = $("#estimate-fields").disabled = mode !== "estimate";
  renderManualPreview();
}

function manualValues() {
  const fields = manual.elements;
  const weight = fields.weight.valueAsNumber;
  const label = manualMode === "label";
  const energy = label ? fields.per100 : fields.energy;
  if (!fields.weight.validity.valid || !energy.validity.valid || $(":invalid:not([name='foodName'])",manual)) return null;
  const values = label ? ["per100","protein","fat","carbs",null,null,"sodium"].map(key =>
    key && Number.isFinite(fields[key].valueAsNumber) ? fields[key].valueAsNumber : null) :
    [energy.valueAsNumber,...Array(6).fill(null)];
  return {weight, grams:label ? 100 : weight, values, source:label ? "mine" : "estimate", kind:"packaged"};
}

function renderManualPreview() {
  const data = manualValues();
  const totals = data && calculate(data,data.weight);
  $("#manual-preview").innerHTML = row("吃下的营养","本次合计") + [0,1,2,3,6].map(index =>
    row(nutrients[index],totals ? measured(totals[index],index) : "—")).join("");
}

function previewManual(event) {
  event.preventDefault();
  const {foodName} = manual.elements;
  const name = foodName.value.trim();
  if (!name) {
    foodName.value = "";
    foodName.reportValidity();
    return;
  }
  const data = manualValues();
  if (!data) return;
  const food = {...data,id:"manual-" + ++manualId,name,icon:"🍽️",portion:manualMode === "label" ? "100 克" : "1 份"};
  openSheet(food,data.weight,"add",event.submitter);
}

search.addEventListener("input",() => { toggleManual(false); renderResults(); });
$("#filters").addEventListener("click",event => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  filter = button.dataset.filter;
  search.value = "";
  toggleManual(false);
  renderResults();
});

$("#results").addEventListener("click",event => {
  if (event.target.closest('[data-action="new-recipe"]')) openRecipe("add");
  if (event.target.closest('[data-action="manual-entry"]')) toggleManual(true);
  if (event.target.closest('[data-action="scan-barcode"]')) {
    searchStatus.textContent = searchMessages.none + "。演示版暂不支持扫码。";
  }
  const button = event.target.closest("[data-food-id]");
  if (!button) return;
  const id = button.dataset.foodId;
  const food = foods[id] ?? onlineFoods.find(item => item.id === id);
  if (results.dataset.searchState === "online-results") {
    foods[id] = food;
    savedOnlineFoods.add(id);
  }
  const weight = searchWeight(food,queryParts().grams);
  openSheet(food,weight ?? (food.recipe ? null : food.grams),"add",button);
});

$("#cancel-manual").addEventListener("click",() => {
  toggleManual(false);
  $('[data-action="manual-entry"]', $("#results")).focus();
});
for (const button of $$("[data-manual-mode]")) button.addEventListener("click",() => setManualMode(button.dataset.manualMode));
manual.addEventListener("input",renderManualPreview);
manual.addEventListener("submit",previewManual);
