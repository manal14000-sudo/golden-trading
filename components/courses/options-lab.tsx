"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// شرح تفاعلي للفرق بين الأسهم والأوبشن: أثر الوقت، عقد CALL وPUT مع خط التعادل، وحاسبة 1,000 ريال.
// جميع الأرقام افتراضية وتعليمية، والقيمة عند الانتهاء لا تشمل العمولات.

const RATE = 3.75;

function erf(x: number) {
  const s = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
const N = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));

function bsPrice(kind: "call" | "put", S: number, K: number, days: number, vol: number, r = 0.04) {
  if (days <= 0) return kind === "call" ? Math.max(S - K, 0) : Math.max(K - S, 0);
  const T = days / 365;
  const d1 = (Math.log(S / K) + (r + (vol * vol) / 2) * T) / (vol * Math.sqrt(T));
  const d2 = d1 - vol * Math.sqrt(T);
  if (kind === "call") return S * N(d1) - K * Math.exp(-r * T) * N(d2);
  return K * Math.exp(-r * T) * N(-d2) - S * N(-d1);
}

const fmt = (v: number, d = 0) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v: number, d = 0) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), d)}`;

// ---------- أثر الوقت ----------
function TimeDecay() {
  const S = 80;
  const K = 80;
  const VOL = 0.45;
  const MAX = 30;
  const [days, setDays] = useState(MAX);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setDays((d) => {
        if (d <= 0) {
          setPlaying(false);
          return 0;
        }
        return d - 1;
      });
    }, 260);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [playing]);

  const points = useMemo(() => {
    const arr: { d: number; v: number }[] = [];
    for (let d = MAX; d >= 0; d -= 0.5) arr.push({ d, v: bsPrice("call", S, K, d, VOL) });
    return arr;
  }, []);

  const start = bsPrice("call", S, K, MAX, VOL);
  const now = bsPrice("call", S, K, days, VOL);
  const W = 320;
  const H = 150;
  const px = (d: number) => 30 + ((MAX - d) / MAX) * (W - 50);
  const py = (v: number) => H - 24 - (v / (start * 1.1)) * (H - 44);
  const path = points.map((p, i) => `${i ? "L" : "M"}${px(p.d).toFixed(1)} ${py(p.v).toFixed(1)}`).join(" ");
  const lost = start - now;

  return (
    <div className="gc-lab-card" id="time-decay">
      <div className="gc-lab-head">
        <span className="gc-chip">أثر الوقت</span>
        <h4>السهم ثابت… والعقد يخسر من قيمته يومًا بعد يوم</h4>
      </div>
      <p className="gc-muted">
        سهم سعره 80 دولارًا ولم يتحرك أبدًا، وعقد CALL سترايك 80 ينتهي بعد 30 يومًا. حتى مع ثبات السعر تتآكل
        القيمة الزمنية للعقد كلما اقترب تاريخ الانتهاء، ويتسارع التآكل في الأيام الأخيرة.
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="gc-chart" role="img" aria-label="منحنى تراجع قيمة العقد مع مرور الأيام">
        <line x1="30" x2={W - 20} y1={H - 24} y2={H - 24} className="gc-axis" />
        <line x1="30" x2="30" y1="12" y2={H - 24} className="gc-axis" />
        <path d={path} className="gc-curve" />
        <path d={`${path} L${px(0)} ${H - 24} L${px(MAX)} ${H - 24} Z`} className="gc-curve-fill" />
        <circle cx={px(days)} cy={py(now)} r="6" className="gc-dot" />
        <text x="30" y={H - 8} className="gc-tick" textAnchor="middle">30 يومًا</text>
        <text x={px(15)} y={H - 8} className="gc-tick" textAnchor="middle">15</text>
        <text x={px(0)} y={H - 8} className="gc-tick" textAnchor="middle">الانتهاء</text>
      </svg>
      <label className="gc-range-label">
        الأيام المتبقية: <b>{days}</b>
        <input
          type="range"
          min={0}
          max={MAX}
          step={1}
          value={days}
          onChange={(e) => {
            setPlaying(false);
            setDays(Number(e.target.value));
          }}
          aria-label="الأيام المتبقية على انتهاء العقد"
        />
      </label>
      <div className="gc-lab-stats">
        <div>
          <span>سعر السهم</span>
          <b>80 $ (ثابت)</b>
        </div>
        <div>
          <span>قيمة العقد الآن</span>
          <b>{fmt(now * 100)} $</b>
          <small>{fmt(now * 100 * RATE)} ريال</small>
        </div>
        <div>
          <span>ما فقده العقد بسبب الوقت</span>
          <b className={lost * 100 >= 0.5 ? "gc-neg" : ""}>{lost * 100 >= 0.5 ? `−${fmt(lost * 100)}` : "0"} $</b>
          <small>{fmt((lost / start) * 100)}% من قيمته</small>
        </div>
      </div>
      <div className="gc-lab-actions">
        <button
          type="button"
          className="gc-btn gc-btn-ghost"
          onClick={() => {
            if (days === 0) setDays(MAX);
            setPlaying((p) => !p);
          }}
        >
          {playing ? "⏸ إيقاف" : "▶ شاهد مرور الأيام"}
        </button>
      </div>
      <p className="gc-fine">
        تقدير افتراضي بنموذج تسعير مبسّط وتقلب ثابت 45%. في الواقع تتغير القيمة أيضًا مع حركة السهم والتقلب.
      </p>
    </div>
  );
}

// ---------- مختبر العقد: CALL وPUT وخط التعادل ----------
function ContractLab() {
  const K = 80;
  const PREM = 2.5;
  const [kind, setKind] = useState<"call" | "put">("call");
  const [price, setPrice] = useState(84);
  const MIN = 64;
  const MAX = 96;
  const be = kind === "call" ? K + PREM : K - PREM;
  const payoff = (s: number) => ((kind === "call" ? Math.max(s - K, 0) : Math.max(K - s, 0)) - PREM) * 100;
  const pl = payoff(price);

  const W = 320;
  const H = 170;
  const maxAbs = 1600;
  const px = (s: number) => 24 + ((s - MIN) / (MAX - MIN)) * (W - 44);
  const py = (v: number) => H / 2 - (Math.max(-maxAbs, Math.min(maxAbs, v)) / maxAbs) * (H / 2 - 18);
  const pts: string[] = [];
  for (let s = MIN; s <= MAX; s += 0.5) pts.push(`${px(s).toFixed(1)} ${py(payoff(s)).toFixed(1)}`);
  const path = `M${pts.join(" L")}`;

  const status =
    pl > 0
      ? "ربح عند الانتهاء"
      : pl === -PREM * 100
        ? "العقد انتهى بلا قيمة، والخسارة كامل القسط"
        : "خسارة جزئية: السعر لم يتجاوز نقطة التعادل";

  return (
    <div className="gc-lab-card">
      <div className="gc-lab-head">
        <span className="gc-chip">CALL و PUT وخط التعادل</span>
        <h4>متى يبدأ الربح فعلًا؟</h4>
      </div>
      <div className="gc-toggle" role="group" aria-label="نوع العقد">
        <button type="button" className={kind === "call" ? "on call" : ""} onClick={() => { setKind("call"); setPrice(84); }}>
          CALL — توقع الصعود
        </button>
        <button type="button" className={kind === "put" ? "on put" : ""} onClick={() => { setKind("put"); setPrice(74); }}>
          PUT — توقع الهبوط
        </button>
      </div>
      <p className="gc-muted">
        عقد {kind === "call" ? "CALL" : "PUT"} على سهم سعره 80 دولارًا، سترايك 80، والقسط 2.50 دولار للسهم (250 دولارًا للعقد).
        نقطة التعادل = السترايك {kind === "call" ? "زائد" : "ناقص"} القسط = <b>{fmt(be, 2)} $</b>.
        {kind === "put" ? " عقد PUT يربح عندما ينزل السهم تحت نقطة التعادل." : " الوصول للسترايك وحده لا يكفي للربح."}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="gc-chart" role="img" aria-label="رسم الربح والخسارة عند الانتهاء">
        <rect x="24" y="10" width={W - 44} height={H / 2 - 10} className="gc-zone-up" />
        <rect x="24" y={H / 2} width={W - 44} height={H / 2 - 10} className="gc-zone-down" />
        <line x1="24" x2={W - 20} y1={H / 2} y2={H / 2} className="gc-axis" />
        <line x1={px(K)} x2={px(K)} y1="10" y2={H - 10} className="gc-strike" />
        <text x={px(K)} y={H - 1} textAnchor="middle" className="gc-tick">سترايك 80</text>
        <line x1={px(be)} x2={px(be)} y1="10" y2={H - 10} className="gc-be" />
        <text x={px(be)} y="9" textAnchor="middle" className="gc-tick gc-tick-gold">التعادل {fmt(be, 1)}</text>
        <path d={path} className={kind === "call" ? "gc-pay call" : "gc-pay put"} />
        <circle cx={px(price)} cy={py(pl)} r="6" className="gc-dot" />
        <text x="28" y="22" className="gc-tick gc-pos-t">ربح</text>
        <text x="28" y={H - 14} className="gc-tick gc-neg-t">خسارة</text>
      </svg>
      <label className="gc-range-label">
        سعر السهم عند الانتهاء: <b>{fmt(price)} $</b>
        <input
          type="range"
          min={MIN}
          max={MAX}
          step={1}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
          aria-label="سعر السهم عند انتهاء العقد"
        />
      </label>
      <div className="gc-lab-stats">
        <div>
          <span>تغير السهم</span>
          <b>{signed(((price - 80) / 80) * 100, 1)}%</b>
        </div>
        <div>
          <span>ربح أو خسارة العقد</span>
          <b className={pl >= 0 ? "gc-pos" : "gc-neg"}>{signed(pl)} $</b>
          <small>{signed(pl * RATE)} ريال</small>
        </div>
        <div>
          <span>النتيجة</span>
          <b className="gc-small-b">{status}</b>
        </div>
      </div>
    </div>
  );
}

// ---------- حاسبة 1,000 ريال ----------
function BudgetCalculator() {
  const BUDGET = 1000;
  const usd = BUDGET / RATE;
  const S0 = 80;
  const PREM = 2.5;
  const [pct, setPct] = useState(5);
  const S1 = S0 * (1 + pct / 100);
  const stockPl = usd * (pct / 100);
  const callVal = Math.max(S1 - S0, 0) * 100;
  const callPl = callVal - PREM * 100;

  return (
    <div className="gc-lab-card">
      <div className="gc-lab-head">
        <span className="gc-chip">مقارنة رأس المال · أ. منال النمري</span>
        <h4>ماذا لو كان رأس المال 1,000 ريال؟</h4>
      </div>
      <p className="gc-muted">
        نفس الميزانية: 1,000 ريال ≈ 266.67 دولار، وسعر سهم افتراضي 80 دولارًا. الأسهم: شراء أسهم كسرية بكامل المبلغ (إذا
        كانت متاحة). الأوبشن: عقد CALL واحد سترايك 80 وقسط 2.50 دولار × 100 سهم = 250 دولار (937.50 ريال).
      </p>
      <label className="gc-range-label">
        تغير سعر سهم الشركة خلال خمسة أيام: <b>{signed(pct)}%</b>
        <input type="range" min={-15} max={50} step={1} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="تغير سعر السهم" />
      </label>
      <div className="gc-scen">
        {[-5, 0, 5, 10, 50].map((v) => (
          <button key={v} type="button" className={pct === v ? "on" : ""} onClick={() => setPct(v)}>
            {v === 0 ? "ثبات السعر" : v > 0 ? `ارتفاع ${v}%` : `هبوط ${Math.abs(v)}%`}
          </button>
        ))}
      </div>
      <div className="gc-lab-stats two">
        <div>
          <span>شراء الأسهم</span>
          <b className={stockPl >= 0 ? "gc-pos" : "gc-neg"}>{signed(stockPl * RATE)} ريال</b>
          <small>{signed(pct)}% · القيمة {fmt((usd + stockPl) * RATE)} ريال</small>
        </div>
        <div>
          <span>عقد CALL سترايك 80</span>
          <b className={callPl >= 0 ? "gc-pos" : "gc-neg"}>{signed(callPl * RATE, 1)} ريال</b>
          <small>{signed((callPl / (PREM * 100)) * 100)}% · قيمة العقد {fmt(callVal * RATE, 1)} ريال</small>
        </div>
      </div>
      <p className="gc-fine">
        سعر السهم في النهاية {fmt(S1, 2)} $. قيمة العقد محسوبة في اليوم الخامس عند الانتهاء، والسعر الحقيقي خلال الأيام
        يعتمد على السهم والزمن والتقلب. النسبة أعلاه لحركة سهم الشركة وليست لسعر العقد. لا تشمل العمولات. سعر الصرف 3.75.
      </p>
    </div>
  );
}

export function OptionsLab() {
  return (
    <div className="gc-lab">
      <div className="gc-two">
        <div className="gc-mini-card stock">
          <span className="gc-en">STOCKS</span>
          <h4>الأسهم</h4>
          <p>شراء السهم يعني امتلاك حصة فعلية في الشركة. تتغير قيمة الاستثمار مع سعر السهم، وليس للسهم تاريخ انتهاء تعاقدي.</p>
        </div>
        <div className="gc-mini-card option">
          <span className="gc-en">OPTIONS</span>
          <h4>عقود الخيارات (الأوبشن)</h4>
          <p>شراء العقد يعطي حق شراء أو بيع أصل بسعر تنفيذ محدد خلال مدة العقد، وليس ملكية السهم نفسه.</p>
        </div>
      </div>

      <div className="gc-table-wrap">
        <table className="gc-table">
          <thead>
            <tr>
              <th>وجه المقارنة</th>
              <th>الأسهم</th>
              <th>الأوبشن</th>
            </tr>
          </thead>
          <tbody>
            <tr><th>الملكية</th><td>حصة في الشركة</td><td>عقد مرتبط بالأصل</td></tr>
            <tr><th>تاريخ الانتهاء</th><td>لا يوجد تاريخ انتهاء تعاقدي</td><td>تاريخ انتهاء محدد</td></tr>
            <tr><th>التكلفة</th><td>سعر السهم × العدد</td><td>قسط العقد × مضاعف العقد (100)</td></tr>
            <tr><th>الصعود والهبوط</th><td>شراء السهم للاستفادة من الصعود؛ البيع على المكشوف للهبوط بشروطه ومخاطره</td><td>شراء CALL للصعود أو PUT للهبوط، مع مراعاة التسعير والزمن</td></tr>
            <tr><th>عوامل السعر</th><td>سعر السهم</td><td>سعر الأصل والسترايك والزمن والتقلب</td></tr>
            <tr><th>المخاطر</th><td><b>أقل نسبيًا عادةً</b> عند الشراء دون رافعة مالية، وقد تصل الخسارة لكامل القيمة في حالات مثل الإفلاس.</td><td><b>أعلى عادةً</b>، خاصة العقود قصيرة الأجل؛ قد يُفقد كامل القسط إذا انتهى العقد بلا قيمة.</td></tr>
          </tbody>
        </table>
      </div>

      <div className="gc-two">
        <div className="gc-mini-card call">
          <span className="gc-en">CALL</span>
          <h4>خيار الشراء</h4>
          <p>يعطي المشتري حق الشراء بسعر التنفيذ، ويميل إلى زيادة القيمة مع صعود الأصل إذا ظلت العوامل الأخرى ثابتة.</p>
        </div>
        <div className="gc-mini-card put">
          <span className="gc-en">PUT</span>
          <h4>خيار البيع</h4>
          <p>يعطي المشتري حق البيع بسعر التنفيذ، ويميل إلى زيادة القيمة مع هبوط الأصل إذا ظلت العوامل الأخرى ثابتة.</p>
        </div>
      </div>

      <div className="gc-callout">
        <b>ما هو السترايك Strike Price؟</b> هو سعر التنفيذ المحدد في العقد، وليس سعر شراء العقد نفسه. في CALL هو السعر
        الذي يحق للمشتري شراء السهم به، وفي PUT هو السعر الذي يحق له بيع السهم به وفق شروط العقد.
      </div>

      <div className="gc-capital">
        <h4>لماذا قد يحتاج الأوبشن إلى رأس مال أقل؟</h4>
        <div className="gc-capital-row">
          <div>
            <span>شراء 100 سهم بسعر 80 دولارًا</span>
            <b>8,000 $</b>
            <small>30,000 ريال</small>
          </div>
          <div className="alt">
            <span>شراء عقد CALL بقسط 2.50 دولار للسهم</span>
            <b>250 $</b>
            <small>937.50 ريال</small>
          </div>
        </div>
        <p className="gc-fine">العقد القياسي مرتبط بـ100 سهم. هذه الرافعة قد تضخّم الأرباح أو الخسائر، ويمكن أن يُخسر كامل القسط.</p>
      </div>

      <TimeDecay />
      <ContractLab />
      <BudgetCalculator />

      <p className="gc-fine center">
        للمزيد:{" "}
        <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-63" target="_blank" rel="noreferrer">
          دليل هيئة الأوراق المالية الأمريكية للتعريف بالخيارات (بالإنجليزية)
        </a>
      </p>
    </div>
  );
}
