"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type ComponentProps } from "react";
import { SupportResistanceCard } from "@/components/support-resistance-card";
import {
  CARD_W,
  box,
  canvasToJpeg,
  contractDisplayName,
  drawBackground,
  drawFooter,
  drawLogoTile,
  formatSar,
  formatUsd,
  loadImage,
  riyadhNow,
  text,
} from "@/lib/ui/card-canvas";

// ⚡ عقد لحظي سريع: نموذج مختصر يولّد بطاقة العقد ويرسلها للمنصة والتليجرام،
// ثم يعرض رقم الصفقة ورسائل تنبيهات TradingView الجاهزة للنسخ.

type Alert = { label: string; price: string; contractValue?: string; kind: "target" | "stop"; payload: string };

type PublishResult = { ok: boolean; tradeId: string | null; message: string; alerts: Alert[] };

type Company = { symbol: string; arabicName: string; logoDataUrl: string | null };

type Props = {
  lookupAction: (symbol: string) => Promise<Company>;
  publishAction: (formData: FormData) => Promise<PublishResult>;
  supportResistanceAction?: ComponentProps<typeof SupportResistanceCard>["action"];
};

type Target = { percent: string; price: string };

const DEFAULT_PERCENTS = [50, 100, 150, 200];
const DEFAULT_STOP_LOSS_PERCENT = 65;

// 💯 عقد 100: الهدف ربح 100$ إجمالًا ثم الخروج، ووقف الخسارة عند خسارة 50$ إجمالًا
const C100_GOAL_USD = 100;
const C100_STOP_USD = 50;
const C100_DEFAULT_CONTRACTS = "2";
const C100_NOTE =
  "💯 عقد 100: الهدف ربح 100$ فقط ثم الخروج.\n⚠️ تنبيه مخاطرة: عقد قصير الأجل عالي المخاطرة وقد يفقد قيمته بسرعة، فالدخول يكون بمبلغ يمكن تحمّل خسارته. لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.";

type Mode = "scalp" | "c100";
const ORDINALS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"];

function num(value: string) {
  const n = Number(String(value).replace(/,/g, "").replace("%", "").replace("+", ""));
  return Number.isFinite(n) ? n : NaN;
}

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

function percentLabel(entry: number, price: number) {
  if (!(entry > 0) || !(price > 0)) return "";
  const p = Math.round(((price - entry) / entry) * 100);
  return `${p > 0 ? "+" : ""}${p}%`;
}

function priceFromPercent(entry: number, percent: number) {
  return Math.round(entry * (1 + percent / 100) * 100) / 100;
}

function expiryDisplay(value: string) {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "—";
}

type CardData = {
  symbol: string;
  arabicName: string;
  optionType: "call" | "put";
  strike: string;
  expiration: string;
  entry: number;
  stop: number;
  targets: number[];
  note: string;
  contracts: number;
  mode?: Mode;
};

// زيادة ارتفاع مربع اسم العقد بعد جعله سطرين
const CONTRACT_BOX_EXTRA = 50;
// زيادة ارتفاع مربع سعر الدخول لسطر الريال وعدد العقود
const ENTRY_BOX_EXTRA = 30;

// تقسيم الملاحظة على أسطر بدون حد أقصى صغير (حتى لا تُقص نهاية تنبيه المخاطرة)
function noteLines(ctx: CanvasRenderingContext2D, value: string) {
  ctx.font = `31px Tahoma, Arial, sans-serif`;
  ctx.direction = "rtl";
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > 900 && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 7);
}

function cardHeight(ctx: CanvasRenderingContext2D, data: CardData) {
  const cols = data.targets.length <= 4 ? Math.max(data.targets.length, 1) : 3;
  const rows = Math.max(1, Math.ceil(data.targets.length / cols));
  let h = 790 + CONTRACT_BOX_EXTRA + ENTRY_BOX_EXTRA + rows * 192 + (rows - 1) * 18 + 24;
  if (data.note.trim()) h += 80 + noteLines(ctx, data.note.trim()).length * 50 + 24;
  return h + 60 + 150;
}

