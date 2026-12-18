let calendarMonth = 0;

function renderCalendarDay(date, offset) {
  const number = date.getUTCDate();
  if (offset > today) return `<div class="calendar-day future"><span class="day-heading"><strong class="day-number">${number}</strong></span></div>`;
  const entries = entriesFor(offset);
  const kcal = Math.round(daily(entries)[0]);
  const target = targetFor(offset);
  const status = !entries.length ? "unlogged" : targetStatus(kcal,target);
  const label = statusLabel[status];
  const summary = entries.length ? num(kcal) + " 千卡，" + label : label;
  const hasWeight = weights.has(offset);
  const tagged = Boolean(dayDetails.get(offset)?.tags.length);
  return `<button type="button" class="calendar-day" data-calendar-day="${offset}" data-day-status="${status}"
    ${hasWeight ? 'data-has-weight' : ''} aria-label="${dateLabel(date)}，${summary}${hasWeight ? '，有体重记录' : ''}${tagged ? '，有标签' : ''}"
    ${offset === today ? 'aria-current="date"' : ""}>
    <span class="day-heading">
      <strong class="day-number">${number}</strong>
      <span class="day-markers" aria-hidden="true">
        ${hasWeight ? '<svg class="calendar-icon"><use href="#calendar-weight"/></svg>' : ""}
        ${tagged ? '<svg class="calendar-icon"><use href="#calendar-tag"/></svg>' : ""}
      </span>
    </span>
    ${entries.length ? `<span class="day-energy">${num(kcal)}</span>` : ""}
    <span class="day-status">${label}</span>
  </button>`;
}

function renderWeek(start,cells) {
  const weightAverage = week => average(offsetsFrom(week,7).map(offset => weights.get(offset)).filter(Number.isFinite));
  const current = weightAverage(start), previous = weightAverage(start - 7);
  const delta = current === null || previous === null ? null : Math.round((current - previous) * 10) / 10;
  const change = delta === null ? "—" : (delta > 0 ? "+" : "") + num(delta,1) + " 公斤";
  return cells.join("") + `<div class="fine week-summary" data-testid="week-summary">
    <span>周均 <b>${averageText(averageCalories(offsetsFrom(start,7)))}</b></span><span>体重较上周 <b>${change}</b></span></div>`;
}

function renderCalendar() {
  const first = new Date(Date.UTC(2026,11 + calendarMonth,1));
  const length = new Date(Date.UTC(2026,12 + calendarMonth,0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;
  const firstOffset = (first - dateFor(today)) / 86400000;
  $("#calendar-month").textContent = first.getUTCFullYear() + "年" + (first.getUTCMonth() + 1) + "月";
  $("#calendar-target").textContent = num(targetFor(today));
  $("#next-month").disabled = calendarMonth === 0;
  const headers = [...weekdays.slice(1),weekdays[0]].map(name => `<span class="fine weekday">周${name}</span>`).join("");
  const month = offsetsFrom(firstOffset,length);
  const logged = loggedDays(month);
  const count = status => logged.filter(offset => targetStatus(Math.round(caloriesFor(offset)),targetFor(offset)) === status).length;
  $('[data-testid="month-summary"]').innerHTML =
    row("日均热量",averageText(averageCalories(month))) + row("达标 / 超标 / 未达标",`${count("on")} / ${count("over")} / ${count("under")} 天`) + row("已记录",`${logged.length} 天`);
  $(".month-summary").querySelectorAll("dt").forEach(label => label.className = "fine");
  const weeks = [];
  for (let start = firstOffset - leading; start < firstOffset + length; start += 7) {
    const cells = offsetsFrom(start,7).map(offset => month.includes(offset) ?
      renderCalendarDay(dateFor(offset),offset) : '<span aria-hidden="true"></span>');
    weeks.push(renderWeek(start,cells));
  }
  $("#calendar-grid").innerHTML = headers + weeks.join("");
}


$("#previous-month").addEventListener("click",() => { calendarMonth--; renderCalendar(); });
$("#next-month").addEventListener("click",() => {
  calendarMonth++;
  renderCalendar();
  if (calendarMonth === 0) $("#previous-month").focus();
});
$("#calendar-grid").addEventListener("click",event => {
  const button = event.target.closest("[data-calendar-day]");
  if (button) selectDay(Number(button.dataset.calendarDay));
});
