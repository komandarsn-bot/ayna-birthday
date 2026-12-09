const pointsClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const tableContainer = document.querySelector("#points-table");
const countLabel = document.querySelector("#points-count");
const pointsHeading = document.querySelector("#points-heading");
const directionControl = document.querySelector("#direction-filter");
const searchControl = document.querySelector("#points-search");
const classControl = document.querySelector("#class-filter");
const shiftControl = document.querySelector("#shift-filter");
const periodStartControl = document.querySelector("#period-start");
const periodEndControl = document.querySelector("#period-end");
const pointsDetail = document.querySelector("#student-points-detail");
const pointsDetailTitle = document.querySelector("#points-detail-title");
const pointsDetailClass = document.querySelector("#points-detail-class");
const pointsDetailTotal = document.querySelector("#points-detail-total");
const pointsDetailEntries = document.querySelector("#points-detail-entries");
let pointRows = [];
let pointEntries = [];
let students = [];
let achievementsById = new Map();
let sourceSignature = "";
let pointsLoading = false;
let classShiftMap = {};
const prizeCategories = new Set(["1 место / абсолютный чемпион", "2 место", "3 место"]);

function normalized(value) {
  return String(value || "").trim().toLocaleLowerCase("ru");
}

function directionKey(value) {
  return normalized(value).replace(/\s+/g, " ");
}

function fillDirectionFilter() {
  const current = directionControl.value;
  const directions = new Map();
  for (const achievement of achievementsById.values()) {
    const label = String(achievement.direction || "").trim().replace(/\s+/g, " ");
    if (label && !directions.has(directionKey(label))) directions.set(directionKey(label), label);
  }
  const options = [...directions].sort((a, b) => a[1].localeCompare(b[1], "ru"));
  directionControl.replaceChildren(new Option("Все направления", ""), ...options.map(([value, label]) => new Option(label, value)));
  directionControl.value = directions.has(current) ? current : "";
}

function classGrade(className) {
  const match = String(className || "").match(/\d+/);
  return match ? Number(match[0]) : null;
}

function matchesShift(className) {
  if (!shiftControl.value) return true;
  return String(classShiftMap[className] || "") === shiftControl.value;
}

function matchesPeriod(entry) {
  const achievement = achievementsById.get(entry.achievement_id);
  if (!periodStartControl.value && !periodEndControl.value) return true;
  if (!achievement) return false;
  const start = achievement.event_date || achievement.event_end_date;
  const end = achievement.event_end_date || achievement.event_date;
  if (!start || !end) return false;
  if (periodStartControl.value && end < periodStartControl.value) return false;
  if (periodEndControl.value && start > periodEndControl.value) return false;
  return true;
}

function rebuildPointRows() {
  const studentsById = new Map(students.map(student => [student.id, student]));
  const totals = new Map();
  pointEntries.forEach(entry => {
    const student = studentsById.get(entry.student_id);
    if (!student || !matchesShift(student.class_name) || !matchesPeriod(entry)) return;
    if (directionControl.value && directionKey(achievementsById.get(entry.achievement_id)?.direction) !== directionControl.value) return;
    if (classControl.value && student.class_name !== classControl.value) return;
    const total = totals.get(student.id) || { total_points: 0, prize_count: 0, best_award_points: 0, entries: [] };
    const points = Number(entry.points) || 0;
    total.total_points += points;
    total.entries.push(entry);
    total.best_award_points = Math.max(total.best_award_points, points);
    if (prizeCategories.has(entry.result_category)) {
      total.prize_count += 1;
    }
    totals.set(student.id, total);
  });

  const ranked = students
    .filter(student => totals.has(student.id) && totals.get(student.id).total_points > 0)
    .map(student => ({ ...student, ...totals.get(student.id) }))
    .sort((a, b) => b.total_points - a.total_points
      || b.prize_count - a.prize_count
      || b.best_award_points - a.best_award_points
      || normalized(a.last_name).localeCompare(normalized(b.last_name), "ru")
      || normalized(a.first_name).localeCompare(normalized(b.first_name), "ru")
      || a.id.localeCompare(b.id, "en"));

  let place = 0;
  pointRows = ranked.map((item, index) => {
    if (item.total_points !== ranked[index - 1]?.total_points) place += 1;
    return { ...item, place };
  });
  renderPoints();
  if (pointsDetail.open) {
    const item = pointRows.find(row => row.id === pointsDetail.dataset.studentId);
    if (item) renderPointsDetail(item);
    else pointsDetail.close();
  }
}

