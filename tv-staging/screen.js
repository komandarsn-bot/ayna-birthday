const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const tvBirthdayList = document.querySelector("#tv-birthday-list");
const screenDate = document.querySelector("#screen-date");
const screenWeekday = document.querySelector("#screen-weekday");
const screenClock = document.querySelector("#screen-clock");
const screenSchedule = document.querySelector("#screen-schedule");
const schoolLogo = document.querySelector("#school-logo");
const birthdayTitle = document.querySelector("#birthday-title");
const birthdayStage = document.querySelector(".birthday-stage");
const screenKey = new URLSearchParams(window.location.search).get("key");
const previewId = new URLSearchParams(window.location.search).get("preview");
const reviewBar = document.querySelector("#tv-review");
const reviewButton = document.querySelector("#approve-tv-review");
const reviewStatus = document.querySelector("#tv-review-status");
let reviewedPreview = false;
let approvingPreview = false;

if (previewId) {
  reviewBar.hidden = false;
  reviewButton.addEventListener("click", async () => {
    approvingPreview = true;
    reviewButton.disabled = true;
    const { error } = await supabaseClient.rpc("manage_tv_release", { p_action: "review", p_preview_id: previewId });
    reviewedPreview = !error;
    approvingPreview = false;
    reviewButton.disabled = reviewedPreview;
    reviewStatus.textContent = error ? "Просмотр не подтверждён. Откройте актуальный черновик." : "Просмотр подтверждён. Вернитесь в панель Ayna.";
    if (!error) {
      try { localStorage.setItem("ayna-tv-review-updated", String(Date.now())); } catch (_error) {}
    }
  });
}

function normalizePersonName(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ru-RU")
    .replace(/(^|[\s\-‐‑–—'’])(\p{L})/gu, function (_match, separator, letter) {
      return separator + letter.toLocaleUpperCase("ru-RU");
    });
}

let birthdays = [], newsItems = [], leaderboardSlides = [];
let schoolSchedule = null;
let activeKind = null, activeIndex = 0;
let activeNewsSlide = 0;
let slideTimer, transitionTimer, isLoading = false;

function updateScreenDate() {
  const now = new Date();
  screenDate.textContent = now.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  screenDate.dateTime = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const weekday = now.toLocaleDateString("ru-RU", { weekday: "long" });
  screenWeekday.textContent = weekday.charAt(0).toLocaleUpperCase("ru-RU") + weekday.slice(1);
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, "0")).join(":");
  screenClock.textContent = time;
  screenClock.dateTime = time;
  renderCurrentSchedule(now);
}

function scheduleIntervals(value) {
  return String(value || "").split(/\r?\n/).map(function (line) {
    const match = /^([0-2]\d):([0-5]\d)\s*-\s*([0-2]\d):([0-5]\d)$/.exec(line.trim());
    if (!match) return null;
    return { label: match[1] + ":" + match[2] + "-" + match[3] + ":" + match[4], start: Number(match[1]) * 60 + Number(match[2]), end: Number(match[3]) * 60 + Number(match[4]) };
  }).filter(Boolean);
}

function renderCurrentSchedule(now = new Date()) {
  if (!schoolSchedule) { screenSchedule.replaceChildren(); return; }
  const day = String(now.getDay());
  const daySchedule = schoolSchedule.schedules?.[day] || {};
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  let currentState = null;
  for (let shift = 1; shift <= Number(schoolSchedule.shift_count || 1); shift += 1) {
    const intervals = scheduleIntervals(daySchedule[String(shift)]);
    if (!intervals.length) continue;
    const lessonIndex = intervals.findIndex(item => currentMinutes >= item.start && currentMinutes < item.end);
    if (lessonIndex >= 0) {
      currentState = { shift, label: (lessonIndex + 1) + " урок", time: intervals[lessonIndex].label };
      break;
    }
    for (let index = 0; index < intervals.length - 1; index += 1) {
      if (currentMinutes >= intervals[index].end && currentMinutes < intervals[index + 1].start) {
        currentState = {
          shift,
          label: "Перемена после " + (index + 1) + "-го урока",
          time: intervals[index].label.split("-")[1] + "-" + intervals[index + 1].label.split("-")[0]
        };
        break;
      }
    }
    if (currentState) break;
  }
  if (!currentState) { screenSchedule.replaceChildren(); return; }
  const lines = [currentState.shift + " смена", currentState.label, currentState.time].map(function (value) {
    const line = document.createElement("span");
    line.className = "screen-schedule-line";
    line.textContent = value;
    return line;
  });
  screenSchedule.replaceChildren(...lines);
}

