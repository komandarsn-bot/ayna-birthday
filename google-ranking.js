const AynaGoogleRanking = (function () {
  "use strict";

  const sheetIdPattern = /^[A-Za-z0-9_-]{20,120}$/;
  const headers = {
    full: ["ФИ", "ФИО"],
    className: ["Класс с литерой", "Класс"],
    direction: ["Направление"],
    level: ["Уровень", "Уровень мероприятия"],
    result: ["Результат для платформы AYNA"],
    start: ["Дата начало проведения", "Дата начала проведения"],
    end: ["Дата окончания проведения"]
  };

  const clean = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ");
  const key = value => clean(value).toLocaleLowerCase("ru");
  const spreadsheetUrl = id => `https://docs.google.com/spreadsheets/d/${id}/edit`;
  const kazakhLetters = { ә: "а", ғ: "г", қ: "к", ң: "н", ө: "о", ұ: "у", ү: "у", і: "и", i: "и", ё: "е" };
  const nameVariant = value => key(value).replace(/[әғқңөүұіiё]/gu, letter => kazakhLetters[letter]);

  function spreadsheetId(value) {
    try {
      const url = new URL(value.trim());
      if (url.origin !== "https://docs.google.com" || url.username || url.password) return null;
      const id = /^\/spreadsheets\/(?:u\/\d+\/)?d\/([^/]+)(?:\/|$)/.exec(url.pathname)?.[1];
      return sheetIdPattern.test(id || "") ? id : null;
    } catch (_error) {
      return null;
    }
  }

  function eventDate(value) {
    if (typeof value === "number") {
      if (!Number.isFinite(value) || value < 2 || value >= 2958466) return "";
      return new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000).toISOString().slice(0, 10);
    }
    const text = clean(value);
    const local = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(text);
    const date = local ? `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}` : text;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
    const parsed = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : "";
  }

  function award(value, allowed) {
    const normalized = key(value).replace(/ё/gu, "е");
    const position = /^(1|2|3|4|i|ii|iii|iv|і|іі|ііі|іv)(?:\s*[-–—]?\s*(?:место|орын))?$/.exec(normalized);
    if (position) {
      const place = { i: 1, ii: 2, iii: 3, iv: 4 }[position[1].replace(/і/gu, "i")] || Number(position[1]);
      return place === 4 ? "Сертификат" : `${place} место`;
    }
    const top = /^(?:топ|top)[\s-]*(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(normalized);
    if (top && Number(top[1]) >= 6 && Number(top[2] || top[1]) <= 20 && Number(top[2] || top[1]) >= Number(top[1])) {
      return "Сертификат";
    }
    return allowed.get(normalized);
  }

  function headerColumns(row) {
    const headings = row.map(key);
    return Object.fromEntries(Object.entries(headers).map(([name, aliases]) => [name, headings.findIndex(item => aliases.some(alias => key(alias) === item))]));
  }

  function studentDirectory(students, normalizeClass, nameKey) {
    const names = new Map();
    for (const student of students) {
      const last = nameKey(student.last_name);
      const first = nameKey(student.first_name);
      const middle = nameKey(student.middle_name);
      const nameOrders = [`${last} ${first}`, `${first} ${last}`];
      if (middle) nameOrders.push(`${last} ${first} ${middle}`, `${first} ${middle} ${last}`, `${first} ${last} ${middle}`);
      for (const name of new Set(nameOrders)) {
        const lookup = `${normalizeClass(student.class_name)}|${name}`;
        if (!names.has(lookup)) names.set(lookup, []);
        names.get(lookup).push(student);
      }
    }
    return names;
  }

  function prepareRows(sheets, students, levels, awards, normalizeClass) {
    const names = studentDirectory(students, normalizeClass, key);
    const nameVariants = studentDirectory(students, normalizeClass, nameVariant);
    const levelByName = new Map(levels.map(level => [key(level), level]));
    const allowed = new Map(["1 место", "2 место", "3 место", "Абсолютный чемпион", "Благодарственное письмо",
      "Грамота", "Почётная грамота", "Сертификат", ...awards].map(name => [key(name).replace(/ё/gu, "е"), name]));
    const records = [];
    const recordLabels = [];
    const issues = [];
    let skippedRows = 0;
    let skippedTabs = 0;
    for (const { title, rows } of sheets) {
      const scan = rows.slice(0, 15).map(headerColumns);
      const header = scan.findIndex(columns => Object.values(columns).every(index => index >= 0));
      if (header < 0) {
        if (!rows.some(row => row.some(value => clean(value)))) continue;
        skippedTabs++;
        const candidate = scan.find(columns => columns.full >= 0 && columns.className >= 0)
          || scan.find(columns => Object.values(columns).filter(index => index >= 0).length >= 3);
        const missing = candidate && Object.keys(headers).filter(name => candidate[name] < 0).map(name => headers[name][0]);
        issues.push(missing
          ? `Вкладка «${title}» пропущена. Нет столбцов «${missing.join("», «")}».`
          : `Вкладка «${title}» пропущена. Не найдены заголовки для импорта достижений.`);
        continue;
      }
      const columns = scan[header];
      for (let index = header + 1; index < rows.length; index++) {
        const row = rows[index];
        const text = field => clean(row[columns[field]]);
        if (!Object.keys(headers).some(field => text(field))) continue;
        const className = normalizeClass(text("className"));
        const name = text("full");
        const direction = text("direction");
        const description = [name, className, direction].filter(Boolean).join(", ");
        const label = `«${title}», строка ${index + 1}${description ? ` (${description})` : ""}`;
        const sourceAward = text("result");
        if (!sourceAward) {
          skippedRows++;
          issues.push(`${label} — не заполнен «Результат для платформы AYNA».`);
          continue;
        }
        const matches = names.get(`${className}|${key(name)}`) || nameVariants.get(`${className}|${nameVariant(name)}`) || [];
        const start = eventDate(row[columns.start]);
        const end = eventDate(row[columns.end]);
        const result = award(sourceAward, allowed);
        const level = levelByName.get(key(text("level")));
        const reasons = [];
        if (!name) reasons.push("не заполнен ФИ");
        if (!className) reasons.push("не заполнен класс");
        if (name && className && matches.length !== 1) reasons.push(matches.length ? "найдено несколько учеников" : "ученик с таким именем и классом не найден");
        if (!direction || direction.length > 300) reasons.push("проверьте направление");
        if (!level) reasons.push("проверьте уровень мероприятия");
        if (!result || result.length > 120) reasons.push("проверьте награду");
        if (!start) reasons.push("проверьте дату начала");
        if (!end) reasons.push("проверьте дату окончания");
        if (start && end && end < start) reasons.push("дата окончания раньше начала");
        if (reasons.length) {
          skippedRows++;
          issues.push(`${label} — ${reasons.join(", ")}.`);
          continue;
        }
        recordLabels.push(label);
        records.push({ sheet_name: title, row_number: index + 1, student_id: matches[0].id, direction,
          event_stage: level, result, event_date: start, event_end_date: end });
      }
    }
    return { records, recordLabels, issues, skippedRows, skippedTabs };
  }

  async function readWorkbook(blob) {
    const workbook = XLSX.read(await blob.arrayBuffer(), { type: "array" });
    return workbook.SheetNames.flatMap((title, index) => {
      const sheet = workbook.Sheets[title];
      if (!sheet?.["!ref"] || workbook.Workbook?.Sheets?.[index]?.Hidden) return [];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: "", blankrows: true });
      return [{ title, rows }];
    });
  }

  function mount({ client, readReferenceRows, levels, normalizeClass, onImported }) {
    const form = document.querySelector("#google-ranking-form");
    const input = document.querySelector("#google-ranking-url");
    const save = document.querySelector("#save-google-ranking-source");
    const refresh = document.querySelector("#refresh-google-ranking");
    const sourceLink = document.querySelector("#open-google-ranking-source");
    const message = document.querySelector("#google-ranking-message");
    const review = document.querySelector("#google-ranking-review");
    const details = review.querySelector("ul");
    let owner;
    let savedId;
    let busy = false;
    let ready = false;
    let sessionVersion = 0;

    function updateControls() {
      input.disabled = !ready || busy;
      save.disabled = input.disabled || (!input.value.trim() && !savedId);
      refresh.disabled = input.disabled || !input.value.trim();
    }

    function setSavedSource(id) {
      savedId = id;
      sourceLink.hidden = !id;
      sourceLink.href = id ? spreadsheetUrl(id) : "#";
    }

    function renderReview(issues) {
      details.replaceChildren();
      for (const issue of issues) {
        const item = document.createElement("li");
        item.textContent = issue;
        details.append(item);
      }
      review.hidden = !issues.length;
      review.open = Boolean(issues.length);
    }

    async function loadSource(userId) {
      const version = ++sessionVersion;
      owner = userId;
      setSavedSource(null);
      ready = busy = false;
      input.value = message.textContent = "";
      renderReview([]);
      updateControls();
      if (!userId) return;
      const { data, error } = await client.from("ranking_google_sources").select("spreadsheet_id").eq("user_id", userId).maybeSingle();
      if (version !== sessionVersion) return;
      if (error) {
        message.textContent = "Не удалось загрузить настройки Google Таблицы. Обновите страницу и попробуйте ещё раз.";
        return;
      }
      setSavedSource(data?.spreadsheet_id || null);
      if (savedId) input.value = spreadsheetUrl(savedId);
      ready = true;
      updateControls();
    }

    async function saveSource(userId, id) {
      const { error } = await client.from("ranking_google_sources").upsert({ user_id: userId, spreadsheet_id: id });
      if (error) throw new Error("Не удалось сохранить ссылку.");
    }

    async function run(importRows) {
      if (!ready || busy || !owner) return;
      const version = sessionVersion;
      const userId = owner;
      const id = spreadsheetId(input.value);
      if (!id && (input.value.trim() || importRows)) {
        message.textContent = "Введите ссылку на Google Таблицу.";
        return;
      }
      busy = true;
      updateControls();
      message.textContent = "";
      renderReview([]);
      try {
        if (id !== savedId) await saveSource(userId, id);
        if (version !== sessionVersion) return;
        setSavedSource(id);
        if (!importRows) {
          message.textContent = id ? "Ссылка сохранена." : "Ссылка удалена.";
          return;
        }
        message.textContent = "Читаем Google Таблицу…";
        const { data, error } = await client.functions.invoke("ranking-google-sheet", { body: { spreadsheetId: id } });
        if (error || (!(data instanceof Blob) && !Array.isArray(data?.sheets))) {
          const response = await error?.context?.json?.().catch(() => null);
          throw new Error(response?.error || data?.error || "Не удалось прочитать Google Таблицу. Проверьте подключение в Supabase.");
        }
        const sheets = data instanceof Blob ? await readWorkbook(data) : data.sheets;
        if (version !== sessionVersion) return;
        message.textContent = "Сверяем учеников и награды…";
        const [students, awards] = await Promise.all([
          readReferenceRows("students", "id,last_name,first_name,middle_name,class_name", userId),
          readReferenceRows("achievement_results", "id,name", userId)
        ]);
        if (version !== sessionVersion) return;
        const { records, recordLabels, issues, skippedRows, skippedTabs } = prepareRows(sheets, students, levels, awards.map(item => item.name), normalizeClass);
        if (!records.length && !issues.length) {
          message.textContent = "В Google Таблице нет заполненных строк для импорта.";
          return;
        }
        renderReview(issues);
        let output = { added: 0, updated: 0, unchanged: 0, skipped: [] };
        if (records.length) {
          message.textContent = "Сохраняем достижения…";
          const { data: result, error: saveError } = await client.rpc("sync_google_ranking_achievements", { source_id: id, entries: records });
          if (version !== sessionVersion) return;
          if (saveError) {
            renderReview([...issues, ...recordLabels.map(label => `${label} — не удалось сохранить в базе Ayna.`)]);
            message.textContent = "Не удалось сохранить достижения в Ayna. Проверьте строки ниже и попробуйте ещё раз.";
            return;
          }
          output = result;
        }
        if (version !== sessionVersion) return;
        if (output.skipped.length) {
          renderReview([...issues, ...output.skipped.map(row =>
            `«${row.sheet_name}», строка ${row.row_number} — найдено несколько возможных совпадений. Проверьте существующие достижения.`)]);
        }
        message.textContent = `Добавлено: ${output.added}. Обновлено: ${output.updated}. Без изменений: ${output.unchanged}. Не загрузилось строк: ${skippedRows + output.skipped.length}.`
          + (skippedTabs ? ` Пропущено вкладок: ${skippedTabs}.` : "");
        if (output.added || output.updated) onImported();
      } catch (error) {
        if (version === sessionVersion) {
          message.textContent = error instanceof Error ? `Обновление не выполнено. ${error.message}` : "Обновление не выполнено.";
        }
      } finally {
        if (version === sessionVersion) {
          busy = false;
          updateControls();
        }
      }
    }

    input.addEventListener("input", updateControls);
    form.addEventListener("submit", event => { event.preventDefault(); void run(false); });
    refresh.addEventListener("click", () => { void run(true); });
    return { loadSource };
  }

  return { spreadsheetId, prepareRows, mount };
})();
