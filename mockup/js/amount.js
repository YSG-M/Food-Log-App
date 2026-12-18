let selected, mode;
const batch = $("#batch-size");

const mealPicker = $("#meal-picker");

mealPicker.innerHTML = Object.entries(mealInfo).map(([key,[name]]) =>
  `<option value="${key}" data-meal-option="${key}">${name}</option>`).join("");

let returnFocus;

const sheet = $("#sheet");
const amount = $("#amount");
const confirm = $('[data-action="confirm-add"]');
let portionMode, share, detailPortion;

function openSheet(food, quantity, purpose, trigger, portion) {
  selected = food;
  mode = purpose;
  returnFocus = trigger;
  $("#sheet-title").textContent = food.name;
  sheet.dataset.foodKind = food.kind;
  detailPortion = quantity;
  $("#sheet-meta").innerHTML = badge(food) + " · " + (mode === "add" ? $("#date").textContent : portion || num(quantity,1) + " 克");
  $("#amount-controls").hidden = $("#sheet-meal").hidden = confirm.hidden = mode === "detail";
  mealPicker.value = meal;
  $("#portion-modes").hidden = !food.recipe && food.kind !== "dish";
  $("#batch").hidden = !food.recipe;
  batch.value = "1";
  if (food.recipe) setPortionMode(mode === "add" && quantity ? "grams" : "share",quantity);
  else if (food.kind === "dish" && mode === "add" && quantity === food.grams && !searchWeight(food,queryParts().grams)) setPortionMode("servings");
  else setPortionMode("grams",quantity);
  sheet.showModal();
}

const shareOptions = [["全部","1"],["1/2","1/2"],["1/3","1/3"],["1/4","1/4"]];
const portionModes = {
  share: {label:"整盘比例", options:() => shareOptions},
  servings: {label:"份数", options:food => food.kind === "dish" ?
    [["1 份",1],["半份",0.5],["大份 ×1.5",1.5],["自定义","custom"]] :
    [["1 份",1],["0.5 份",0.5],["1.5 份",1.5],["自定义","custom"]]},
  grams: {label:"重量（克）", options:food => {
    if (food.recipe) return [["100 克",100],["自定义","custom"]];
    const bowl = food.portion.includes("碗");
    return [[food.portion,food.grams],[bowl ? "半碗" : "半份",food.grams / 2],["100 克",100],["自定义","custom"]];
  }}
};

function setPortionMode(key, quantity) {
  portionMode = key;
  for (const button of $$("[data-portion-mode]")) {
    const buttonMode = button.dataset.portionMode;
    button.hidden = buttonMode === "share" && !selected.recipe ||
      buttonMode === "grams" && Boolean(selected.recipe && !selected.recipe.cookedWeight);
    button.setAttribute("aria-pressed",String(button.dataset.portionMode === key));
  }
  const {label,options} = portionModes[key];
  $("#amount-field").hidden = key === "share";
  $('label[for="amount"]').textContent = label;
  share = "1";
  amount.value = quantity ?? (key === "servings" ? 1 : selected.recipe?.cookedWeight || selected.grams);
  const portions = options(selected);
  $("#portions").innerHTML = portions.map(([label,value]) => `<button type="button" class="chip" data-portion="${value}"><span>${label}</span><span class="portion-kcal"></span></button>`).join("");
  updatePreview();
}

function portionQuantity(value) {
  const recipe = selected.recipe;
  if (portionMode === "share") {
    const [numerator, denominator = 1] = value.split("/").map(Number);
    return Number(batch.value) * numerator / denominator;
  }
  if (portionMode === "servings") return recipe ? value / recipe.servings : value * selected.grams;
  return value / (recipe?.cookedWeight || 1);
}

function sheetQuantity() {
  const recipe = selected.recipe;
  const multiplier = Number(batch.value);
  if (portionMode === "share") {
    return {quantity:portionQuantity(share),
      portion:(share === "1" ? "整盘" : share + " 盘") + (multiplier === 1 ? "" : "（×" + multiplier + "）")};
  }
  const servings = portionMode === "servings";
  amount.min = servings ? "0.1" : "1";
  amount.max = recipe ? (servings ? recipe.servings : recipe.cookedWeight) * multiplier : servings ? 3000 / selected.grams : 3000;
  const value = amount.valueAsNumber;
  return {quantity:amount.validity.valid && value > 0 ? portionQuantity(value) : null,
    portion:num(value,2) + (servings ? " 份" : " 克")};
}

