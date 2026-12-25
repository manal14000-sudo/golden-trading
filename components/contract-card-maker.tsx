"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { contractCardDefaults, type ContractCardData } from "@/lib/ui/contract-card";
import { englishCompanyName } from "@/lib/trading/company-names-en";

// صورة عقد تلقائية في نموذج الصفقة الجديدة: تقرأ الرمز ونوع العقد والاسترايك
// والانتهاء وسعر الدخول من النموذج، وتعرض معاينة من الخادم.
// عند الحفظ بدون صورة عقد مرفوعة، يرسمها الخادم ويرفعها مع الصفقة.

type Overrides = Partial<
  Pick<ContractCardData, "last" | "change" | "bid" | "ask" | "bidSize" | "askSize">
>;

const NAME_KEY = "gt-contract-company:";

function readForm(form: HTMLFormElement | null) {
  const get = (name: string) =>
    (form?.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)?.value || "").trim();
  return {
    assetType: get("asset_type") || "option",
    symbol: get("symbol").toUpperCase(),
    optionType: get("option_type"),
    strike: get("strike_price"),
    expiry: get("expiration_date"),
    entry: get("option_entry_price") || get("entry_price"),
    entryZone: get("entry_zone"),
    uploaded: get("contract_image_path"),
  };
}

type FormSnapshot = ReturnType<typeof readForm>;

const FIELDS: Array<{ key: keyof Overrides; label: string; step: string }> = [
  { key: "last", label: "آخر سعر", step: "0.01" },
  { key: "change", label: "التغير", step: "0.01" },
  { key: "ask", label: "عرض", step: "0.01" },
  { key: "bid", label: "طلب", step: "0.01" },
  { key: "askSize", label: "كمية العرض", step: "1" },
  { key: "bidSize", label: "كمية الطلب", step: "1" },
];

