// رسومات متحركة لكل دورة (SVG). الحركة في app/courses/courses.css وتتوقف مع «تقليل الحركة».

const G = "#e8c25a";
const G2 = "#f6dc8d";
const UP = "#3ecf8e";
const DOWN = "#ff6b6b";
const DIM = "rgba(232,194,90,.25)";

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label={label} className="gc-art-svg">
      <defs>
        <linearGradient id="gcGold" x1="0" x2="1">
          <stop offset="0" stopColor="#b78818" />
          <stop offset="1" stopColor="#f6dc8d" />
        </linearGradient>
      </defs>
      {children}
    </svg>
  );
}

function Candles({ x0, data, w = 8, gap = 6, base = 100, scale = 1 }: { x0: number; data: [number, number, number, number][]; w?: number; gap?: number; base?: number; scale?: number }) {
  // data: [open, close, high, low] بالقيم من الأسفل
  return (
    <g>
      {data.map(([o, c, h, l], i) => {
        const x = x0 + i * (w + gap);
        const up = c >= o;
        const top = base - Math.max(o, c) * scale;
        const height = Math.max(2, Math.abs(c - o) * scale);
        return (
          <g key={i} className="gc-candle" style={{ animationDelay: `${i * 0.12}s` }}>
            <line x1={x + w / 2} x2={x + w / 2} y1={base - h * scale} y2={base - l * scale} stroke={up ? UP : DOWN} strokeWidth="1.4" />
            <rect x={x} y={top} width={w} height={height} rx="1.5" fill={up ? UP : DOWN} />
          </g>
        );
      })}
    </g>
  );
}

function ChartWindow({ children }: { children: React.ReactNode }) {
  return (
    <g>
      <rect x="18" y="10" width="204" height="100" rx="10" fill="#0d0f13" stroke={DIM} />
      <circle cx="30" cy="20" r="2.5" fill={DOWN} opacity=".8" />
      <circle cx="38" cy="20" r="2.5" fill={G} opacity=".8" />
      <circle cx="46" cy="20" r="2.5" fill={UP} opacity=".8" />
      <line x1="18" x2="222" y1="28" y2="28" stroke={DIM} />
      {children}
    </g>
  );
}

const TREND: [number, number, number, number][] = [
  [20, 28, 31, 17], [28, 24, 30, 21], [24, 34, 37, 22], [34, 31, 38, 28], [31, 42, 45, 29],
  [42, 39, 46, 36], [39, 50, 53, 37], [50, 47, 55, 44], [47, 58, 61, 45], [58, 64, 67, 55],
];

