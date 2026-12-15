"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  CARD_W,
  box,
  canvasToJpeg,
  contractDisplayName,
  drawBackground,
  drawFooter,
  drawLogoTile,
  fmt,
  loadImage,
  riyadhNow,
  text,
  wrapLines,
} from "@/lib/ui/card-canvas";

export { contractDisplayName };

// بطاقة الدعم والمقاومة اللحظية: مرحلة ثانية بعد إرسال العقد اللحظي.
// ترسم البطاقة في المتصفح ثم ترسلها للتليجرام وتضيفها كتحديث في المنصة.

type Result = {
  ok: boolean;
  telegram: boolean;
  replied: boolean;
  message: string;
};

type Props = {
  tradeId: string | number;
  symbol: string;
  optionType?: string | null;
  strikePrice?: number | string | null;
  expirationDate?: string | null;
  logoUrl?: string | null;
  action: (formData: FormData) => Promise<Result>;
  defaultOpen?: boolean;
};

const W = CARD_W;
const H = 980;

type Levels = { r1: string; r2: string; s1: string; s2: string; note: string };

function drawCard(
  canvas: HTMLCanvasElement,
  props: Props,
  levels: Levels,
  logo: HTMLImageElement | null,
  tiger: HTMLImageElement | null
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const symbol = props.symbol.toUpperCase();

  drawBackground(ctx, H);

  // الرأس: الشعار والرمز
  drawLogoTile(ctx, 904, 56, 120, logo, symbol);
  text(ctx, symbol, 880, 128, 72, "#ffffff", "right", "900", "ltr");
  text(ctx, `تحديث العقد اللحظي #${props.tradeId}`, 880, 166, 28, "#d8cfb4");

  // شارة الدعم والمقاومة
  box(ctx, 56, 80, 330, 72, 36, "rgba(124,196,255,.14)", "#7cc4ff");
  text(ctx, "📍 الدعم والمقاومة", 221, 127, 30, "#bfe6ff", "center", "900");

  // سطر اسم العقد
  let y = 200;
  const contract = contractDisplayName(symbol, props.expirationDate, props.strikePrice, props.optionType);
  if (contract) {
    box(ctx, 56, y, 968, 86, 22, "rgba(124,196,255,.06)", "rgba(124,196,255,.45)");
    text(ctx, "🔎 العقد", 994, y + 53, 26, "#bcdcff");
    text(ctx, contract, 86, y + 58, 42, "#ffffff", "left", "bold", "ltr");
    y += 110;
  }

  // المقاومة (يمين) والدعم (يسار)
  const colW = 474;
  const boxH = 250;
  const r = [fmt(levels.r1), fmt(levels.r2)].filter(Boolean);
  const s = [fmt(levels.s1), fmt(levels.s2)].filter(Boolean);
  box(ctx, 550, y, colW, boxH, 22, "rgba(224,70,75,.07)", "rgba(224,70,75,.5)");
  text(ctx, "🔴 المقاومة اللحظية", 994, y + 58, 34, "#ff9a9e", "right", "900");
  text(ctx, r[0] || "—", 994, y + 150, 70, "#ffffff", "right", "900", "ltr");
  if (r[1]) text(ctx, r[1], 994, y + 214, 44, "#d9c9c9", "right", "bold", "ltr");

  box(ctx, 56, y, colW, boxH, 22, "rgba(62,224,143,.07)", "rgba(62,224,143,.5)");
  text(ctx, "🟢 الدعم اللحظي", 500, y + 58, 34, "#7ff0b5", "right", "900");
  text(ctx, s[0] || "—", 500, y + 150, 70, "#ffffff", "right", "900", "ltr");
  if (s[1]) text(ctx, s[1], 500, y + 214, 44, "#c9d9cf", "right", "bold", "ltr");
  y += boxH + 24;

  // ملاحظة المدربة
  const note = levels.note.trim();
  if (note) {
    const lines = wrapLines(ctx, note, 900, 31);
    const nh = 80 + lines.length * 46;
    box(ctx, 56, y, 968, nh, 22, "rgba(244,211,94,.04)", "rgba(244,211,94,.25)");
    text(ctx, "📝 ملاحظة المدربة", 994, y + 50, 28, "#d8cfb4");
    lines.forEach((line, i) => text(ctx, line, 994, y + 100 + i * 46, 31, "#ece6d4", "right", "normal"));
    y += nh + 24;
  }

  // التاريخ والوقت
  const { date, time } = riyadhNow();
  text(ctx, `🗓️ ${date}    🕒 ${time}`, W / 2, y + 30, 26, "#bfb69c", "center");

  drawFooter(ctx, H, tiger);
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 46,
  borderRadius: 12,
  border: "1px solid rgba(244,211,94,.3)",
  background: "rgba(0,0,0,.35)",
  color: "inherit",
  padding: "0 12px",
  fontSize: 17,
  fontWeight: 800,
  direction: "ltr",
  textAlign: "right",
};