export function ContractCardMaker() {
  const ref = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<FormSnapshot | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [company, setCompany] = useState("");
  const [overrides, setOverrides] = useState<Overrides>({});
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const lastSymbol = useRef("");

  useEffect(() => {
    const formEl = ref.current?.closest("form") || null;
    if (!formEl) return;
    const update = () => setForm(readForm(formEl));
    update();
    formEl.addEventListener("input", update);
    formEl.addEventListener("change", update);
    const timer = window.setInterval(update, 1500); // الصورة المرفوعة تُكتب في حقل مخفي
    return () => {
      formEl.removeEventListener("input", update);
      formEl.removeEventListener("change", update);
      window.clearInterval(timer);
    };
  }, []);

  // اسم الشركة بالإنجليزي: نتذكر آخر اسم كتبتيه لكل رمز
  useEffect(() => {
    const symbol = form?.symbol || "";
    if (!symbol || symbol === lastSymbol.current) return;
    lastSymbol.current = symbol;
    try {
      const saved = window.localStorage.getItem(NAME_KEY + symbol);
      setCompany(saved || englishCompanyName(symbol));
    } catch {
      setCompany(englishCompanyName(symbol));
    }
  }, [form?.symbol]);

  const data = useMemo<ContractCardData | null>(() => {
    if (!form || !form.symbol) return null;
    const base = contractCardDefaults({
      symbol: form.symbol,
      companyName: company,
      optionType: form.optionType,
      strike: form.strike,
      expiry: form.expiry,
      entry: form.entry,
      entryZone: form.entryZone,
    });
    const merged = { ...base };
    for (const [key, value] of Object.entries(overrides)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        (merged as Record<string, unknown>)[key] = value;
      }
    }
    return merged;
  }, [form, company, overrides]);

  const json = data ? JSON.stringify(data) : "";
  const isOption = (form?.assetType || "option") === "option";
  const hasUpload = Boolean(form?.uploaded);
  const ready = Boolean(data && Number.isFinite(data.strike) && data.strike > 0 && data.expiry);
  const active = enabled && isOption && !hasUpload;

  useEffect(() => {
    if (!active || !ready || !json) return;
    const timer = window.setTimeout(() => {
      const url = `/api/admin/contract-card?d=${encodeURIComponent(json)}`;
      setPreviewUrl((current) => {
        if (current !== url) setPreviewState("loading");
        return url;
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [active, ready, json]);

  function saveCompany(value: string) {
    setCompany(value);
    const symbol = form?.symbol;
    if (!symbol) return;
    try {
      if (value.trim()) window.localStorage.setItem(NAME_KEY + symbol, value.trim().toUpperCase());
    } catch {}
  }

  function setOverride(key: keyof Overrides, value: string) {
    setOverrides((current) => {
      const next = { ...current };
      const n = Number(value);
      if (value.trim() === "" || !Number.isFinite(n)) delete next[key];
      else next[key] = n;
      return next;
    });
  }

  if (!isOption) {
    return <div ref={ref} hidden />;
  }

  return (
    <div ref={ref} className="cc-maker">
      <input type="hidden" name="auto_contract_card" value={active && ready ? "on" : ""} readOnly />
      <input type="hidden" name="contract_card_data" value={active && ready ? json : ""} readOnly />

      <label className="cc-toggle">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <span>🧾 صورة العقد تلقائيًا من بيانات الصفقة</span>
      </label>

      {!enabled ? (
        <small className="cc-note">موقفة. يمكن رفع صورة العقد يدويًا عند الحاجة.</small>
      ) : hasUpload ? (
        <small className="cc-note">رفعتِ صورة عقد، فتُحفظ صورتك بدل الصورة التلقائية.</small>
      ) : (
        <>
          <label className="cc-field cc-wide">
            اسم الشركة بالإنجليزي
            <input
              value={company}
              onChange={(e) => saveCompany(e.target.value)}
              placeholder="META PLATFORMS INC"
              dir="ltr"
              maxLength={40}
            />
          </label>

          {!ready ? (
            <small className="cc-note">بعد كتابة الرمز والاسترايك وتاريخ الانتهاء وسعر الدخول تطلع المعاينة هنا.</small>
          ) : (
            <>
              <div className="cc-preview">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="معاينة صورة العقد"
                    onLoad={() => setPreviewState("ready")}
                    onError={() => setPreviewState("error")}
                  />
                ) : null}
                {previewState === "loading" ? <div className="cc-loading">⏳ جاري تحديث المعاينة...</div> : null}
              </div>
              {previewState === "error" ? (
                <small className="cc-error">تعذرت المعاينة الآن، والصورة تُرسم عند الحفظ.</small>
              ) : null}

              <details className="cc-edit">
                <summary>تعديل العرض والطلب والسعر</summary>
                <div className="cc-grid">
                  {FIELDS.map((field) => (
                    <label key={field.key} className="cc-field">
                      {field.label}
                      <input
                        type="number"
                        step={field.step}
                        dir="ltr"
                        placeholder={data ? String(data[field.key]) : ""}
                        value={overrides[field.key] ?? ""}
                        onChange={(e) => setOverride(field.key, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                <small className="cc-note">
                  الفارغ يأخذ قيمة تقريبية: آخر سعر = سعر الدخول، والعرض والطلب من منطقة الدخول أو حوالي ±5%.
                </small>
              </details>
            </>
          )}
        </>
      )}

      <style>{`
        .cc-maker { display: grid; gap: 9px; padding: 11px; border-radius: 11px; border: 1px solid rgba(244,211,94,.22); background: rgba(216,170,25,.05); }
        .cc-toggle { display: flex; align-items: center; gap: 8px; color: #f4d35e; font-size: 13px; font-weight: 900; cursor: pointer; }
        .cc-toggle input { accent-color: #f4d35e; width: 18px; height: 18px; }
        .cc-note { color: #aeb3bc; font-size: 11px; font-weight: 700; line-height: 1.7; }
        .cc-error { color: #ff8a8a; font-size: 11px; font-weight: 800; }
        .cc-field { display: grid; gap: 5px; color: #d9dce2; font-size: 11px; font-weight: 900; }
        .cc-field input { min-height: 38px; padding: 6px 9px; border-radius: 8px; border: 1px solid #4a3b20; background: #0d0f13; color: #fff; font-size: 13px; box-sizing: border-box; width: 100%; }
        .cc-preview { position: relative; min-height: 60px; border-radius: 10px; overflow: hidden; border: 1px solid rgba(244,211,94,.25); background: #11141b; }
        .cc-preview img { display: block; width: 100%; }
        .cc-loading { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(5,7,10,.55); color: #f4d35e; font-size: 12px; font-weight: 900; }
        .cc-edit summary { cursor: pointer; color: #f4d35e; font-size: 12px; font-weight: 900; }
        .cc-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 7px; margin: 8px 0; }
      `}</style>
    </div>
  );
}