export function CourseArt({ id }: { id: string }) {
  switch (id) {
    case "tv":
      return (
        <Frame label="شارت TradingView مع مؤشر وتنبيه">
          <ChartWindow>
            <Candles x0={34} data={TREND.slice(0, 9)} w={7} gap={8} base={86} scale={0.9} />
            <path className="gc-draw" d="M34 72 C 70 66, 100 58, 130 52 S 170 40, 168 38" fill="none" stroke={G} strokeWidth="2" />
            <line className="gc-draw gc-delay" x1="40" x2="176" y1="47" y2="47" stroke={G2} strokeDasharray="4 4" />
            <rect x="34" y="92" width="150" height="12" rx="3" fill="rgba(232,194,90,.08)" />
            <path className="gc-draw gc-delay2" d="M36 100 l12 -4 l12 3 l12 -6 l12 4 l12 -5 l12 3 l12 -6 l12 4 l12 -3" fill="none" stroke={UP} strokeWidth="1.4" />
            <g transform="translate(196 52)"><g className="gc-bell">
              <path d="M-9 6 h18 l-3 -4 v-6 a6 6 0 0 0 -12 0 v6 z" fill={G} />
              <circle cx="0" cy="9" r="2" fill={G} />
            </g></g>
          </ChartWindow>
        </Frame>
      );
    case "tc":
      return (
        <Frame label="شاشة تكرتشارت مع قائمة مراقبة">
          <ChartWindow>
            <g fontSize="8" fill="#cfc3a0" fontFamily="Tahoma, Arial">
              {[
                ["2222", "+1.2%", UP],
                ["1120", "-0.4%", DOWN],
                ["AAPL", "+0.8%", UP],
                ["NVDA", "+2.1%", UP],
                ["TSLA", "-1.3%", DOWN],
              ].map(([s, ch, c], i) => (
                <g key={s} className="gc-row" style={{ animationDelay: `${i * 0.35}s` }}>
                  <rect x="150" y={34 + i * 14} width="64" height="12" rx="3" fill="rgba(255,255,255,.03)" />
                  <text x="208" y={43 + i * 14} textAnchor="end">{s}</text>
                  <text x="156" y={43 + i * 14} fill={c}>{ch}</text>
                </g>
              ))}
            </g>
            <Candles x0={30} data={TREND.slice(2, 10)} w={7} gap={7} base={100} scale={0.95} />
            <line x1="26" x2="140" y1="100" y2="100" stroke={DIM} />
          </ChartWindow>
        </Frame>
      );
    case "ta1":
      return (
        <Frame label="شموع صاعدة مع متوسط متحرك">
          <Candles x0={28} data={TREND} w={10} gap={9} base={104} scale={1.15} />
          <path className="gc-draw" d="M30 86 C 70 80, 110 66, 150 52 S 200 34, 215 30" fill="none" stroke={G} strokeWidth="2.4" strokeLinecap="round" />
          <text x="214" y="22" fill={G2} fontSize="9" fontFamily="Tahoma" textAnchor="end">MA 20</text>
        </Frame>
      );
    case "ta2":
      return (
        <Frame label="قناة سعرية ومستويات فيبوناتشي واختراق">
          {[24, 44, 62, 80].map((y, i) => (
            <g key={y}>
              <line x1="20" x2="220" y1={y} y2={y} stroke={DIM} strokeDasharray="3 5" />
              <text x="222" y={y + 3} fill="#9c8b5a" fontSize="7" fontFamily="Tahoma" textAnchor="end">{["100%", "61.8%", "38.2%", "0%"][i]}</text>
            </g>
          ))}
          <line className="gc-draw" x1="24" x2="170" y1="96" y2="56" stroke={G} strokeWidth="1.6" />
          <line className="gc-draw" x1="24" x2="170" y1="74" y2="34" stroke={G} strokeWidth="1.6" />
          <path className="gc-draw gc-delay" d="M28 90 L48 74 L62 86 L84 66 L98 78 L120 58 L134 68 L156 48 L170 56 L196 22" fill="none" stroke={G2} strokeWidth="2" strokeLinejoin="round" />
          <g transform="translate(196 22)"><g className="gc-pop">
            <circle r="6" fill="none" stroke={UP} strokeWidth="2" />
            <circle r="2" fill={UP} />
          </g></g>
        </Frame>
      );
    case "ta3":
      return (
        <Frame label="خطة صفقة: دخول وهدف ووقف خسارة">
          <rect x="20" y="22" width="150" height="20" fill="rgba(62,207,142,.12)" />
          <rect x="20" y="62" width="150" height="16" fill="rgba(255,107,107,.12)" />
          <line x1="20" x2="170" y1="54" y2="54" stroke={G} strokeDasharray="5 4" />
          <text x="24" y="34" fill={UP} fontSize="8" fontFamily="Tahoma">الهدف</text>
          <text x="24" y="51" fill={G2} fontSize="8" fontFamily="Tahoma">الدخول</text>
          <text x="24" y="73" fill={DOWN} fontSize="8" fontFamily="Tahoma">وقف الخسارة</text>
          <path className="gc-draw" d="M70 60 L86 56 L98 62 L112 50 L126 54 L140 40 L156 30 L168 26" fill="none" stroke={G2} strokeWidth="2.2" />
          <g fontSize="8" fill="#d9cfae" fontFamily="Tahoma">
            {["خطة مكتوبة", "حجم الصفقة", "سجل التداول"].map((t, i) => (
              <g key={t} className="gc-row" style={{ animationDelay: `${0.5 + i * 0.5}s` }}>
                <rect x="180" y={26 + i * 24} width="42" height="18" rx="5" fill="rgba(232,194,90,.08)" stroke={DIM} />
                <text x="218" y={38 + i * 24} textAnchor="end">{t}</text>
                <path d={`M184 ${35 + i * 24} l3 3 l5 -6`} stroke={UP} strokeWidth="1.6" fill="none" />
              </g>
            ))}
          </g>
        </Frame>
      );
    case "opt":
      return (
        <Frame label="عقد CALL للصعود وعقد PUT للهبوط مع الوقت">
          <circle cx="70" cy="60" r="5" fill={G} />
          <path className="gc-draw" d="M70 60 C 100 56, 120 40, 160 22" fill="none" stroke={UP} strokeWidth="2.4" />
          <path className="gc-draw gc-delay" d="M70 60 C 100 64, 120 80, 160 98" fill="none" stroke={DOWN} strokeWidth="2.4" />
          <path d="M20 60 L70 60" stroke={G} strokeWidth="2" strokeDasharray="3 4" />
          <g className="gc-pop"><rect x="164" y="12" width="48" height="20" rx="6" fill="rgba(62,207,142,.15)" stroke={UP} /><text x="188" y="26" textAnchor="middle" fill={UP} fontSize="10" fontWeight="700" fontFamily="Tahoma">CALL</text></g>
          <g className="gc-pop gc-delay"><rect x="164" y="88" width="48" height="20" rx="6" fill="rgba(255,107,107,.15)" stroke={DOWN} /><text x="188" y="102" textAnchor="middle" fill={DOWN} fontSize="10" fontWeight="700" fontFamily="Tahoma">PUT</text></g>
          <g transform="translate(36 30)"><g className="gc-hourglass">
            <path d="M-8 -12 h16 M-8 12 h16 M-6 -12 C -6 -2, 6 2, 6 12 M6 -12 C 6 -2, -6 2, -6 12" stroke={G2} strokeWidth="1.6" fill="none" />
            <path className="gc-sand" d="M-4 -9 h8 l-4 7 z" fill={G} />
          </g></g>
        </Frame>
      );
    case "candles":
      return (
        <Frame label="تشريح الشمعة اليابانية">
          <g className="gc-candle-big">
            <line x1="80" x2="80" y1="14" y2="106" stroke={UP} strokeWidth="2" />
            <rect x="66" y="34" width="28" height="48" rx="3" fill={UP} />
          </g>
          <g className="gc-candle-big gc-delay">
            <line x1="140" x2="140" y1="30" y2="100" stroke={DOWN} strokeWidth="2" />
            <rect x="126" y="44" width="28" height="30" rx="3" fill={DOWN} />
          </g>
          <g fontSize="8" fill="#d9cfae" fontFamily="Tahoma">
            <line x1="96" x2="112" y1="16" y2="16" stroke={DIM} /><text x="114" y="19">أعلى سعر</text>
                        <line x1="40" x2="64" y1="58" y2="58" stroke={DIM} /><text x="38" y="61" textAnchor="end">الجسم</text>
            <line x1="96" x2="112" y1="104" y2="104" stroke={DIM} /><text x="114" y="107">أدنى سعر</text>
            <text x="190" y="40">افتتاح</text><text x="190" y="80">إغلاق</text>
            <line x1="156" x2="186" y1="44" y2="38" stroke={DIM} /><line x1="156" x2="186" y1="74" y2="78" stroke={DIM} />
          </g>
        </Frame>
      );
    case "portfolio":
      return (
        <Frame label="توزيع المحفظة 90 بالمئة أسهم و10 بالمئة مضاربة">
          <g transform="translate(70 60)">
            <circle r="34" fill="none" stroke="rgba(62,207,142,.85)" strokeWidth="14" />
            <circle className="gc-slice" r="34" fill="none" stroke={G} strokeWidth="14" strokeDasharray="21.4 192" transform="rotate(-90)" />
          </g>
          <g fontSize="9" fontFamily="Tahoma">
            <rect x="130" y="34" width="10" height="10" rx="2" fill={UP} /><text x="218" y="43" textAnchor="end" fill="#d9cfae">أسهم متنوعة 90%</text>
            <rect x="130" y="56" width="10" height="10" rx="2" fill={G} /><text x="218" y="65" textAnchor="end" fill="#d9cfae">مضاربة 10%</text>
          </g>
          <path className="gc-draw" d="M132 92 L150 84 L164 88 L182 76 L198 80 L216 70" fill="none" stroke={G2} strokeWidth="2" />
        </Frame>
      );
    case "ai":
      return (
        <Frame label="شبكة ذكاء اصطناعي تقرأ الشارت وتعطي إشارات">
          {[[30, 30], [30, 60], [30, 90], [80, 45], [80, 75], [130, 60]].map(([x, y], i) => (
            <circle key={i} className="gc-node" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy={y} r="6" fill="#0d0f13" stroke={G} strokeWidth="1.6" />
          ))}
          <g stroke={DIM} strokeWidth="1">
            <path d="M36 30 L74 45 M36 30 L74 75 M36 60 L74 45 M36 60 L74 75 M36 90 L74 45 M36 90 L74 75 M86 45 L124 60 M86 75 L124 60" />
          </g>
          <path className="gc-draw" d="M150 80 L162 70 L172 76 L184 58 L196 64 L210 42" fill="none" stroke={G2} strokeWidth="2" />
          <g className="gc-pop"><rect x="150" y="90" width="34" height="16" rx="5" fill="rgba(62,207,142,.15)" stroke={UP} /><text x="167" y="101" textAnchor="middle" fill={UP} fontSize="8" fontWeight="700" fontFamily="Tahoma">BUY</text></g>
          <g className="gc-pop gc-delay2"><rect x="188" y="20" width="34" height="16" rx="5" fill="rgba(255,107,107,.15)" stroke={DOWN} /><text x="205" y="31" textAnchor="middle" fill={DOWN} fontSize="8" fontWeight="700" fontFamily="Tahoma">SELL</text></g>
        </Frame>
      );
    case "us":
      return (
        <Frame label="المؤشرات الأمريكية الرئيسية">
          {[["S&P 500", 62], ["NASDAQ", 78], ["DOW", 50]].map(([n, h], i) => (
            <g key={n as string}>
              <rect className="gc-bar" style={{ animationDelay: `${i * 0.25}s` }} x={40 + i * 50} y={104 - (h as number)} width="30" height={h as number} rx="4" fill="url(#gcGold)" />
              <text x={55 + i * 50} y="116" textAnchor="middle" fill="#cfc3a0" fontSize="8" fontFamily="Tahoma">{n}</text>
            </g>
          ))}
          <g transform="translate(205 34)" className="gc-clock">
            <circle r="16" fill="none" stroke={G} strokeWidth="1.6" />
            <line className="gc-hand" x1="0" y1="0" x2="0" y2="-11" stroke={G2} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="0" y1="0" x2="7" y2="0" stroke={G2} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </Frame>
      );
    case "diff":
      return (
        <Frame label="السهم ملكية والعقد له تاريخ انتهاء">
          <g className="gc-pop">
            <rect x="24" y="26" width="80" height="62" rx="8" fill="rgba(62,207,142,.08)" stroke={UP} />
            <text x="64" y="50" textAnchor="middle" fill={UP} fontSize="10" fontWeight="700" fontFamily="Tahoma">سهم</text>
            <text x="64" y="68" textAnchor="middle" fill="#cfc3a0" fontSize="8" fontFamily="Tahoma">ملكية بلا انتهاء</text>
          </g>
          <text x="120" y="62" textAnchor="middle" fill={G} fontSize="14" fontFamily="Tahoma">⇄</text>
          <g className="gc-pop gc-delay">
            <rect x="136" y="26" width="80" height="62" rx="8" fill="rgba(232,194,90,.08)" stroke={G} />
            <text x="176" y="50" textAnchor="middle" fill={G2} fontSize="10" fontWeight="700" fontFamily="Tahoma">عقد</text>
            <text x="176" y="68" textAnchor="middle" fill="#cfc3a0" fontSize="8" fontFamily="Tahoma">حق بتاريخ انتهاء</text>
            <rect x="196" y="18" width="24" height="20" rx="3" fill="#0d0f13" stroke={DOWN} />
            <text x="208" y="32" textAnchor="middle" fill={DOWN} fontSize="8" fontFamily="Tahoma">30</text>
          </g>
        </Frame>
      );
    case "mistakes":
      return (
        <Frame label="ملاحقة السعر بدون خطة">
          <path className="gc-draw" d="M24 80 L60 70 L90 40 L110 30 L130 48 L160 70 L190 92 L216 100" fill="none" stroke={G2} strokeWidth="2" />
          <g className="gc-pop gc-delay"><circle cx="110" cy="30" r="5" fill={DOWN} /><text x="110" y="18" textAnchor="middle" fill={DOWN} fontSize="8" fontFamily="Tahoma">شراء متأخر</text></g>
          <g transform="translate(196 34)"><g className="gc-warn">
            <path d="M0 -16 L16 12 H-16 Z" fill="rgba(255,107,107,.15)" stroke={DOWN} strokeWidth="1.6" />
            <text y="8" textAnchor="middle" fill={DOWN} fontSize="14" fontWeight="700">!</text>
          </g></g>
        </Frame>
      );
    case "risk":
      return (
        <Frame label="ميزان المخاطرة والعائد">
          <g className="gc-scale">
            <line x1="120" x2="120" y1="24" y2="100" stroke={G} strokeWidth="2" />
            <g className="gc-beam">
              <line x1="60" x2="180" y1="32" y2="32" stroke={G} strokeWidth="2.4" />
              <path d="M60 32 L44 66 H76 Z" fill="rgba(255,107,107,.12)" stroke={DOWN} />
              <path d="M180 32 L164 66 H196 Z" fill="rgba(62,207,142,.12)" stroke={UP} />
              <text x="60" y="80" textAnchor="middle" fill={DOWN} fontSize="9" fontFamily="Tahoma">مخاطرة 1</text>
              <text x="180" y="80" textAnchor="middle" fill={UP} fontSize="9" fontFamily="Tahoma">عائد 2</text>
            </g>
            <rect x="100" y="100" width="40" height="6" rx="3" fill={G} />
          </g>
        </Frame>
      );
    case "gtintro":
      return (
        <Frame label="جوال يعرض تنبيه منصة التداول الذهبي">
          <rect x="88" y="6" width="64" height="110" rx="12" fill="#0d0f13" stroke={G} />
          <rect x="112" y="11" width="16" height="3" rx="1.5" fill={DIM} />
          <g className="gc-notif">
            <rect x="92" y="24" width="56" height="30" rx="6" fill="rgba(232,194,90,.12)" stroke={G} />
            <text x="144" y="35" textAnchor="end" fill={G2} fontSize="7" fontWeight="700" fontFamily="Tahoma">🔔 تنبيه جديد</text>
            <text x="144" y="47" textAnchor="end" fill="#cfc3a0" fontSize="5.8" fontFamily="Tahoma">تحقق الهدف الأول</text>
          </g>
          <path className="gc-draw gc-delay" d="M96 98 L108 90 L118 94 L128 80 L144 70" fill="none" stroke={UP} strokeWidth="2" />
          <defs>
            <clipPath id="gc-gtlogo-clip">
              <circle cx="40" cy="58" r="20" />
            </clipPath>
          </defs>
          <circle cx="40" cy="58" r="21.5" fill="#0d0f13" stroke={G} strokeWidth="1.5" />
          <image href="/tiger-logo.png" x="20" y="38" width="40" height="40" clipPath="url(#gc-gtlogo-clip)" preserveAspectRatio="xMidYMid slice" />
          <circle cx="200" cy="58" r="21.5" fill="#0d0f13" stroke={G} strokeWidth="1.5" />
          <g>
            <line x1="188" y1="60" x2="188" y2="72" stroke={G} strokeWidth="1" />
            <rect x="185.5" y="63" width="5" height="6" rx="1" fill={G} />
            <line x1="197" y1="52" x2="197" y2="66" stroke={G} strokeWidth="1" />
            <rect x="194.5" y="55" width="5" height="8" rx="1" fill={G2} />
            <line x1="206" y1="42" x2="206" y2="58" stroke={G} strokeWidth="1" />
            <rect x="203.5" y="45" width="5" height="10" rx="1" fill={G} />
          </g>
          <path className="gc-draw gc-delay" d="M184 70 L193 61 L202 53 L213 44" fill="none" stroke={G2} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M209 43 L214 43 L214 48" fill="none" stroke={G2} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </Frame>
      );
    default:
      return null;
  }
}
