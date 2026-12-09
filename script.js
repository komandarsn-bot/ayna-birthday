const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
// Login alias only: Supabase still verifies the existing account's password.
const ADMIN_EMAIL = "rus11999944@gmail.com";
const loginButton = document.querySelector("#login-button");
const authMessage = document.querySelector("#auth-message");

function normalizePersonName(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ru-RU")
    .replace(/(^|[\s\-‐‑–—'’])(\p{L})/gu, function (_match, separator, letter) {
      return separator + letter.toLocaleUpperCase("ru-RU");
    });
}

const authSection =
  document.querySelector("#auth-section");

const appContent =
  document.querySelector("#app-content");

const adminTabs = Array.from(document.querySelectorAll('.admin-tabs [role="tab"]'));

function selectAdminTab(selectedTab) {
  const achievementsPanel = document.querySelector("#achievements-panel");
  if (achievementsPanel && !achievementsPanel.hidden) saveAchievementFormDraft();
  adminTabs.forEach(function (tab) {
    const selected = tab === selectedTab;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  });
  if (selectedTab.getAttribute("aria-controls") === "achievements-panel") {
    restoreAchievementFormDraft();
  }
}

adminTabs.forEach(function (tab, index) {
  tab.addEventListener("click", function () { selectAdminTab(tab); });
  tab.addEventListener("keydown", function (event) {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % adminTabs.length;
    if (event.key === "ArrowLeft") nextIndex = (index + adminTabs.length - 1) % adminTabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = adminTabs.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    selectAdminTab(adminTabs[nextIndex]);
    adminTabs[nextIndex].focus();
  });
});

const currentUserEmail =
  document.querySelector("#current-user-email");

const logoutButton =
  document.querySelector("#logout-button");

const createScreenButton =
  document.querySelector("#create-screen-button");
const openScreenButton =
  document.querySelector("#open-screen-button");
const tvLogoFile = document.querySelector("#tv-logo-file");
const selectTvLogoButton = document.querySelector("#select-tv-logo");
const resetTvLogoButton = document.querySelector("#reset-tv-logo");
const tvLogoPreviewImage = document.querySelector("#tv-logo-preview-image");
const tvLogoMessage = document.querySelector("#tv-logo-message");

const tvBirthdaysEnabled = document.querySelector("#tv-birthdays-enabled");
const tvAnnouncementsEnabled = document.querySelector("#tv-announcements-enabled");
const tvEventsEnabled = document.querySelector("#tv-events-enabled");
const tvLeaderboardEnabled = document.querySelector("#tv-leaderboard-enabled");
const tvAutoSaveStatuses = ["#tv-publications-save-status", "#tv-birthdays-save-status", "#tv-ranking-save-status"]
  .map(selector => document.querySelector(selector));
const tvLeaderboardPeriod = document.querySelector("#tv-leaderboard-period");
const tvLeaderboardTopCount = document.querySelector("#tv-leaderboard-top-count");
const tvLeaderboardGroupMode = document.querySelector("#tv-leaderboard-group-mode");
const leaderboardScopeTitle = document.querySelector("#leaderboard-scope-title");
const leaderboardScopePanel = document.querySelector("#leaderboard-scope-panel");
const leaderboardScopeOptions = document.querySelector("#leaderboard-scope-options");
const classShiftList = document.querySelector("#class-shift-list");
const classShiftSummary = document.querySelector("#class-shift-summary");
const leaderboardSaveStatus = document.querySelector("#leaderboard-save-status");
const classShiftSaveStatus = document.querySelector("#class-shift-save-status");
const saveTvContentSettingsButton = document.querySelector("#save-tv-content-settings");
const saveTvLeaderboardSettingsButton = document.querySelector("#save-tv-leaderboard-settings");
const saveClassShiftsButton = document.querySelector("#save-class-shifts");
const saveQuarterSettingsButton = document.querySelector("#save-quarter-settings");
const schoolShiftCount = document.querySelector("#school-shift-count");
const scheduleWeekday = document.querySelector("#schedule-weekday");
const shiftScheduleEditors = document.querySelector("#shift-schedule-editors");
const saveSchoolScheduleButton = document.querySelector("#save-school-schedule");
const editSchoolScheduleButton = document.querySelector("#edit-school-schedule");
const achievementFieldsSettings = document.querySelector("#achievement-fields-settings");
const saveAchievementFieldsButton = document.querySelector("#save-achievement-fields");
const achievementFieldsMessage = document.querySelector("#achievement-fields-message");
const achievementFieldNames = ["subject", "order", "cost", "level", "stage", "type", "academic", "result", "points", "format", "supervisor", "organizers", "country", "city", "dates", "link"];
let achievementFieldSettings = Object.fromEntries(achievementFieldNames.map(name => [name, true]));
let scheduleDraft = {};
let renderedScheduleDay = "1";
let schoolScheduleEditing = false;
let leaderboardClasses = [];
let leaderboardClassShifts = {};
let leaderboardSavedClassShifts = {};
let leaderboardSelectedGroups = [];
let leaderboardDirections = [];
let leaderboardDirectionRequest = 0;
let leaderboardSettingsLoaded = false;

function defaultSchoolSchedule() {
  const monday = {
    "1": "08:00-08:40\n08:45-09:25\n09:30-10:10\n10:25-11:05\n11:10-11:50\n11:55-12:35\n12:40-13:20\n13:25-13:50",
    "2": "13:55-14:25\n14:30-15:10\n15:15-15:55\n16:00-16:40\n16:55-17:35\n17:40-18:20\n18:25-19:05"
  };
  const regular = {
    "1": "08:00-08:40\n08:45-09:25\n09:30-10:10\n10:30-11:10\n11:30-12:10\n12:15-12:55\n13:00-13:40",
    "2": "14:00-14:40\n14:45-15:25\n15:30-16:10\n16:30-17:10\n17:30-18:10\n18:15-18:55"
  };
  return { "1": monday, "2": { ...regular }, "3": { ...regular }, "4": { ...regular }, "5": { ...regular } };
}

function tvLogoPublicUrl(path) {
  if (!path) return "skillset-logo.png";
  return supabaseClient.storage.from("news-images").getPublicUrl(path).data.publicUrl;
}

function renderTvLogoSetting() {
  const logoPath = scheduleDraft && typeof scheduleDraft._tv_logo_path === "string" ? scheduleDraft._tv_logo_path : "";
  tvLogoPreviewImage.src = tvLogoPublicUrl(logoPath);
  resetTvLogoButton.hidden = !logoPath;
}

function isAchievementFieldEnabled(name) {
  return ["stage", "result", "dates"].includes(name);
}

function applyAchievementFieldSettings() {
  achievementFieldNames.forEach(function (name) {
    const enabled = isAchievementFieldEnabled(name);
    const checkbox = achievementFieldsSettings.querySelector('[data-field="' + name + '"]');
    const formField = achievementForm.querySelector('[data-achievement-field="' + name + '"]');
    if (checkbox) checkbox.checked = enabled;
    if (formField) formField.hidden = !enabled;
  });
  const dividerGroups = {
    competition: ["level", "stage", "type", "academic", "result", "points", "format"],
    people: ["supervisor", "organizers"],
    location: ["country", "city", "dates"],
    link: ["link"]
  };
  Object.entries(dividerGroups).forEach(function ([name, fields]) {
    const divider = achievementForm.querySelector('[data-achievement-divider="' + name + '"]');
    if (divider) divider.hidden = !fields.some(isAchievementFieldEnabled);
  });
}
const saveScoringSettingsButton = document.querySelector("#save-scoring-settings");
const scoringInputs = Array.from(document.querySelectorAll(".scoring-table input[data-stage]"));
const quarterDateControls = [1, 2, 3, 4].map(number => ({
  start: document.querySelector(`#quarter-${number}-start`),
  end: document.querySelector(`#quarter-${number}-end`)
}));

function defaultQuarterDates() {
  const today = new Date();
  const firstYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  return [
    [`${firstYear}-09-01`, `${firstYear}-10-31`],
    [`${firstYear}-11-01`, `${firstYear}-12-31`],
    [`${firstYear + 1}-01-01`, `${firstYear + 1}-03-31`],
    [`${firstYear + 1}-04-01`, `${firstYear + 1}-05-31`]
  ];
}

function fillDefaultQuarterDates() {
  defaultQuarterDates().forEach((dates, index) => {
    if (!quarterDateControls[index].start.value) quarterDateControls[index].start.value = dates[0];
    if (!quarterDateControls[index].end.value) quarterDateControls[index].end.value = dates[1];
  });
}

const newsTitle = document.querySelector("#news-title");
const newsType = document.querySelector("#news-type");
const newsBody = document.querySelector("#news-body");
const newsImage = document.querySelector("#news-image");
const newsPhotoCount = document.querySelector("#news-photo-count");
const newsPhotoActions = document.querySelector("#news-photo-actions");
const clearNewsPhotosButton = document.querySelector("#clear-news-photos");
const replaceNewsPhotos = document.querySelector("#replace-news-photos");
const replaceNewsPhotosField = document.querySelector("#replace-news-photos-field");
const newsLink = document.querySelector("#news-link");
const newsQrText = document.querySelector("#news-qr-text");
const newsActiveDays = document.querySelector("#news-active-days");
const cancelNewsEditButton = document.querySelector("#cancel-news-edit-button");
const addNewsButton = document.querySelector("#add-news-button");
const loadNewsButton = document.querySelector("#load-news-button");
const newsMessage = document.querySelector("#news-message");
const newsList = document.querySelector("#news-list");
const achievementForm = document.querySelector("#achievement-form");
const saveAchievementButton = document.querySelector("#save-achievement-button");
const achievementMessage = document.querySelector("#achievement-message");
const loadAchievementsButton = document.querySelector("#load-achievements-button");
const finishAchievementsButton = document.querySelector("#finish-achievements-button");
const achievementExportMessage = document.querySelector("#achievement-export-message");
const achievementExportPanel = document.querySelector("#achievement-export-panel");
const achievementExportSummary = document.querySelector("#achievement-export-summary");
const copyLastAchievementButton = document.querySelector("#copy-last-achievement-button");
const cancelAchievementEditButton = document.querySelector("#cancel-achievement-edit-button");
const achievementsList = document.querySelector("#achievements-list");
const achievementTableSearch = document.querySelector("#achievement-table-search");
const achievementColumnFilters = document.querySelector("#achievement-column-filters");
const resetAchievementFilters = document.querySelector("#reset-achievement-filters");
const studentsExcelFile = document.querySelector("#students-excel-file");
const uploadStudentsButton = document.querySelector("#upload-students-button");
const studentsUploadMessage = document.querySelector("#students-upload-message");
const studentForm = document.querySelector("#student-form");
const studentMessage = document.querySelector("#student-message");
const studentRosterSearch = document.querySelector("#student-roster-search");
const editStudentDialog = document.querySelector("#edit-student-dialog");
const editStudentForm = document.querySelector("#edit-student-form");
const editStudentMessage = document.querySelector("#edit-student-message");
const editStudentFields = editStudentForm.querySelector("fieldset");
const saveStudentEdit = document.querySelector("#save-student-edit");
const cancelStudentEdit = document.querySelector("#cancel-student-edit");
const loadStudentsButton = document.querySelector("#load-students-button");
const deleteAllStudentsButton = document.querySelector("#delete-all-students-button");
const studentsList = document.querySelector("#students-list");
const teachersExcelFile = document.querySelector("#teachers-excel-file");
const uploadTeachersButton = document.querySelector("#upload-teachers-button");
const teachersUploadMessage = document.querySelector("#teachers-upload-message");
const teacherForm = document.querySelector("#teacher-form");
const teacherMessage = document.querySelector("#teacher-message");
const loadTeachersButton = document.querySelector("#load-teachers-button");
const deleteAllTeachersButton = document.querySelector("#delete-all-teachers-button");
const teachersList = document.querySelector("#teachers-list");
const achievementLastName = document.querySelector("#achievement-last-name");
const achievementFirstName = document.querySelector("#achievement-first-name");
const achievementClass = document.querySelector("#achievement-class");
const achievementLastNames = document.querySelector("#achievement-last-names");
const achievementFirstNames = document.querySelector("#achievement-first-names");
const achievementSupervisor = document.querySelector("#achievement-supervisor");
const achievementSupervisors = document.querySelector("#achievement-supervisors");
const achievementEventName = document.querySelector("#achievement-event-name");
const achievementEventNames = document.querySelector("#achievement-event-names");
const achievementOrder = document.querySelector("#achievement-order");
const achievementOrdersMenu = document.querySelector("#achievement-orders");
const eventsExcelFile = document.querySelector("#events-excel-file");
const uploadEventsButton = document.querySelector("#upload-events-button");
const eventManagerMessage = document.querySelector("#event-manager-message");
const achievementSubject = document.querySelector("#achievement-subject");
const achievementSubjectNames = document.querySelector("#achievement-subject-names");
const achievementLevel = document.querySelector("#achievement-level");
const achievementStage = document.querySelector("#achievement-stage");
const achievementType = document.querySelector("#achievement-type");
const achievementTypesMenu = document.querySelector("#achievement-types");
const achievementResult = document.querySelector("#achievement-result");
const achievementResultsMenu = document.querySelector("#achievement-results");
const achievementPoints = document.querySelector("#achievement-points");
const editAchievementPointsButton = document.querySelector("#edit-achievement-points");
const achievementCountry = document.querySelector("#achievement-country");
const achievementCountriesMenu = document.querySelector("#achievement-countries");
const achievementCity = document.querySelector("#achievement-city");
const achievementCitiesMenu = document.querySelector("#achievement-cities");
const achievementOrganizers = document.querySelector("#achievement-organizers");
const achievementOrganizersMenu = document.querySelector("#achievement-organizers-list");
const achievementDateInput = document.querySelector("#achievement-date");
const achievementEndDateInput = document.querySelector("#achievement-end-date");
const achievementDirection = document.querySelector("#achievement-direction");

let achievementStudents = [];
let studentRoster = [];
let studentRosterLoadVersion = 0;
let editingStudent = null;
let selectedAchievementStudent = null;
let achievementTeachers = [];
let originalAchievementSupervisors = [];
let achievementEvents = [];
let selectedAchievementEvent = null;
let achievementOrders = [];
let selectedAchievementOrder = null;
let achievementSubjects = [];
let selectedAchievementSubject = null;
let achievementTypes = [];
let selectedAchievementType = null;
let achievementResults = [];
let selectedAchievementResult = null;
let achievementPointsManuallyEdited = false;
let achievementFormDraft = null;
let editingAchievementId = null;
const achievementCountryReference = {
  input: achievementCountry,
  menu: achievementCountriesMenu,
  table: "achievement_countries",
  label: "Страна",
  items: [],
  selected: null
};
const achievementCityReference = {
  input: achievementCity,
  menu: achievementCitiesMenu,
  table: "achievement_cities",
  label: "Город",
  items: [],
  selected: null
};
const achievementOrganizerReference = {
  input: achievementOrganizers,
  menu: achievementOrganizersMenu,
  table: "achievement_organizers",
  label: "Организатор",
  items: [],
  selected: null
};

function saveAchievementFormDraft() {
  if (!achievementForm) return;
  achievementFormDraft = {};
  achievementForm.querySelectorAll("input:not([type='file']), select, textarea").forEach(function (field) {
    if (field.id) achievementFormDraft[field.id] = field.value;
  });
}

function restoreAchievementFormDraft() {
  if (!achievementForm || !achievementFormDraft) return;
  Object.entries(achievementFormDraft).forEach(function ([id, value]) {
    const field = document.getElementById(id);
    if (field) field.value = value;
  });
  syncAchievementStageOptions();
  chooseAchievementStudent();
  chooseAchievementEvent();
  chooseAchievementOrder();
  chooseAchievementSubject();
  chooseAchievementType();
  chooseAchievementResult();
  chooseLocationReference(achievementCountryReference);
  chooseLocationReference(achievementCityReference);
  chooseLocationReference(achievementOrganizerReference);
}

achievementForm.addEventListener("input", saveAchievementFormDraft);
achievementForm.addEventListener("change", saveAchievementFormDraft);

const defaultAchievementSubjectNames = [
  "Әліппе",
  "Ана тілі",
  "Әдебиеттік оқу",
  "Казахский язык",
  "Казахская литература",
  "Казахский язык и литература",
  "Русский язык",
  "Русская литература",
  "Русский язык и литература",
  "Английский язык",
  "Иностранный язык",
  "Математика",
  "Алгебра",
  "Геометрия",
  "Естествознание",
  "Физика",
  "Химия",
  "Биология",
  "География",
  "Познание мира",
  "История Казахстана",
  "Всемирная история",
  "Основы права",
  "Цифровая грамотность и искусственный интеллект",
  "Информатика и искусственный интеллект",
  "Художественный труд",
  "Музыка",
  "Физическая культура",
  "Начальная военная и технологическая подготовка"
];

const defaultAchievementTypeNames = [
  "Олимпиада",
  "Конкурс",
  "Турнир",
  "Ярмарка",
  "Благотворительное мероприятие",
  "Хакатон",
  "Вручение"
];

const defaultAchievementResultNames = [
  "1 место",
  "2 место",
  "3 место",
  "Почётная грамота",
  "Абсолютный чемпион",
  "Сертификат",
  "Благодарственное письмо"
];

const achievementScopeOrder = [
  "Школьный",
  "Районный",
  "Городской",
  "Республиканский",
  "Международный"
];

function syncAchievementStageOptions() {
  achievementStage.disabled = false;
}

function achievementResultCategory(value) {
  const normalized = String(value || "").trim().toLocaleLowerCase("ru-RU");
  if (normalized === "1 место" || normalized === "абсолютный чемпион") return "1 место / абсолютный чемпион";
  if (normalized === "2 место") return "2 место";
  if (normalized === "3 место") return "3 место";
  if (normalized === "сертификат") return "сертификат";
  return normalized ? "номинация / грамота" : "";
}

function updateAutomaticAchievementPoints() {
  if (achievementPointsManuallyEdited) return;
  const stage = achievementStage.value.trim().toLocaleLowerCase("ru-RU");
  const category = achievementResultCategory(achievementResult.value) ||
    (stage ? "1 место / абсолютный чемпион" : "");
  const ruleInput = scoringInputs.find(input => input.dataset.stage === stage && input.dataset.category === category);
  achievementPoints.value = ruleInput ? ruleInput.value : "";
}

achievementLevel.addEventListener("change", function () {
  syncAchievementStageOptions();
  achievementPointsManuallyEdited = false;
  updateAutomaticAchievementPoints();
});
achievementStage.addEventListener("change", function () {
  achievementPointsManuallyEdited = false;
  updateAutomaticAchievementPoints();
});
achievementPoints.addEventListener("input", function () {
  achievementPointsManuallyEdited = true;
});
editAchievementPointsButton.addEventListener("click", function () {
  achievementPoints.readOnly = !achievementPoints.readOnly;
  editAchievementPointsButton.textContent = achievementPoints.readOnly ? "Редактировать" : "Готово";
  if (!achievementPoints.readOnly) {
    achievementPoints.focus();
    achievementPoints.select();
  }
});
syncAchievementStageOptions();

let editingNewsId = null;
let editingNewsImagePaths = [];
let selectedNewsPhotos = [];
const NEWS_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const NEWS_PHOTO_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

function updateNewsPhotoSelection() {
  const savedCount = editingNewsImagePaths.length;
  const selectedCount = selectedNewsPhotos.length;
  newsPhotoCount.hidden = !savedCount && !selectedCount;
  newsPhotoCount.textContent = `Сохранено: ${savedCount} · Выбрано: ${selectedCount} · Максимум: 8`;
  newsPhotoActions.hidden = newsPhotoCount.hidden;
  clearNewsPhotosButton.hidden = !selectedCount;
  replaceNewsPhotosField.hidden = !savedCount;
}

newsImage.addEventListener("change", () => {
  for (const file of newsImage.files) {
    const alreadySelected = selectedNewsPhotos.some(photo =>
      photo.name === file.name && photo.size === file.size && photo.lastModified === file.lastModified
    );
    if (!alreadySelected) selectedNewsPhotos.push(file);
  }
  newsImage.value = "";
  updateNewsPhotoSelection();
});

clearNewsPhotosButton.addEventListener("click", () => {
  selectedNewsPhotos = [];
  updateNewsPhotoSelection();
});

function getNewsImageUrl(imagePath) {
  return supabaseClient.storage
    .from("news-images")
    .getPublicUrl(imagePath).data.publicUrl;
}

function getNewsImagePaths(item) {
  if (Array.isArray(item.image_paths) && item.image_paths.length) {
    return item.image_paths.filter(Boolean);
  }
  return item.image_path ? [item.image_path] : [];
}

async function prepareNewsPhoto(file) {
  if (file.size <= NEWS_PHOTO_MAX_BYTES) return file;

  const size = file.size.toLocaleString("ru-RU");
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    try {
      for (const maxDimension of [2560, 1600]) {
        const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const photo = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
        if (photo?.size > 0 && photo.size <= NEWS_PHOTO_MAX_BYTES && NEWS_PHOTO_EXTENSIONS[photo.type]) {
          return photo;
        }
      }
    } finally {
      bitmap.close();
    }
  } catch {
    // The message below also covers files the browser cannot decode.
  }
  throw new Error(`Не удалось уменьшить фото «${file.name}» (${size} байт) до 8 МБ.`);
}

