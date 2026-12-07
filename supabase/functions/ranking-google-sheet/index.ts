import { createClient } from "npm:@supabase/supabase-js@2";
import type { JWT } from "npm:google-auth-library@10";

const origins = new Set(["https://www.ayna.asia", "https://ayna.asia"]);
const sheetIdPattern = /^[A-Za-z0-9_-]{20,120}$/;
const readonlyScope = "https://www.googleapis.com/auth/spreadsheets.readonly";
const sheetsEndpoint = "https://sheets.googleapis.com/v4/spreadsheets/";
let googleClient: JWT | undefined;

class ReadError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function sheetsApi(url: URL, accessToken: string) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 403 || response.status === 404) {
    throw new ReadError("Google Таблица недоступна. Проверьте ссылку и доступ на чтение для аккаунта Ayna.", 422);
  }
  if (!response.ok) throw new ReadError("Google не вернул данные таблицы. Попробуйте ещё раз.", 502);
  return await response.json();
}

async function publicWorkbook(id: string) {
  const response = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, {
    signal: AbortSignal.timeout(20000),
  });
  const contentType = response.headers.get("Content-Type")?.split(";")[0];
  if (response.ok && response.body &&
      (contentType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || contentType === "application/octet-stream")) {
    return response.body;
  }
  await response.body?.cancel();
  if (response.status === 429 || response.status >= 500) {
    throw new ReadError("Google временно не вернул данные. Попробуйте ещё раз.", 502);
  }
  return null;
}

async function readSpreadsheet(id: string) {
  if (!googleClient) {
    const secret = Deno.env.get("AYNA_GOOGLE_SHEETS_SERVICE_ACCOUNT");
    if (!secret) throw new ReadError("В Supabase ещё не подключён аккаунт Google для чтения таблиц.", 503);
    const credentials = JSON.parse(secret);
    if (credentials.type !== "service_account" || !credentials.client_email || !credentials.private_key) {
      throw new ReadError("Проверьте настройки аккаунта Google в Supabase.", 503);
    }
    const { JWT } = await import("npm:google-auth-library@10");
    googleClient = new JWT({ email: credentials.client_email, key: credentials.private_key, scopes: [readonlyScope] });
  }
  const { token } = await googleClient.getAccessToken();
  if (!token) throw new ReadError("Не удалось подключить аккаунт Google для чтения таблицы.", 503);

  const metadata = new URL(sheetsEndpoint + id);
  metadata.searchParams.set("fields", "sheets(properties(title,sheetType,hidden))");
  const workbook = await sheetsApi(metadata, token);
  const titles: string[] = (workbook.sheets || [])
    .filter(({ properties }: { properties: { title: string; sheetType: string; hidden?: boolean } }) =>
      properties.sheetType === "GRID" && !properties.hidden)
    .map(({ properties }: { properties: { title: string } }) => properties.title);

  const sheets = [];
  for (let index = 0; index < titles.length; index += 15) {
    const batch = titles.slice(index, index + 15);
    const values = new URL(sheetsEndpoint + id + "/values:batchGet");
    values.searchParams.set("valueRenderOption", "UNFORMATTED_VALUE");
    for (const title of batch) values.searchParams.append("ranges", `'${title.replaceAll("'", "''")}'!A:AZ`);
    const result = await sheetsApi(values, token);
    if (result.valueRanges?.length !== batch.length) throw new ReadError("Google вернул неполный список вкладок.", 502);
    sheets.push(...batch.map((title, offset) => ({ title, rows: result.valueRanges[offset].values || [] })));
  }
  return sheets;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
  if (origin && origins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  const reply = (error: string, status: number) => Response.json({ error }, { status, headers });
  if (origin && !origins.has(origin)) return reply("Этот сайт не подключён к Ayna.", 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply("Используйте кнопку обновления в Ayna.", 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply("Войдите в Ayna.", 401);
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await client.auth.getUser(authorization.slice(7));
  if (error || !user) return reply("Войдите в Ayna ещё раз.", 401);

  const payload = await request.json().catch(() => null);
  const id = payload?.spreadsheetId;
  if (typeof id !== "string" || !sheetIdPattern.test(id)) return reply("Ссылка на Google Таблицу некорректна.", 400);
  const { data: source, error: sourceError } = await client.from("ranking_google_sources")
    .select("spreadsheet_id").eq("user_id", user.id).maybeSingle();
  if (sourceError) return reply("Не удалось прочитать настройки источника Ayna.", 500);
  if (source?.spreadsheet_id !== id) return reply("Ссылка изменилась. Обновите страницу и повторите попытку.", 409);

  try {
    const workbook = await publicWorkbook(id);
    if (workbook) return new Response(workbook, { headers: { ...headers, "Content-Type": "application/octet-stream" } });

    if (user.id !== Deno.env.get("AYNA_GOOGLE_SHEETS_OWNER_ID") || !Deno.env.get("AYNA_GOOGLE_SHEETS_SERVICE_ACCOUNT")) {
      return reply("Google не разрешил скачать таблицу по ссылке. Для закрытой таблицы нужен аккаунт Google с доступом на чтение в Supabase.", 422);
    }
    return Response.json({ sheets: await readSpreadsheet(id) }, { headers });
  } catch (failure) {
    if (failure instanceof ReadError) return reply(failure.message, failure.status);
    return reply("Не удалось получить данные Google Таблицы. Проверьте подключение в Supabase.", 502);
  }
});
