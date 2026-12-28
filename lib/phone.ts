// رابط واتساب مباشر لرقم المتدرب (يحوّل 05xxxxxxxx إلى 9665xxxxxxxx)
export function whatsappLink(phone: string | null | undefined, text?: string) {
  let digits = String(phone || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("05") && digits.length === 10) digits = "966" + digits.slice(1);
  else if (digits.startsWith("5") && digits.length === 9) digits = "966" + digits;
  if (digits.length < 9) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