function imageUrl(path) {
  return supabaseClient.storage.from("news-images").getPublicUrl(path).data.publicUrl;
}

function renderSchoolLogo() {
  const path = schoolSchedule?.schedules?._tv_logo_path;
  schoolLogo.src = path ? imageUrl(path) : "skillset-logo.png";
}

function showScreenState(title, description) {
  clearTimeout(slideTimer);
  clearTimeout(transitionTimer);
  activeKind = null;
  birthdayStage.classList.remove("is-birthday");
  birthdayStage.classList.remove("is-news", "is-leaderboard");
  birthdayTitle.hidden = true;
  const card = document.createElement("article");
  card.classList.add("tv-person", "state-card");
  const heading = document.createElement("h1");
  heading.textContent = title;
  card.append(heading);
  if (description) {
    const detail = document.createElement("p");
    detail.classList.add("state-description");
    detail.textContent = description;
    card.append(detail);
  }
  tvBirthdayList.replaceChildren(card);
}

function renderBirthday(person) {
  birthdayStage.classList.add("is-birthday");
  birthdayStage.classList.remove("is-news", "is-leaderboard");
  birthdayTitle.hidden = false;
  birthdayTitle.classList.remove("is-appearing");
  void birthdayTitle.offsetWidth;
  birthdayTitle.classList.add("is-appearing");
  const card = document.createElement("article");
  card.classList.add("tv-person");
  const name = document.createElement("h2");
  name.textContent = person.full_name;
  if ((person.full_name || "").length > 28) name.classList.add("long-name");
  card.append(name);
  if (person.person_position) {
    const position = document.createElement("p");
    position.classList.add("person-position");
    position.textContent = person.person_position;
    card.append(position);
  }
  tvBirthdayList.replaceChildren(card);
}

function fillQrContent(content, item) {
  content.replaceChildren();
  content.classList.add("news-qr-content");
  const instruction = document.createElement("p");
  instruction.classList.add("news-qr-instruction");
  instruction.textContent = "Отсканируйте QR-код";
  const qrTarget = document.createElement("div");
  qrTarget.classList.add("news-qr-code");
  const action = document.createElement("p");
  action.classList.add("news-qr-action");
  action.textContent = item.qr_text || "Подробнее и регистрация";
  content.append(instruction, qrTarget, action);
  return qrTarget;
}

function drawQrCode(qrTarget, linkUrl) {
  if (!qrTarget || !window.QRCode) return;
  new QRCode(qrTarget, {
    text: linkUrl,
    width: 250,
    height: 250,
    colorDark: "#30305f",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M
  });
}

function setNewsBodyContent(body, text) {
  body.replaceChildren();
  const paragraphs = String(text || "")
    .split(/\r?\n+/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean);
  (paragraphs.length ? paragraphs : [""]).forEach(function (paragraphText) {
    const paragraph = document.createElement("p");
    const boldPattern = /\*([^*]+)\*/g;
    let previousIndex = 0;
    let match;
    while ((match = boldPattern.exec(paragraphText)) !== null) {
      if (match.index > previousIndex) {
        paragraph.append(document.createTextNode(paragraphText.slice(previousIndex, match.index)));
      }
      const strong = document.createElement("strong");
      strong.textContent = match[1];
      paragraph.append(strong);
      previousIndex = boldPattern.lastIndex;
    }
    if (previousIndex < paragraphText.length) {
      paragraph.append(document.createTextNode(paragraphText.slice(previousIndex)));
    }
    body.append(paragraph);
  });
}