function resetNewsForm() {
  editingNewsId = null;
  editingNewsImagePaths = [];
  selectedNewsPhotos = [];
  replaceNewsPhotos.checked = false;
  updateNewsPhotoSelection();
  newsType.value = "story";
  newsTitle.value = "";
  newsBody.value = "";
  newsImage.value = "";
  newsLink.value = "";
  newsQrText.value = "";
  newsActiveDays.value = "7";
  addNewsButton.textContent = "Опубликовать";
  cancelNewsEditButton.hidden = true;
}

cancelNewsEditButton.addEventListener("click", function () {
  resetNewsForm();
  newsMessage.textContent = "Редактирование отменено";
});

function updateAuthView(session) {
  const isLoggedIn = Boolean(session);

  authSection.hidden = isLoggedIn;
  appContent.hidden = !isLoggedIn;
  void googleRanking.loadSource(session?.user.id);

  if (isLoggedIn) {
    currentUserEmail.textContent =
      session.user.email === ADMIN_EMAIL ? "admin" : "Вы вошли в аккаунт";
    loadNewsButton.click();
    loadAchievementsButton.click();
    loadStudentsButton.click();
    loadTeachersButton.click();
    loadAchievementEvents();
    loadAchievementOrders();
    loadAchievementSubjects();
    loadAchievementTypes();
    loadAchievementResults();
    loadLocationReference(achievementCountryReference);
    loadLocationReference(achievementCityReference);
    loadLocationReference(achievementOrganizerReference);
    loadScoringSettings();
    loadSchoolSchedule().then(loadTvLeaderboardSettings);
  } else {
    currentUserEmail.textContent = "";
  }
}

loginButton.addEventListener("click", async function () {
  const login = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (login === "" || password === "") {
    authMessage.textContent = "Введите логин и пароль";
    return;
  }

  if (login !== "admin") {
    authMessage.textContent = "Неверный логин или пароль";
    return;
  }

  authMessage.textContent = "Выполняется вход...";

  const { data, error } =
    await supabaseClient.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: password
    });

  if (error) {
    authMessage.textContent = "Ошибка: " + error.message;
    return;
  }

  authMessage.textContent =
    "Вы вошли как admin";
    updateAuthView(data.session);
});

logoutButton.addEventListener(
  "click",
  async function () {
    const { error } =
      await supabaseClient.auth.signOut();

    if (error) {
      alert(
        "Ошибка выхода: " +
        error.message
      );
      return;
    }

    emailInput.value = "";
    passwordInput.value = "";
    authMessage.textContent = "";

    updateAuthView(null);
  }
);


function formatDateForDatabase(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

async function getScreenLink() {
    const { data: sessionData } =
      await supabaseClient.auth.getSession();

    if (!sessionData.session) {
      alert("Сначала войдите в аккаунт");
      return null;
    }

    const userId = sessionData.session.user.id;

    let { data: existingScreen, error: selectError } =
      await supabaseClient
        .from("screens")
        .select("access_token")
        .eq("user_id", userId)
        .maybeSingle();

    if (selectError) {
      alert(
        "Ошибка получения экрана: " +
        selectError.message
      );
      return null;
    }

    if (!existingScreen) {
      const { data: newScreen, error: insertError } =
        await supabaseClient
          .from("screens")
          .insert({
            user_id: userId
          })
          .select("access_token")
          .single();

      if (insertError) {
        alert(
          "Ошибка создания экрана: " +
          insertError.message
        );
        return null;
      }

      existingScreen = newScreen;
    }

   const screenPageUrl =
  new URL("screen.html", window.location.href);

screenPageUrl.searchParams.set(
  "key",
  existingScreen.access_token
);

const link = screenPageUrl.toString();

    return link;
}

createScreenButton.addEventListener(
  "click",
  async function () {
    const link = await getScreenLink();
    if (!link) return;

    try {
      await navigator.clipboard.writeText(link);
      createScreenButton.textContent = "Скопировано";
      window.setTimeout(function () {
        createScreenButton.textContent = "Копировать ссылку";
      }, 2200);
    } catch (error) {
      createScreenButton.textContent = "Не удалось скопировать";
      window.setTimeout(function () {
        createScreenButton.textContent = "Копировать ссылку";
      }, 2200);
    }
  }
);

openScreenButton.addEventListener("click", async function () {
  const screenTab = window.open("about:blank", "_blank");
  const link = await getScreenLink();
  if (!link) {
    if (screenTab) screenTab.close();
    return;
  }
  if (screenTab) {
    screenTab.location.replace(link);
  } else {
    window.open(link, "_blank", "noopener");
  }
});

function sortPeopleByUpcomingBirthday(people, today = new Date()) {
  const todayOrder = (today.getMonth() + 1) * 100 + today.getDate();

  function birthdayOrder(person) {
    // Год рождения не влияет на порядок ежегодных дней рождения.
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(person.birth_date || "");
    if (!parts) return Infinity;
    const month = Number(parts[2]);
    const day = Number(parts[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return Infinity;
    const order = month * 100 + day;
    return order < todayOrder ? order + 10000 : order;
  }

  return [...people].sort((a, b) =>
    birthdayOrder(a) - birthdayOrder(b) ||
    ((a.last_name || "") + (a.first_name || "") + (a.full_name || ""))
      .localeCompare((b.last_name || "") + (b.first_name || "") + (b.full_name || ""), "ru")
  );
}

async function loadTvLeaderboardSettings() {
  const [settingsResult, classesResult] = await Promise.all([
    supabaseClient.from("screen_leaderboard_settings").select("*").maybeSingle(),
    fetchStudentRows("class_name")
  ]);
  const { data, error } = settingsResult;
  if (error || classesResult.error) {
    const failure = error || classesResult.error;
    leaderboardSaveStatus.textContent = "Не удалось загрузить настройки рейтинга";
    saveTvLeaderboardSettingsButton.disabled = true;
    saveClassShiftsButton.disabled = true;
    console.warn("Не удалось загрузить настройки рейтинга:", failure.message);
    return;
  }
  leaderboardSettingsLoaded = true;
  saveTvLeaderboardSettingsButton.disabled = false;
  saveClassShiftsButton.disabled = false;
  if (data) {
    tvLeaderboardEnabled.checked = data.is_enabled;
    tvBirthdaysEnabled.checked = data.show_birthdays !== false;
    tvAnnouncementsEnabled.checked = data.show_announcements !== false;
    tvEventsEnabled.checked = data.show_events !== false;
    tvLeaderboardPeriod.value = data.period_type;
    tvLeaderboardTopCount.value = data.top_count ?? 10;
    tvLeaderboardGroupMode.value = data.group_mode || "all";
    leaderboardClassShifts = AynaClass.normalizeShiftMap(data.class_shift_map);
    leaderboardSavedClassShifts = { ...leaderboardClassShifts };
    leaderboardSelectedGroups = Array.isArray(data.selected_groups)
      ? data.selected_groups.map(value => tvLeaderboardGroupMode.value === "class" ? AynaClass.normalize(value) : String(value))
      : [];
    quarterDateControls.forEach((controls, index) => {
      controls.start.value = data[`quarter_${index + 1}_start`] || "";
      controls.end.value = data[`quarter_${index + 1}_end`] || "";
    });
  }
  leaderboardClasses = Array.from(new Set((classesResult.data || []).map(item => AynaClass.normalize(item.class_name)).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "ru", { numeric: true }));
  renderLeaderboardClassShifts();
  renderLeaderboardScopeOptions();
  if (tvLeaderboardGroupMode.value === "direction") void loadLeaderboardDirections();
  fillDefaultQuarterDates();
}

async function fetchStudentRows(columns) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await retryFutureJwtError(() => supabaseClient.from("students")
      .select(columns).order("id").range(offset, offset + pageSize - 1));
    if (error) return { data: null, error };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows, error: null };
  }
}

async function retryFutureJwtError(request) {
  const delays = [1500, 3000, 6000];
  for (let attempt = 0; ; attempt++) {
    const result = await request();
    if (!result.error || !/JWT issued at future/i.test(result.error.message || "") || attempt >= delays.length) {
      return result;
    }
    await new Promise(resolve => setTimeout(resolve, delays[attempt]));
  }
}

function syncLeaderboardClasses(students) {
  if (!leaderboardSettingsLoaded) return;
  const currentClasses = Array.from(new Set(students.map(student => AynaClass.normalize(student.class_name)).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "ru", { numeric: true }));
  if (JSON.stringify(currentClasses) === JSON.stringify(leaderboardClasses)) return;

  classShiftList.querySelectorAll("select[data-class-name]").forEach(select => {
    if (select.value) leaderboardClassShifts[select.dataset.className] = select.value;
    else delete leaderboardClassShifts[select.dataset.className];
  });
  const active = new Set(currentClasses);
  for (const className of Object.keys(leaderboardClassShifts)) {
    if (!active.has(className)) delete leaderboardClassShifts[className];
  }

  const optionsBeforeRefresh = Array.from(leaderboardScopeOptions.querySelectorAll('input[type="checkbox"]'));
  const previousChecked = optionsBeforeRefresh.filter(input => input.checked).map(input => input.value);
  if (tvLeaderboardGroupMode.value !== "all" && optionsBeforeRefresh.length) {
    leaderboardSelectedGroups = previousChecked.length === optionsBeforeRefresh.length
      ? []
      : (previousChecked.length ? previousChecked : null);
  }
  leaderboardClasses = currentClasses;
  if (tvLeaderboardGroupMode.value === "class" || tvLeaderboardGroupMode.value === "grade") {
    const valid = new Set(leaderboardScopeValues().map(item => item.value));
    if (leaderboardSelectedGroups?.length) {
      leaderboardSelectedGroups = leaderboardSelectedGroups.filter(value => valid.has(value));
      if (!leaderboardSelectedGroups.length) leaderboardSelectedGroups = null;
    }
  }
  renderLeaderboardClassShifts();
  renderLeaderboardScopeOptions();
  leaderboardSaveStatus.textContent = "Список классов изменился · сохраните настройки рейтинга";
  classShiftSaveStatus.textContent = "Список классов изменился · сохраните настройки рейтинга";
}

function classGrade(className) {
  const match = String(className || "").match(/^\s*(\d+)/);
  return match ? match[1] : "";
}

function renderLeaderboardClassShifts() {
  const shiftCount = Number(schoolShiftCount.value || 2);
  const groups = new Map();
  leaderboardClasses.forEach(function (className) {
    const grade = classGrade(className) || "Другие";
    if (!groups.has(grade)) groups.set(grade, []);
    groups.get(grade).push(className);
  });
  const assigned = leaderboardClasses.filter(className => Number(leaderboardClassShifts[className]) >= 1 && Number(leaderboardClassShifts[className]) <= shiftCount).length;
  classShiftSummary.textContent = assigned + " из " + leaderboardClasses.length + " назначены · нужно для рейтинга по сменам";
  classShiftList.replaceChildren(...Array.from(groups, function ([grade, classNames]) {
    const section = document.createElement("section");
    section.className = "class-shift-group";
    const heading = document.createElement("h4");
    heading.textContent = grade === "Другие" ? grade : grade + " параллель";
    const rows = document.createElement("div");
    rows.className = "class-shift-group-rows";
    rows.append(...classNames.map(function (className) {
      const row = document.createElement("label");
      row.className = "class-shift-row";
      const name = document.createElement("span");
      name.textContent = className;
      const select = document.createElement("select");
      select.dataset.className = className;
      select.append(new Option("Не назначена", ""));
      for (let shift = 1; shift <= shiftCount; shift += 1) select.append(new Option(shift + " смена", String(shift)));
      select.value = String(leaderboardClassShifts[className] || "");
      row.append(name, select);
      return row;
    }));
    section.append(heading, rows);
    return section;
  }));
  if (!leaderboardClasses.length) classShiftList.textContent = "Сначала добавьте учеников в состав школы";
}

function leaderboardScopeValues() {
  const mode = tvLeaderboardGroupMode.value;
  if (mode === "shift") return Array.from({ length: Number(schoolShiftCount.value || 2) }, (_, index) => ({ value: String(index + 1), label: (index + 1) + " смена" }));
  if (mode === "grade") return Array.from(new Set(leaderboardClasses.map(classGrade).filter(Boolean))).sort((a, b) => Number(a) - Number(b)).map(value => ({ value, label: value + " классы" }));
  if (mode === "class") return leaderboardClasses.map(value => ({ value, label: value }));
  if (mode === "direction") return leaderboardDirections;
  return [];
}

function renderLeaderboardScopeOptions() {
  const mode = tvLeaderboardGroupMode.value;
  const labels = { shift: "Смены на ТВ", grade: "Параллели на ТВ", class: "Классы на ТВ", direction: "Направления на ТВ" };
  leaderboardScopeTitle.textContent = labels[mode] || "Общий рейтинг школы";
  leaderboardScopePanel.hidden = mode === "all";
  leaderboardScopeOptions.replaceChildren(...leaderboardScopeValues().map(function (item) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = item.value;
    checkbox.checked = leaderboardSelectedGroups !== null && (!leaderboardSelectedGroups.length || leaderboardSelectedGroups.includes(item.value));
    label.append(checkbox, document.createTextNode(item.label));
    return label;
  }));
  if (mode === "direction" && !leaderboardDirections.length) {
    leaderboardScopeOptions.textContent = "Направления появятся после добавления достижений";
  }
}

async function loadLeaderboardDirections() {
  const request = ++leaderboardDirectionRequest;
  const directions = new Map();
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseClient.from("achievements").select("direction")
      .not("direction", "is", null).order("id").range(offset, offset + pageSize - 1);
    if (request !== leaderboardDirectionRequest || tvLeaderboardGroupMode.value !== "direction") return;
    if (error) {
      leaderboardScopeOptions.textContent = "Не удалось загрузить направления рейтинга";
      return;
    }
    for (const row of data) {
      const label = row.direction.trim().replace(/\s+/g, " ");
      if (label) directions.set(label.toLocaleLowerCase("ru"), label);
    }
    if (data.length < pageSize) break;
  }
  leaderboardDirections = [...directions].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "ru"));
  renderLeaderboardScopeOptions();
}

tvLeaderboardGroupMode.addEventListener("change", function () {
  leaderboardSelectedGroups = [];
  renderLeaderboardScopeOptions();
  leaderboardSaveStatus.textContent = "Есть несохранённые изменения";
  if (tvLeaderboardGroupMode.value === "direction") void loadLeaderboardDirections();
});
schoolShiftCount.addEventListener("change", function () {
  leaderboardClassShifts = Object.fromEntries(Array.from(classShiftList.querySelectorAll("select[data-class-name]"), select => [select.dataset.className, select.value]).filter(([, value]) => value));
  renderLeaderboardClassShifts();
  if (tvLeaderboardGroupMode.value === "shift") renderLeaderboardScopeOptions();
});
classShiftList.addEventListener("change", function (event) {
  if (!event.target.matches("select[data-class-name]")) return;
  leaderboardClassShifts[event.target.dataset.className] = event.target.value;
  const assigned = leaderboardClasses.filter(className => leaderboardClassShifts[className]).length;
  classShiftSummary.textContent = assigned + " из " + leaderboardClasses.length + " назначены · нужно для рейтинга по сменам";
  classShiftSaveStatus.textContent = "Есть несохранённые изменения";
});
leaderboardScopeOptions.addEventListener("change", function () {
  if (tvLeaderboardGroupMode.value === "direction") {
    const checked = Array.from(leaderboardScopeOptions.querySelectorAll('input[type="checkbox"]:checked'), input => input.value);
    leaderboardSelectedGroups = checked.length ? checked : null;
  }
  leaderboardSaveStatus.textContent = "Есть несохранённые изменения";
});
tvLeaderboardPeriod.addEventListener("change", function () {
  leaderboardSaveStatus.textContent = "Есть несохранённые изменения";
});
tvLeaderboardTopCount.addEventListener("input", function () {
  leaderboardSaveStatus.textContent = "Есть несохранённые изменения";
});