export function SupportResistanceCard(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [levels, setLevels] = useState<Levels>({ r1: "", r2: "", s1: "", s2: "", note: "" });
  const [images, setImages] = useState<{ logo: HTMLImageElement | null; tiger: HTMLImageElement | null }>({
    logo: null,
    tiger: null,
  });
  const [open, setOpen] = useState(Boolean(props.defaultOpen));
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    Promise.all([
      props.logoUrl ? loadImage(props.logoUrl, true) : Promise.resolve(null),
      loadImage("/tiger-logo.png", false),
    ]).then(([logo, tiger]) => {
      if (alive) setImages({ logo, tiger });
    });
    return () => {
      alive = false;
    };
  }, [open, props.logoUrl]);

  useEffect(() => {
    if (open && canvasRef.current) {
      drawCard(canvasRef.current, props, levels, images.logo, images.tiger);
    }
  }, [open, props, levels, images]);

  const hasLevel = Boolean(fmt(levels.r1) || fmt(levels.r2) || fmt(levels.s1) || fmt(levels.s2));

  const set = (key: keyof Levels) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setResult(null);
    setLevels((prev) => ({ ...prev, [key]: event.target.value }));
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasLevel || pending) return;
    const form = new FormData(event.currentTarget);
    const canvas = canvasRef.current;
    if (canvas) {
      let blob = await canvasToJpeg(canvas);
      if (!blob && images.logo) {
        // إن منع المتصفح استخدام الشعار، نرسم بدونه.
        drawCard(canvas, props, levels, null, images.tiger);
        blob = await canvasToJpeg(canvas);
      }
      if (blob) form.append("card_image", blob, "support-resistance.jpg");
    }
    startTransition(async () => {
      try {
        const res = await props.action(form);
        setResult(res);
        if (res.ok) setLevels({ r1: "", r2: "", s1: "", s2: "", note: "" });
      } catch {
        setResult({ ok: false, telegram: false, replied: false, message: "حدث خطأ أثناء الإرسال، حاولي مرة أخرى." });
      }
    });
  }

  return (
    <details
      open={props.defaultOpen || undefined}
      onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
      style={{
        border: "1px solid rgba(124,196,255,.45)",
        borderRadius: 16,
        background: "rgba(124,196,255,.05)",
        padding: "4px 14px",
      }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 900, fontSize: 17, padding: "10px 0", color: "#bfe6ff" }}>
        📍 إضافة الدعم والمقاومة — {props.symbol} #{props.tradeId}
      </summary>

      <form onSubmit={submit} style={{ display: "grid", gap: 12, padding: "6px 0 14px" }}>
        <input type="hidden" name="trade_id" value={String(props.tradeId)} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <fieldset style={{ border: "1px solid rgba(224,70,75,.45)", borderRadius: 14, padding: 10, margin: 0, display: "grid", gap: 8 }}>
            <legend style={{ color: "#ff9a9e", fontWeight: 900, padding: "0 6px" }}>🔴 المقاومة</legend>
            <input name="resistance_1" inputMode="decimal" placeholder="المقاومة الأولى" value={levels.r1} onChange={set("r1")} style={inputStyle} />
            <input name="resistance_2" inputMode="decimal" placeholder="الثانية (اختياري)" value={levels.r2} onChange={set("r2")} style={inputStyle} />
          </fieldset>
          <fieldset style={{ border: "1px solid rgba(62,224,143,.45)", borderRadius: 14, padding: 10, margin: 0, display: "grid", gap: 8 }}>
            <legend style={{ color: "#7ff0b5", fontWeight: 900, padding: "0 6px" }}>🟢 الدعم</legend>
            <input name="support_1" inputMode="decimal" placeholder="الدعم الأول" value={levels.s1} onChange={set("s1")} style={inputStyle} />
            <input name="support_2" inputMode="decimal" placeholder="الثاني (اختياري)" value={levels.s2} onChange={set("s2")} style={inputStyle} />
          </fieldset>
        </div>

        <textarea
          name="sr_note"
          rows={2}
          maxLength={400}
          placeholder="📝 ملاحظة قصيرة (اختياري)"
          value={levels.note}
          onChange={set("note")}
          style={{ ...inputStyle, height: "auto", padding: 10, direction: "rtl", textAlign: "right", fontWeight: 600, resize: "vertical" }}
        />

        <div style={{ fontSize: 13, opacity: 0.8 }}>معاينة البطاقة التي ستصل للتليجرام:</div>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ width: "100%", maxWidth: 420, borderRadius: 14, border: "1px solid rgba(244,211,94,.25)", justifySelf: "center" }}
        />

        <button
          type="submit"
          disabled={!hasLevel || pending}
          style={{
            height: 48,
            borderRadius: 12,
            border: "none",
            background: "linear-gradient(180deg,#7cc4ff,#3a8fd6)",
            color: "#04121f",
            fontWeight: 900,
            fontSize: 17,
            cursor: !hasLevel || pending ? "not-allowed" : "pointer",
            opacity: !hasLevel || pending ? 0.6 : 1,
          }}
        >
          {pending ? "جاري الإرسال..." : "📤 إرسال الدعم والمقاومة"}
        </button>

        {result ? (
          <div
            role="status"
            style={{
              borderRadius: 12,
              padding: "10px 12px",
              fontWeight: 800,
              background: result.ok && result.telegram ? "rgba(62,224,143,.12)" : "rgba(244,211,94,.12)",
              color: result.ok && result.telegram ? "#7ff0b5" : "#f4d35e",
            }}
          >
            {result.ok && result.telegram ? "✅ " : "⚠️ "}
            {result.message}
          </div>
        ) : null}
      </form>
    </details>
  );
}
