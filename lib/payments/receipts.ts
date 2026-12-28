import { createClient as createAdminClient } from "@supabase/supabase-js";

// إيصالات السداد: تُحفظ في مخزن خاص (payment-receipts) لا يفتحه إلا من يملك رابطًا موقّتًا.
export const RECEIPTS_BUCKET = "payment-receipts";
const MAX_BYTES = 4.5 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

export function receiptsDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function uploadReceipt(file: unknown, folder: "membership" | "course", userId: string) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("يرجى إرفاق صورة إيصال التحويل.");
  }
  if (file.size > MAX_BYTES) throw new Error("حجم الإيصال كبير، الحد الأعلى 4 ميجابايت.");
  const ext = ALLOWED[file.type] || (/\.(jpe?g|png|webp|heic|heif|pdf)$/i.exec(file.name)?.[1] || "").toLowerCase();
  if (!ext) throw new Error("صيغة الإيصال غير مدعومة. المسموح: صورة أو PDF.");

  const db = receiptsDb();
  if (!db) throw new Error("تعذر رفع الإيصال حاليًا.");

  const path = `${folder}/${userId}/${Date.now()}.${ext === "jpeg" ? "jpg" : ext}`;
  const { error } = await db.storage.from(RECEIPTS_BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error("تعذر رفع الإيصال: " + error.message);
  return path;
}

// روابط موقّتة (ساعتين) لعرض الإيصالات في صفحات المدربة
export async function signedReceiptUrls(paths: (string | null | undefined)[]) {
  const list = Array.from(new Set(paths.filter((p): p is string => !!p)));
  const map = new Map<string, string>();
  if (!list.length) return map;
  const db = receiptsDb();
  if (!db) return map;
  const { data } = await db.storage.from(RECEIPTS_BUCKET).createSignedUrls(list, 60 * 60 * 2);
  for (const row of data || []) {
    if (row.path && row.signedUrl) map.set(row.path, row.signedUrl);
  }
  return map;
}