let tvContentAutoSaveQueued = false;
let tvContentChangeVersion = 0;
async function saveTvSettings(event) {
  const activeButton = event.currentTarget;
  const isRanking = activeButton === saveTvLeaderboardSettingsButton;
  const isClassShifts = activeButton === saveClassShiftsButton;
  const isQuarter = activeButton === saveQuarterSettingsButton;
  const isContent = !isRanking && !isClassShifts && !isQuarter;
  if (activeButton.disabled) {
    if (isContent) tvContentAutoSaveQueued = true;
    return;
  }
  const contentSaveVersion = tvContentChangeVersion;
  const originalButtonText = activeButton.textContent;
  activeButton.disabled = true;
  activeButton.textContent = "Сохраняем...";
  try {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    if (!sessionData.session) throw new Error("Сначала войдите в аккаунт");
    const userId = sessionData.session.user.id;
    const settings = { updated_at: new Date().toISOString() };
    if (isRanking || isClassShifts) {
      if (!leaderboardSettingsLoaded) throw new Error("Настройки рейтинга ещё не загрузились. Обновите страницу.");
    }
    if (isRanking) {
      const topCount = Number(tvLeaderboardTopCount.value);
      if (!Number.isInteger(topCount) || topCount < 1 || topCount > 20) throw new Error("Укажите число учеников от 1 до 20");
      const selectedGroups = Array.from(leaderboardScopeOptions.querySelectorAll('input[type="checkbox"]:checked')).map(input => input.value);
      if (tvLeaderboardGroupMode.value !== "all" && !selectedGroups.length) throw new Error("Выберите хотя бы одну группу для рейтинга");
      if (tvLeaderboardGroupMode.value === "shift" && !leaderboardClasses.some(className => leaderboardSavedClassShifts[className])) {
        throw new Error("Сначала назначьте смены классам");
      }
      Object.assign(settings, {
        period_type: tvLeaderboardPeriod.value,
        top_count: topCount,
        group_mode: tvLeaderboardGroupMode.value,
        selected_groups: selectedGroups
      });
    } else if (isClassShifts) {
      const classShiftMap = {};
      classShiftList.querySelectorAll("select[data-class-name]").forEach(function (select) {
        if (select.value) classShiftMap[select.dataset.className] = Number(select.value);
      });
      settings.class_shift_map = classShiftMap;
    } else if (isQuarter) {
      const invalidQuarter = quarterDateControls.find(controls => !controls.start.value || !controls.end.value || controls.end.value < controls.start.value);
      if (invalidQuarter) throw new Error("Проверьте даты начала и окончания четвертей");
      quarterDateControls.forEach((controls, index) => {
        settings[`quarter_${index + 1}_start`] = controls.start.value;
        settings[`quarter_${index + 1}_end`] = controls.end.value;
      });
    } else {
      Object.assign(settings, {
        is_enabled: tvLeaderboardEnabled.checked,
        show_birthdays: tvBirthdaysEnabled.checked,
        show_announcements: tvAnnouncementsEnabled.checked,
        show_events: tvEventsEnabled.checked
      });
    }
    const { error: initError } = await AynaUI.withTimeout(supabaseClient
      .from("screen_leaderboard_settings")
      .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true }), 20000);
    if (initError) throw initError;
    const { data: saved, error } = await AynaUI.withTimeout(supabaseClient
      .from("screen_leaderboard_settings")
      .update(settings)
      .eq("user_id", userId)
      .select("period_type,top_count,group_mode,selected_groups,class_shift_map,is_enabled,show_birthdays,show_announcements,show_events")
      .single(), 20000);
    if (error && /top_count/i.test(error.message || "")) {
      throw new Error("Сначала выполните supabase-leaderboard-top-count-update.sql в Supabase");
    }
    if (error && /group_mode|selected_groups|class_shift_map/i.test(error.message || "")) {
      throw new Error("Обновление базы для группировки рейтинга ещё не применено");
    }
    if (error) throw error;
    const sameShiftMap = isClassShifts && Object.keys({ ...saved.class_shift_map, ...settings.class_shift_map }).every(
      className => Number(saved.class_shift_map?.[className] || 0) === Number(settings.class_shift_map?.[className] || 0)
    );
    if (isRanking && (saved.group_mode !== settings.group_mode || saved.period_type !== settings.period_type || saved.top_count !== settings.top_count ||
      [...(saved.selected_groups || [])].map(String).sort().join("|") !== [...settings.selected_groups].map(String).sort().join("|"))) {
      throw new Error("Не удалось подтвердить сохранение настроек рейтинга");
    }
    if (isClassShifts && !sameShiftMap) throw new Error("Не удалось подтвердить сохранение классов и смен");
    if (isContent && ["is_enabled", "show_birthdays", "show_announcements", "show_events"].some(key => saved[key] !== settings[key])) {
      throw new Error("Не удалось подтвердить сохранение показа на ТВ");
    }
    if (isRanking) {
      leaderboardSelectedGroups = saved.selected_groups || [];
      leaderboardSaveStatus.textContent = "Сохранено в черновике ТВ";
    }
    if (isClassShifts) {
      leaderboardClassShifts = saved.class_shift_map || {};
      leaderboardSavedClassShifts = { ...leaderboardClassShifts };
      renderLeaderboardClassShifts();
      classShiftSaveStatus.textContent = "Сохранено в черновике ТВ";
    }
    activeButton.textContent = "Сохранено";
    if (isContent && contentSaveVersion === tvContentChangeVersion) tvAutoSaveStatuses.forEach(status => {
      if (status.dataset.saveState === "pending") {
        status.dataset.saveState = "saved";
        status.textContent = "Сохранено";
      }
    });
    if (isQuarter) AynaUI.notify("Настройки учебных периодов сохранены", "success");
  } catch (error) {
    activeButton.textContent = "Ошибка";
    if (isRanking) leaderboardSaveStatus.textContent = "Не сохранено";
    if (isClassShifts) classShiftSaveStatus.textContent = "Не сохранено";
    if (isContent && contentSaveVersion === tvContentChangeVersion) tvAutoSaveStatuses.forEach(status => {
      if (status.dataset.saveState === "pending") {
        status.dataset.saveState = "error";
        status.textContent = "Не сохранено";
      }
    });
    alert("Ошибка сохранения: " + (error.message || "не удалось сохранить настройки"));
  } finally {
    activeButton.disabled = false;
    if (isContent && tvContentAutoSaveQueued) {
      tvContentAutoSaveQueued = false;
      void saveTvSettings({ currentTarget: saveTvContentSettingsButton });
    }
    window.setTimeout(function () {
      activeButton.textContent = originalButtonText;
    }, 1800);
  }
}

saveTvContentSettingsButton.addEventListener("click", saveTvSettings);
[tvBirthdaysEnabled, tvAnnouncementsEnabled, tvEventsEnabled, tvLeaderboardEnabled].forEach(function (checkbox) {
  checkbox.addEventListener("change", function () {
    tvContentChangeVersion += 1;
    const status = checkbox.closest(".settings-inline-visibility")?.querySelector(".tv-auto-save-status");
    if (status) {
      status.dataset.saveState = "pending";
      status.textContent = "Сохраняется...";
    }
    if (saveTvContentSettingsButton.disabled) tvContentAutoSaveQueued = true;
    else void saveTvSettings({ currentTarget: saveTvContentSettingsButton });
  });
});
saveTvLeaderboardSettingsButton.addEventListener("click", saveTvSettings);
saveClassShiftsButton.addEventListener("click", saveTvSettings);
saveQuarterSettingsButton.addEventListener("click", saveTvSettings);

function organizeSettingsSections() {
  const panel = document.querySelector("#settings-panel");
  if (!panel || panel.dataset.organized === "true") return;
  panel.dataset.organized = "true";
  const navigation = document.createElement("nav");
  navigation.className = "settings-navigation";
  navigation.setAttribute("aria-label", "Разделы настроек");
  const pages = document.createElement("div");
  pages.className = "settings-pages";
  const groups = [
    ["Общие", [".screen-access-row", ".tv-logo-manager", ".school-schedule-manager", ".school-base-manager"]],
    ["Рейтинг", [".achievement-upload-card:not(#achievement-export-panel)", ".scoring-manager", "#achievement-export-panel", ".tv-ranking-visibility-manager", ".tv-ranking-manager", ".tv-class-shifts-manager", ".tv-quarter-manager"]],
    ["Публикации", [".tv-publications-manager"]],
    ["Дни рождения", [".tv-birthdays-manager"]]
  ];
  function showCategory(selectedCategory) {
    pages.querySelectorAll(".settings-category").forEach(function (category) {
      category.hidden = category !== selectedCategory;
    });
    navigation.querySelectorAll("button").forEach(function (button) {
      const active = button.getAttribute("aria-controls") === selectedCategory.id;
      button.setAttribute("aria-current", active ? "page" : "false");
    });
  }
  groups.forEach(function ([title, selectors], index) {
    const category = document.createElement("section");
    category.className = "settings-category";
    category.id = "settings-category-" + index;
    category.hidden = index !== 0;
    const heading = document.createElement("h2");
    heading.className = "settings-category-heading";
    heading.textContent = title;
    const body = document.createElement("div");
    body.className = "settings-category-body";
    category.append(heading, body);
    pages.append(category);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.setAttribute("aria-controls", category.id);
    button.setAttribute("aria-current", index === 0 ? "page" : "false");
    button.addEventListener("click", function () { showCategory(category); });
    navigation.append(button);
    selectors.forEach(function (selector) {
      const section = panel.querySelector(selector);
      if (!section) return;
      let mountedSection = section;
      if (section.tagName === "DETAILS") {
        const summary = section.querySelector(":scope > summary");
        const staticCard = document.createElement("section");
        staticCard.className = section.className;
        const subsectionHeading = document.createElement("h3");
        subsectionHeading.className = "settings-section-heading";
        subsectionHeading.textContent = summary?.querySelector("strong")?.textContent?.trim() || title;
        staticCard.append(subsectionHeading);
        Array.from(section.children).filter(child => child !== summary).forEach(child => staticCard.append(child));
        body.append(staticCard);
        section.remove();
        mountedSection = staticCard;
      } else {
        body.append(section);
      }
      mountedSection.querySelectorAll("details:not([data-preserve-disclosure])").forEach(function (details) {
        const summary = details.querySelector(":scope > summary");
        if (!summary) return;
        const staticSubsection = document.createElement("section");
        staticSubsection.className = details.className;
        if (details.id) staticSubsection.id = details.id;
        const subsectionHeading = document.createElement("h3");
        subsectionHeading.className = "settings-section-heading";
        subsectionHeading.textContent = summary.querySelector("strong")?.textContent?.trim() || title;
        staticSubsection.append(subsectionHeading);
        Array.from(details.children).filter(child => child !== summary).forEach(child => staticSubsection.append(child));
        details.replaceWith(staticSubsection);
      });
    });
  });
  panel.append(navigation, pages);
}

organizeSettingsSections();

function storeVisibleScheduleDay() {
  const day = renderedScheduleDay;
  scheduleDraft[day] = {};
  shiftScheduleEditors.querySelectorAll("textarea[data-shift]").forEach(function (textarea) {
    scheduleDraft[day][textarea.dataset.shift] = textarea.value.trim();
  });
}

function renderScheduleEditors() {
  renderedScheduleDay = scheduleWeekday.value;
  const daySchedule = scheduleDraft[renderedScheduleDay] || {};
  const shiftCount = Number(schoolShiftCount.value);
  const maxLineCount = Math.max(5, ...Array.from({ length: shiftCount }, function (_, index) {
    const value = daySchedule[String(index + 1)] || "";
    return value ? value.split(/\r?\n/).length : 0;
  }));
  const editorHeight = Math.max(118, maxLineCount * 21 + 20);
  const cards = [];
  for (let shift = 1; shift <= shiftCount; shift += 1) {
    const card = document.createElement("div");
    card.className = "shift-schedule-card";
    const title = document.createElement("strong");
    title.textContent = shift + " смена";
    const textarea = document.createElement("textarea");
    textarea.dataset.shift = String(shift);
    textarea.value = daySchedule[String(shift)] || "";
    textarea.placeholder = "08:00-08:40\n08:50-09:30\n09:40-10:20";
    textarea.readOnly = !schoolScheduleEditing;
    textarea.style.height = editorHeight + "px";
    textarea.addEventListener("input", function () {
      textarea.style.height = "auto";
      textarea.style.height = textarea.scrollHeight + "px";
    });
    textarea.setAttribute("aria-label", "Расписание " + shift + " смены");
    card.append(title, textarea);
    cards.push(card);
  }
  shiftScheduleEditors.replaceChildren(...cards);
}

scheduleWeekday.addEventListener("change", function () {
  storeVisibleScheduleDay();
  renderScheduleEditors();
});
schoolShiftCount.addEventListener("change", function () {
  storeVisibleScheduleDay();
  renderScheduleEditors();
});

function setSchoolScheduleEditing(isEditing) {
  schoolScheduleEditing = isEditing;
  schoolShiftCount.disabled = !isEditing;
  shiftScheduleEditors.querySelectorAll("textarea").forEach(textarea => { textarea.readOnly = !isEditing; });
  editSchoolScheduleButton.hidden = isEditing;
  saveSchoolScheduleButton.hidden = !isEditing;
}

editSchoolScheduleButton.addEventListener("click", function () {
  setSchoolScheduleEditing(true);
  const firstEditor = shiftScheduleEditors.querySelector("textarea");
  if (firstEditor) firstEditor.focus();
});