function fillNewsContent(content, item, slide) {
  content.className = "news-info-content";
  content.replaceChildren();

  if (slide.type === "photo") {
    content.classList.add("news-photo-content");
    const media = document.createElement("div");
    media.classList.add("news-photo-media");
    const background = document.createElement("img");
    background.classList.add("news-photo-background");
    background.src = imageUrl(slide.path);
    background.alt = "";
    background.setAttribute("aria-hidden", "true");
    const image = document.createElement("img");
    image.classList.add("news-photo");
    image.src = imageUrl(slide.path);
    image.alt = item.title;
    media.append(background, image);
    content.append(media);
    return { image, background };
  }

  if (slide.type === "text") {
    content.classList.add("news-text-content");
    const body = document.createElement("div");
    body.classList.add("news-body");
    setNewsBodyContent(body, slide.text);
    content.append(body);
    return { body };
  }

  if (slide.type === "announcement") {
    content.classList.add("news-announcement-content");
    const textPane = document.createElement("div");
    textPane.classList.add("news-announcement-text");
    const body = document.createElement("div");
    body.classList.add("news-body");
    setNewsBodyContent(body, slide.text);
    textPane.append(body);

    if (slide.path) {
      const frame = document.createElement("div");
      frame.className = "news-announcement-frame";
      const image = document.createElement("img");
      image.className = "news-announcement-image";
      image.src = imageUrl(slide.path);
      image.alt = item.title;
      content.classList.add("has-photo");
      frame.append(image);
      content.append(frame);
    }
    content.append(textPane);
    let qrTarget;
    if (item.link_url) {
      const qrPane = document.createElement("div");
      qrPane.classList.add("news-announcement-qr");
      qrTarget = fillQrContent(qrPane, item);
      content.classList.add("has-qr");
      content.append(qrPane);
    }
    return { body, qrTarget, textContainer: textPane };
  }

  const qrTarget = fillQrContent(content, item);
  return { qrTarget };
}

function fitNewsText(body, container) {
  if (!body || !container) return;
  const containerStyle = getComputedStyle(container);
  const verticalPadding = parseFloat(containerStyle.paddingTop) + parseFloat(containerStyle.paddingBottom);
  const availableHeight = Math.max(1, container.clientHeight - verticalPadding - 4);
  const isAnnouncement = container.classList.contains("news-announcement-text");
  let minimumSize = isAnnouncement ? 16 : 10;
  const title = tvBirthdayList.querySelector(".news-static-header h2");
  const titleSize = title ? parseFloat(getComputedStyle(title).fontSize) : 54;
  let maximumSize = Math.max(minimumSize, Math.min(isAnnouncement ? 34 : 36, titleSize * 0.72));
  let bestSize = minimumSize;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidateSize = (minimumSize + maximumSize) / 2;
    body.style.fontSize = candidateSize + "px";
    if (body.scrollHeight <= availableHeight) {
      bestSize = candidateSize;
      minimumSize = candidateSize;
    } else {
      maximumSize = candidateSize;
    }
  }
  body.style.fontSize = Math.floor(bestSize) + "px";
}

function refitCurrentNewsText() {
  if (activeKind !== "news") return;
  const currentNews = newsItems[activeIndex];
  const currentSlide = currentNews && currentNews.slides[activeNewsSlide];
  if (!currentSlide || !["text", "announcement"].includes(currentSlide.type)) return;
  requestAnimationFrame(function () {
    fitNewsText(
      tvBirthdayList.querySelector(".news-body"),
      tvBirthdayList.querySelector(".news-announcement-text") ||
        tvBirthdayList.querySelector(".news-info-content")
    );
  });
}

function renderNews(item) {
  birthdayStage.classList.remove("is-birthday");
  birthdayStage.classList.add("is-news");
  birthdayStage.classList.remove("is-leaderboard");
  birthdayTitle.hidden = true;
  const slide = item.slides[activeNewsSlide] || item.slides[0];
  const card = document.createElement("article");
  card.classList.add("news-slide", "news-info-slide", `news-${slide.type}-slide`);

  const title = document.createElement("h2");
  title.textContent = item.title;
  const header = document.createElement("div");
  header.classList.add("news-static-header");
  header.append(title);
  const content = document.createElement("div");
  const renderedContent = fillNewsContent(content, item, slide);
  card.append(header, content);

  const nextSlide = item.slides[activeNewsSlide + 1];
  if (nextSlide?.path) {
    const preloadImage = new Image();
    preloadImage.src = imageUrl(nextSlide.path);
  }

  if (item.slide_count > 1) {
    const counter = document.createElement("span");
    counter.classList.add("news-counter");
    counter.textContent = `${activeNewsSlide + 1} / ${item.slide_count}`;
    card.append(counter);
  }
  tvBirthdayList.replaceChildren(card);

  drawQrCode(renderedContent.qrTarget, item.link_url);
  if (renderedContent.body) fitNewsText(renderedContent.body, renderedContent.textContainer || content);
}

