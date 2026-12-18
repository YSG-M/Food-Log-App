let activeTag = "", weightRange = 30;
function renderTrends() {
  const offsets = offsetsFrom(today - 6,7);
  const matching = loggedDays(offsets).filter(offset => !activeTag || dayDetails.get(offset)?.tags.includes(activeTag));
  const totals = matching.map(caloriesFor);
  const target = targetFor(today);
  $("#trend-target").textContent = num(target);
  const scale = 108 / Math.max(target * 108 / 73,...totals);
  $("#chart").style.setProperty("--goal-line", 108 - target * scale + "px");
  $("#trend-average").textContent = "日均 " + averageText(average(totals)) + " · " + matching.length + " 天有记录";
  $("#chart").innerHTML = offsets.map(offset => {
    const date = dateFor(offset);
    const kcal = matching.includes(offset) ? caloriesFor(offset) : null;
    const label = kcal !== null ? num(kcal) : entriesFor(offset).length ? "未匹配" : "未记录";
    return `<div class="chart-day" aria-label="${dateLabel(date)}，${kcal === null ? label : label + " 千卡"}">
      <span class="bar" style="--height:${(kcal ?? 0) * scale}px"></span><strong>${label}</strong><span>${date.getUTCDate()}日</span></div>`;
  }).join("");
  const recentMacros = daily(matching.flatMap(entriesFor));
  const macroKcal = [[1,4],[3,4],[2,9]].map(([index,factor]) => recentMacros[index] * factor);
  const total = macroKcal.reduce((sum,value) => sum + value,0);
  const shares = macroKcal.map(value => total ? value / total * 100 : 0);
  $("#split").innerHTML = shares.map(value => `<span style="width:${value}%"></span>`).join("");
  $("#split-legend").innerHTML = ["蛋白质","碳水","脂肪"].map((label,index) => row(label,total ? num(shares[index],1) + "%" : "—")).join("");
  renderBodyMetrics($("#trend-metrics"));
  renderWeightChart();
}


function drawWeightPlot(series) {
  const canvas = $("#weight-plot");
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = window.devicePixelRatio;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext("2d");
  context.scale(ratio,ratio);
  const values = series.flatMap(point => [point.weight,point.average]).filter(Number.isFinite);
  const low = Math.floor(Math.min(...values) - 0.2), high = Math.ceil(Math.max(...values) + 0.2);
  const plotLeft = 41, plotBottom = height - 12;
  const x = index => plotLeft + index / (series.length - 1) * (width - plotLeft - 6);
  const y = value => 10 + (high - value) / (high - low) * (plotBottom - 10);
  context.font = "12px system-ui";
  for (const value of [high,(low + high) / 2,low]) {
    const position = y(value);
    context.fillStyle = "#515f54";
    context.fillText(num(value,1) + " kg",0,position + 4);
    context.fillStyle = "#dfeae2";
    context.fillRect(plotLeft,position,width - plotLeft,1);
  }
  context.beginPath();
  let connected = false;
  series.forEach(({average},index) => {
    if (!Number.isFinite(average)) { connected = false; return; }
    if (connected) context.lineTo(x(index),y(average));
    else context.moveTo(x(index),y(average));
    connected = true;
  });
  context.strokeStyle = "#225340";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#8b4f30";
  series.forEach(({weight},index) => {
    if (!Number.isFinite(weight)) return;
    context.beginPath();
    context.arc(x(index),y(weight),3,0,2 * Math.PI);
    context.fill();
  });
}

function renderWeightChart() {
  const series = Array.from({length:weightRange},(_,index) => {
    const offset = today - weightRange + 1 + index;
    return {offset,weight:weights.get(offset),average:averageWeight(offset)};
  });
  const change = days => {
    const earlier = weights.get(today - days);
    if (!Number.isFinite(earlier) || !weights.has(today)) return "缺少当天记录";
    const delta = Math.round((weights.get(today) - earlier) * 10) / 10;
    return (delta > 0 ? "+" : "") + weightText(delta);
  };
  for (const button of $$("[data-weight-range]")) {
    button.setAttribute("aria-pressed", Number(button.dataset.weightRange) === weightRange);
  }
  const average = weightText(metrics.weight);
  $("#weight-plot").setAttribute("aria-label", "最近 " + weightRange + " 天体重，每日记录与 7 日平均线。当前平均 " + average);
  drawWeightPlot(series);
  $("#weight-axis").innerHTML = [series[0].offset,series[Math.floor(weightRange / 2)].offset,today]
    .map(offset => "<span>" + dateLabel(dateFor(offset)) + "</span>").join("");
  $("#weight-summary").innerHTML = row("近 7 日平均",average)
    + row("比 7 天前",change(7)) + row("比 30 天前",change(30));
  $("#weight-points").innerHTML = series.toReversed().filter(point => Number.isFinite(point.weight))
    .map(({offset,weight,average}) => row(dateLabel(dateFor(offset)), weightText(weight) + " · 均值 " + weightText(average))).join("");
}


const tagFilter = $('[data-testid="tag-filter"]');

tagFilter.innerHTML = '<option value="">全部饮食记录</option>' + tags.map(tag => `<option>${tag}</option>`).join("");

tagFilter.addEventListener("change",() => {
  activeTag = tagFilter.value;
  renderTrends();
});

window.addEventListener("resize",() => {
  if (!$('[data-screen="trends"]').hidden) renderWeightChart();
});
for (const button of $$("[data-weight-range]")) button.addEventListener("click",() => {
  weightRange = Number(button.dataset.weightRange);
  renderWeightChart();
});