async function loadSchoolSchedule() {
  const { data, error } = await supabaseClient.from("school_schedule_settings").select("shift_count,schedules").maybeSingle();
  if (data && data.schedules && Object.keys(data.schedules).length) {
    schoolShiftCount.value = String(data.shift_count || 1);
    scheduleDraft = data.schedules && typeof data.schedules === "object" ? data.schedules : {};
  } else if (!error) {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    scheduleDraft = defaultSchoolSchedule();
    schoolShiftCount.value = "2";
    if (sessionData.session) {
      const { error: seedError } = await supabaseClient.from("school_schedule_settings").upsert({
        user_id: sessionData.session.user.id,
        shift_count: 2,
        schedules: scheduleDraft,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (seedError) console.warn("Не удалось сохранить расписание по умолчанию:", seedError.message);
    }
  }
  const savedAchievementFields = scheduleDraft && typeof scheduleDraft._achievement_fields === "object" ? scheduleDraft._achievement_fields : {};
  achievementFieldSettings = Object.fromEntries(achievementFieldNames.map(name => [name, savedAchievementFields[name] !== false]));
  applyAchievementFieldSettings();
  renderScheduleEditors();
  renderTvLogoSetting();
  setSchoolScheduleEditing(false);
}

achievementFieldsSettings.addEventListener("change", function (event) {
  const field = event.target.dataset.field;
  if (!field) return;
  achievementFieldSettings[field] = event.target.checked;
  applyAchievementFieldSettings();
  achievementFieldsMessage.textContent = "Сохраните изменения";
});

saveAchievementFieldsButton.addEventListener("click", async function () {
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) return;
  const originalText = saveAchievementFieldsButton.textContent;
  saveAchievementFieldsButton.disabled = true;
  saveAchievementFieldsButton.textContent = "Сохраняем...";
  try {
    const { data: stored, error: loadError } = await supabaseClient.from("school_schedule_settings").select("shift_count,schedules").maybeSingle();
    if (loadError) throw loadError;
    const nextSchedules = stored?.schedules && typeof stored.schedules === "object" ? { ...stored.schedules } : { ...scheduleDraft };
    nextSchedules._achievement_fields = { ...achievementFieldSettings };
    const { error: saveError } = await supabaseClient.from("school_schedule_settings").upsert({
      user_id: sessionData.session.user.id,
      shift_count: Number(stored?.shift_count || schoolShiftCount.value || 2),
      schedules: nextSchedules,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (saveError) throw saveError;
    scheduleDraft = nextSchedules;
    achievementFieldsMessage.textContent = "Настройки полей сохранены";
    saveAchievementFieldsButton.textContent = "Сохранено";
  } catch (error) {
    achievementFieldsMessage.textContent = "Ошибка: " + error.message;
    saveAchievementFieldsButton.textContent = originalText;
  } finally {
    saveAchievementFieldsButton.disabled = false;
    window.setTimeout(function () { saveAchievementFieldsButton.textContent = originalText; }, 1600);
  }
});

selectTvLogoButton.addEventListener("click", function () {
  tvLogoFile.click();
});

tvLogoFile.addEventListener("change", async function () {
  const file = tvLogoFile.files && tvLogoFile.files[0];
  if (!file) return;
  if (file.type !== "image/png" && !/\.png$/i.test(file.name)) {
    tvLogoMessage.textContent = "Выберите изображение в формате PNG";
    tvLogoFile.value = "";
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    tvLogoMessage.textContent = "Размер PNG не должен превышать 8 МБ";
    tvLogoFile.value = "";
    return;
  }
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) return;
  const userId = sessionData.session.user.id;
  const newPath = userId + "/tv-logo-" + Date.now() + ".png";
  const oldPath = typeof scheduleDraft._tv_logo_path === "string" ? scheduleDraft._tv_logo_path : "";
  selectTvLogoButton.disabled = true;
  tvLogoMessage.textContent = "Загружаем логотип...";
  try {
    const { error: uploadError } = await supabaseClient.storage.from("news-images").upload(newPath, file, { contentType: "image/png", upsert: false });
    if (uploadError) throw uploadError;
    const { data: stored, error: loadError } = await supabaseClient.from("school_schedule_settings").select("shift_count,schedules").maybeSingle();
    if (loadError) throw loadError;
    const nextSchedules = stored?.schedules && typeof stored.schedules === "object" ? { ...stored.schedules } : { ...scheduleDraft };
    nextSchedules._tv_logo_path = newPath;
    const { error: saveError } = await supabaseClient.from("school_schedule_settings").upsert({
      user_id: userId,
      shift_count: Number(stored?.shift_count || schoolShiftCount.value || 2),
      schedules: nextSchedules,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (saveError) {
      await supabaseClient.storage.from("news-images").remove([newPath]);
      throw saveError;
    }
    scheduleDraft = nextSchedules;
    renderTvLogoSetting();
    tvLogoMessage.textContent = "Логотип загружен";
    if (oldPath && oldPath !== newPath) await supabaseClient.storage.from("news-images").remove([oldPath]);
  } catch (error) {
    tvLogoMessage.textContent = "Ошибка загрузки: " + error.message;
  } finally {
    selectTvLogoButton.disabled = false;
    tvLogoFile.value = "";
  }
});

resetTvLogoButton.addEventListener("click", async function () {
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) return;
  const oldPath = typeof scheduleDraft._tv_logo_path === "string" ? scheduleDraft._tv_logo_path : "";
  resetTvLogoButton.disabled = true;
  tvLogoMessage.textContent = "Восстанавливаем стандартный логотип...";
  try {
    const { data: stored, error: loadError } = await supabaseClient.from("school_schedule_settings").select("shift_count,schedules").maybeSingle();
    if (loadError) throw loadError;
    const nextSchedules = stored?.schedules && typeof stored.schedules === "object" ? { ...stored.schedules } : { ...scheduleDraft };
    delete nextSchedules._tv_logo_path;
    const { error: saveError } = await supabaseClient.from("school_schedule_settings").upsert({
      user_id: sessionData.session.user.id,
      shift_count: Number(stored?.shift_count || schoolShiftCount.value || 2),
      schedules: nextSchedules,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (saveError) throw saveError;
    scheduleDraft = nextSchedules;
    renderTvLogoSetting();
    tvLogoMessage.textContent = "Стандартный логотип восстановлен";
    if (oldPath) await supabaseClient.storage.from("news-images").remove([oldPath]);
  } catch (error) {
    tvLogoMessage.textContent = "Ошибка: " + error.message;
  } finally {
    resetTvLogoButton.disabled = false;
  }
});

saveSchoolScheduleButton.addEventListener("click", async function () {
  storeVisibleScheduleDay();
  const linePattern = /^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/;
  for (const [day, daySchedule] of Object.entries(scheduleDraft)) {
    if (!/^\d$/.test(day)) continue;
    for (const value of Object.values(daySchedule || {})) {
      const invalid = String(value || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean).find(line => !linePattern.test(line));
      if (invalid) {
        alert("Проверьте интервал «" + invalid + "». Используйте формат 08:00-08:40");
        return;
      }
    }
  }
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) return;
  const originalText = saveSchoolScheduleButton.textContent;
  saveSchoolScheduleButton.disabled = true;
  saveSchoolScheduleButton.textContent = "Сохраняем...";
  let error;
  try {
    ({ error } = await AynaUI.withTimeout(supabaseClient.from("school_schedule_settings").upsert({
      user_id: sessionData.session.user.id,
      shift_count: Number(schoolShiftCount.value),
      schedules: scheduleDraft,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" }), 20000));
  } catch (requestError) {
    error = requestError;
  } finally {
    saveSchoolScheduleButton.disabled = false;
  }
  if (error) {
    saveSchoolScheduleButton.textContent = originalText;
    alert("Ошибка сохранения расписания: " + error.message);
    return;
  }
  saveSchoolScheduleButton.textContent = "Сохранено";
  AynaUI.notify("Расписание сохранено", "success");
  window.setTimeout(() => {
    saveSchoolScheduleButton.textContent = originalText;
    setSchoolScheduleEditing(false);
  }, 1000);
});

renderScheduleEditors();
setSchoolScheduleEditing(false);

async function loadScoringSettings() {
  const { data, error } = await supabaseClient
    .from("achievement_scoring_rules")
    .select("event_stage,result_category,points");
  if (error) {
    console.warn("Не удалось загрузить настройки баллов:", error.message);
    return;
  }
  const values = new Map((data || []).map(rule => [rule.event_stage + "|" + rule.result_category, rule.points]));
  scoringInputs.forEach(input => {
    const value = values.get(input.dataset.stage + "|" + input.dataset.category);
    if (value !== undefined) input.value = value;
  });
  updateAutomaticAchievementPoints();
}

saveScoringSettingsButton.addEventListener("click", async function () {
  const invalidInput = scoringInputs.find(input => input.value === "" || !Number.isInteger(Number(input.value)) || Number(input.value) < 0 || Number(input.value) > 1000);
  if (invalidInput) {
    invalidInput.focus();
    alert("Введите целое количество баллов от 0 до 1000");
    return;
  }
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) return;
  const originalText = saveScoringSettingsButton.textContent;
  saveScoringSettingsButton.disabled = true;
  saveScoringSettingsButton.textContent = "Сохраняем...";
  try {
    const rules = scoringInputs.map(input => ({
      user_id: sessionData.session.user.id,
      event_stage: input.dataset.stage,
      result_category: input.dataset.category,
      points: Number(input.value),
      updated_at: new Date().toISOString()
    }));
    const { error: saveError } = await AynaUI.withTimeout(supabaseClient
      .from("achievement_scoring_rules")
      .upsert(rules, { onConflict: "user_id,event_stage,result_category" }), 20000);
    if (saveError) throw saveError;
    const { error: recalculateError } = await AynaUI.withTimeout(supabaseClient.rpc("recalculate_my_achievement_points"), 20000);
    if (recalculateError) throw recalculateError;
    saveScoringSettingsButton.textContent = "Сохранено";
    AynaUI.notify("Настройки баллов сохранены", "success");
  } catch (error) {
    saveScoringSettingsButton.textContent = "Ошибка";
    alert("Ошибка сохранения баллов: " + (error.message || "не удалось сохранить настройки"));
  } finally {
    saveScoringSettingsButton.disabled = false;
    window.setTimeout(function () {
      saveScoringSettingsButton.textContent = originalText;
    }, 1800);
  }
});

loadNewsButton.addEventListener("click", async function () {
  newsList.textContent = "Загрузка...";
  const { data: news, error } = await supabaseClient
    .from("news")
    .select("id, title, body, image_path, image_paths, link_url, qr_text, expires_at, is_published, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    newsList.textContent = "Ошибка: " + error.message;
    return;
  }

  newsList.replaceChildren();
  if (news.length === 0) {
    newsList.textContent = "Публикаций пока нет";
    return;
  }

  news.forEach(function (item) {
    const row = document.createElement("article");
    row.classList.add("news-row");
    row.classList.toggle("is-inactive", !item.is_published);

    const imagePaths = getNewsImagePaths(item);
    let preview;
    if (imagePaths.length) {
      preview = document.createElement("img");
      preview.src = getNewsImageUrl(imagePaths[0]);
      preview.alt = "";
      preview.loading = "lazy";
    } else {
      preview = document.createElement("div");
      preview.classList.add("news-row-placeholder");
      preview.textContent = "ОБЪЯВЛЕНИЕ";
    }

    const content = document.createElement("div");
    content.classList.add("news-row-content");
    const title = document.createElement("strong");
    title.textContent = item.title;
    const body = document.createElement("span");
    body.textContent = item.body;
    const publicationStatus = document.createElement("span");
    publicationStatus.className = item.is_published ? "publication-status is-active" : "publication-status is-inactive";
    publicationStatus.textContent = item.is_published ? "Активна" : "Деактивирована";
    content.append(title, publicationStatus, body);
    if (imagePaths.length > 1) {
      const count = document.createElement("span");
      count.classList.add("news-image-count");
      count.textContent = "Фотографий: " + imagePaths.length;
      content.append(count);
    }
    if (item.link_url) {
      const link = document.createElement("span");
      link.classList.add("news-link-preview");
      link.textContent = "QR-ссылка: " + item.link_url;
      content.append(link);
    }
    if (item.qr_text) {
      const qrText = document.createElement("span");
      qrText.textContent = "Подпись QR: " + item.qr_text;
      content.append(qrText);
    }
    if (item.expires_at) {
      const expiration = document.createElement("span");
      const expirationDate = new Date(item.expires_at);
      const isExpired = expirationDate.getTime() <= Date.now();
      expiration.textContent = isExpired
        ? "Срок показа завершён"
        : "Активно до: " + expirationDate.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
      content.append(expiration);
    }

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Редактировать";
    editButton.addEventListener("click", function () {
      editingNewsId = item.id;
      editingNewsImagePaths = imagePaths;
      selectedNewsPhotos = [];
      replaceNewsPhotos.checked = false;
      updateNewsPhotoSelection();
      newsType.value = !imagePaths.length || /\/announcement-/.test(imagePaths[0]) ? "announcement" : "story";
      newsTitle.value = item.title || "";
      newsBody.value = item.body || "";
      newsImage.value = "";
      newsLink.value = item.link_url || "";
      newsQrText.value = item.qr_text || "";
      const remainingDays = item.expires_at
        ? Math.max(1, Math.ceil((new Date(item.expires_at).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
        : 7;
      newsActiveDays.value = String(Math.min(365, remainingDays));
      addNewsButton.textContent = "Сохранить изменения";
      cancelNewsEditButton.hidden = false;
      newsMessage.textContent = "Редактируется публикация «" + item.title + "»";
      newsTitle.scrollIntoView({ behavior: "smooth", block: "center" });
      newsTitle.focus({ preventScroll: true });
    });

    const deleteButton = document.createElement("button");
    deleteButton.classList.add("delete-button");
    deleteButton.textContent = "Удалить";
    deleteButton.addEventListener("click", async function () {
      if (!(await AynaUI.confirm("Удалить публикацию «" + item.title + "»?", { danger: true }))) return;
      deleteButton.disabled = true;

      const { error: deleteError } = await supabaseClient
        .from("news").delete().eq("id", item.id);
      if (deleteError) {
        alert("Ошибка удаления: " + deleteError.message);
        deleteButton.disabled = false;
        return;
      }

      const { error: imageError } = await supabaseClient.storage
        .from("news-images").remove(imagePaths);
      if (imageError) {
        console.warn("Не удалось удалить файл новости", imageError.message);
      }
      row.remove();
      if (editingNewsId === item.id) resetNewsForm();
      if (!newsList.children.length) newsList.textContent = "Публикаций пока нет";
    });

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.classList.add("secondary-button");
    toggleButton.textContent = item.is_published ? "Деактивировать" : "Активировать";
    toggleButton.addEventListener("click", async function () {
      toggleButton.disabled = true;
      const nextState = !item.is_published;
      const { error: updateError } = await supabaseClient
        .from("news")
        .update({ is_published: nextState })
        .eq("id", item.id);
      if (updateError) {
        alert("Ошибка изменения статуса: " + updateError.message);
        toggleButton.disabled = false;
        return;
      }
      item.is_published = nextState;
      row.classList.toggle("is-inactive", !nextState);
      publicationStatus.className = nextState ? "publication-status is-active" : "publication-status is-inactive";
      publicationStatus.textContent = nextState ? "Активна" : "Деактивирована";
      toggleButton.textContent = nextState ? "Деактивировать" : "Активировать";
      toggleButton.disabled = false;
    });

    const actions = document.createElement("div");
    actions.classList.add("news-actions");
    actions.append(editButton, toggleButton, deleteButton);
    row.append(preview, content, actions);
    newsList.append(row);
  });
});

addNewsButton.addEventListener("click", async function () {
  const title = newsTitle.value.trim();
  const isAnnouncement = newsType.value === "announcement";
  const body = newsBody.value.trim();
  const files = [...selectedNewsPhotos];
  const savedPaths = editingNewsImagePaths;
  const changesType = savedPaths.length > 0 && isAnnouncement !== /\/announcement-/.test(savedPaths[0]);
  const replacePhotos = replaceNewsPhotos.checked || changesType;
  const retainedPaths = replacePhotos ? [] : savedPaths;
  const linkUrl = newsLink.value.trim();
  const qrText = newsQrText.value.trim();
  const activeDays = Number(newsActiveDays.value);

  if (!title || !body) {
    newsMessage.textContent = "Заполните заголовок и текст";
    return;
  }

  if (!isAnnouncement && !files.length && !editingNewsImagePaths.length) {
    newsMessage.textContent = "Для материала выберите хотя бы одну фотографию";
    return;
  }

  if (!files.length && changesType) {
    newsMessage.textContent = "При изменении вида публикации выберите фотографию заново";
    return;
  }

  if (!files.length && replacePhotos && savedPaths.length) {
    newsMessage.textContent = "Выберите новые фотографии для замены";
    return;
  }

  if (retainedPaths.length + files.length > 8) {
    newsMessage.textContent = "Для одной публикации можно выбрать не больше 8 фотографий";
    return;
  }

  if (linkUrl) {
    try {
      const parsedUrl = new URL(linkUrl);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
    } catch {
      newsMessage.textContent = "Введите полную ссылку, начинающуюся с https://";
      return;
    }
  }

  if (qrText && !linkUrl) {
    newsMessage.textContent = "Для подписи QR-кода сначала укажите ссылку";
    return;
  }

  if (!Number.isInteger(activeDays) || activeDays < 1 || activeDays > 365) {
    newsMessage.textContent = "Укажите срок показа от 1 до 365 дней";
    return;
  }

  const unsupportedFile = files.find(file => !NEWS_PHOTO_EXTENSIONS[file.type]);
  if (unsupportedFile) {
    newsMessage.textContent = `Формат файла «${unsupportedFile.name}» не поддерживается. Выберите JPG, PNG или WebP.`;
    return;
  }

  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) {
    newsMessage.textContent = "Сначала войдите в аккаунт";
    return;
  }

  addNewsButton.disabled = true;
  newsMessage.textContent = "Подготавливаем фотографии...";
  const userId = sessionData.session.user.id;
  const uploadedPaths = [];

  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (file.size > NEWS_PHOTO_MAX_BYTES) newsMessage.textContent = `Уменьшаем фото «${file.name}»…`;
      const photo = await prepareNewsPhoto(file);
      const imagePath = userId + "/" + (isAnnouncement ? "announcement-" : "") + crypto.randomUUID() + "." + NEWS_PHOTO_EXTENSIONS[photo.type];
      newsMessage.textContent = `Загружаем фотографию ${index + 1} из ${files.length}...`;
      const { error: uploadError } = await supabaseClient.storage
        .from("news-images")
        .upload(imagePath, photo, { contentType: photo.type, cacheControl: "3600", upsert: false });
      if (uploadError) {
        throw new Error(`Фото «${file.name}» (${photo.size.toLocaleString("ru-RU")} байт): ${uploadError.message}`);
      }
      uploadedPaths.push(imagePath);
    }

    newsMessage.textContent = editingNewsId ? "Сохраняем изменения..." : "Сохраняем публикацию...";
    const publicationData = {
      title: title,
      body: body,
      link_url: linkUrl || null,
      qr_text: qrText || null,
      expires_at: new Date(Date.now() + activeDays * 24 * 60 * 60 * 1000).toISOString()
    };

    if (uploadedPaths.length) {
      const imagePaths = [...retainedPaths, ...uploadedPaths];
      publicationData.image_path = imagePaths[0];
      publicationData.image_paths = imagePaths;
    }

    let saveError;
    if (editingNewsId) {
      const result = await supabaseClient
        .from("news")
        .update(publicationData)
        .eq("id", editingNewsId);
      saveError = result.error;
    } else {
      publicationData.user_id = userId;
      const result = await supabaseClient.from("news").insert(publicationData);
      saveError = result.error;
    }

    if (saveError) throw saveError;

    if (replacePhotos && uploadedPaths.length && savedPaths.length) {
      const { error: oldImagesError } = await supabaseClient.storage
        .from("news-images")
        .remove(savedPaths);
      if (oldImagesError) console.warn("Не удалось удалить старые фотографии", oldImagesError.message);
    }

    const wasEditing = Boolean(editingNewsId);
    resetNewsForm();
    newsMessage.textContent = wasEditing ? "Изменения сохранены" : "Публикация добавлена";
    loadNewsButton.click();
  } catch (error) {
    if (uploadedPaths.length) {
      await supabaseClient.storage.from("news-images").remove(uploadedPaths);
    }
    newsMessage.textContent = "Ошибка: " + error.message;
  } finally {
    addNewsButton.disabled = false;
  }
});

/* Старый общий список people сохранён в базе для совместимости,
   но больше не используется в интерфейсе. */
if (false) {
loadPeopleButton.addEventListener(
  "click",
  async function () {
    peopleList.textContent = "Загрузка...";

    const { data: people, error } =
      await supabaseClient
        .from("people")
        .select(
          "id, full_name, birth_date, position"
        )
        .order("full_name");

    if (error) {
      peopleList.textContent =
        "Ошибка: " + error.message;
      return;
    }

    peopleList.innerHTML = "";

    if (people.length === 0) {
      peopleList.textContent =
        "В списке пока никого нет";
      return;
    }

    const sortedPeople = sortPeopleByUpcomingBirthday(people);
    sortedPeople.forEach(function (person) {
      const row = document.createElement("div");
      row.classList.add("person-row");

      const information =
        document.createElement("div");

      const name = document.createElement("strong");
      name.textContent = person.full_name;

      const details = document.createElement("span");
      details.textContent =
        person.birth_date +
        " · " +
        (person.position || "Без класса или должности");

      
information.append(name, details);

const deleteButton =
  document.createElement("button");

deleteButton.textContent = "Удалить";
deleteButton.classList.add("delete-button");

deleteButton.addEventListener(
  "click",
  async function () {
    const confirmed = await AynaUI.confirm(
      "Удалить запись: " +
      person.full_name +
      "?",
      { danger: true }
    );

    if (!confirmed) {
      return;
    }

    const { error: deleteError } =
      await supabaseClient
        .from("people")
        .delete()
        .eq("id", person.id);

    if (deleteError) {
      alert(
        "Ошибка удаления: " +
        deleteError.message
      );
      return;
    }

    row.remove();
  }
);

row.append(information, deleteButton);
peopleList.append(row);

    });
  }
);

let deleteAllIsArmed = false;
let deleteAllTimer;

deleteAllButton.addEventListener(
  "click",
  async function () {
  if (!deleteAllIsArmed) {
  deleteAllIsArmed = true;

  deleteAllButton.textContent =
    "Нажмите ещё раз для подтверждения";

  clearTimeout(deleteAllTimer);

  deleteAllTimer = setTimeout(function () {
    deleteAllIsArmed = false;
    deleteAllButton.textContent = "Удалить всех";
  }, 5000);

  return;
}

deleteAllIsArmed = false;
clearTimeout(deleteAllTimer);
deleteAllButton.textContent = "Удаляем...";
deleteAllButton.disabled = true;

    const { data: sessionData } =
      await supabaseClient.auth.getSession();

    if (!sessionData.session) {
      alert("Сначала войдите в аккаунт");
      return;
    }

    const userId = sessionData.session.user.id;

    const { error: deleteError } =
      await supabaseClient
        .from("people")
        .delete()
        .eq("user_id", userId);

    if (deleteError) {
      alert(
        "Ошибка удаления: " +
        deleteError.message
      );
      return;
    }

    peopleList.textContent =
      "Список полностью удалён";

    deleteAllButton.textContent = "Удалить всех";
deleteAllButton.disabled = false;
  }
);

}

async function getCurrentUserId(messageElement) {
  const { data } = await supabaseClient.auth.getSession();
  if (!data.session) {
    messageElement.textContent = "Сначала войдите в аккаунт";
    return null;
  }
  return data.session.user.id;
}

function createSchoolPersonRow(person, detail, tableName, reload, showMiddleName = true, onEdit = null) {
  const row = document.createElement("div");
  row.className = "person-row";
  const information = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = [person.last_name, person.first_name, showMiddleName ? person.middle_name : null]
    .filter(Boolean)
    .map(normalizePersonName)
    .join(" ");
  const description = document.createElement("span");
  description.textContent = detail;
  information.append(name, description);

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-button compact-button";
  deleteButton.textContent = "Удалить";
  deleteButton.addEventListener("click", async function () {
    if (!(await AynaUI.confirm("Удалить запись: " + name.textContent + "?", { danger: true }))) return;
    deleteButton.disabled = true;
    const { error } = await supabaseClient.from(tableName).delete().eq("id", person.id);
    if (error) {
      alert("Ошибка удаления: " + error.message);
      deleteButton.disabled = false;
      return;
    }
    reload();
  });

  row.append(information);
  if (onEdit) {
    const actions = document.createElement("div");
    actions.className = "birthday-list-actions student-row-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary-button compact-button";
    editButton.textContent = "Редактировать";
    editButton.dataset.studentEdit = person.id;
    editButton.setAttribute("aria-label", `Редактировать карточку ${name.textContent}`);
    editButton.addEventListener("click", onEdit);
    actions.append(editButton, deleteButton);
    row.append(actions);
  } else {
    row.append(deleteButton);
  }
  return row;
}

function renderStudentRoster() {
  const query = studentRosterSearch.value.normalize("NFKC").replace(/(^|\s)\d{1,2}\s*\p{L}(?=\s|$)/gu,
    value => " " + AynaClass.normalize(value).replace(/\s+/g, ""));
  const terms = query.toLocaleLowerCase("ru").trim().split(/\s+/).filter(Boolean);
  const matches = studentRoster.filter(student => {
    const className = student.class_name.toLocaleLowerCase("ru");
    const text = `${student.last_name} ${student.first_name} ${student.middle_name || ""} ${className} ${className.replace(/\s+/g, "")}`.toLocaleLowerCase("ru");
    return terms.every(term => text.includes(term));
  });
  if (!matches.length) {
    studentsList.textContent = studentRoster.length ? "Ученики не найдены" : "Ученики пока не добавлены";
    return;
  }
  studentsList.replaceChildren(...matches.map(student => createSchoolPersonRow(
    student,
    student.class_name + " · " + formatBirthdayDate(student.birth_date),
    "students",
    loadStudents,
    false,
    () => openStudentEditor(student.original)
  )));
}

async function loadStudents() {
  const version = ++studentRosterLoadVersion;
  studentsList.textContent = "Загрузка...";
  studentRosterSearch.disabled = true;
  const { data, error } = await fetchStudentRows("id,last_name,first_name,middle_name,class_name,birth_date");
  if (version !== studentRosterLoadVersion) return;
  if (error) {
    studentsList.textContent = "Ошибка: " + error.message;
    return;
  }
  const normalizedStudents = data.map(student => ({
    ...student,
    class_name: AynaClass.normalize(student.class_name),
    last_name: normalizePersonName(student.last_name),
    first_name: normalizePersonName(student.first_name),
    middle_name: normalizePersonName(student.middle_name) || null
  }));
  achievementStudents = normalizedStudents;
  updateAchievementStudentSuggestions();
  syncLeaderboardClasses(normalizedStudents);
  studentRoster = sortPeopleByUpcomingBirthday(normalizedStudents.map((student, index) => ({ ...student, original: data[index] })));
  studentRosterSearch.disabled = false;
  renderStudentRoster();
}

studentRosterSearch.addEventListener("input", renderStudentRoster);

function updateAchievementStudentSuggestions() {
  if (document.activeElement === achievementLastName) showLastNameSuggestions();
  if (document.activeElement === achievementFirstName) showFirstNameSuggestions();
}

function closeSuggestionMenu(input, menu) {
  menu.hidden = true;
  menu.replaceChildren();
  input.setAttribute("aria-expanded", "false");
}

function renderSuggestionMenu(input, menu, items, onSelect, onDelete = null) {
  menu.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("span");
    empty.className = "student-suggestion-empty";
    empty.textContent = "Совпадений не найдено";
    menu.append(empty);
  } else {
    items.slice(0, 7).forEach(function (item) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "student-suggestion-option";
      option.setAttribute("role", "option");
      const primary = document.createElement("strong");
      primary.textContent = item.label;
      option.append(primary);
      if (item.detail) {
        const detail = document.createElement("span");
        detail.textContent = item.detail;
        option.append(detail);
      }
      option.addEventListener("mousedown", event => event.preventDefault());
      option.addEventListener("click", function () {
        onSelect(item);
        closeSuggestionMenu(input, menu);
      });
      if (onDelete && item.id) {
        const row = document.createElement("span");
        row.className = "student-suggestion-row";
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "suggestion-delete-button";
        deleteButton.textContent = "×";
        deleteButton.title = "Удалить из справочника";
        deleteButton.setAttribute("aria-label", "Удалить «" + item.label + "» из справочника");
        deleteButton.addEventListener("mousedown", event => event.preventDefault());
        deleteButton.addEventListener("click", function () { onDelete(item, deleteButton); });
        row.append(option, deleteButton);
        menu.append(row);
      } else {
        menu.append(option);
      }
    });
  }
  menu.hidden = false;
  input.setAttribute("aria-expanded", "true");
}

async function deleteAchievementReferenceItem(tableName, item, button, options) {
  if (!(await AynaUI.confirm("Удалить «" + item.name + "» из справочника?", { danger: true }))) return;
  button.disabled = true;
  const { error } = await supabaseClient.from(tableName).delete().eq("id", item.id);
  if (error) {
    achievementMessage.textContent = "Не удалось удалить значение: " + error.message;
    button.disabled = false;
    return;
  }
  if (options.selected()?.id === item.id) options.clear();
  await options.reload();
  options.reopen();
  achievementMessage.textContent = options.label + " удалено из справочника";
}

function showLastNameSuggestions() {
  const query = achievementLastName.value.trim().toLocaleLowerCase("ru");
  const chosenFirstName = achievementFirstName.value.trim().toLocaleLowerCase("ru");
  const matches = achievementStudents
    .filter(student => !chosenFirstName || student.first_name.toLocaleLowerCase("ru") === chosenFirstName)
    .filter(student => student.last_name.toLocaleLowerCase("ru").includes(query))
    .sort((a, b) => a.last_name.localeCompare(b.last_name, "ru"));
  const items = [];
  const usedNames = new Set();
  matches.forEach(function (student) {
    const key = student.last_name.toLocaleLowerCase("ru");
    if (usedNames.has(key)) return;
    usedNames.add(key);
    items.push({
      label: student.last_name,
      detail: chosenFirstName ? student.class_name : "",
      student: chosenFirstName ? student : null
    });
  });
  renderSuggestionMenu(
    achievementLastName,
    achievementLastNames,
    items,
    item => {
      achievementLastName.value = item.label;
      if (item.student) {
        selectAchievementStudent(item.student);
      } else {
        chooseAchievementStudent();
        achievementFirstName.focus();
        showFirstNameSuggestions();
      }
    }
  );
}

function showFirstNameSuggestions() {
  const chosenLastName = achievementLastName.value.trim().toLocaleLowerCase("ru");
  const query = achievementFirstName.value.trim().toLocaleLowerCase("ru");
  const matches = achievementStudents
    .filter(student => !chosenLastName || student.last_name.toLocaleLowerCase("ru") === chosenLastName)
    .filter(student => student.first_name.toLocaleLowerCase("ru").includes(query))
    .sort((a, b) => a.first_name.localeCompare(b.first_name, "ru"));
  const items = [];
  const usedNames = new Set();
  matches.forEach(function (student) {
    const key = student.first_name.toLocaleLowerCase("ru");
    if (usedNames.has(key)) return;
    usedNames.add(key);
    items.push({
      label: student.first_name,
      detail: chosenLastName ? student.class_name : "",
      student: chosenLastName ? student : null
    });
  });
  renderSuggestionMenu(
    achievementFirstName,
    achievementFirstNames,
    items,
    item => {
      achievementFirstName.value = item.label;
      if (item.student) {
        selectAchievementStudent(item.student);
      } else {
        chooseAchievementStudent();
        achievementLastName.focus();
        showLastNameSuggestions();
      }
    }
  );
}

function selectAchievementStudent(student) {
  selectedAchievementStudent = student;
  achievementLastName.value = student.last_name;
  achievementFirstName.value = student.first_name;
  achievementClass.value = student.class_name;
}

function chooseAchievementStudent() {
  const lastName = achievementLastName.value.trim().toLocaleLowerCase("ru");
  const firstName = achievementFirstName.value.trim().toLocaleLowerCase("ru");
  selectedAchievementStudent = achievementStudents.find(function (student) {
    return student.last_name.toLocaleLowerCase("ru") === lastName &&
      student.first_name.toLocaleLowerCase("ru") === firstName;
  }) || null;
  achievementClass.value = selectedAchievementStudent ? selectedAchievementStudent.class_name : "";
}

function resetAchievementStudentSelection() {
  selectedAchievementStudent = null;
  achievementLastName.value = "";
  achievementFirstName.value = "";
  achievementLastName.placeholder = "Начните вводить фамилию";
  achievementFirstName.placeholder = "Начните вводить имя";
  closeSuggestionMenu(achievementLastName, achievementLastNames);
  closeSuggestionMenu(achievementFirstName, achievementFirstNames);
  achievementClass.value = "";
}

function handleAchievementStudentInput(input, showSuggestions) {
  selectedAchievementStudent = null;
  achievementClass.value = "";
  chooseAchievementStudent();
  showSuggestions();
}

achievementLastName.addEventListener("input", () => handleAchievementStudentInput(achievementLastName, showLastNameSuggestions));
achievementLastName.addEventListener("focus", showLastNameSuggestions);
achievementFirstName.addEventListener("input", () => handleAchievementStudentInput(achievementFirstName, showFirstNameSuggestions));
achievementFirstName.addEventListener("focus", showFirstNameSuggestions);

[achievementLastName, achievementFirstName].forEach(function (input) {
  input.addEventListener("keydown", function (event) {
    const menu = input === achievementLastName ? achievementLastNames : achievementFirstNames;
    if (event.key === "Escape") closeSuggestionMenu(input, menu);
    if (event.key === "ArrowDown" && !menu.hidden) {
      const firstOption = menu.querySelector("button");
      if (firstOption) {
        event.preventDefault();
        firstOption.focus();
      }
    }
  });
  input.addEventListener("blur", function () {
    setTimeout(() => closeSuggestionMenu(
      input,
      input === achievementLastName ? achievementLastNames : achievementFirstNames
    ), 120);
  });
});

async function loadTeachers() {
  teachersList.textContent = "Загрузка...";
  const { data, error } = await retryFutureJwtError(() => supabaseClient
    .from("teachers")
    .select("id,last_name,first_name,middle_name,position,birth_date,gender"));
  if (error) {
    teachersList.textContent = "Ошибка: " + error.message;
    return;
  }
  const normalizedTeachers = data.map(teacher => ({
    ...teacher,
    last_name: normalizePersonName(teacher.last_name),
    first_name: normalizePersonName(teacher.first_name),
    middle_name: normalizePersonName(teacher.middle_name) || null
  }));
  achievementTeachers = normalizedTeachers;
  if (document.activeElement === achievementSupervisor) showSupervisorSuggestions();
  if (!data.length) {
    teachersList.textContent = "Учителя пока не добавлены";
    return;
  }
  teachersList.replaceChildren(...sortPeopleByUpcomingBirthday(normalizedTeachers).map(function (teacher) {
    return createSchoolPersonRow(
      teacher,
      teacher.position + " · " + formatBirthdayDate(teacher.birth_date),
      "teachers",
      loadTeachers
    );
  }));
}

function teacherFullName(teacher) {
  return [teacher.last_name, teacher.first_name, teacher.middle_name]
    .filter(Boolean)
    .map(normalizePersonName)
    .join(" ");
}

function achievementSupervisorNames() {
  return achievementSupervisor.value.split(";").map(name => name.trim()).filter(Boolean);
}

function showSupervisorSuggestions() {
  const parts = achievementSupervisor.value.split(";");
  const query = parts.pop().trim().toLocaleLowerCase("ru");
  const chosen = new Set(parts.map(name => name.trim().toLocaleLowerCase("ru")));
  const matches = achievementTeachers
    .filter(function (teacher) {
      const fullName = teacherFullName(teacher);
      if (chosen.has(fullName.toLocaleLowerCase("ru"))) return false;
      const reverseName = [teacher.first_name, teacher.middle_name, teacher.last_name].filter(Boolean).join(" ");
      return fullName.toLocaleLowerCase("ru").includes(query) ||
        reverseName.toLocaleLowerCase("ru").includes(query);
    })
    .sort(function (a, b) {
      return teacherFullName(a).localeCompare(
        teacherFullName(b),
        "ru"
      );
    });

  renderSuggestionMenu(
    achievementSupervisor,
    achievementSupervisors,
    matches.map(function (teacher) {
      return {
        label: teacherFullName(teacher),
        detail: teacher.position,
        teacher: teacher
      };
    }),
    function (item) {
      achievementSupervisor.value = [...parts.map(name => name.trim()).filter(Boolean), item.label].join("; ") + "; ";
    }
  );
}

achievementSupervisor.addEventListener("input", showSupervisorSuggestions);
achievementSupervisor.addEventListener("focus", showSupervisorSuggestions);
achievementSupervisor.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementSupervisor, achievementSupervisors);
  if (event.key === "ArrowDown" && !achievementSupervisors.hidden) {
    const firstOption = achievementSupervisors.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementSupervisor.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementSupervisor, achievementSupervisors), 120);
});

function formatBirthdayDate(value) {
  if (!value) return "дата рождения не указана";
  return new Date(value + "T00:00:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

loadStudentsButton.addEventListener("click", loadStudents);
loadTeachersButton.addEventListener("click", loadTeachers);

async function deleteAllSchoolPeople(tableName, label, button, list, reload) {
  if (!(await AynaUI.confirm("Удалить всех " + label + "? Это действие нельзя отменить.", { danger: true, title: "Удаление всех записей" }))) return;

  const defaultText = button.textContent;
  button.disabled = true;
  button.textContent = "Удаляем…";

  const { error } = await supabaseClient
    .from(tableName)
    .delete()
    .not("id", "is", null);

  if (error) {
    alert("Ошибка удаления: " + error.message);
  } else {
    list.textContent = label.charAt(0).toUpperCase() + label.slice(1) + " удалены";
    await reload();
  }

  button.disabled = false;
  button.textContent = defaultText;
}

deleteAllStudentsButton.addEventListener("click", function () {
  deleteAllSchoolPeople("students", "учеников", deleteAllStudentsButton, studentsList, loadStudents);
});

deleteAllTeachersButton.addEventListener("click", function () {
  deleteAllSchoolPeople("teachers", "учителей", deleteAllTeachersButton, teachersList, loadTeachers);
});

function studentProfile(form) {
  const fields = new FormData(form);
  return {
    last_name: normalizePersonName(fields.get("last_name")),
    first_name: normalizePersonName(fields.get("first_name")),
    middle_name: normalizePersonName(fields.get("middle_name")) || null,
    class_name: AynaClass.normalize(fields.get("class_name")),
    birth_date: fields.get("birth_date") || null
  };
}

function openStudentEditor(student) {
  if (editStudentDialog.open) return;
  editingStudent = student;
  for (const field of editStudentFields.querySelectorAll("input")) {
    field.value = student[field.name] ?? "";
  }
  editStudentForm.elements.birth_date.required = Boolean(student.birth_date);
  editStudentMessage.textContent = "";
  editStudentDialog.showModal();
}

cancelStudentEdit.addEventListener("click", () => editStudentDialog.close());
editStudentDialog.addEventListener("cancel", function (event) {
  if (saveStudentEdit.disabled) event.preventDefault();
});
editStudentDialog.addEventListener("close", function () {
  editingStudent = null;
  editStudentForm.reset();
  editStudentMessage.textContent = "";
});

editStudentForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (!editingStudent || saveStudentEdit.disabled) return;
  const original = editingStudent;
  const profile = studentProfile(editStudentForm);
  if (!profile.last_name || !profile.first_name || !profile.class_name) {
    editStudentMessage.textContent = "Укажите фамилию, имя и класс";
    return;
  }
  if (Object.keys(profile).every(key => profile[key] === original[key])) {
    editStudentDialog.close();
    return;
  }

  editStudentFields.disabled = saveStudentEdit.disabled = cancelStudentEdit.disabled = true;
  editStudentMessage.textContent = "Сохраняем...";
  try {
    const userId = await getCurrentUserId(editStudentMessage);
    if (!userId) return;
    let request = supabaseClient.from("students").update(profile).eq("id", original.id).eq("user_id", userId);
    for (const key of Object.keys(profile)) {
      request = original[key] == null ? request.is(key, null) : request.eq(key, original[key]);
    }
    const { data, error } = await AynaUI.withTimeout(request.select("id").maybeSingle(), 20000);
    if (error?.code === "23505") {
      editStudentMessage.textContent = "Ученик с таким именем и классом уже есть";
      return;
    }
    if (error) throw error;
    if (!data) {
      editStudentMessage.textContent = "Карточка изменилась или недоступна. Откройте её заново.";
      void loadStudents();
      return;
    }
  } catch (error) {
    editStudentMessage.textContent = "Ошибка: " + error.message;
    return;
  } finally {
    editStudentFields.disabled = saveStudentEdit.disabled = cancelStudentEdit.disabled = false;
  }

  editStudentDialog.close();
  AynaUI.notify("Данные ученика обновлены", "success");
  try {
    localStorage.setItem("ayna-achievements-updated", String(Date.now()));
  } catch (_error) {
    // Обновление карточки не зависит от доступности localStorage.
  }
  await loadStudents();
  if (!document.querySelector("#birthdays-panel").hidden && !editStudentDialog.open) {
    const rowButton = studentsList.querySelector(`[data-student-edit="${original.id}"]`);
    (rowButton || studentRosterSearch).focus();
  }
});

studentForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const userId = await getCurrentUserId(studentMessage);
  if (!userId) return;
  const row = {
    user_id: userId,
    last_name: normalizePersonName(document.querySelector("#student-last-name").value),
    first_name: normalizePersonName(document.querySelector("#student-first-name").value),
    middle_name: normalizePersonName(document.querySelector("#student-middle-name").value) || null,
    class_name: document.querySelector("#student-class").value.trim(),
    birth_date: document.querySelector("#student-birth-date").value
  };
  const button = document.querySelector("#add-student-button");
  button.disabled = true;
  studentMessage.textContent = "Сохраняем...";
  const { error } = await supabaseClient
    .from("students")
    .upsert(row, { onConflict: "user_id,last_name,first_name,class_name" });
  button.disabled = false;
  if (error) {
    studentMessage.textContent = "Ошибка: " + error.message;
    return;
  }
  studentForm.reset();
  studentMessage.textContent = "Ученик добавлен";
  loadStudents();
});

teacherForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const userId = await getCurrentUserId(teacherMessage);
  if (!userId) return;
  const row = {
    user_id: userId,
    last_name: normalizePersonName(document.querySelector("#teacher-last-name").value),
    first_name: normalizePersonName(document.querySelector("#teacher-first-name").value),
    middle_name: normalizePersonName(document.querySelector("#teacher-middle-name").value) || null,
    position: document.querySelector("#teacher-position").value.trim(),
    birth_date: document.querySelector("#teacher-birth-date").value,
    gender: document.querySelector("#teacher-gender").value
  };
  const button = document.querySelector("#add-teacher-button");
  button.disabled = true;
  teacherMessage.textContent = "Сохраняем...";
  const { error } = await supabaseClient
    .from("teachers")
    .upsert(row, { onConflict: "user_id,last_name,first_name,position" });
  button.disabled = false;
  if (error) {
    teacherMessage.textContent = "Ошибка: " + error.message;
    return;
  }
  teacherForm.reset();
  teacherMessage.textContent = "Учитель добавлен";
  loadTeachers();
});

async function readExcelRows(file) {
  const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { defval: "" });
}

function excelRawValue(row, heading) {
  const key = Object.keys(row).find(function (item) {
    return item.trim().toLocaleLowerCase("ru") === heading.toLocaleLowerCase("ru");
  });
  return key ? row[key] : "";
}

