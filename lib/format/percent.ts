// الربح المتوقع: أي رقم يُكتب يظهر نسبة مئوية (30 ← 30%، و20-50 ← 20% - 50%).
// النص الذي فيه % أو كلمات يبقى كما هو.

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function westernDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/٫/g, ".");
}

export function formatExpectedProfit(value: unknown, empty = "—") {
  if (value === null || value === undefined) return empty;

  const raw = String(value).trim();
  if (!raw) return empty;
  if (raw.includes("%") || raw.includes("٪")) return raw;

  const text = westernDigits(raw);

  if (/^[+-]?\d+(\.\d+)?$/.test(text)) {
    return `${text}%`;
  }

  const range = text.match(
    /^([+-]?\d+(?:\.\d+)?)\s*(?:-|–|—|إلى|الى|to|\s)\s*([+-]?\d+(?:\.\d+)?)$/i
  );

  if (range) {
    return `${range[1]}% - ${range[2]}%`;
  }

  return raw;
}
