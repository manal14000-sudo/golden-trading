"use client";

// تذكير المدربة (للإدارة فقط) بتحديث «اتجاه السوق» في أيام التداول الأمريكي.
// المواعيد بتوقيت السعودية: 5:30 عصرًا، ثم كل ساعتين: 7:30 و9:30 و11:30 مساءً.
// يظهر عند فتح المنصة إذا مرّ موعد ولم يُحدَّث الاتجاه بعده، ويتحقق كل دقيقة والمنصة مفتوحة.
// يُختار الاتجاه ويُرسل من النافذة نفسها. إغلاقه أو تحديث الاتجاه يوقفه حتى الموعد التالي.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { US_CLOSED } from "@/lib/market-calendar";
import { quickSaveMarketDirection } from "@/lib/actions/market-direction";

const SLOTS: [number, number][] = [
  [17, 30],
  [19, 30],
  [21, 30],
  [23, 30],
];

const DIRECTION: Record<string, string> = { positive: "🟢 إيجابي", negative: "🔴 سلبي", neutral: "🟡 محايد" };
const MOMENTUM: Record<string, string> = { buy: "📈 زخم شرائي", sell: "📉 زخم بيعي" };
const STRENGTH: Record<string, string> = { weak: "ضعيف", medium: "متوسط", strong: "قوي" };

function riyadhParts(ms: number) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const g = (t: string) => p.find((x) => x.type === t)?.value || "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, minutes: Number(g("hour")) * 60 + Number(g("minute")) };
}

const slotLabel = ([h, m]: [number, number]) => `${h > 12 ? h - 12 : h}:${String(m).padStart(2, "0")} مساءً`;

/** آخر موعد مرّ اليوم (بتوقيت السعودية) ووقته بالمللي ثانية، أو لا شيء */
function currentSlot(now: number) {
  const { date, minutes } = riyadhParts(now);
  const wd = new Date(date + "T12:00:00Z").getUTCDay();
  if (wd === 0 || wd === 6 || US_CLOSED[date]) return null;
  let slot: [number, number] | null = null;
  for (const s of SLOTS) if (minutes >= s[0] * 60 + s[1]) slot = s;
  if (!slot) return null;
  const at = Date.parse(`${date}T${String(slot[0]).padStart(2, "0")}:${String(slot[1]).padStart(2, "0")}:00+03:00`);
  return { key: `gt-mkt-dir-${date}-${slot[0]}${slot[1]}`, at, label: slotLabel(slot) };
}

type Current = { direction: string; momentum: string; strength: string; updatedAt: string };

