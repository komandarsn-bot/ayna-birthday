const AynaGoogleRanking = (function () {
  "use strict";

  const sheetIdPattern = /^[A-Za-z0-9_-]{20,120}$/;
  const headers = {
    last: ["фамилия"], first: ["имя"], middle: ["отчество"], full: ["фи", "фио", "фамилия имя", "фамилия и имя"],
    className: ["класс", "класс с литерой"], event: ["наименование мероприятия", "название мероприятия"],
    level: ["уровень мероприятия", "уровень"], result: ["место / результат", "место/результат", "награда", "результат"],
    aynaResult: ["результат для платформы ayna", "результат для ayna"],
    date: ["дата мероприятия", "дата начала проведения", "дата начало проведения", "дата проведения"],
    category: ["категория", "предмет", "номинация"]
  };

  const clean = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ");
  const key = value => clean(value).toLocaleLowerCase("ru");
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
    const local = /^(\d{1,2})(?:\s*[-–—]\s*\d{1,2})?[./](\d{1,2})[./](\d{4})$/.exec(text)
      || /^(\d{1,2})[./](\d{1,2})[./](\d{4})\s*[-–—]\s*\d{1,2}[./]\d{1,2}[./]\d{4}$/.exec(text);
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
    const columns = Object.fromEntries(Object.entries(headers).map(([name, aliases]) => [name, headings.findIndex(item => aliases.includes(item))]));
    return (columns.full >= 0 || (columns.last >= 0 && columns.first >= 0))
      && (columns.result >= 0 || columns.aynaResult >= 0)
      && [columns.className, columns.event, columns.level, columns.date].every(index => index >= 0) ? columns : null;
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

  function eventTitle(value, category, date) {
    let title = clean(value);
    if (/^(?:FIDA Intercontinental Cup|Astana FIDA Drone Soccer open cup) \d{4}$/i.test(title) && date) {
      title = title.replace(/\d{4}$/, date.slice(0, 4));
    }
    const superPilot = /super\s*pilot|супер\s*пилот/i.test(category);
    if (date === "2026-10-01" && /гимназиядасы/i.test(title) && (superPilot || /дрон\s*футбол/i.test(category))) {
      title = "Astana FIDA Drone Soccer open cup 2026";
    }
    if (superPilot && !/super\s*pilot|супер\s*пилот/i.test(title)) title += " (супер пилот)";
    return title;
  }

  function prepareRows(sheets, students, levels, awards, normalizeClass) {
    const names = studentDirectory(students, normalizeClass, key);
    const nameVariants = studentDirectory(students, normalizeClass, nameVariant);
    const levelByName = new Map(levels.map(level => [key(level), level]));
    const allowed = new Map(["1 место", "2 место", "3 место", "Абсолютный чемпион", "Благодарственное письмо",
      "Почётная грамота", "Сертификат", ...awards].map(name => [key(name).replace(/ё/gu, "е"), name]));
    const records = [];
    const issues = [];
    let tabCount = 0;
    let emptyResults = 0;
    for (const { title, rows } of sheets) {
      let columns;
      const header = rows.slice(0, 15).findIndex(row => (columns = headerColumns(row)) !== null);
      if (header < 0) continue;
      tabCount++;
      for (let index = header + 1; index < rows.length; index++) {
        const row = rows[index];
        const text = field => clean(row[columns[field]]);
        if (!row.some(value => clean(value))) continue;
        const sourceAward = text("aynaResult") || text("result");
        if (!sourceAward) {
          emptyResults++;
          continue;
        }
        const className = normalizeClass(text("className"));
        const name = text("full") || [text("last"), text("first"), text("middle")].filter(Boolean).join(" ");
        const candidates = names.get(`${className}|${key(name)}`);
        const matchingKey = candidates ? key : nameVariant;
        const matches = candidates || nameVariants.get(`${className}|${nameVariant(name)}`) || [];
        const exact = columns.last >= 0 && columns.first >= 0 && text("last") && text("first")
          ? matches.filter(student => matchingKey(student.last_name) === matchingKey(text("last"))
            && matchingKey(student.first_name) === matchingKey(text("first"))
            && (!text("middle") || matchingKey(student.middle_name) === matchingKey(text("middle")))) : matches;
        const date = eventDate(row[columns.date]);
        const event = eventTitle(text("event"), text("category"), date);
        const result = award(sourceAward, allowed);
        const level = levelByName.get(key(text("level")));
        const issue = exact.length !== 1 ? (exact.length ? "найдено несколько учеников" : "ученик с таким именем и классом не найден")
          : !text("event") || event.length > 300 ? "проверьте название мероприятия"
          : !level ? "неизвестный уровень мероприятия"
          : !result || result.length > 120 ? "проверьте награду"
          : !date ? "некорректная дата мероприятия" : "";
        if (issue) issues.push(`${title}, строка ${index + 1} — ${issue}`);
        else records.push({ student_id: exact[0].id, event_name: event, event_stage: level, result, event_date: date });
      }
    }
    return { records, issues, tabCount, emptyResults };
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

    async function loadSource(userId) {
      const version = ++sessionVersion;
      owner = userId;
      savedId = null;
      ready = busy = false;
      input.value = message.textContent = "";
      review.hidden = true;
      details.replaceChildren();
      updateControls();
      if (!userId) return;
      const { data, error } = await client.from("ranking_google_sources").select("spreadsheet_id").eq("user_id", userId).maybeSingle();
      if (version !== sessionVersion) return;
      if (error) {
        message.textContent = "Не удалось загрузить настройки Google Таблицы. Обновите страницу и попробуйте ещё раз.";
        return;
      }
      savedId = data?.spreadsheet_id || null;
      if (savedId) input.value = `https://docs.google.com/spreadsheets/d/${savedId}/edit`;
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
      review.hidden = true;
      details.replaceChildren();
      try {
        if (id !== savedId) await saveSource(userId, id);
        if (version !== sessionVersion) return;
        savedId = id;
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
        const { records, issues, tabCount, emptyResults } = prepareRows(sheets, students, levels, awards.map(item => item.name), normalizeClass);
        if (!tabCount) throw new Error("Не найдена вкладка с именами учеников, классом, мероприятием, уровнем, наградой и датой.");
        let output = { added: 0, duplicates: 0 };
        if (records.length) {
          message.textContent = "Сохраняем достижения…";
          const { data: result, error: saveError } = await client.rpc("import_google_ranking_achievements", { entries: records });
          if (saveError) throw new Error("Не удалось сохранить достижения. Попробуйте ещё раз.");
          output = result;
        }
        if (version !== sessionVersion) return;
        for (const issue of issues) {
          const item = document.createElement("li");
          item.textContent = issue;
          details.append(item);
        }
        review.hidden = !issues.length;
        message.textContent = `Добавлено: ${output.added}. Уже есть: ${output.duplicates}. Без награды: ${emptyResults}. На проверку: ${issues.length}.`;
        if (output.added) onImported();
      } catch (error) {
        if (version === sessionVersion) message.textContent = error instanceof Error ? error.message : "Не удалось обновить достижения.";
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