function renderLeaderboard(slide) {
  birthdayStage.classList.remove("is-birthday");
  birthdayStage.classList.add("is-leaderboard");
  birthdayStage.classList.remove("is-news");
  birthdayTitle.hidden = true;
  const card = document.createElement("article");
  card.className = "leaderboard-slide";
  const heading = document.createElement("div");
  heading.className = "leaderboard-heading";
  const headingText = document.createElement("div");
  const title = document.createElement("h1");
  const studentWord = slide.top_count === 1 ? "ученик" : slide.top_count >= 2 && slide.top_count <= 4 ? "ученика" : "учеников";
  const directionRanking = slide.group_label.startsWith("Рейтинг по направлению: ");
  const topLabel = `Топ-${slide.top_count} ${studentWord}`;
  title.textContent = directionRanking ? slide.group_label : topLabel;
  const period = document.createElement("p");
  period.textContent = (directionRanking ? topLabel + " · " : "") + slide.period_label + (slide.page_count > 1 ? ` · ${slide.page_index * 10 + 1}–${slide.page_index * 10 + slide.rows.length}` : "");
  headingText.append(title, period);
  const classes = document.createElement("span");
  classes.textContent = slide.group_label;
  heading.append(headingText);
  if (!directionRanking) heading.append(classes);

  const table = document.createElement("table");
  table.innerHTML = "<thead><tr><th>Место</th><th>Ученик</th><th>Класс</th><th>Наград</th><th>Баллы</th></tr></thead>";
  const body = document.createElement("tbody");
  slide.rows.forEach(function (item) {
    const row = document.createElement("tr");
    if (item.place_number === 1) row.classList.add("rank-gold");
    if (item.place_number === 2) row.classList.add("rank-silver");
    if (item.place_number === 3) row.classList.add("rank-bronze");
    [item.place_number, item.student_name, item.class_name, item.achievements_count, item.total_points].forEach(function (value, index) {
      const cell = document.createElement("td");
      if (index === 0 && item.place_number <= 3) {
        const badge = document.createElement("span");
        badge.className = "rank-badge";
        badge.textContent = value;
        cell.append(badge);
      } else {
        cell.textContent = value;
      }
      row.append(cell);
    });
    body.append(row);
  });
  table.append(body);
  card.append(heading, table);
  tvBirthdayList.replaceChildren(card);
}

function renderCurrentSlide() {
  if (activeKind === "birthday") renderBirthday(birthdays[activeIndex]);
  if (activeKind === "news") renderNews(newsItems[activeIndex]);
  if (activeKind === "leaderboard") renderLeaderboard(leaderboardSlides[activeIndex]);
}

function scheduleNextSlide(imageLoadDeadline = Date.now() + 10000) {
  clearTimeout(slideTimer);
  const currentNews = activeKind === "news" ? newsItems[activeIndex] : null;
  const currentSlide = currentNews ? currentNews.slides[activeNewsSlide] : null;
  let duration = 5000;
  if (currentSlide && currentSlide.type === "text") duration = 15000;
  if (currentSlide && currentSlide.type === "announcement") duration = 15000;
  if (currentSlide?.type === "announcement" && currentSlide.path && currentNews.slide_count > 1) {
    const image = tvBirthdayList.querySelector(".news-announcement-image");
    if (image && !image.complete && Date.now() < imageLoadDeadline) {
      slideTimer = setTimeout(() => scheduleNextSlide(imageLoadDeadline), 100);
      return;
    }
    duration = 3000;
  }
  if (currentSlide && currentSlide.type === "qr") duration = 10000;
  if (activeKind === "leaderboard") duration = 15000;
  slideTimer = setTimeout(transitionToNextSlide, duration);
}

function chooseNextSlide() {
  if (activeKind === "birthday") {
    if (activeIndex + 1 < birthdays.length) activeIndex += 1;
    else if (newsItems.length) { activeKind = "news"; activeIndex = 0; activeNewsSlide = 0; }
    else if (leaderboardSlides.length) { activeKind = "leaderboard"; activeIndex = 0; }
    else activeIndex = 0;
  } else if (activeKind === "news") {
    const currentNews = newsItems[activeIndex];
    if (currentNews && activeNewsSlide + 1 < currentNews.slide_count) {
      activeNewsSlide += 1;
    } else if (activeIndex + 1 < newsItems.length) {
      activeIndex += 1;
      activeNewsSlide = 0;
    } else if (leaderboardSlides.length) {
      activeKind = "leaderboard";
      activeIndex = 0;
      activeNewsSlide = 0;
    } else if (birthdays.length) {
      activeKind = "birthday";
      activeIndex = 0;
      activeNewsSlide = 0;
    } else {
      activeIndex = 0;
      activeNewsSlide = 0;
    }
  } else if (activeKind === "leaderboard") {
    if (activeIndex + 1 < leaderboardSlides.length) activeIndex += 1;
    else if (birthdays.length) { activeKind = "birthday"; activeIndex = 0; }
    else if (newsItems.length) { activeKind = "news"; activeIndex = 0; activeNewsSlide = 0; }
    else activeIndex = 0;
  }
}