function visibleRows() {
  const search = normalized(searchControl.value);
  return pointRows.filter(item => !search || normalized(`${item.last_name} ${item.first_name} ${item.class_name}`).includes(search));
}

function renderPointsDetail(item) {
  pointsDetailTitle.textContent = `${item.last_name} ${item.first_name}`;
  pointsDetailClass.textContent = item.class_name || "";
  pointsDetailTotal.textContent = item.total_points;

  const entries = item.entries.map(entry => {
    const achievement = achievementsById.get(entry.achievement_id);
    return { entry, achievement, date: achievement?.event_date || achievement?.event_end_date || "" };
  }).sort((a, b) => b.date.localeCompare(a.date) || Number(b.entry.points) - Number(a.entry.points));

  pointsDetailEntries.replaceChildren(...entries.map(({ entry, achievement, date }) => {
    const row = document.createElement("li");
    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = achievement?.event_name || achievement?.direction || "Достижение";
    const details = document.createElement("p");
    const direction = achievement?.direction;
    details.textContent = [
      direction && direction !== title.textContent && direction,
      entry.event_stage,
      entry.result_name || entry.result_category,
      date && date.split("-").reverse().join(".")
    ].filter(Boolean).join(" · ");
    const points = document.createElement("strong");
    points.className = "points-detail-value";
    points.textContent = `+${Number(entry.points) || 0}`;
    content.append(title, details);
    row.append(content, points);
    return row;
  }));
}

function renderPoints() {
  const direction = directionControl.selectedOptions[0];
  pointsHeading.textContent = direction?.value ? "Рейтинг по направлению: " + direction.textContent : "Рейтинг учеников";
  const rows = visibleRows();
  countLabel.textContent = `Учеников с баллами: ${rows.length}`;
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = pointEntries.length ? "По выбранным параметрам учеников нет" : "Начисленных баллов пока нет";
    tableContainer.replaceChildren(empty);
    return;
  }

  const table = document.createElement("table");
  table.innerHTML = `<thead><tr><th class="place">Место</th><th>Ученик</th><th>Класс</th><th class="points">Баллы</th></tr></thead>`;
  const body = document.createElement("tbody");
  rows.forEach(item => {
    const row = document.createElement("tr");
    const place = document.createElement("td");
    place.className = "place";
    place.textContent = item.place;
    const name = document.createElement("td");
    name.className = "student-name";
    const detailButton = document.createElement("button");
    detailButton.type = "button";
    detailButton.className = "points-detail-trigger";
    detailButton.dataset.studentId = item.id;
    detailButton.setAttribute("aria-haspopup", "dialog");
    detailButton.textContent = `${item.last_name} ${item.first_name}`;
    detailButton.addEventListener("click", () => {
      pointsDetail.dataset.studentId = item.id;
      renderPointsDetail(item);
      pointsDetail.showModal();
    });
    name.append(detailButton);
    const classCell = document.createElement("td");
    classCell.textContent = item.class_name || "—";
    const points = document.createElement("td");
    points.className = "points";
    points.textContent = item.total_points;
    row.append(place, name, classCell, points);
    body.append(row);
  });
  table.append(body);
  tableContainer.replaceChildren(table);
}

