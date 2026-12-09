"use strict";

const SUPABASE_URL = "";
const SUPABASE_KEY = "";
const previewUrl = new URL(location.href);
const selectedScene = previewUrl.searchParams.get("scene") || "all";
previewUrl.searchParams.delete("preview");
previewUrl.searchParams.set("key", "staging");
history.replaceState(null, "", previewUrl);

const previewData = {
  settings: [{ show_birthdays: true, show_announcements: true, show_events: true, show_leaderboard: true }],
  schedule: [{ shift_count: 2, schedules: Object.fromEntries(
    Array.from({ length: 7 }, (_, day) => [day, { 1: "08:00-12:00", 2: "13:00-18:00" }])) }],
  birthdays: [{ full_name: "Алекс Петров", person_position: "7 А" }],
  news: [{ news_id: "demo-announcement", news_title: "День открытых дверей",
    news_body: "В пятницу в 15:00 приглашаем учеников в актовый зал. В программе выставка проектов и показ роботов.",
    news_image_paths: ["demo/announcement-school", "demo/announcement-ayna", "demo/announcement-icon"] },
  { news_id: "demo-next-announcement", news_title: "Следующее объявление",
    news_body: "Запись на выставку школьных проектов открыта." }],
  leaderboard: Array.from({ length: 10 }, (_, index) => ({
    group_key: "robotics",
    group_label: "Рейтинг по направлению: Робототехника",
    place_number: index + 1,
    student_name: ["Алекс Петров", "Мария Соколова", "Лев Иванов", "Анна Смирнова", "Артём Орлов",
      "Лина Попова", "Даниил Волков", "Ирина Морозова", "Марк Лебедев", "Нина Кузнецова"][index],
    class_name: index < 5 ? "7 А" : "8 Б",
    achievements_count: 10 - index,
    total_points: 120 - index * 7,
    period_label: "За текущий учебный год",
    top_count: 10
  }))
};

if (["birthdays", "news", "ranking"].includes(selectedScene)) {
  for (const [scene, key] of Object.entries({ birthdays: "birthdays", news: "news", ranking: "leaderboard" })) {
    if (scene !== selectedScene) previewData[key] = [];
  }
}

const previewImages = {
  "demo/announcement-school": "skillset-logo.png",
  "demo/announcement-ayna": "../ayna-logo.png",
  "demo/announcement-icon": "../ayna-favicon-v2.svg"
};

window.supabase = {
  createClient() {
    return {
      async rpc(name) {
        return name === "get_tv_release_published"
          ? { data: previewData, error: null }
          : { data: null, error: new Error("Доступны только тестовые данные.") };
      },
      storage: { from: () => ({
        getPublicUrl: path => ({ data: { publicUrl: previewImages[path] || "skillset-logo.png" } })
      }) }
    };
  }
};