function transitionToNextSlide() {
  clearTimeout(transitionTimer);
  const currentCard = tvBirthdayList.firstElementChild;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const currentNews = activeKind === "news" ? newsItems[activeIndex] : null;
  const currentNewsSlide = currentNews ? currentNews.slides[activeNewsSlide] : null;
  const nextNewsSlide = currentNews ? currentNews.slides[activeNewsSlide + 1] : null;
  if (currentNewsSlide?.type === "announcement" && nextNewsSlide?.type === "announcement") {
    const image = currentCard?.querySelector(".news-announcement-image");
    if (image) {
      activeNewsSlide += 1;
      image.src = imageUrl(nextNewsSlide.path);
      const followingSlide = currentNews.slides[activeNewsSlide + 1];
      if (followingSlide?.path) {
        const preloadImage = new Image();
        preloadImage.src = imageUrl(followingSlide.path);
      }
      const counter = currentCard.querySelector(".news-counter");
      if (counter) counter.textContent = `${activeNewsSlide + 1} / ${currentNews.slide_count}`;
      scheduleNextSlide();
      return;
    }
  }
  const changesOnlyPhoto = currentNewsSlide && nextNewsSlide &&
    currentNewsSlide.type === "photo" && nextNewsSlide.type === "photo";

  if (changesOnlyPhoto && currentCard) {
    const currentImage = currentCard.querySelector(".news-photo");
    const currentBackground = currentCard.querySelector(".news-photo-background");
    const currentContent = currentCard.querySelector(".news-info-content");
    const counter = currentCard.querySelector(".news-counter");
    if (currentImage) {
      if (!reduceMotion && currentContent) currentContent.classList.add("is-changing");
      transitionTimer = setTimeout(function () {
        activeNewsSlide += 1;
        currentImage.src = imageUrl(nextNewsSlide.path);
        if (currentBackground) currentBackground.src = imageUrl(nextNewsSlide.path);
        const followingSlide = currentNews.slides[activeNewsSlide + 1];
        if (followingSlide && followingSlide.type === "photo") {
          const preloadImage = new Image();
          preloadImage.src = imageUrl(followingSlide.path);
        }
        if (counter) counter.textContent = `${activeNewsSlide + 1} / ${currentNews.slide_count}`;
        requestAnimationFrame(function () {
          if (currentContent) currentContent.classList.remove("is-changing");
        });
        scheduleNextSlide();
      }, reduceMotion ? 0 : 500);
      return;
    }
  }

  if (currentNewsSlide && nextNewsSlide && currentCard) {
    const currentContent = currentCard.querySelector(".news-info-content");
    const counter = currentCard.querySelector(".news-counter");
    if (currentContent) {
      if (!reduceMotion) currentContent.classList.add("is-changing");
      transitionTimer = setTimeout(function () {
        activeNewsSlide += 1;
        currentCard.classList.remove("news-photo-slide", "news-text-slide", "news-qr-slide");
        currentCard.classList.add(`news-${nextNewsSlide.type}-slide`);
        const renderedContent = fillNewsContent(currentContent, currentNews, nextNewsSlide);
        if (!reduceMotion) currentContent.classList.add("is-changing");
        drawQrCode(renderedContent.qrTarget, currentNews.link_url);
        if (renderedContent.body) fitNewsText(renderedContent.body, currentContent);
        if (counter) counter.textContent = `${activeNewsSlide + 1} / ${currentNews.slide_count}`;
        requestAnimationFrame(function () {
          currentContent.classList.remove("is-changing");
        });
        scheduleNextSlide();
      }, reduceMotion ? 0 : 500);
      return;
    }
  }

  function finish() {
    chooseNextSlide();
    renderCurrentSlide();
    scheduleNextSlide();
  }
  if (!currentCard || reduceMotion) { finish(); return; }
  currentCard.classList.add("is-leaving");
  transitionTimer = setTimeout(finish, 650);
}