function fillClassFilter() {
  const current = classControl.value;
  const studentIds = new Set(pointEntries.map(item => item.student_id));
  const classes = Array.from(new Set(students.filter(item => studentIds.has(item.id)).map(item => item.class_name).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "ru", { numeric: true }));
  classControl.replaceChildren(new Option("Все классы", ""), ...classes.map(value => new Option(value, value)));
  classControl.value = classes.includes(current) ? current : "";
}

function fillShiftFilter() {
  const current = shiftControl.value;
  const shifts = Array.from(new Set(Object.values(classShiftMap).map(String).filter(Boolean))).sort((a, b) => Number(a) - Number(b));
  shiftControl.replaceChildren(new Option("Все смены", ""), ...shifts.map(value => new Option(value + " смена", value)));
  shiftControl.value = shifts.includes(current) ? current : "";
}

async function fetchRankingRows(table, columns, orderColumn) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await pointsClient.from(table).select(columns).order(orderColumn)
      .range(offset, offset + pageSize - 1);
    if (error) return { error };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows };
  }
}

async function loadPoints(silent = false) {
  if (pointsLoading) return;
  pointsLoading = true;
  if (!silent) tableContainer.textContent = "Загрузка данных…";
  const { data: sessionData } = await pointsClient.auth.getSession();
  if (!sessionData.session) { pointsLoading = false; location.replace("index.html"); return; }

  const [pointsResult, studentsResult, achievementsResult, settingsResult] = await Promise.all([
    fetchRankingRows("student_achievement_points", "student_id,achievement_id,points,event_stage,result_name,result_category", "achievement_id"),
    fetchRankingRows("students", "id,last_name,first_name,class_name", "id"),
    fetchRankingRows("achievements", "id,event_name,event_date,event_end_date,direction", "id"),
    pointsClient.from("screen_leaderboard_settings").select("class_shift_map").maybeSingle()
  ]);
  const failed = [pointsResult, studentsResult, achievementsResult].find(result => result.error);
  if (failed) {
    if (!silent) {
      tableContainer.textContent = `Ошибка загрузки баллов: ${failed.error.message}`;
      countLabel.textContent = "Не удалось загрузить данные";
    }
    pointsLoading = false;
    return;
  }

  const nextSignature = JSON.stringify([
    pointsResult.data,
    studentsResult.data,
    achievementsResult.data,
    settingsResult.error ? null : settingsResult.data
  ]);
  if (silent && sourceSignature === nextSignature) {
    pointsLoading = false;
    return;
  }
  sourceSignature = nextSignature;
  pointEntries = pointsResult.data || [];
  students = (studentsResult.data || []).map(item => ({ ...item, class_name: AynaClass.normalize(item.class_name) }));
  achievementsById = new Map((achievementsResult.data || []).map(item => [item.id, item]));
  classShiftMap = settingsResult.error ? {} : AynaClass.normalizeShiftMap(settingsResult.data?.class_shift_map);
  fillClassFilter();
  fillShiftFilter();
  fillDirectionFilter();
  rebuildPointRows();
  pointsLoading = false;
}

searchControl.addEventListener("input", renderPoints);
pointsDetail.addEventListener("close", () => {
  const trigger = tableContainer.querySelector(`.points-detail-trigger[data-student-id="${CSS.escape(pointsDetail.dataset.studentId)}"]`);
  (trigger || searchControl).focus();
});
[classControl, shiftControl, directionControl, periodStartControl, periodEndControl].forEach(control => control.addEventListener("change", rebuildPointRows));
document.querySelector("#reset-points").addEventListener("click", () => {
  searchControl.value = "";
  classControl.value = "";
  shiftControl.value = "";
  directionControl.value = "";
  periodStartControl.value = "";
  periodEndControl.value = "";
  rebuildPointRows();
});
document.querySelector("#refresh-points").addEventListener("click", () => loadPoints(false));
window.addEventListener("storage", event => {
  if (event.key === "ayna-achievements-updated") loadPoints(true);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadPoints(true);
});
setInterval(() => {
  if (!document.hidden) loadPoints(true);
}, 30000);
loadPoints(false);