function excelText(row, heading) {
  return String(excelRawValue(row, heading) || "").trim();
}

function normalizeTeacherGender(value) {
  const normalized = String(value || "").trim().toLocaleUpperCase("ru");
  if (normalized === "М" || normalized === "M" || normalized === "МУЖСКОЙ") return "М";
  if (normalized === "Ж" || normalized === "F" || normalized === "ЖЕНСКИЙ") return "Ж";
  return null;
}

function excelDate(row, heading) {
  const value = excelRawValue(row, heading);
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatDateForDatabase(value);
  }
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      return [parsed.y, String(parsed.m).padStart(2, "0"), String(parsed.d).padStart(2, "0")].join("-");
    }
  }
  const text = String(value || "").trim();
  const match = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(text);
  if (match) return [match[3], match[2].padStart(2, "0"), match[1].padStart(2, "0")].join("-");
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  return "";
}

function bindSchoolImportTemplate(buttonId, sheetName, columns, message) {
  document.getElementById(buttonId).addEventListener("click", function () {
    try {
      const headers = ["Фамилия", "Имя", "Отчество", ...columns];
      const sheet = XLSX.utils.aoa_to_sheet([headers]);
      sheet["!cols"] = headers.map(name => ({ wch: Math.max(18, name.length + 2) }));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
      XLSX.writeFile(workbook, `Ayna — ${sheetName}.xlsx`);
    } catch (error) {
      console.warn("Ошибка скачивания шаблона Excel", error);
      message.textContent = "Не удалось скачать шаблон Excel. Обновите страницу и попробуйте ещё раз.";
    }
  });
}

bindSchoolImportTemplate("download-students-template", "Ученики", ["Класс", "Дата рождения"], studentsUploadMessage);
bindSchoolImportTemplate("download-teachers-template", "Учителя", ["Должность", "Дата рождения", "Пол"], teachersUploadMessage);

const rankingImportMessage = document.querySelector("#ranking-import-message");
const rankingExcelFile = document.querySelector("#ranking-excel-file");
const uploadRankingExcel = document.querySelector("#upload-ranking-excel");
const rankingImportColumns = ["Класс", "Наименование мероприятия", "Уровень мероприятия", "Место / результат", "Дата мероприятия"];

function rankingImportKey(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("ru");
}

function isRankingImportDate(value) {
  const date = new Date(value + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.getTime())
    && date.toISOString().slice(0, 10) === value;
}

function getAchievementDate(achievement) {
  return achievement.event_date || achievement.event_end_date || "";
}

function rankingResultKey(row) {
  return JSON.stringify([row.student_id, rankingImportKey(row.event_name), rankingImportKey(row.event_stage),
    rankingImportKey(row.result), getAchievementDate(row)]);
}

async function getRankingImportReferenceRows(table, columns, userId) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseClient.from(table).select(columns)
      .eq("user_id", userId).order("id").range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

uploadRankingExcel.addEventListener("click", async function () {
  const file = rankingExcelFile.files[0];
  if (!file) {
    rankingImportMessage.textContent = "Выберите Excel-файл с результатами";
    return;
  }
  uploadRankingExcel.disabled = true;
  rankingImportMessage.textContent = "Проверяем строки Excel…";
  try {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet?.["!ref"]) throw new Error("В файле нет данных");
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", blankrows: true });
    const headers = grid.shift().map(rankingImportKey);
    const missing = ["Фамилия", "Имя", ...rankingImportColumns].filter(name => !headers.includes(rankingImportKey(name)));
    if (missing.length) throw new Error(`Не найдены обязательные столбцы «${missing.join("», «")}».`);
    const userId = await getCurrentUserId(rankingImportMessage);
    if (!userId) return;
    const [students, events, previous] = await Promise.all([
      getRankingImportReferenceRows("students", "id,last_name,first_name,middle_name,class_name", userId),
      getRankingImportReferenceRows("achievement_events", "id,name", userId),
      getRankingImportReferenceRows("achievements", "id,student_id,event_name,event_stage,result,event_date,event_end_date", userId)
    ]);
    const eventsByName = new Map(events.map(event => [rankingImportKey(event.name), event]));
    const keys = new Set(previous.map(rankingResultKey));
    const missingEvents = new Map();
    const records = [];
    const problems = [];
    let skipped = 0;
    grid.forEach(function (cells, index) {
      if (!cells.some(value => rankingImportKey(value))) return;
      const row = Object.fromEntries(headers.map((header, col) => [header, cells[col]]));
      const studentClass = AynaClass.normalize(excelText(row, "Класс"));
      const middleName = rankingImportKey(excelText(row, "Отчество"));
      const matches = students.filter(student => rankingImportKey(student.last_name) === rankingImportKey(excelText(row, "Фамилия"))
        && rankingImportKey(student.first_name) === rankingImportKey(excelText(row, "Имя"))
        && AynaClass.normalize(student.class_name) === studentClass
        && (!middleName || rankingImportKey(student.middle_name) === middleName));
      const eventName = excelText(row, "Наименование мероприятия");
      const level = achievementScopeOrder.find(value => rankingImportKey(value) === rankingImportKey(excelText(row, "Уровень мероприятия")));
      const result = excelText(row, "Место / результат");
      const date = excelDate(row, "Дата мероприятия");
      const issue = matches.length !== 1 ? (matches.length ? "совпало несколько учеников" : "ученик не найден")
        : !eventName || eventName.length > 300 ? "проверьте название мероприятия"
        : !level ? "неизвестный уровень мероприятия"
        : !result || result.length > 120 ? "проверьте место или результат"
        : !isRankingImportDate(date) ? "некорректная дата" : "";
      if (issue) {
        problems.push(`Строка ${index + 2}: ${issue}`);
        return;
      }
      const student = matches[0];
      const eventKey = rankingImportKey(eventName);
      const canonicalName = eventsByName.get(eventKey)?.name || missingEvents.get(eventKey) || eventName;
      const record = {
        user_id: userId, student_id: student.id, last_name: student.last_name, first_name: student.first_name,
        class_name: studentClass, event_name: canonicalName, achievement_level: level, event_stage: level,
        result, event_date: date, event_end_date: date
      };
      const key = rankingResultKey(record);
      if (keys.has(key)) {
        skipped++;
        return;
      }
      keys.add(key);
      if (!eventsByName.has(eventKey)) missingEvents.set(eventKey, canonicalName);
      records.push(record);
    });
    if (problems.length) {
      throw new Error(problems.slice(0, 8).join(". ") + (problems.length > 8 ? `. Всего ошибок: ${problems.length}` : ""));
    }
    if (!records.length) throw new Error(skipped ? "Все результаты из файла уже есть в рейтинге" : "В файле нет заполненных строк");
    if (missingEvents.size) {
      const { data, error } = await supabaseClient.from("achievement_events")
        .upsert([...missingEvents.values()].map(name => ({ user_id: userId, name })), { onConflict: "user_id,name" })
        .select("id,name");
      if (error) throw error;
      data.forEach(event => eventsByName.set(rankingImportKey(event.name), event));
    }
    const { error } = await supabaseClient.from("achievements").insert(records.map(record => ({
      ...record, event_id: eventsByName.get(rankingImportKey(record.event_name)).id
    })));
    if (error) throw error;
    rankingExcelFile.value = "";
    rankingImportMessage.textContent = `Загружено результатов: ${records.length}.` + (skipped ? ` Пропущено дублей: ${skipped}.` : "");
    loadAchievements();
    loadAchievementEvents();
    syncAchievementExportIfReady();
  } catch (error) {
    rankingImportMessage.textContent = "Импорт не выполнен. " + error.message;
  } finally {
    uploadRankingExcel.disabled = false;
  }
});

async function uploadSchoolPeople(options) {
  const file = options.fileInput.files[0];
  if (!file) {
    options.message.textContent = "Сначала выберите Excel-файл";
    return;
  }
  const userId = await getCurrentUserId(options.message);
  if (!userId) return;
  options.button.disabled = true;
  options.message.textContent = "Читаем файл...";
  try {
    const excelRows = await readExcelRows(file);
    const rows = excelRows.map(function (row) {
      return options.mapRow(row, userId);
    }).filter(options.isValid);
    if (!rows.length) {
      options.message.textContent = "Подходящие строки не найдены. Проверьте названия столбцов.";
      return;
    }
    options.message.textContent = "Сохраняем записи...";
    const { error } = await supabaseClient
      .from(options.tableName)
      .upsert(rows, { onConflict: options.onConflict });
    if (error) throw error;
    options.fileInput.value = "";
    options.message.textContent = "Загружено записей: " + rows.length;
    options.reload();
  } catch (error) {
    options.message.textContent = "Ошибка: " + error.message;
  } finally {
    options.button.disabled = false;
  }
}

uploadStudentsButton.addEventListener("click", function () {
  uploadSchoolPeople({
    fileInput: studentsExcelFile,
    button: uploadStudentsButton,
    message: studentsUploadMessage,
    tableName: "students",
    onConflict: "user_id,last_name,first_name,class_name",
    mapRow: function (row, userId) {
      return {
        user_id: userId,
        last_name: normalizePersonName(excelText(row, "Фамилия")),
        first_name: normalizePersonName(excelText(row, "Имя")),
        middle_name: normalizePersonName(excelText(row, "Отчество")) || null,
        class_name: excelText(row, "Класс"),
        birth_date: excelDate(row, "Дата рождения")
      };
    },
    isValid: row => Boolean(row.last_name && row.first_name && row.class_name && row.birth_date),
    reload: loadStudents
  });
});

uploadTeachersButton.addEventListener("click", function () {
  uploadSchoolPeople({
    fileInput: teachersExcelFile,
    button: uploadTeachersButton,
    message: teachersUploadMessage,
    tableName: "teachers",
    onConflict: "user_id,last_name,first_name,position",
    mapRow: function (row, userId) {
      return {
        user_id: userId,
        last_name: normalizePersonName(excelText(row, "Фамилия")),
        first_name: normalizePersonName(excelText(row, "Имя")),
        middle_name: normalizePersonName(excelText(row, "Отчество")) || null,
        position: excelText(row, "Должность"),
        birth_date: excelDate(row, "Дата рождения"),
        gender: normalizeTeacherGender(excelText(row, "Пол"))
      };
    },
    isValid: row => Boolean(row.last_name && row.first_name && row.position && row.birth_date),
    reload: loadTeachers
  });
});

async function loadAchievementEvents() {
  const { data, error } = await supabaseClient
    .from("achievement_events")
    .select("id,name")
    .order("name");
  if (error) {
    eventManagerMessage.textContent = "Ошибка загрузки мероприятий: " + error.message;
    return;
  }
  achievementEvents = data || [];
  if (document.activeElement === achievementEventName) showEventSuggestions();
}

function showEventSuggestions() {
  const query = achievementEventName.value.trim().toLocaleLowerCase("ru");
  const matches = achievementEvents
    .filter(item => item.name.toLocaleLowerCase("ru").includes(query))
    .slice(0, 7);
  renderSuggestionMenu(
    achievementEventName,
    achievementEventNames,
    matches.map(item => ({ id: item.id, label: item.name, event: item })),
    item => {
      achievementEventName.value = item.event.name;
      selectedAchievementEvent = item.event;
    },
    function (item, button) {
      deleteAchievementReferenceItem("achievement_events", item.event, button, {
        selected: () => selectedAchievementEvent,
        clear: function () {
          selectedAchievementEvent = null;
          achievementEventName.value = "";
        },
        reload: loadAchievementEvents,
        reopen: showEventSuggestions,
        label: "Мероприятие"
      });
    }
  );

  const value = achievementEventName.value.trim();
  const exactMatch = achievementEvents.some(function (item) {
    return item.name.toLocaleLowerCase("ru") === query;
  });
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", () => addAchievementEvent(value, addOption));
    achievementEventNames.append(addOption);
  }
}

function chooseAchievementEvent() {
  const value = achievementEventName.value.trim().toLocaleLowerCase("ru");
  selectedAchievementEvent = achievementEvents.find(function (item) {
    return item.name.toLocaleLowerCase("ru") === value;
  }) || null;
}

achievementEventName.addEventListener("input", function () {
  chooseAchievementEvent();
  showEventSuggestions();
});
achievementEventName.addEventListener("focus", showEventSuggestions);
achievementEventName.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementEventName, achievementEventNames);
  if (event.key === "ArrowDown" && !achievementEventNames.hidden) {
    const firstOption = achievementEventNames.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementEventName.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementEventName, achievementEventNames), 120);
});

async function addAchievementEvent(name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем новое мероприятие...";
  const { error } = await supabaseClient
    .from("achievement_events")
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });
  if (error) {
    achievementMessage.textContent = "Ошибка: " + error.message;
    button.disabled = false;
    return;
  }
  await loadAchievementEvents();
  achievementEventName.value = name;
  chooseAchievementEvent();
  closeSuggestionMenu(achievementEventName, achievementEventNames);
  achievementMessage.textContent = "Новое мероприятие добавлено в список";
}

uploadEventsButton.addEventListener("click", async function () {
  const file = eventsExcelFile.files[0];
  if (!file) {
    eventManagerMessage.textContent = "Сначала выберите Excel-файл";
    return;
  }
  const userId = await getCurrentUserId(eventManagerMessage);
  if (!userId) return;
  uploadEventsButton.disabled = true;
  eventManagerMessage.textContent = "Читаем список мероприятий...";
  try {
    const names = [...new Set((await readExcelRows(file))
      .map(row => excelText(row, "Наименование мероприятия"))
      .filter(Boolean))];
    const rows = names.map(name => ({ user_id: userId, name: name }));
    if (!rows.length) {
      eventManagerMessage.textContent = "Не найден столбец «Наименование мероприятия» или он пустой";
      return;
    }
    const { error } = await supabaseClient
      .from("achievement_events")
      .upsert(rows, { onConflict: "user_id,name" });
    if (error) throw error;
    eventsExcelFile.value = "";
    eventManagerMessage.textContent = "Загружено мероприятий: " + rows.length;
    loadAchievementEvents();
  } catch (error) {
    eventManagerMessage.textContent = "Ошибка: " + error.message;
  } finally {
    uploadEventsButton.disabled = false;
  }
});

async function loadAchievementOrders(selectedName = "") {
  const { data, error } = await supabaseClient
    .from("achievement_orders")
    .select("id,name")
    .order("name");
  if (error) {
    achievementOrders = [];
    return;
  }
  achievementOrders = data || [];
  if (selectedName) {
    achievementOrder.value = selectedName;
    chooseAchievementOrder();
  }
  if (document.activeElement === achievementOrder) showAchievementOrderSuggestions();
}

function chooseAchievementOrder() {
  const value = achievementOrder.value.trim().toLocaleLowerCase("ru");
  selectedAchievementOrder = achievementOrders.find(function (item) {
    return item.name.toLocaleLowerCase("ru") === value;
  }) || null;
}

function showAchievementOrderSuggestions() {
  const query = achievementOrder.value.trim().toLocaleLowerCase("ru");
  const matches = achievementOrders
    .filter(item => item.name.toLocaleLowerCase("ru").includes(query))
    .slice(0, 7);
  renderSuggestionMenu(
    achievementOrder,
    achievementOrdersMenu,
    matches.map(item => ({ id: item.id, label: item.name, order: item })),
    item => {
      achievementOrder.value = item.order.name;
      selectedAchievementOrder = item.order;
    },
    function (item, button) {
      deleteAchievementReferenceItem("achievement_orders", item.order, button, {
        selected: () => selectedAchievementOrder,
        clear: function () {
          selectedAchievementOrder = null;
          achievementOrder.value = "";
        },
        reload: loadAchievementOrders,
        reopen: showAchievementOrderSuggestions,
        label: "Приказ"
      });
    }
  );

  const value = achievementOrder.value.trim();
  const exactMatch = achievementOrders.some(function (item) {
    return item.name.toLocaleLowerCase("ru") === query;
  });
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", () => addAchievementOrder(value, addOption));
    achievementOrdersMenu.append(addOption);
  }
}

async function addAchievementOrder(name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем новый приказ...";
  const { error } = await supabaseClient
    .from("achievement_orders")
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });
  if (error) {
    achievementMessage.textContent = "Не удалось сохранить приказ. Сначала обновите таблицы Supabase.";
    button.disabled = false;
    return;
  }
  await loadAchievementOrders(name);
  closeSuggestionMenu(achievementOrder, achievementOrdersMenu);
  achievementMessage.textContent = "Новый приказ добавлен в список";
}

achievementOrder.addEventListener("input", function () {
  chooseAchievementOrder();
  showAchievementOrderSuggestions();
});
achievementOrder.addEventListener("focus", showAchievementOrderSuggestions);
achievementOrder.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementOrder, achievementOrdersMenu);
  if (event.key === "ArrowDown" && !achievementOrdersMenu.hidden) {
    const firstOption = achievementOrdersMenu.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementOrder.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementOrder, achievementOrdersMenu), 120);
});

async function loadAchievementSubjects(selectedName = "") {
  const { data: loadedSubjects, error } = await supabaseClient
    .from("achievement_subjects")
    .select("id,name")
    .order("name");

  let storedSubjects = error ? [] : (loadedSubjects || []);
  if (!error && !storedSubjects.length) {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (userId) {
      const { data: addedSubjects, error: seedError } = await supabaseClient
        .from("achievement_subjects")
        .upsert(
          defaultAchievementSubjectNames.map(name => ({ user_id: userId, name: name })),
          { onConflict: "user_id,name" }
        )
        .select("id,name");
      if (!seedError && addedSubjects) storedSubjects = addedSubjects;
    }
  }

  if (error) {
    achievementSubjects = defaultAchievementSubjectNames.map(function (name) {
      return { id: null, name: name, builtIn: true };
    });
  } else {
    achievementSubjects = storedSubjects;
  }
  achievementSubjects.sort((a, b) => a.name.localeCompare(b.name, "ru"));

  if (selectedName) {
    achievementSubject.value = selectedName;
    chooseAchievementSubject();
  }
  if (document.activeElement === achievementSubject) showSubjectSuggestions();
}