function startSequence() {
  clearTimeout(slideTimer);
  clearTimeout(transitionTimer);
  if (birthdays.length) activeKind = "birthday";
  else if (newsItems.length) activeKind = "news";
  else if (leaderboardSlides.length) activeKind = "leaderboard";
  else { showScreenState("Сегодня пока нет новых публикаций"); return; }
  activeIndex = 0;
  activeNewsSlide = 0;
  renderCurrentSlide();
  scheduleNextSlide();
}

function updateLeaderboard(data) {
  const hadLeaderboardSlides = leaderboardSlides.length > 0;
  const groupKeys = Array.from(new Set(data.map(item => String(item.group_key || item.shift_number || "all"))));
  if (groupKeys.every(key => /^\d+$/.test(key))) {
    groupKeys.sort((a, b) => Number(a) - Number(b));
  }
  const normalized = groupKeys.flatMap(function (groupKey) {
    const rows = data.filter(item => String(item.group_key || item.shift_number || "all") === groupKey);
    if (!rows.length) return [];
    const base = {
      group_key: groupKey,
      group_label: rows[0].group_label || (rows[0].shift_number ? rows[0].shift_number + " смена" : "Общий рейтинг"),
      period_label: rows[0].period_label || "",
      top_count: Math.max(1, Math.min(20, Number(rows[0].top_count) || 10))
    };
    const normalizedRows = rows.map(item => ({
        place_number: Number(item.place_number),
        student_name: normalizePersonName(item.student_name),
        class_name: item.class_name,
        achievements_count: Number(item.achievements_count),
        total_points: Number(item.total_points)
      }));
    const pageCount = Math.ceil(normalizedRows.length / 10);
    return Array.from({ length: pageCount }, (_, pageIndex) => ({
      ...base, page_index: pageIndex, page_count: pageCount,
      rows: normalizedRows.slice(pageIndex * 10, (pageIndex + 1) * 10)
    }));
  });
  const changed = JSON.stringify(normalized) !== JSON.stringify(leaderboardSlides);
  leaderboardSlides = normalized;
  if (!activeKind) startSequence();
  else if (activeKind === "leaderboard" && !leaderboardSlides.length) startSequence();
  else if (!hadLeaderboardSlides && leaderboardSlides.length) scheduleNextSlide();
  else if (changed && activeKind === "leaderboard") {
    activeIndex = Math.min(activeIndex, leaderboardSlides.length - 1);
    renderCurrentSlide();
    scheduleNextSlide();
  }
}

function updateBirthdays(data) {
  const normalized = data.map(person => ({
    full_name: normalizePersonName(person.full_name),
    person_position: person.person_position || ""
  })).sort((a, b) => (a.full_name + a.person_position).localeCompare(b.full_name + b.person_position, "ru"));
  const changed = JSON.stringify(normalized) !== JSON.stringify(birthdays);
  const oldPerson = activeKind === "birthday" ? birthdays[activeIndex] : null;
  birthdays = normalized;
  if (!activeKind || (activeKind === "birthday" && !birthdays.length)) startSequence();
  else if (changed && activeKind === "birthday") {
    activeIndex = Math.max(0, birthdays.findIndex(person => oldPerson && person.full_name === oldPerson.full_name && person.person_position === oldPerson.person_position));
    renderCurrentSlide();
    scheduleNextSlide();
  }
}

function isNewsAnnouncement(imagePaths) {
  return !imagePaths.length || /\/announcement-/.test(imagePaths[0]);
}