export function MarketDirectionReminder() {
  const [show, setShow] = useState<{ key: string; label: string; current: Current } | null>(null);
  const [form, setForm] = useState({ direction: "positive", momentum: "buy", strength: "medium" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;

    async function check() {
      const slot = currentSlot(Date.now());
      if (!slot) return;
      try {
        if (window.localStorage.getItem(slot.key) === "1") return;
      } catch {
        // التخزين غير متاح
      }
      const { data } = await createClient()
        .from("app_settings")
        .select("setting_key, setting_value")
        .in("setting_key", ["market_direction", "market_momentum_type", "market_momentum_strength", "market_direction_updated_at"]);
      if (!alive) return;
      const map = new Map((data || []).map((r: { setting_key: string; setting_value: string | null }) => [r.setting_key, r.setting_value || ""]));
      const updatedAt = map.get("market_direction_updated_at") || "";
      // حُدّث الاتجاه بعد الموعد: لا داعي للتذكير
      if (updatedAt && Date.parse(updatedAt) >= slot.at) return;
      setForm({
        direction: map.get("market_direction") || "positive",
        momentum: map.get("market_momentum_type") || "buy",
        strength: map.get("market_momentum_strength") || "medium",
      });
      setMsg(null);
      setShow({
        key: slot.key,
        label: slot.label,
        current: {
          direction: map.get("market_direction") || "",
          momentum: map.get("market_momentum_type") || "",
          strength: map.get("market_momentum_strength") || "",
          updatedAt,
        },
      });
    }

    const first = window.setTimeout(check, 2500);
    const timer = window.setInterval(check, 60000);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  if (!show) return null;

  const close = () => {
    try {
      window.localStorage.setItem(show.key, "1");
    } catch {
      // التخزين غير متاح
    }
    setShow(null);
  };

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await quickSaveMarketDirection(form);
      if (res.ok) {
        setMsg({ ok: true, text: "✅ تم حفظ اتجاه السوق" });
        window.setTimeout(close, 1200);
      } else {
        setMsg({ ok: false, text: res.error });
      }
    } catch {
      setMsg({ ok: false, text: "تعذر الحفظ، حاولي مرة أخرى." });
    } finally {
      setSaving(false);
    }
  };

  const c = show.current;
  const updated = c.updatedAt
    ? new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(c.updatedAt))
    : "—";

  return createPortal(
    <div className="gt-mdr-backdrop" onClick={close} role="presentation">
      <div className="gt-mdr" role="dialog" aria-modal="true" aria-label="تذكير تحديث اتجاه السوق" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gt-mdr-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-mdr-icon">🧭</div>
        <h2>تذكير: تحديث اتجاه السوق</h2>
        <p className="gt-mdr-sub">تذكير الساعة {show.label} بتوقيت السعودية</p>
        <div className="gt-mdr-now">
          <div>
            <span>الاتجاه الحالي في المنصة</span>
            <b>
              {DIRECTION[c.direction] || "—"} · {MOMENTUM[c.momentum] || "—"} · {STRENGTH[c.strength] || "—"}
            </b>
          </div>
          <div>
            <span>آخر تحديث</span>
            <b>{updated}</b>
          </div>
        </div>
        <div className="gt-mdr-form">
          <label>
            الاتجاه
            <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
              <option value="positive">🟢 إيجابي</option>
              <option value="negative">🔴 سلبي</option>
              <option value="neutral">🟡 محايد</option>
            </select>
          </label>
          <label>
            الزخم
            <select value={form.momentum} onChange={(e) => setForm({ ...form, momentum: e.target.value })}>
              <option value="buy">📈 زخم شرائي</option>
              <option value="sell">📉 زخم بيعي</option>
            </select>
          </label>
          <label>
            القوة
            <select value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })}>
              <option value="weak">ضعيف</option>
              <option value="medium">متوسط</option>
              <option value="strong">قوي</option>
            </select>
          </label>
        </div>
        {msg ? <div className={`gt-mdr-msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</div> : null}
        <button type="button" className="gt-mdr-go" onClick={save} disabled={saving}>
          {saving ? "جاري الحفظ..." : "📈 إرسال اتجاه السوق"}
        </button>
        <button type="button" className="gt-mdr-later" onClick={close}>
          الاتجاه صحيح، ذكّرني في الموعد التالي
        </button>
      </div>
      <style>{`
.gt-mdr-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-mdr{position:relative;width:min(440px,100%);text-align:center;padding:26px 22px 18px;border-radius:20px;background:radial-gradient(120% 90% at 50% 0%,rgba(79,156,249,.16),transparent 60%),#111113;border:1px solid rgba(79,156,249,.55);color:#f3f0e6;box-shadow:0 24px 70px rgba(0,0,0,.6);font-family:inherit}
.gt-mdr-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;font-size:15px;cursor:pointer}
.gt-mdr-icon{font-size:42px;line-height:1;margin-bottom:6px}
.gt-mdr h2{margin:0 0 4px;font-size:21px;color:#8ec5ff}
.gt-mdr-sub{margin:0 0 14px;color:#aaa;font-size:13px}
.gt-mdr-now{display:grid;gap:8px;margin-bottom:16px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);text-align:right}
.gt-mdr-now span{display:block;font-size:12px;color:#999}
.gt-mdr-now b{font-size:14.5px}
.gt-mdr-form{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;text-align:right}
.gt-mdr-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#aaa}
.gt-mdr-form select{min-height:40px;border-radius:10px;border:1px solid #3a3d44;background:#1a1b1f;color:#f3f0e6;font-family:inherit;font-size:13.5px;padding:0 8px}
.gt-mdr-msg{margin-bottom:10px;font-size:13.5px;font-weight:700}
.gt-mdr-msg.ok{color:#6ee7a1}.gt-mdr-msg.err{color:#ff8a8a}
.gt-mdr-go:disabled{opacity:.7;cursor:wait}
@media (max-width:420px){.gt-mdr-form{grid-template-columns:1fr}}
body:has(.gt-theme-light) .gt-mdr-form select{background:#fff;color:#222;border-color:#d5dbe2}
.gt-mdr-go{display:block;width:100%;border:0;cursor:pointer;font-family:inherit;padding:12px 16px;border-radius:14px;background:linear-gradient(135deg,#f4d35e,#d8aa19);color:#111;font-size:15.5px;font-weight:1000;text-decoration:none}
.gt-mdr-later{margin-top:10px;background:none;border:0;color:#a9adb3;font-family:inherit;font-size:13px;cursor:pointer}
body:has(.gt-theme-light) .gt-mdr{background:#f7fbff;color:#222;border-color:#9cc7f5}
body:has(.gt-theme-light) .gt-mdr h2{color:#1d5fa8}
body:has(.gt-theme-light) .gt-mdr-now{background:#fff;border-color:#e3e9f0}
body:has(.gt-theme-light) .gt-mdr-x{background:#eef2f6;color:#333;border-color:#ddd}
      `}</style>
    </div>,
    document.body
  );
}