function drawQuickCard(
  canvas: HTMLCanvasElement,
  data: CardData,
  logo: HTMLImageElement | null,
  tiger: HTMLImageElement | null
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const H = cardHeight(ctx, data);
  if (canvas.height !== H) canvas.height = H;
  const symbol = data.symbol || "—";
  const isPut = data.optionType === "put";

  drawBackground(ctx, H);

  // الرأس
  drawLogoTile(ctx, 894, 68, 130, logo, symbol);
  text(ctx, symbol, 870, 150, symbol.length > 5 ? 64 : 84, "#ffffff", "right", "900", "ltr");
  if (data.arabicName) text(ctx, data.arabicName, 870, 192, 30, "#d8cfb4");

  box(
    ctx, 56, 56, 222, 100, 50,
    isPut ? "rgba(224,70,75,.16)" : "rgba(62,224,143,.14)",
    isPut ? "#e0464b" : "#3ee08f"
  );
  text(ctx, isPut ? "PUT" : "CALL", 167, 127, 56, isPut ? "#ff8a8e" : "#7ff0b5", "center", "900", "ltr");
  if (data.mode === "c100") {
    text(ctx, "💯 عقد 100 · الهدف 100$", 167, 196, 24, "#f4d35e", "center", "900");
  } else {
    text(ctx, "⚡ مضاربة لحظية", 278, 196, 28, "#f4d35e", "right", "900");
  }

  // الاسترايك والانتهاء والوقف
  const infoY = 234;
  const infoW = 310;
  const cells: Array<[string, string, string]> = [
    ["الاسترايك", data.strike ? String(Number(Number(data.strike).toFixed(2))) : "—", "#ffffff"],
    ["انتهاء العقد", expiryDisplay(data.expiration), "#ffffff"],
    ["وقف الخسارة", data.stop > 0 ? money(data.stop) : "—", "#ff8a8e"],
  ];
  cells.forEach(([label, value, color], i) => {
    const x = 1024 - infoW - i * (infoW + 19);
    box(ctx, x, infoY, infoW, 142, 22, "rgba(255,255,255,.03)", "rgba(244,211,94,.22)");
    text(ctx, label, x + infoW - 30, infoY + 46, 26, "#d8cfb4");
    text(ctx, value, x + infoW - 30, infoY + 106, 40, color, "right", "900", "ltr");
  });

  // اسم العقد كما يظهر في منصة الوسيط
  const contract = contractDisplayName(symbol, data.expiration, data.strike, data.optionType);
  // سطر للعبارة وتحته اسم العقد، حتى لا يتداخلا مع الأسماء الطويلة
  box(ctx, 56, 400, 968, 92 + CONTRACT_BOX_EXTRA, 22, "rgba(124,196,255,.06)", "rgba(124,196,255,.45)");
  text(ctx, "🔎 ابحث عن العقد بهذا الاسم", 994, 444, 26, "#bcdcff");
  text(ctx, contract || symbol, 994, 510, 48, "#ffffff", "right", "bold", "ltr");
  const D = CONTRACT_BOX_EXTRA;

  // سعر الدخول + قيمته بالريال وعدد العقود
  const E = D + ENTRY_BOX_EXTRA;
  box(ctx, 56, 516 + D, 968, 170 + ENTRY_BOX_EXTRA, 24, "rgba(244,211,94,.07)", "rgba(244,211,94,.45)");
  text(ctx, "سعر الدخول", 994, 578 + D, 32, "#e6dcc0");
  if (data.entry > 0) {
    const labelText = "قيمة العقد الواحد: ";
    text(ctx, labelText, 994, 622 + D, 28, "#e6dcc0", "right", "normal");
    const labelWidth = ctx.measureText(labelText).width;
    text(ctx, formatUsd(data.entry), 994 - labelWidth, 622 + D, 28, "#ffffff", "right", "bold", "ltr");
    if (data.contracts > 1) {
      // تُرسم الأجزاء منفصلة حتى لا يختلط اتجاه العربي مع الأرقام
      const total = data.entry * data.contracts;
      const part1 = `الإجمالي لـ ${data.contracts} عقود: `;
      text(ctx, part1, 994, 668 + D, 28, "#f4d35e", "right", "bold");
      let x = 994 - ctx.measureText(part1).width;
      text(ctx, formatUsd(total), x, 668 + D, 28, "#ffffff", "right", "bold", "ltr");
      x -= ctx.measureText(formatUsd(total)).width;
      text(ctx, ` ≈ ${formatSar(total)}`, x, 668 + D, 28, "#f4d35e", "right", "bold");
    } else {
      text(ctx, `≈ ${formatSar(data.entry)}`, 994, 668 + D, 28, "#f4d35e", "right", "bold");
    }
    const gold = ctx.createLinearGradient(0, 552 + D, 0, 652 + D);
    gold.addColorStop(0, "#ffe9a3");
    gold.addColorStop(1, "#d8aa19");
    ctx.font = `900 104px Tahoma, Arial, sans-serif`;
    ctx.fillStyle = gold;
    ctx.textAlign = "left";
    ctx.direction = "ltr";
    ctx.fillText(money(data.entry), 90, 655 + D);
  }

  // الأهداف
  text(ctx, "🎯 أهداف العقد", 1024, 748 + E, 38, "#ffffff", "right", "900");
  const n = data.targets.length;
  const cols = n <= 4 ? Math.max(n, 1) : 3;
  const tw = (968 - (cols - 1) * 18) / cols;
  const big = cols >= 4 ? 46 : 56;
  data.targets.forEach((value, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = 1024 - tw - col * (tw + 18);
    const y = 790 + E + row * 210;
    box(ctx, x, y, tw, 192, 22, "rgba(62,224,143,.05)", "rgba(62,224,143,.4)");
    text(ctx, `الهدف ${ORDINALS[i]}`, x + tw / 2, y + 46, 26, "#d8cfb4", "center");
    text(ctx, money(value), x + tw / 2, y + 112, big, "#7ff0b5", "center", "900", "ltr");
    text(ctx, percentLabel(data.entry, value), x + tw / 2, y + 160, 26, "#3ee08f", "center", "bold", "ltr");
  });
  const rows = Math.max(1, Math.ceil(n / cols));
  let y = 790 + E + rows * 192 + (rows - 1) * 18 + 24;

  // ملاحظة المدربة
  const note = data.note.trim();
  if (note) {
    const lines = noteLines(ctx, note);
    const nh = 80 + lines.length * 50;
    box(ctx, 56, y, 968, nh, 22, "rgba(244,211,94,.04)", "rgba(244,211,94,.25)");
    text(ctx, "📝 ملاحظة المدربة", 994, y + 50, 28, "#d8cfb4");
    lines.forEach((line, i) => text(ctx, line, 994, y + 104 + i * 50, 31, "#ece6d4", "right", "normal"));
    y += nh + 24;
  }

  const { date, time } = riyadhNow();
  text(ctx, `🗓️ ${date}    🕒 ${time}`, CARD_W / 2, y + 34, 26, "#bfb69c", "center");

  drawFooter(ctx, H, tiger);
}

