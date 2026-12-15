import { createClient as createAdminClient } from "@supabase/supabase-js";

// إعادة استخدام شعار الشركة تلقائياً عند فتح صفقة جديدة بدون رفع شعار.
// المصادر بالترتيب:
//   1) آخر صفقة سابقة لنفس الرمز فيها شعار (bucket: trade-charts)
//   2) شعار الشركة في قائمة النخبة (bucket: elite-company-logos)
// يُنسخ الملف دائماً إلى مسار جديد خاص بالصفقة الجديدة،
// لأن حذف أي صفقة يحذف ملفاتها، فلا نشارك ملفاً واحداً بين صفقتين.

const TRADE_BUCKET = "trade-charts";
const ELITE_BUCKET = "elite-company-logos";

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function extensionOf(path: string, contentType?: string | null) {
  const fromPath = /\.([a-z0-9]{2,5})$/i.exec(path)?.[1]?.toLowerCase();
  if (fromPath) return fromPath;
  if (contentType?.includes("png")) return "png";
  if (contentType?.includes("webp")) return "webp";
  if (contentType?.includes("svg")) return "svg";
  return "jpg";
}

// مجلد مكتبة الشعارات داخل حاوية شعارات النخبة: logo-library/QQQ.png
export const LOGO_LIBRARY_FOLDER = "logo-library";

export async function findSavedCompanyLogoSource(
  symbol: string
): Promise<{ bucket: string; path: string } | null> {
  const admin = serviceClient();
  const clean = String(symbol || "").trim().toUpperCase();
  if (!admin || !clean) return null;

  const { data: previous } = await admin
    .from("trades")
    .select("company_logo_path")
    .eq("symbol", clean)
    .not("company_logo_path", "is", null)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (previous?.company_logo_path) {
    return { bucket: TRADE_BUCKET, path: previous.company_logo_path };
  }

  const { data: elite } = await admin
    .from("elite_companies")
    .select("logo_path")
    .eq("symbol", clean)
    .not("logo_path", "is", null)
    .limit(1)
    .maybeSingle();

  if (elite?.logo_path) {
    return { bucket: ELITE_BUCKET, path: elite.logo_path };
  }

  // مكتبة الشعارات: شعارات محفوظة لرموز لا تظهر في قائمة النخبة (مثل QQQ)
  const { data: library } = await admin.storage
    .from(ELITE_BUCKET)
    .list(LOGO_LIBRARY_FOLDER, { search: clean, limit: 20 });

  const libraryFile = (library || []).find(
    (file) =>
      file.name.replace(/\.[^.]+$/, "").toUpperCase() === clean
  );

  if (libraryFile) {
    return {
      bucket: ELITE_BUCKET,
      path: `${LOGO_LIBRARY_FOLDER}/${libraryFile.name}`,
    };
  }

  return null;
}

/** ينسخ الشعار المحفوظ لمسار جديد للصفقة، ويرجع المسار أو null. */
export async function copySavedCompanyLogo(
  symbol: string,
  userId: string
): Promise<string | null> {
  try {
    const admin = serviceClient();
    if (!admin) return null;

    const source = await findSavedCompanyLogoSource(symbol);
    if (!source) return null;

    const { data: file, error: downloadError } = await admin.storage
      .from(source.bucket)
      .download(source.path);

    if (downloadError || !file) return null;

    const ext = extensionOf(source.path, file.type);
    const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
    const destination = `${userId}/company-logos/auto-${clean}-${Date.now()}.${ext}`;

    const { error: uploadError } = await admin.storage
      .from(TRADE_BUCKET)
      .upload(destination, file, {
        contentType: file.type || `image/${ext === "jpg" ? "jpeg" : ext}`,
        upsert: false,
      });

    if (uploadError) return null;
    return destination;
  } catch {
    // الشعار اختياري: أي خطأ هنا لا يوقف نشر الصفقة
    return null;
  }
}

/** يرجع الشعار المحفوظ كـ data URL لرسمه في بطاقة العقد اللحظي، أو null. */
export async function savedCompanyLogoDataUrl(
  symbol: string
): Promise<string | null> {
  try {
    const admin = serviceClient();
    if (!admin) return null;

    const source = await findSavedCompanyLogoSource(symbol);
    if (!source) return null;

    const { data: file, error } = await admin.storage
      .from(source.bucket)
      .download(source.path);

    if (error || !file || file.size > 1_500_000) return null;

    const ext = extensionOf(source.path, file.type);
    const type =
      file.type ||
      (ext === "svg" ? "image/svg+xml" : `image/${ext === "jpg" ? "jpeg" : ext}`);
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    return `data:${type};base64,${base64}`;
  } catch {
    return null;
  }
}