function updateNews(data) {
  const normalized = data.map(function (item) {
    const imagePaths = Array.isArray(item.news_image_paths) && item.news_image_paths.length
      ? item.news_image_paths.filter(Boolean)
      : (item.news_image_path ? [item.news_image_path] : []);
    const textParts = [String(item.news_body || "").trim()];
    const slides = [];
    if (isNewsAnnouncement(imagePaths)) {
      for (const path of imagePaths.length ? imagePaths : [null]) {
        slides.push({ type: "announcement", path, text: textParts[0] });
      }
    } else {
      imagePaths.forEach(path => slides.push({ type: "photo", path }));
      textParts.filter(Boolean).forEach(text => slides.push({ type: "text", text }));
      if (item.news_link_url) slides.push({ type: "qr" });
    }
    if (!slides.length) slides.push({ type: "text", text: "" });
    return {
      id: item.news_id,
      title: item.news_title,
      body: item.news_body,
      image_paths: imagePaths,
      text_parts: textParts,
      slides: slides,
      slide_count: slides.length,
      link_url: item.news_link_url || "",
      qr_text: item.news_qr_text || "",
      created_at: item.news_created_at
    };
  });
  const changed = JSON.stringify(normalized) !== JSON.stringify(newsItems);
  const currentId = activeKind === "news" && newsItems[activeIndex] ? newsItems[activeIndex].id : null;
  newsItems = normalized;
  if (!activeKind || (activeKind === "news" && !newsItems.length)) startSequence();
  else if (changed && activeKind === "news") {
    clearTimeout(transitionTimer);
    activeIndex = Math.max(0, newsItems.findIndex(item => item.id === currentId));
    activeNewsSlide = Math.min(activeNewsSlide, newsItems[activeIndex].slide_count - 1);
    renderCurrentSlide();
    scheduleNextSlide();
  }
}

async function loadContent() {
  updateScreenDate();
  if (!screenKey && !previewId) { showScreenState("Откройте ссылку для телевизора", "В этой ссылке отсутствует код экрана."); return; }
  if (isLoading) return;
  isLoading = true;
  try {
    const { data, error } = previewId
      ? await supabaseClient.rpc("get_tv_release_preview", { p_preview_id: previewId })
      : await supabaseClient.rpc("get_tv_release_published", { p_access_token: screenKey });
    if (error || !data) {
      if (previewId) {
        reviewButton.disabled = true;
        showScreenState("Предпросмотр недоступен", "Войдите в Ayna и откройте актуальный черновик.");
      } else if (!activeKind) {
        showScreenState("Восстанавливаем связь", "Повторим попытку через несколько секунд.");
      }
      return;
    }
    if (previewId && !reviewedPreview && !approvingPreview) reviewButton.disabled = false;
    const results = ["birthdays", "news", "leaderboard", "settings", "schedule"].map(key => ({ data: data[key] }));
    const [birthdayResult, newsResult, leaderboardResult, settingsResult, scheduleResult] = results;
    const rawSettings = !settingsResult.error && Array.isArray(settingsResult.data)
      ? settingsResult.data[0]
      : null;
    if (!rawSettings) {
      updateBirthdays([]);
      updateNews([]);
      updateLeaderboard([]);
      showScreenState("Настройки ТВ временно недоступны", "Повторим загрузку через несколько секунд.");
      return;
    }
    const displaySettings = {
      birthdays: rawSettings?.show_birthdays !== false,
      announcements: rawSettings?.show_announcements !== false,
      events: rawSettings?.show_events !== false,
      leaderboard: rawSettings?.show_leaderboard !== false
    };
    if (!displaySettings.birthdays) updateBirthdays([]);
    else if (!birthdayResult.error) updateBirthdays(birthdayResult.data || []);
    if (!displaySettings.announcements && !displaySettings.events) updateNews([]);
    else if (!newsResult.error) {
      const visibleNews = (newsResult.data || []).filter(function (item) {
        const paths = Array.isArray(item.news_image_paths) ? item.news_image_paths.filter(Boolean) : [];
        const isAnnouncement = isNewsAnnouncement(paths.length ? paths : [item.news_image_path].filter(Boolean));
        return isAnnouncement ? displaySettings.announcements : displaySettings.events;
      });
      updateNews(visibleNews);
    }
    if (!displaySettings.leaderboard) updateLeaderboard([]);
    else if (!leaderboardResult.error) updateLeaderboard(leaderboardResult.data || []);
    if (!scheduleResult.error) {
      schoolSchedule = Array.isArray(scheduleResult.data) ? (scheduleResult.data[0] || null) : scheduleResult.data;
      renderSchoolLogo();
      renderCurrentSchedule();
    }
    if (birthdayResult.error && newsResult.error && leaderboardResult.error && !activeKind) showScreenState("Восстанавливаем связь", "Повторим попытку через несколько секунд.");
  } finally {
    isLoading = false;
  }
}

loadContent();
setInterval(updateScreenDate, 1000);
setInterval(loadContent, 5000);
window.addEventListener("online", loadContent);
window.addEventListener("focus", loadContent);
window.addEventListener("resize", refitCurrentNewsText);
document.addEventListener("visibilitychange", function () { if (!document.hidden) loadContent(); });