function showSubjectSuggestions() {
  const query = achievementSubject.value.trim().toLocaleLowerCase("ru");
  const matches = achievementSubjects
    .filter(item => item.name.toLocaleLowerCase("ru").includes(query))
    .slice(0, 7);
  renderSuggestionMenu(
    achievementSubject,
    achievementSubjectNames,
    matches.map(item => ({ id: item.id, label: item.name, subject: item })),
    item => {
      achievementSubject.value = item.subject.name;
      selectedAchievementSubject = item.subject;
    },
    function (item, button) {
      deleteAchievementReferenceItem("achievement_subjects", item.subject, button, {
        selected: () => selectedAchievementSubject,
        clear: function () {
          selectedAchievementSubject = null;
          achievementSubject.value = "";
        },
        reload: loadAchievementSubjects,
        reopen: showSubjectSuggestions,
        label: "Предмет"
      });
    }
  );

  const value = achievementSubject.value.trim();
  const exactMatch = achievementSubjects.some(function (item) {
    return item.name.toLocaleLowerCase("ru") === query;
  });
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", function () {
      addAchievementSubject(value, addOption);
    });
    achievementSubjectNames.append(addOption);
  }
}

function chooseAchievementSubject() {
  const value = achievementSubject.value.trim().toLocaleLowerCase("ru");
  selectedAchievementSubject = achievementSubjects.find(function (item) {
    return item.name.toLocaleLowerCase("ru") === value;
  }) || null;
}

achievementSubject.addEventListener("input", function () {
  chooseAchievementSubject();
  showSubjectSuggestions();
});
achievementSubject.addEventListener("focus", showSubjectSuggestions);
achievementSubject.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementSubject, achievementSubjectNames);
  if (event.key === "ArrowDown" && !achievementSubjectNames.hidden) {
    const firstOption = achievementSubjectNames.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementSubject.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementSubject, achievementSubjectNames), 120);
});

async function addAchievementSubject(name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем новый предмет...";
  const { error } = await supabaseClient
    .from("achievement_subjects")
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });
  if (error) {
    achievementMessage.textContent = "Не удалось сохранить предмет: " + error.message;
    button.disabled = false;
    return;
  }
  await loadAchievementSubjects(name);
  closeSuggestionMenu(achievementSubject, achievementSubjectNames);
  achievementMessage.textContent = "Новый предмет добавлен в список";
}

async function loadAchievementTypes(selectedName = "") {
  const { data: loadedTypes, error } = await supabaseClient
    .from("achievement_types")
    .select("id,name")
    .order("name");

  let customTypes = error ? [] : (loadedTypes || []);
  if (!error) {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const userId = sessionData.session?.user?.id;
    const missingNames = customTypes.length ? [] : defaultAchievementTypeNames;
    if (userId && missingNames.length) {
      const { data: addedTypes, error: seedError } = await supabaseClient
        .from("achievement_types")
        .upsert(
          missingNames.map(name => ({ user_id: userId, name: name })),
          { onConflict: "user_id,name" }
        )
        .select("id,name");
      if (!seedError && addedTypes) customTypes = customTypes.concat(addedTypes);
    }
  }
  const byName = new Map();
  if (error) {
    defaultAchievementTypeNames.forEach(function (name) {
      byName.set(name.toLocaleLowerCase("ru"), { id: null, name: name, builtIn: true });
    });
  }
  customTypes.forEach(function (item) {
    byName.set(item.name.toLocaleLowerCase("ru"), item);
  });
  achievementTypes = Array.from(byName.values()).sort(function (a, b) {
    return a.name.localeCompare(b.name, "ru");
  });

  if (selectedName) {
    achievementType.value = selectedName;
    chooseAchievementType();
  }
  if (document.activeElement === achievementType) showAchievementTypeSuggestions();
}

function chooseAchievementType() {
  const value = achievementType.value.trim().toLocaleLowerCase("ru");
  selectedAchievementType = achievementTypes.find(function (item) {
    return item.name.toLocaleLowerCase("ru") === value;
  }) || null;
}

function showAchievementTypeSuggestions() {
  const value = achievementType.value.trim();
  const query = value.toLocaleLowerCase("ru");
  const matches = achievementTypes
    .filter(item => item.name.toLocaleLowerCase("ru").includes(query))
    .slice(0, 7);

  renderSuggestionMenu(
    achievementType,
    achievementTypesMenu,
    matches.map(item => ({ id: item.id, label: item.name, type: item })),
    function (item) {
      achievementType.value = item.type.name;
      selectedAchievementType = item.type;
    },
    function (item, button) {
      deleteAchievementType(item.type, button);
    }
  );

  const exactMatch = achievementTypes.some(function (item) {
    return item.name.toLocaleLowerCase("ru") === query;
  });
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", function () {
      addAchievementType(value, addOption);
    });
    achievementTypesMenu.append(addOption);
  }
}

async function addAchievementType(name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем новый вид достижения...";
  const { error } = await supabaseClient
    .from("achievement_types")
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });

  if (error) {
    achievementMessage.textContent = "Не удалось сохранить новый вид. Сначала обновите таблицы Supabase.";
    button.disabled = false;
    return;
  }

  await loadAchievementTypes(name);
  closeSuggestionMenu(achievementType, achievementTypesMenu);
  achievementMessage.textContent = "Новый вид достижения добавлен в список";
}

async function deleteAchievementType(item, button) {
  if (!(await AynaUI.confirm("Удалить вид достижения «" + item.name + "» из справочника?", { danger: true }))) return;
  button.disabled = true;
  const { error } = await supabaseClient.from("achievement_types").delete().eq("id", item.id);
  if (error) {
    achievementMessage.textContent = "Не удалось удалить вид достижения: " + error.message;
    button.disabled = false;
    return;
  }
  if (selectedAchievementType?.id === item.id) {
    selectedAchievementType = null;
    achievementType.value = "";
  }
  await loadAchievementTypes();
  showAchievementTypeSuggestions();
  achievementMessage.textContent = "Вид достижения удалён из списка";
}

achievementType.addEventListener("input", function () {
  chooseAchievementType();
  showAchievementTypeSuggestions();
});
achievementType.addEventListener("focus", showAchievementTypeSuggestions);
achievementType.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementType, achievementTypesMenu);
  if (event.key === "ArrowDown" && !achievementTypesMenu.hidden) {
    const firstOption = achievementTypesMenu.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementType.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementType, achievementTypesMenu), 120);
});

async function loadAchievementResults(selectedName = "") {
  const { data: loadedResults, error } = await supabaseClient
    .from("achievement_results")
    .select("id,name")
    .order("name");

  let customResults = error ? [] : (loadedResults || []);
  if (!error) {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const userId = sessionData.session?.user?.id;
    const missingNames = customResults.length ? [] : defaultAchievementResultNames;
    if (userId && missingNames.length) {
      const { data: addedResults, error: seedError } = await supabaseClient
        .from("achievement_results")
        .upsert(
          missingNames.map(name => ({ user_id: userId, name: name })),
          { onConflict: "user_id,name" }
        )
        .select("id,name");
      if (!seedError && addedResults) customResults = customResults.concat(addedResults);
    }
  }

  const byName = new Map();
  if (error) {
    defaultAchievementResultNames.forEach(function (name) {
      byName.set(name.toLocaleLowerCase("ru"), { id: null, name: name, builtIn: true });
    });
  }
  customResults.forEach(function (item) {
    byName.set(item.name.toLocaleLowerCase("ru"), item);
  });
  achievementResults = Array.from(byName.values()).sort(function (a, b) {
    return a.name.localeCompare(b.name, "ru", { numeric: true });
  });

  if (selectedName) {
    achievementResult.value = selectedName;
    chooseAchievementResult();
  }
  if (document.activeElement === achievementResult) showAchievementResultSuggestions();
}

function chooseAchievementResult() {
  const value = achievementResult.value.trim().toLocaleLowerCase("ru");
  selectedAchievementResult = achievementResults.find(function (item) {
    return item.name.toLocaleLowerCase("ru") === value;
  }) || null;
  updateAutomaticAchievementPoints();
}

function showAchievementResultSuggestions() {
  const value = achievementResult.value.trim();
  const query = value.toLocaleLowerCase("ru");
  const matches = achievementResults
    .filter(item => item.name.toLocaleLowerCase("ru").includes(query))
    .slice(0, 7);

  renderSuggestionMenu(
    achievementResult,
    achievementResultsMenu,
    matches.map(item => ({ id: item.id, label: item.name, result: item })),
    function (item) {
      achievementResult.value = item.result.name;
      selectedAchievementResult = item.result;
      achievementPointsManuallyEdited = false;
      updateAutomaticAchievementPoints();
    },
    function (item, button) {
      deleteAchievementResult(item.result, button);
    }
  );

  const exactMatch = achievementResults.some(function (item) {
    return item.name.toLocaleLowerCase("ru") === query;
  });
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", function () {
      addAchievementResult(value, addOption);
    });
    achievementResultsMenu.append(addOption);
  }
}

async function addAchievementResult(name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем новый результат...";
  const { error } = await supabaseClient
    .from("achievement_results")
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });

  if (error) {
    achievementMessage.textContent = "Не удалось сохранить новый результат. Сначала обновите таблицы Supabase.";
    button.disabled = false;
    return;
  }

  await loadAchievementResults(name);
  closeSuggestionMenu(achievementResult, achievementResultsMenu);
  achievementMessage.textContent = "Новый результат добавлен в список";
}

async function deleteAchievementResult(item, button) {
  if (!(await AynaUI.confirm("Удалить результат «" + item.name + "» из справочника?", { danger: true }))) return;
  button.disabled = true;
  const { error } = await supabaseClient.from("achievement_results").delete().eq("id", item.id);
  if (error) {
    achievementMessage.textContent = "Не удалось удалить результат: " + error.message;
    button.disabled = false;
    return;
  }
  if (selectedAchievementResult?.id === item.id) {
    selectedAchievementResult = null;
    achievementResult.value = "";
  }
  await loadAchievementResults();
  showAchievementResultSuggestions();
  achievementMessage.textContent = "Результат удалён из списка";
}

achievementResult.addEventListener("input", function () {
  chooseAchievementResult();
  showAchievementResultSuggestions();
});
achievementResult.addEventListener("focus", showAchievementResultSuggestions);
achievementResult.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeSuggestionMenu(achievementResult, achievementResultsMenu);
  if (event.key === "ArrowDown" && !achievementResultsMenu.hidden) {
    const firstOption = achievementResultsMenu.querySelector("button");
    if (firstOption) {
      event.preventDefault();
      firstOption.focus();
    }
  }
});
achievementResult.addEventListener("blur", function () {
  setTimeout(() => closeSuggestionMenu(achievementResult, achievementResultsMenu), 120);
});

async function loadLocationReference(reference, selectedName = "") {
  const { data, error } = await supabaseClient.from(reference.table).select("id,name").order("name");
  reference.items = error ? [] : (data || []);
  if (selectedName) {
    reference.input.value = selectedName;
    chooseLocationReference(reference);
  }
  if (document.activeElement === reference.input) showLocationSuggestions(reference);
}

function chooseLocationReference(reference) {
  const value = reference.input.value.trim().toLocaleLowerCase("ru");
  reference.selected = reference.items.find(item => item.name.toLocaleLowerCase("ru") === value) || null;
}

function showLocationSuggestions(reference) {
  const value = reference.input.value.trim();
  const query = value.toLocaleLowerCase("ru");
  const matches = reference.items.filter(item => item.name.toLocaleLowerCase("ru").includes(query)).slice(0, 7);
  renderSuggestionMenu(
    reference.input,
    reference.menu,
    matches.map(item => ({ id: item.id, label: item.name, referenceItem: item })),
    function (item) {
      reference.input.value = item.referenceItem.name;
      reference.selected = item.referenceItem;
    },
    function (item, button) {
      deleteAchievementReferenceItem(reference.table, item.referenceItem, button, {
        selected: () => reference.selected,
        clear: function () {
          reference.selected = null;
          reference.input.value = "";
        },
        reload: () => loadLocationReference(reference),
        reopen: () => showLocationSuggestions(reference),
        label: reference.label
      });
    }
  );
  const exactMatch = reference.items.some(item => item.name.toLocaleLowerCase("ru") === query);
  if (value && !exactMatch) {
    const addOption = document.createElement("button");
    addOption.type = "button";
    addOption.className = "student-suggestion-option suggestion-add-option";
    addOption.textContent = "+ Добавить «" + value + "» в список";
    addOption.addEventListener("mousedown", event => event.preventDefault());
    addOption.addEventListener("click", () => addLocationReference(reference, value, addOption));
    reference.menu.append(addOption);
  }
}

async function addLocationReference(reference, name, button) {
  const userId = await getCurrentUserId(achievementMessage);
  if (!userId) return;
  button.disabled = true;
  achievementMessage.textContent = "Добавляем значение в справочник...";
  const { error } = await supabaseClient
    .from(reference.table)
    .upsert({ user_id: userId, name: name }, { onConflict: "user_id,name" });
  if (error) {
    achievementMessage.textContent = "Не удалось сохранить значение. Сначала обновите таблицы Supabase.";
    button.disabled = false;
    return;
  }
  await loadLocationReference(reference, name);
  closeSuggestionMenu(reference.input, reference.menu);
  achievementMessage.textContent = reference === achievementOrganizerReference
    ? ""
    : reference.label + " добавлен(а) в список";
}

[achievementCountryReference, achievementCityReference, achievementOrganizerReference].forEach(function (reference) {
  reference.input.addEventListener("input", function () {
    chooseLocationReference(reference);
    showLocationSuggestions(reference);
  });
  reference.input.addEventListener("focus", () => showLocationSuggestions(reference));
  reference.input.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeSuggestionMenu(reference.input, reference.menu);
    if (event.key === "ArrowDown" && !reference.menu.hidden) {
      const firstOption = reference.menu.querySelector("button");
      if (firstOption) {
        event.preventDefault();
        firstOption.focus();
      }
    }
  });
  reference.input.addEventListener("blur", function () {
    setTimeout(() => closeSuggestionMenu(reference.input, reference.menu), 120);
  });
});

const achievementColumns = [
  ["last_name", "Фамилия"],
  ["first_name", "Имя"],
  ["middle_name", "Отчество"],
  ["class_name", "Класс"],
  ["event_name", "Наименование мероприятия"],
  ["event_stage", "Уровень мероприятия"],
  ["result", "Место / результат"],
  ["event_date", "Дата мероприятия"]
];

const achievementExportDatabaseName = "ayna-achievement-export";
const achievementExportStoreName = "settings";
const achievementExportSessionInterval = 30 * 60 * 1000;
let achievementExportDirectory = null;
let achievementExportFileName = "";
let lastAchievementExportAt = 0;