function servingContext(servings,kcal,multiplier = 1) {
  if (!(servings > 0)) return "请输入整盘人数";
  const shareLabel = servings === 1 ? "整盘" : servings === 2 ? "半盘" : "1/" + servings + " 盘";
  const plate = multiplier === 1 ? "这盘 = " + servings + " 人份" :
    "这次做了 ×" + multiplier + " = " + num(servings * multiplier,1) + " 人份";
  const portion = multiplier === 1 ? "1 份 = " + shareLabel : "1 份仍是 1 人的量";
  return plate + " · " + portion + (kcal === null ? "" : " · " + num(kcal / servings) + " 千卡/份");
}

function updateServingInfo(quantity,chips) {
  const recipe = selected.recipe;
  let info = "";
  if (recipe) {
    info = servingContext(recipe.servings,selected.values[0],Number(batch.value));
    if (portionMode === "share") info += " · " + (share === "1" ? "整盘" : share + " 盘") + " = " + num(quantity * recipe.servings,2) + " 份";
  } else if (selected.kind === "dish") {
    const base = {"1 碗":"一碗","1 杯":"一杯"}[selected.portion] || "一盘";
    info = "1 份 = HPB 标准" + base + " ≈ " + num(selected.values[0]) + " 千卡";
  }
  $("#sheet-serving-info").textContent = info;
  for (const button of chips) {
    const value = button.dataset.portion;
    $(".portion-kcal",button).textContent = info && value !== "custom" ?
      " · " + num(calculate(selected,portionQuantity(value))[0]) + " 千卡" : "";
  }
}

function updatePreview(preferredPortion) {
  const quantity = mode === "detail" ? detailPortion : sheetQuantity().quantity;
  const chips = $$("#portions button");
  const matching = chips.find(button => portionMode === "share" ? button.dataset.portion === share :
    Number(button.dataset.portion) === amount.valueAsNumber);
  const active = preferredPortion === "custom" ? chips.at(-1) : matching || chips.at(-1);
  for (const button of chips) button.setAttribute("aria-pressed",String(button === active));
  const values = quantity && calculate(selected,quantity);
  $("#preview").innerHTML = nutrients.map((label,index) => row(label,values ? measured(values[index],index) : "—")).join("");
  confirm.disabled = !values;
  if (mode === "detail") return;
  updateServingInfo(quantity,chips);
  confirm.textContent = values ? "添加到" + mealInfo[mealPicker.value][0] + " · " + measured(values[0],0) :
    "请输入 " + amount.min + "–" + num(Number(amount.max),1) + (portionMode === "servings" ? " 份" : " 克");
}


mealPicker.addEventListener("change",() => updatePreview());

$("#portion-modes").addEventListener("click",event => {
  const button = event.target.closest("[data-portion-mode]");
  if (button && !button.hidden) setPortionMode(button.dataset.portionMode);
});
$("#portions").addEventListener("click",event => {
  const button = event.target.closest("[data-portion]");
  if (!button) return;
  const value = button.dataset.portion;
  if (value === "custom") { amount.focus(); amount.select(); }
  else if (portionMode === "share") share = value;
  else amount.value = value;
  updatePreview(value);
});
amount.addEventListener("input",() => updatePreview());
batch.addEventListener("change",() => updatePreview());
sheet.addEventListener("close",() => {
  if (returnFocus?.getClientRects().length) returnFocus.focus();
  returnFocus = null;
});
confirm.addEventListener("click",() => {
  const {quantity,portion} = sheetQuantity();
  if (!quantity) return;
  meal = mealPicker.value;
  foods[selected.id] ??= selected;
  if (!log.has(day)) log.set(day,[]);
  log.get(day).push({meal,food:selected,grams:quantity,portion});
  if (!recent.includes(selected.id)) recent.unshift(selected.id);
  announce(selected.name + "已添加到" + mealInfo[meal][0]);
  returnFocus = null;
  sheet.close();
  renderToday();
  showScreen("today");
});
