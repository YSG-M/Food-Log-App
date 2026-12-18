const profileForm = $("#profile");

function renderBodyMetrics(card) {
  const bmiValue = Math.min(Math.round(metrics.bmi * 10), metrics.bmi < 18.5 ? 184 : metrics.bmi < 23 ? 229 : metrics.bmi < 27.5 ? 274 : Infinity) / 10;
  card.innerHTML = `<h2>身体指标</h2><p class="fine">按近 7 日平均体重 ${weightText(metrics.weight)} 计算</p>
    <dl class="body-metrics">
      <div><dt>BMI</dt><dd><b data-testid="bmi">${bmiValue.toFixed(1)}</b><span class="fine">${metrics.bmiLabel}</span></dd></div>
      <div><dt>基础代谢</dt><dd><b data-testid="bmr">${num(metrics.bmr)}</b><span class="fine">BMR · 千卡</span></dd></div>
      <div><dt>每日消耗</dt><dd><b data-testid="tdee">${num(metrics.tdee)}</b><span class="fine">TDEE · 千卡</span></dd></div>
    </dl>`;
}

function renderGoals() {
  for (const button of $$("[data-tier]")) {
    const key = button.dataset.tier;
    const {kcal,clamped} = currentTiers[key];
    button.setAttribute("aria-pressed", key === selectedTier);
    $(".tier-value",button).textContent = num(kcal) + " 千卡";
    const protein = "蛋白质 " + num(metrics.weight * 1.6) + "–" + num(metrics.weight * 2.2) + " 克/天";
    const notes = [key === selectedTier && "已选择",clamped && "已按热量下限调整",key === "muscle" && protein];
    const note = $(".tier-note",button);
    note.textContent = notes.filter(Boolean).join(" · ");
    note.hidden = !note.textContent;
  }
  $("#target-updated").textContent = "每周一自动更新 · 上次 " + dateLabel(dateFor(lastCalculation));
  $("#target-change").textContent = "上周 " + num(previousTiers[selectedTier].kcal) + " → 本周 " + num(targetFor(today)) + " 千卡";
}


function syncProfileForm() {
  for (const [name,value] of Object.entries(profile)) profileForm.elements[name].value = value;
  profileForm.elements.weight.value = weights.get(today);
  $("#profile-feedback").textContent = "有效的修改会立即更新指标和目标。";
}

function updateProfile() {
  if (!profileForm.matches(":valid")) {
    $("#profile-feedback").textContent = "请检查输入范围，指标暂时保留上次的数值。";
    return;
  }
  const {height,sex,birthYear,activity,weight} = profileForm.elements;
  Object.assign(profile,{height:height.valueAsNumber,sex:sex.value,birthYear:birthYear.valueAsNumber,activity:Number(activity.value)});
  weights.set(today,weight.valueAsNumber);
  refreshTargets();
  renderBodyMetrics($("#my-metrics"));
  renderGoals();
  $("#profile-feedback").textContent = "已更新身体指标和热量目标。";
}

function showMyPanel(panel) {
  if (panel === "recipes") {
    showRecipeList();
    return;
  }
  const detail = $("#me-detail");
  detail.hidden = panel !== "foods";
  profileForm.hidden = panel !== "profile";
  $("#goals").hidden = panel !== "goals";
  $("#my-metrics").hidden = panel === "foods";
  if (panel === "profile") {
    syncProfileForm();
    $("#profile-title").focus();
    return;
  }
  if (panel === "goals") {
    renderGoals();
    $("#goals-title").focus();
    return;
  }
  const savedFoods = Object.values(foods).filter(food => !food.recipe && (food.source === "mine" || food.id.startsWith("manual-") || savedOnlineFoods.has(food.id)));
  const content = savedFoods.map(food =>
    row(escapeText(food.name),num(food.values[0]) + " 千卡 / " + food.grams + " 克 " + badge(food))).join("");
  detail.innerHTML = `<h2 tabindex="-1">我的食物</h2><dl class="nutrition">${content}</dl>`;
  $("h2",detail).focus();
}

$("#me-menu").addEventListener("click",event => {
  const button = event.target.closest("[data-me-panel]");
  if (button) showMyPanel(button.dataset.mePanel);
});
profileForm.addEventListener("submit",event => event.preventDefault());
profileForm.addEventListener("input",updateProfile);
$("#tiers").innerHTML = tierDefinitions.map(([key,label]) => `<button class="tier" type="button" data-tier="${key}">
  <b>${label}</b><span class="tier-value"></span><span class="fine tier-note"></span></button>`).join("");
$("#tiers").addEventListener("click",event => {
  const button = event.target.closest("[data-tier]");
  if (!button) return;
  selectedTier = button.dataset.tier;
  $("#recalc-status").textContent = "";
  renderGoals();
});
$('[data-action="recalc-targets"]').addEventListener("click",() => {
  refreshTargets();
  lastCalculation = today;
  renderBodyMetrics($("#my-metrics"));
  renderGoals();
  $("#recalc-status").textContent = "已重新计算 · " + num(targetFor(today)) + " 千卡";
});

function openMe() {
  $("#me-detail").hidden = profileForm.hidden = $("#goals").hidden = true;
  $("#my-metrics").hidden = false;
  renderBodyMetrics($("#my-metrics"));
  $("#recalc-status").textContent = "";
  showScreen("me");
}