// ───────────── واجهة النموذج ─────────────

const field: React.CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  height: 50,
  borderRadius: 12,
  border: "1px solid rgba(244,211,94,.28)",
  background: "rgba(0,0,0,.35)",
  color: "inherit",
  padding: "0 14px",
  fontSize: 18,
  fontWeight: 800,
  direction: "ltr",
  textAlign: "right",
};

const label: React.CSSProperties = { display: "grid", gap: 6, fontWeight: 800, fontSize: 15 };

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const area = document.createElement("textarea");
          area.value = value;
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          area.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      style={{
        border: "1px solid rgba(244,211,94,.5)",
        background: done ? "rgba(62,224,143,.18)" : "rgba(244,211,94,.1)",
        color: done ? "#7ff0b5" : "#f4d35e",
        borderRadius: 10,
        padding: "6px 14px",
        fontWeight: 900,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {done ? "✅ تم النسخ" : "📋 نسخ"}
    </button>
  );
}

function initialTargets(): Target[] {
  return DEFAULT_PERCENTS.map((p) => ({ percent: String(p), price: "" }));
}


// تاريخ اليوم في نيويورك بصيغة YYYY-MM-DD
function todayInNewYork() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts;
}

export function QuickScalpForm({ lookupAction, publishAction, supportResistanceAction }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("scalp");
  const [symbol, setSymbol] = useState("");
  const [company, setCompany] = useState<Company | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [optionType, setOptionType] = useState<"call" | "put">("put");
  const [strike, setStrike] = useState("");
  const [expiration, setExpiration] = useState("");
  const [entry, setEntry] = useState("");
  const [contracts, setContracts] = useState("1");
  const [stopInput, setStopInput] = useState("");
  const [stopTouched, setStopTouched] = useState(false);
  const [targets, setTargets] = useState<Target[]>(initialTargets);
  const [note, setNote] = useState("");
  const [risk, setRisk] = useState("high");
  const [validMinutes, setValidMinutes] = useState("60");
  const [toSite, setToSite] = useState(true);
  const [toTelegram, setToTelegram] = useState(true);
  const [images, setImages] = useState<{ logo: HTMLImageElement | null; tiger: HTMLImageElement | null }>({
    logo: null,
    tiger: null,
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [result, setResult] = useState<PublishResult | null>(null);
  const [contractAtPublish, setContractAtPublish] = useState("");

  const entryNum = num(entry);
  // وقف الخسارة تلقائياً عند خسارة 65% من سعر الدخول، ما لم تعدّله المدربة
  const contractsForStop = Math.max(1, Math.min(1000, Math.floor(num(contracts)) || 1));
  const stop = stopTouched
    ? stopInput
    : entryNum > 0
      ? mode === "c100"
        ? Math.max(0.01, Math.round((entryNum - C100_STOP_USD / contractsForStop) * 100) / 100).toFixed(2)
        : (Math.round(entryNum * (1 - DEFAULT_STOP_LOSS_PERCENT / 100) * 100) / 100).toFixed(2)
      : "";
  const stopNum = num(stop);

  // أسعار الأهداف: من السعر إن كُتب يدوياً، وإلا من النسبة
  const targetPrices = useMemo(
    () =>
      targets
        .map((t) => {
          const manual = num(t.price);
          if (t.price.trim() && manual > 0) return manual;
          const pct = num(t.percent);
          return entryNum > 0 && Number.isFinite(pct) ? priceFromPercent(entryNum, pct) : NaN;
        }),
    [targets, entryNum]
  );

  const c100Target =
    entryNum > 0 ? Math.round((entryNum + C100_GOAL_USD / contractsForStop) * 100) / 100 : NaN;
  // في «عقد 100» هدف واحد فقط: ربح 100$ إجمالًا، وعند تحققه تُغلق الصفقة تلقائيًا
  const validTargets =
    mode === "c100"
      ? c100Target > 0
        ? [c100Target]
        : []
      : targetPrices.filter((v) => v > 0).sort((a, b) => a - b);

  // تاريخ انتهاء العقد اللحظي: اليوم تلقائيًا (بتوقيت السوق الأمريكي)، ويمكن تغييره
  useEffect(() => {
    setExpiration((current) => current || todayInNewYork());
  }, []);

  useEffect(() => {
    loadImage("/tiger-logo.png", false).then((tiger) => setImages((prev) => ({ ...prev, tiger })));
  }, []);

  useEffect(() => {
    let alive = true;
    if (company?.logoDataUrl) {
      loadImage(company.logoDataUrl, false).then((logo) => alive && setImages((prev) => ({ ...prev, logo })));
    } else {
      setImages((prev) => ({ ...prev, logo: null }));
    }
    return () => {
      alive = false;
    };
  }, [company]);

  const contractsNum = Math.max(1, Math.min(1000, Math.floor(num(contracts)) || 1));

  const cardData: CardData = {
    symbol: symbol.trim().toUpperCase(),
    arabicName: company?.symbol === symbol.trim().toUpperCase() ? company.arabicName : "",
    optionType,
    strike,
    expiration,
    entry: entryNum > 0 ? entryNum : 0,
    stop: stopNum > 0 ? stopNum : 0,
    targets: validTargets,
    note,
    contracts: contractsNum,
    mode,
  };

  useEffect(() => {
    if (canvasRef.current) drawQuickCard(canvasRef.current, cardData, images.logo, images.tiger);
  });

  async function lookup() {
    const clean = symbol.trim().toUpperCase();
    if (!clean || company?.symbol === clean) return;
    setLookingUp(true);
    try {
      setCompany(await lookupAction(clean));
    } catch {
      setCompany({ symbol: clean, arabicName: "", logoDataUrl: null });
    } finally {
      setLookingUp(false);
    }
  }

  function updateTarget(index: number, key: keyof Target, value: string) {
    setTargets((prev) =>
      prev.map((t, i) => {
        if (i !== index) return t;
        if (key === "percent") return { percent: value, price: "" };
        return { ...t, price: value };
      })
    );
  }

  const missing = [
    !cardData.symbol && "رمز الشركة",
    !(num(strike) > 0) && "الاسترايك",
    !/^\d{4}-\d{2}-\d{2}$/.test(expiration) && "تاريخ الانتهاء",
    !(entryNum > 0) && "سعر الدخول",
  ].filter(Boolean) as string[];

  async function publish() {
    if (missing.length || pending) return;
    setError("");
    const form = new FormData();
    form.set("symbol", cardData.symbol);
    form.set("option_type", optionType);
    form.set("strike_price", String(num(strike)));
    form.set("expiration_date", expiration);
    form.set("entry_price", String(entryNum));
    form.set("quantity", String(contractsNum));
    if (stopNum > 0) form.set("stop_loss", String(stopNum));
    validTargets.forEach((v, i) => form.set(`contract_target_${i + 1}`, v.toFixed(2)));
    // «عقد 100» يُعرف من سطر العنوان في الملاحظة، فنضمن وجوده حتى لو عُدّلت الملاحظة
    const marker = C100_NOTE.split("\n")[0];
    form.set("notes", mode === "c100" && !note.includes("عقد 100") ? `${marker}\n${note.trim()}`.trim() : note.trim());
    form.set("risk_level", risk);
    form.set("entry_valid_minutes", validMinutes);
    if (toSite) form.set("send_to_site", "on");
    if (toTelegram) form.set("send_to_telegram", "on");

    const canvas = canvasRef.current;
    if (canvas) {
      drawQuickCard(canvas, cardData, images.logo, images.tiger);
      const blob = await canvasToJpeg(canvas);
      if (blob) form.append("card_image", blob, "quick-scalp.jpg");
    }

    const contract = contractDisplayName(cardData.symbol, expiration, strike, optionType);
    startTransition(async () => {
      try {
        const res = await publishAction(form);
        if (res.ok) {
          setContractAtPublish(contract);
          setResult(res);
        } else {
          setError(res.message);
        }
      } catch {
        setError("حدث خطأ أثناء النشر، حاولي مرة أخرى.");
      }
    });
  }

  function reset() {
    setResult(null);
    setSymbol("");
    setCompany(null);
    setStrike("");
    setExpiration(todayInNewYork());
    setEntry("");
    setContracts(mode === "c100" ? C100_DEFAULT_CONTRACTS : "1");
    setStopInput("");
    setStopTouched(false);
    setTargets(initialTargets());
    setNote(mode === "c100" ? C100_NOTE : "");
    setError("");
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setStopInput("");
    setStopTouched(false);
    if (next === "c100") {
      setContracts(C100_DEFAULT_CONTRACTS);
      setNote((current) => (current.trim() ? current : C100_NOTE));
    } else {
      setContracts("1");
      setNote((current) => (current === C100_NOTE ? "" : current));
    }
  }

  // ───── بعد النشر: رقم الصفقة ورسائل التنبيه ─────
  if (result?.ok && result.tradeId) {
    return (
      <section
        style={{
          border: "1px solid rgba(62,224,143,.45)",
          borderRadius: 20,
          background: "rgba(62,224,143,.05)",
          padding: 20,
          display: "grid",
          gap: 14,
        }}
      >
        <h2 style={{ margin: 0, color: "#7ff0b5", fontSize: 22, textAlign: "center" }}>
          ✅ تم نشر العقد {toSite && toTelegram ? "في المنصة والتليجرام" : toTelegram ? "في التليجرام" : toSite ? "في المنصة" : "كمسودة"}
        </h2>
        <div style={{ textAlign: "center", opacity: 0.8 }}>رقم الصفقة لتنبيهات TradingView</div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16 }}>
          <bdi dir="ltr" style={{ fontSize: 52, fontWeight: 900, color: "#f4d35e" }}>
            #{result.tradeId}
          </bdi>
          <CopyButton value={result.tradeId} />
        </div>
        {contractAtPublish ? (
          <bdi dir="ltr" style={{ display: "block", textAlign: "center", fontWeight: 800, color: "#bfe6ff", fontSize: 18 }}>
            {contractAtPublish}
          </bdi>
        ) : null}
        {result.message !== "تم نشر العقد." ? (
          <div style={{ color: "#f4d35e", fontWeight: 800 }}>⚠️ {result.message}</div>
        ) : null}

        <div style={{ fontWeight: 900 }}>رسائل التنبيه الجاهزة — للنسخ واللصق في TradingView:</div>
        {result.alerts.map((alert) => (
          <details
            key={alert.label}
            style={{
              border: `1px solid ${alert.kind === "stop" ? "rgba(224,70,75,.45)" : "rgba(244,211,94,.25)"}`,
              borderRadius: 14,
              padding: "10px 14px",
              background: "rgba(0,0,0,.25)",
            }}
          >
            <summary
              style={{
                cursor: "pointer",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                fontWeight: 800,
                color: alert.kind === "stop" ? "#ff9a9e" : "inherit",
              }}
            >
              <span>
                {alert.label} — عند <bdi dir="ltr">{alert.price}</bdi>
                {alert.contractValue ? (
                  <span style={{ fontWeight: 600, fontSize: 13, opacity: 0.75 }}>
                    {" "}(قيمة العقد <bdi dir="ltr">${Number(alert.contractValue)}</bdi>)
                  </span>
                ) : null}
              </span>
              <CopyButton value={alert.payload} />
            </summary>
            <pre
              dir="ltr"
              style={{
                marginTop: 10,
                background: "#000",
                borderRadius: 10,
                padding: 12,
                fontSize: 13,
                overflowX: "auto",
                textAlign: "left",
              }}
            >
              {alert.payload.replace(/"secret": "[^"]*"/, '"secret": "••••••••"')}
            </pre>
          </details>
        ))}
        <div style={{ fontSize: 14, opacity: 0.8, lineHeight: 1.8 }}>
          💡 يوضع التنبيه على <b>شارت العقد</b> وليس شارت السهم، والسعر هو سعر العقد للسهم الواحد. زر النسخ ينسخ الرسالة كاملة
          بالمفتاح السري.
        </div>

        {supportResistanceAction ? (
          <SupportResistanceCard
            key={result.tradeId}
            tradeId={result.tradeId}
            symbol={symbol.trim().toUpperCase()}
            optionType={optionType}
            strikePrice={strike}
            expirationDate={expiration}
            logoUrl={company?.logoDataUrl || null}
            action={supportResistanceAction}
            defaultOpen
          />
        ) : null}

        <div style={{ display: "grid", gridTemplateColumns: supportResistanceAction ? "1fr" : "1fr 1fr", gap: 12 }}>
          {supportResistanceAction ? null : (
          <a
            href={`/admin/manage-trades?control_trade_id=${encodeURIComponent(result.tradeId)}#trade-control`}
            style={{
              textAlign: "center",
              padding: "12px 10px",
              borderRadius: 12,
              border: "1px solid #7cc4ff",
              color: "#bfe6ff",
              fontWeight: 900,
            }}
          >
            📍 الدعم والمقاومة لهذا العقد
          </a>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "12px 10px",
              borderRadius: 12,
              border: "1px solid rgba(244,211,94,.5)",
              background: "transparent",
              color: "#f4d35e",
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            ⚡ عقد لحظي جديد
          </button>
        </div>
      </section>
    );
  }

  // ───── النموذج ─────
  return (
    <details
      style={{
        border: "1px solid rgba(244,211,94,.45)",
        borderRadius: 20,
        background: "linear-gradient(180deg, rgba(244,211,94,.07), rgba(0,0,0,.2))",
        padding: "6px 18px",
      }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 900, fontSize: 22, padding: "12px 0", color: "#f4d35e" }}>
        ⚡ عقد لحظي سريع
      </summary>
      <p style={{ marginTop: 0, opacity: 0.8 }}>بعد تعبئة البيانات تولّد المنصة البطاقة ورسالة التليجرام تلقائياً.</p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
        {([
          ["scalp", "⚡", "مضاربة لحظية سريعة", "أهداف متعددة بالنسب"],
          ["c100", "💯", "عقد 100", "هدف واحد: ربح 100$ ثم الخروج"],
        ] as const).map(([key, icon, title, sub]) => {
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => switchMode(key)}
              aria-pressed={active}
              style={{
                display: "grid",
                gap: 2,
                justifyItems: "center",
                padding: "12px 8px",
                borderRadius: 14,
                border: `2px solid ${active ? "#f4d35e" : "rgba(255,255,255,.12)"}`,
                background: active ? "rgba(244,211,94,.14)" : "rgba(0,0,0,.25)",
                color: active ? "#f4d35e" : "#bbb",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              <span style={{ fontSize: 28, lineHeight: 1 }}>{icon}</span>
              <span style={{ fontWeight: 900, fontSize: 16 }}>{title}</span>
              <span style={{ fontSize: 12, opacity: 0.75 }}>{sub}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "grid", gap: 14, paddingBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={label}>
            رمز الشركة
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              onBlur={lookup}
              placeholder="AMD"
              autoCapitalize="characters"
              style={field}
            />
            <span style={{ fontSize: 13, fontWeight: 700, color: "#9fd0ff", minHeight: 18 }}>
              {lookingUp
                ? "⏳ جاري البحث عن الشعار..."
                : company && company.symbol === cardData.symbol
                  ? company.logoDataUrl
                    ? "✅ تم العثور على الشعار المحفوظ"
                    : "لا يوجد شعار محفوظ — سيظهر الرمز مكانه"
                  : ""}
            </span>
          </label>
          <div style={label}>
            نوع العقد
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["call", "put"] as const).map((type) => {
                const active = optionType === type;
                const color = type === "put" ? "#e0464b" : "#3ee08f";
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setOptionType(type)}
                    style={{
                      height: 50,
                      borderRadius: 12,
                      border: `2px solid ${active ? color : "rgba(255,255,255,.12)"}`,
                      background: active ? `${color}33` : "rgba(0,0,0,.3)",
                      color: active ? (type === "put" ? "#ff9a9e" : "#7ff0b5") : "#999",
                      fontWeight: 900,
                      fontSize: 18,
                      cursor: "pointer",
                    }}
                  >
                    {type.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <label style={label}>
            الاسترايك
            <input value={strike} onChange={(e) => setStrike(e.target.value)} inputMode="decimal" placeholder="575" style={field} />
          </label>
          <label style={label}>
            تاريخ الانتهاء
            <input type="date" value={expiration} onChange={(e) => setExpiration(e.target.value)} style={field} />
          </label>
          <label style={label}>
            عدد العقود
            <input
              value={contracts}
              onChange={(e) => setContracts(e.target.value.replace(/[^0-9]/g, ""))}
              inputMode="numeric"
              placeholder="1"
              aria-label="عدد العقود"
              style={field}
            />
            <span style={{ fontSize: 13, color: "#f4d35e", minHeight: 18 }}>
              {entryNum > 0 && contractsNum > 1 ? (
                <>
                  الإجمالي <bdi dir="ltr">{formatUsd(entryNum * contractsNum)}</bdi> ≈ {formatSar(entryNum * contractsNum)}
                </>
              ) : null}
            </span>
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={label}>
            سعر الدخول (قيمة العقد الواحد)
            <input value={entry} onChange={(e) => setEntry(e.target.value)} inputMode="decimal" placeholder="160" style={field} />
            <span style={{ fontSize: 13, color: "#9fd0ff", minHeight: 18 }}>
              {entryNum > 0 ? (
                <>
                  <bdi dir="ltr">{formatUsd(entryNum)}</bdi> للعقد الواحد ≈ {formatSar(entryNum)}
                </>
              ) : null}
            </span>
          </label>
          <label style={label}>
            {mode === "c100" ? "وقف الخسارة (تلقائي: خسارة 50$ إجمالًا)" : "وقف الخسارة (تلقائي: خسارة 65٪)"}
            <input
              value={stop}
              onChange={(e) => {
                setStopInput(e.target.value);
                setStopTouched(true);
              }}
              inputMode="decimal"
              placeholder="0.70"
              style={field}
            />
            <span style={{ fontSize: 13, color: "#ff9a9e", minHeight: 18 }}>
              {entryNum > 0 && stopNum > 0 ? (
                <>
                  <bdi dir="ltr">{percentLabel(entryNum, stopNum)}</bdi> من سعر الدخول
                </>
              ) : null}
            </span>
          </label>
        </div>

        {mode === "c100" ? (
          <div
            style={{
              display: "grid",
              gap: 6,
              justifyItems: "center",
              padding: 16,
              borderRadius: 16,
              border: "2px solid rgba(62,224,143,.55)",
              background: "rgba(62,224,143,.08)",
              textAlign: "center",
            }}
          >
            <div style={{ fontWeight: 800, color: "#a7f3d0" }}>🎯 الهدف</div>
            <div style={{ fontWeight: 900, fontSize: 38, color: "#7ff0b5", lineHeight: 1.2 }}>100$</div>
            <div style={{ fontSize: 14, color: "#d1fae5" }}>
              {c100Target > 0 ? (
                <>
                  الخروج عند <bdi dir="ltr">{formatUsd(c100Target)}</bdi> للعقد (
                  <bdi dir="ltr">+{formatUsd(C100_GOAL_USD / contractsNum)}</bdi> × {contractsNum} عقد)
                  {" · "}ارتفاع <bdi dir="ltr">{percentLabel(entryNum, c100Target)}</bdi>
                </>
              ) : (
                "اكتبي سعر الدخول ليُحسب سعر الخروج تلقائيًا"
              )}
            </div>
            <div style={{ fontSize: 12.5, opacity: 0.75 }}>عند تحقق الهدف تُغلق الصفقة تلقائيًا في المنصة.</div>
          </div>
        ) : (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontWeight: 900, fontSize: 17 }}>🎯 أهداف العقد</div>
          <div style={{ fontSize: 13, opacity: 0.75 }}>
            عند كتابة النسبة تُحسب الأسعار تلقائياً، ويمكن كتابة السعر مباشرة.
          </div>
          {targets.map((t, i) => {
            const computed = targetPrices[i];
            return (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "70px 1fr 1fr 36px", gap: 8, alignItems: "center" }}>
                <span style={{ fontWeight: 800, fontSize: 14 }}>الهدف {i + 1}</span>
                <input
                  value={t.percent}
                  onChange={(e) => updateTarget(i, "percent", e.target.value)}
                  inputMode="decimal"
                  aria-label={`نسبة الهدف ${i + 1}`}
                  style={{ ...field, height: 44 }}
                  placeholder="%"
                />
                <input
                  value={t.price}
                  onChange={(e) => updateTarget(i, "price", e.target.value)}
                  inputMode="decimal"
                  aria-label={`سعر الهدف ${i + 1}`}
                  placeholder={computed > 0 ? computed.toFixed(2) : "$"}
                  style={{ ...field, height: 44, color: "#7ff0b5", background: "rgba(62,224,143,.06)" }}
                />
                <button
                  type="button"
                  onClick={() => setTargets((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={`حذف الهدف ${i + 1}`}
                  disabled={targets.length <= 1}
                  style={{ background: "none", border: "none", color: "#999", fontSize: 20, cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            );
          })}
          {targets.length < 6 ? (
            <button
              type="button"
              onClick={() => setTargets((prev) => [...prev, { percent: "", price: "" }])}
              style={{ justifySelf: "start", background: "none", border: "none", color: "#f4d35e", fontWeight: 900, cursor: "pointer", fontSize: 16 }}
            >
              ＋ إضافة هدف
            </button>
          ) : null}
        </div>
        )}

        <label style={label}>
          📝 ملاحظة المدربة (اختياري)
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={400}
            style={{ ...field, height: "auto", padding: 12, direction: "rtl", textAlign: "right", fontWeight: 600 }}
          />
        </label>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center" }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 800 }}>
            المخاطرة
            <select value={risk} onChange={(e) => setRisk(e.target.value)} style={{ ...field, width: 130, height: 42, direction: "rtl" }}>
              <option value="high">عالية</option>
              <option value="medium">متوسطة</option>
              <option value="low">منخفضة</option>
            </select>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 800 }}>
            صلاحية الدخول
            <select value={validMinutes} onChange={(e) => setValidMinutes(e.target.value)} style={{ ...field, width: 150, height: 42, direction: "rtl" }}>
              <option value="30">نصف ساعة</option>
              <option value="60">ساعة</option>
              <option value="90">ساعة ونصف</option>
              <option value="120">ساعتين</option>
              <option value="manual">يدوي</option>
            </select>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 800 }}>
            <input type="checkbox" checked={toSite} onChange={(e) => setToSite(e.target.checked)} /> نشر في المنصة
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 800 }}>
            <input type="checkbox" checked={toTelegram} onChange={(e) => setToTelegram(e.target.checked)} /> إرسال إلى التليجرام
          </label>
        </div>

        <div style={{ fontSize: 13, opacity: 0.8 }}>معاينة البطاقة:</div>
        <canvas
          ref={canvasRef}
          width={CARD_W}
          height={1400}
          style={{ width: "100%", maxWidth: 440, justifySelf: "center", borderRadius: 16, border: "1px solid rgba(244,211,94,.25)" }}
        />

        {missing.length ? (
          <div style={{ fontSize: 14, color: "#f4d35e" }}>ناقص: {missing.join("، ")}</div>
        ) : null}
        {error ? <div style={{ color: "#ff9a9e", fontWeight: 800 }}>⚠️ {error}</div> : null}

        <button
          type="button"
          onClick={publish}
          disabled={missing.length > 0 || pending}
          style={{
            height: 56,
            borderRadius: 14,
            border: "none",
            background: "linear-gradient(180deg,#ffe9a3,#d8aa19)",
            color: "#1a1405",
            fontWeight: 900,
            fontSize: 20,
            cursor: missing.length || pending ? "not-allowed" : "pointer",
            opacity: missing.length || pending ? 0.6 : 1,
          }}
        >
          {pending ? "جاري النشر..." : mode === "c100" ? "💯 نشر عقد 100" : "⚡ نشر العقد"}
        </button>
      </div>
    </details>
  );
}