function openAchievementExportDatabase() {
  return new Promise(function (resolve, reject) {
    const request = indexedDB.open(achievementExportDatabaseName, 1);
    request.onupgradeneeded = function () {
      if (!request.result.objectStoreNames.contains(achievementExportStoreName)) {
        request.result.createObjectStore(achievementExportStoreName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadStoredAchievementDirectory() {
  const database = await openAchievementExportDatabase();
  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(achievementExportStoreName, "readonly");
    const request = transaction.objectStore(achievementExportStoreName).get("directory");
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function storeAchievementDirectory(directory) {
  const database = await openAchievementExportDatabase();
  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(achievementExportStoreName, "readwrite");
    transaction.objectStore(achievementExportStoreName).put(directory, "directory");
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}

async function loadStoredAchievementExportSession() {
  const database = await openAchievementExportDatabase();
  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(achievementExportStoreName, "readonly");
    const request = transaction.objectStore(achievementExportStoreName).get("export-session");
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function storeAchievementExportSession() {
  const database = await openAchievementExportDatabase();
  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(achievementExportStoreName, "readwrite");
    transaction.objectStore(achievementExportStoreName).put({
      fileName: achievementExportFileName,
      lastExportAt: lastAchievementExportAt
    }, "export-session");
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}

async function ensureAchievementExportDirectory() {
  if (!window.showDirectoryPicker) {
    throw new Error("Выбор папки поддерживается в Google Chrome или Microsoft Edge");
  }
  if (achievementExportDirectory) {
    const permission = await achievementExportDirectory.queryPermission({ mode: "readwrite" });
    if (permission === "granted") return achievementExportDirectory;
    if (await achievementExportDirectory.requestPermission({ mode: "readwrite" }) === "granted") {
      return achievementExportDirectory;
    }
  }
  achievementExportDirectory = await window.showDirectoryPicker({ mode: "readwrite" });
  achievementExportFileName = "";
  lastAchievementExportAt = 0;
  await storeAchievementDirectory(achievementExportDirectory);
  await storeAchievementExportSession();
  return achievementExportDirectory;
}

async function getAchievementExportRows() {
  const { data, error } = await supabaseClient
    .from("achievements")
    .select("*,student:students(middle_name)")
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map(item => ({ ...item, event_date: getAchievementDate(item), middle_name: item.student?.middle_name }));
}

async function writeAchievementsExcel(directory) {
  const achievements = await getAchievementExportRows();
  const rows = achievements.map(function (achievement) {
    const row = {};
    achievementColumns.forEach(function ([key, label]) {
      row[label] = key === "cost" ? achievement[key] : formatAchievementCell(key, achievement[key]);
    });
    return row;
  });
  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: achievementColumns.map(([, label]) => label)
  });
  worksheet["!cols"] = achievementColumns.map(function ([, label]) {
    const longest = Math.max(label.length, ...rows.map(row => String(row[label] ?? "").length));
    return { wch: Math.min(Math.max(longest + 2, 12), 42) };
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Результаты рейтинга");
  const content = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const now = new Date();
  const twoDigits = value => String(value).padStart(2, "0");
  const nowTimestamp = now.getTime();
  let createdNewFile = false;
  if (
    !achievementExportFileName.startsWith("Результаты рейтинга ") ||
    !lastAchievementExportAt ||
    nowTimestamp - lastAchievementExportAt > achievementExportSessionInterval
  ) {
    createdNewFile = true;
    achievementExportFileName = "Результаты рейтинга " +
      twoDigits(now.getDate()) + "-" +
      twoDigits(now.getMonth() + 1) + "-" +
      now.getFullYear() + " " +
      twoDigits(now.getHours()) + "-" +
      twoDigits(now.getMinutes()) + "-" +
      twoDigits(now.getSeconds()) + ".xlsx";
  }
  const fileHandle = await directory.getFileHandle(achievementExportFileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
  lastAchievementExportAt = nowTimestamp;
  await storeAchievementExportSession();
  return {
    count: achievements.length,
    createdNewFile,
    fileName: achievementExportFileName
  };
}

async function syncAchievementExportIfReady() {
  if (!achievementExportDirectory) return { status: "folder-not-selected" };
  if (await achievementExportDirectory.queryPermission({ mode: "readwrite" }) !== "granted") {
    return { status: "permission-required" };
  }
  try {
    const result = await writeAchievementsExcel(achievementExportDirectory);
    return { status: "saved", ...result };
  } catch (error) {
    console.warn("Не удалось автоматически обновить Excel", error);
    return { status: "error", error };
  }
}

Promise.all([loadStoredAchievementDirectory(), loadStoredAchievementExportSession()])
  .then(function ([directory, session]) {
    achievementExportDirectory = directory;
    achievementExportFileName = session?.fileName || "";
    lastAchievementExportAt = Number(session?.lastExportAt) || 0;
    if (directory) {
      achievementExportMessage.textContent = "";
      achievementExportSummary.textContent = directory.name;
      finishAchievementsButton.textContent = "Изменить папку";
    }
  })
  .catch(error => console.warn("Не удалось восстановить настройки экспорта", error));

finishAchievementsButton.addEventListener("click", async function () {
  finishAchievementsButton.disabled = true;
  achievementExportMessage.textContent = "Выберите папку для сохранения файлов...";
  try {
    if (!window.showDirectoryPicker) {
      throw new Error("Выбор папки поддерживается в Google Chrome или Microsoft Edge");
    }
    achievementExportDirectory = await window.showDirectoryPicker({ mode: "readwrite" });
    achievementExportFileName = "";
    lastAchievementExportAt = 0;
    await storeAchievementDirectory(achievementExportDirectory);
    await storeAchievementExportSession();
    achievementExportPanel.classList.remove("needs-attention");
    achievementExportMessage.textContent = "";
    achievementExportSummary.textContent = achievementExportDirectory.name;
    finishAchievementsButton.textContent = "Изменить папку";
  } catch (error) {
    if (error.name !== "AbortError") achievementExportMessage.textContent = "Ошибка выбора папки: " + error.message;
    else achievementExportMessage.textContent = "Выбор папки отменён";
  } finally {
    finishAchievementsButton.disabled = false;
  }
});

function formatAchievementCell(key, value) {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "cost") {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "KZT",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 2
    }).format(value);
  }
  if (key === "event_date") {
    return new Date(value + "T00:00:00").toLocaleDateString("ru-RU");
  }
  if (key === "last_name" || key === "first_name" || key === "supervisor_name") {
    return normalizePersonName(value);
  }
  return String(value);
}

function fillAchievementForm(achievement) {
  selectedAchievementStudent = achievementStudents.find(item => item.id === achievement.student_id) || {
    id: achievement.student_id,
    last_name: achievement.last_name,
    first_name: achievement.first_name,
    class_name: achievement.class_name
  };
  achievementLastName.value = achievement.last_name || "";
  achievementFirstName.value = achievement.first_name || "";
  achievementClass.value = achievement.class_name || "";
  selectedAchievementEvent = achievementEvents.find(item => item.id === achievement.event_id) || {
    id: achievement.event_id,
    name: achievement.event_name
  };
  achievementEventName.value = achievement.event_name || "";
  selectedAchievementSubject = achievement.subject
    ? achievementSubjects.find(item => item.id === achievement.subject_id || item.name === achievement.subject) || { id: achievement.subject_id, name: achievement.subject }
    : null;
  achievementSubject.value = achievement.subject || "";
  selectedAchievementOrder = achievement.order_reference
    ? achievementOrders.find(item => item.name === achievement.order_reference) || { name: achievement.order_reference }
    : null;
  achievementOrder.value = achievement.order_reference || "";
  document.querySelector("#achievement-cost").value = achievement.cost ?? "";
  achievementLevel.value = achievement.achievement_level || "";
  syncAchievementStageOptions();
  achievementStage.value = achievement.event_stage || "";
  selectedAchievementType = achievementTypes.find(item => item.name === achievement.project_name) || { name: achievement.project_name };
  achievementType.value = achievement.project_name || "";
  document.querySelector("#achievement-academic-type").value = achievement.academic_type || "";
  selectedAchievementResult = achievementResults.find(item => item.name === achievement.result) || { name: achievement.result };
  achievementResult.value = achievement.result || "";
  achievementPointsManuallyEdited = achievement.manual_points !== null && achievement.manual_points !== undefined;
  achievementPoints.value = achievementPointsManuallyEdited ? achievement.manual_points : "";
  achievementPoints.readOnly = true;
  editAchievementPointsButton.textContent = "Редактировать";
  updateAutomaticAchievementPoints();
  document.querySelector("#achievement-format").value = achievement.event_format || "";
  achievementSupervisor.value = achievement.supervisor_name || "";
  originalAchievementSupervisors = achievementSupervisorNames();
  if (originalAchievementSupervisors.length) {
    achievementSupervisor.value = originalAchievementSupervisors.join("; ") + "; ";
  }
  achievementOrganizerReference.selected = achievement.organizers ? { name: achievement.organizers } : null;
  achievementOrganizers.value = achievement.organizers || "";
  achievementCountryReference.selected = achievement.country ? { name: achievement.country } : null;
  achievementCountry.value = achievement.country || "";
  achievementCityReference.selected = achievement.city ? { name: achievement.city } : null;
  achievementCity.value = achievement.city || "";
  achievementDateInput.value = getAchievementDate(achievement);
  achievementEndDateInput.value = achievement.event_end_date || "";
  achievementDirection.value = achievement.direction || "";
  document.querySelector("#achievement-link").value = achievement.link_url || "";
  saveAchievementFormDraft();
}

function stopAchievementEditing() {
  editingAchievementId = null;
  saveAchievementButton.textContent = "Сохранить результат";
  cancelAchievementEditButton.hidden = true;
}

let loadedAchievements = [];
let achievementSortKey = "event_date";
let achievementSortDirection = "desc";

function refreshAchievementFilterOptions() {
  const selectedValues = new Map(
    Array.from(achievementColumnFilters.querySelectorAll("[data-key]"), control => [control.dataset.key, control.value])
  );
  const columns = [...achievementColumns.filter(([key]) => key !== "link_url"), ["event_end_date", "Период: по"]];
  const controls = columns.map(function ([key, label]) {
    const wrapper = document.createElement("label");
    wrapper.textContent = key === "event_date" ? "Период: с" : label;
    let control;
    if (key === "event_date" || key === "event_end_date") {
      control = document.createElement("input");
      control.type = "date";
    } else {
      control = document.createElement("select");
      control.append(new Option("Все", ""));
      if (key === "cost") {
        control.append(new Option("Бесплатно", "free"), new Option("Платно", "paid"));
      } else {
        const values = Array.from(new Set(loadedAchievements.map(item => item[key]).filter(value => value !== null && value !== undefined && value !== "")))
          .sort((a, b) => String(a).localeCompare(String(b), "ru", { numeric: true }));
        values.forEach(value => control.append(new Option(formatAchievementCell(key, value), String(value))));
      }
    }
    control.dataset.key = key;
    control.value = selectedValues.get(key) || "";
    control.addEventListener("input", renderAchievementsTable);
    wrapper.append(control);
    return wrapper;
  });
  achievementColumnFilters.replaceChildren(...controls);
}

function getVisibleAchievements() {
  const search = achievementTableSearch.value.trim().toLocaleLowerCase("ru");
  const filtered = loadedAchievements.filter(function (item) {
    const searchableText = achievementColumns
      .map(([key]) => item[key] ?? "")
      .join(" ")
      .toLocaleLowerCase("ru");
    if (search && !searchableText.includes(search)) return false;
    return Array.from(achievementColumnFilters.querySelectorAll("[data-key]")).every(function (control) {
      if (!control.value) return true;
      const key = control.dataset.key;
      if (key === "cost") {
        const paid = Number(item.cost || 0) > 0;
        return control.value === "paid" ? paid : !paid;
      }
      if (key === "event_date") return (item.event_end_date || item.event_date || "") >= control.value;
      if (key === "event_end_date") return (item.event_date || item.event_end_date || "") <= control.value;
      return String(item[key] ?? "") === control.value;
    });
  });

  return filtered.sort(function (a, b) {
    const left = a[achievementSortKey] ?? "";
    const right = b[achievementSortKey] ?? "";
    const comparison = typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right), "ru", { numeric: true });
    return achievementSortDirection === "asc" ? comparison : -comparison;
  });
}

function renderAchievementsTable() {
  const achievements = getVisibleAchievements();
  if (!loadedAchievements.length) {
    achievementsList.textContent = "Результатов пока нет";
    return;
  }
  if (!achievements.length) {
    achievementsList.textContent = "По выбранным фильтрам записей нет";
    return;
  }

  const table = document.createElement("table");
  table.className = "achievement-table";
  const head = document.createElement("thead");
  const headRow = document.createElement("tr");

  achievementColumns.forEach(function ([key, label]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    const sortButton = document.createElement("button");
    sortButton.type = "button";
    sortButton.className = "achievement-sort-button";
    sortButton.textContent = label + (achievementSortKey === key
      ? (achievementSortDirection === "asc" ? " ↑" : " ↓")
      : "");
    sortButton.addEventListener("click", function () {
      if (achievementSortKey === key) {
        achievementSortDirection = achievementSortDirection === "asc" ? "desc" : "asc";
      } else {
        achievementSortKey = key;
        achievementSortDirection = "asc";
      }
      renderAchievementsTable();
    });
    cell.append(sortButton);
    headRow.append(cell);
  });
  const actionsHead = document.createElement("th");
  actionsHead.scope = "col";
  actionsHead.textContent = "Действия";
  headRow.append(actionsHead);
  head.append(headRow);

  const body = document.createElement("tbody");
  achievements.forEach(function (achievement) {
    const row = document.createElement("tr");
    achievementColumns.forEach(function ([key]) {
      const cell = document.createElement("td");
      if (key === "link_url" && achievement[key]) {
        const link = document.createElement("a");
        link.href = achievement[key];
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Открыть";
        cell.append(link);
      } else {
        cell.textContent = formatAchievementCell(key, achievement[key]);
      }
      row.append(cell);
    });

    const actionsCell = document.createElement("td");
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary-button compact-button";
    editButton.textContent = "Редактировать";
    editButton.addEventListener("click", function () {
      fillAchievementForm(achievement);
      editingAchievementId = achievement.id;
      saveAchievementButton.textContent = "Сохранить изменения";
      cancelAchievementEditButton.hidden = false;
      achievementMessage.textContent = "Измените нужные данные и нажмите «Сохранить изменения»";
      achievementForm.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button compact-button";
    deleteButton.textContent = "Удалить";
    deleteButton.addEventListener("click", async function () {
      if (!(await AynaUI.confirm("Удалить этот результат из рейтинга?", { danger: true }))) return;
      deleteButton.disabled = true;
      const { error: deleteError } = await supabaseClient
        .from("achievements")
        .delete()
        .eq("id", achievement.id);
      if (deleteError) {
        alert("Ошибка удаления: " + deleteError.message);
        deleteButton.disabled = false;
        return;
      }
      row.remove();
      loadedAchievements = loadedAchievements.filter(item => item.id !== achievement.id);
      refreshAchievementFilterOptions();
      renderAchievementsTable();
      await syncAchievementExportIfReady();
    });
    actionsCell.append(editButton, deleteButton);
    row.append(actionsCell);
    body.append(row);
  });

  table.append(head, body);
  achievementsList.replaceChildren(table);
}

async function loadAchievements() {
  if (tvLeaderboardGroupMode.value === "direction") void loadLeaderboardDirections();
  achievementsList.textContent = "Загрузка...";
  const { data, error } = await supabaseClient
    .from("achievements")
    .select("*,student:students(middle_name)")
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) {
    achievementsList.textContent = "Ошибка: " + error.message;
    return;
  }
  loadedAchievements = (data || []).map(item => ({
    ...item,
    event_date: getAchievementDate(item),
    middle_name: item.student?.middle_name,
    class_name: AynaClass.normalize(item.class_name)
  }));
  refreshAchievementFilterOptions();
  renderAchievementsTable();
}

loadAchievementsButton.addEventListener("click", loadAchievements);

achievementTableSearch.addEventListener("input", renderAchievementsTable);

resetAchievementFilters.addEventListener("click", function () {
  achievementTableSearch.value = "";
  achievementColumnFilters.querySelectorAll("[data-key]").forEach(control => { control.value = ""; });
  renderAchievementsTable();
});

copyLastAchievementButton.addEventListener("click", async function () {
  copyLastAchievementButton.disabled = true;
  achievementMessage.textContent = "Загружаем последнюю запись...";

  const { data: rows, error } = await supabaseClient
    .from("achievements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1);

  copyLastAchievementButton.disabled = false;
  if (error) {
    achievementMessage.textContent = "Ошибка: " + error.message;
    return;
  }
  if (!rows?.length) {
    achievementMessage.textContent = "В базе пока нет достижений";
    return;
  }

  const last = rows[0];
  stopAchievementEditing();
  fillAchievementForm(last);
  achievementMessage.textContent = "Данные последней записи перенесены. Измените нужные поля и сохраните новое достижение";
  achievementLastName.focus();
});

cancelAchievementEditButton.addEventListener("click", function () {
  achievementForm.reset();
  achievementFormDraft = null;
  syncAchievementStageOptions();
  resetAchievementStudentSelection();
  achievementPointsManuallyEdited = false;
  achievementPoints.readOnly = true;
  editAchievementPointsButton.textContent = "Редактировать";
  stopAchievementEditing();
  achievementMessage.textContent = "Редактирование отменено";
});

achievementForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  chooseAchievementStudent();
  if (!selectedAchievementStudent) {
    achievementMessage.textContent = "Выберите существующего ученика из подсказок";
    (achievementLastName.value.trim() ? achievementFirstName : achievementLastName).focus();
    return;
  }
  const direction = achievementDirection.value.trim().replace(/\s+/g, " ");
  if (!direction) {
    achievementMessage.textContent = "Укажите направление";
    achievementDirection.focus();
    return;
  }
  chooseAchievementResult();
  if (!selectedAchievementResult) {
    achievementMessage.textContent = "Выберите место или результат из списка";
    achievementResult.focus();
    showAchievementResultSuggestions();
    return;
  }
  const eventDate = achievementDateInput.value;
  const eventEndDate = achievementEndDateInput.value;
  if (!isRankingImportDate(eventDate) || !isRankingImportDate(eventEndDate) || eventEndDate < eventDate) {
    achievementMessage.textContent = "Дата окончания не может быть раньше даты начала";
    achievementEndDateInput.focus();
    return;
  }

  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData.session) {
    achievementMessage.textContent = "Сначала войдите в аккаунт";
    return;
  }

  const entry = {
    student_id: selectedAchievementStudent.id,
    direction,
    event_stage: achievementStage.value,
    result: selectedAchievementResult.name,
    event_date: eventDate,
    event_end_date: eventEndDate
  };
  const wasEditing = Boolean(editingAchievementId);
  let saveRequest;
  if (wasEditing) {
    const original = loadedAchievements.find(item => item.id === editingAchievementId);
    const changes = {
      ...entry,
      last_name: selectedAchievementStudent.last_name,
      first_name: selectedAchievementStudent.first_name,
      class_name: selectedAchievementStudent.class_name,
      achievement_level: entry.event_stage
    };
    if (original?.direction && original.event_name === original.direction && !original.event_id) {
      changes.event_name = direction;
    }
    saveRequest = supabaseClient.from("achievements").update(changes).eq("id", editingAchievementId);
  } else {
    saveRequest = supabaseClient.rpc("add_ranking_achievements", { entries: [entry] });
  }

  saveAchievementButton.disabled = true;
  achievementMessage.textContent = wasEditing ? "Сохраняем изменения..." : "Сохраняем...";
  let error, data;
  try {
    ({ data, error } = await AynaUI.withTimeout(saveRequest, 20000));
  } catch (requestError) {
    error = requestError;
  } finally {
    saveAchievementButton.disabled = false;
  }

  if (error?.code === "23505" || (!error && !wasEditing && data?.added === 0)) {
    achievementMessage.textContent = "Такое достижение этого ученика уже сохранено";
    AynaUI.notify(achievementMessage.textContent, "warning");
    return;
  }
  if (error) {
    achievementMessage.textContent = "Ошибка: " + error.message;
    AynaUI.notify(achievementMessage.textContent, "error");
    return;
  }

  AynaUI.notify(wasEditing ? "Изменения сохранены" : "Достижение сохранено", "success");

  try {
    localStorage.setItem("ayna-achievements-updated", String(Date.now()));
  } catch (_error) {
    // Сохранение достижения не должно зависеть от доступности localStorage.
  }

  achievementForm.reset();
  achievementPointsManuallyEdited = false;
  achievementPoints.readOnly = true;
  editAchievementPointsButton.textContent = "Редактировать";
  achievementFormDraft = null;
  syncAchievementStageOptions();
  resetAchievementStudentSelection();
  selectedAchievementEvent = null;
  closeSuggestionMenu(achievementEventName, achievementEventNames);
  selectedAchievementOrder = null;
  closeSuggestionMenu(achievementOrder, achievementOrdersMenu);
  selectedAchievementSubject = null;
  closeSuggestionMenu(achievementSubject, achievementSubjectNames);
  selectedAchievementType = null;
  closeSuggestionMenu(achievementType, achievementTypesMenu);
  selectedAchievementResult = null;
  closeSuggestionMenu(achievementResult, achievementResultsMenu);
  closeSuggestionMenu(achievementSupervisor, achievementSupervisors);
  achievementOrganizerReference.selected = null;
  closeSuggestionMenu(achievementOrganizers, achievementOrganizersMenu);
  achievementCountryReference.selected = null;
  closeSuggestionMenu(achievementCountry, achievementCountriesMenu);
  achievementCityReference.selected = null;
  closeSuggestionMenu(achievementCity, achievementCitiesMenu);
  stopAchievementEditing();
  loadAchievements();
  const exportResult = await syncAchievementExportIfReady();
  const savedText = wasEditing ? "Изменения сохранены." : "Результат сохранён.";
  if (exportResult.status === "saved") {
    achievementMessage.textContent = exportResult.createdNewFile
      ? savedText + " Создан новый Excel-файл: " + exportResult.fileName
      : savedText + " Excel-файл обновлён: " + exportResult.fileName;
  } else if (exportResult.status === "folder-not-selected") {
    achievementMessage.textContent = savedText + " Excel-копия не создана: папка не выбрана.";
  } else if (exportResult.status === "permission-required") {
    achievementMessage.textContent = savedText + " Excel-копия не обновлена: нет доступа к папке.";
  } else {
    achievementMessage.textContent = savedText + " Excel обновить не удалось";
  }
});

async function restoreSession() {
  const { data } =
    await supabaseClient.auth.getSession();

  updateAuthView(data.session);
}

const googleRanking = AynaGoogleRanking.mount({
  client: supabaseClient,
  readReferenceRows: getRankingImportReferenceRows,
  levels: achievementScopeOrder,
  normalizeClass: AynaClass.normalize,
  onImported() {
    try {
      localStorage.setItem("ayna-achievements-updated", String(Date.now()));
    } catch (_error) {
      // Обновление рейтинга не зависит от доступности localStorage.
    }
    void loadAchievements();
    void loadAchievementEvents();
    void syncAchievementExportIfReady();
  }
});

applyAchievementFieldSettings();
restoreSession();
