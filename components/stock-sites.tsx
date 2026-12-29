// قسم «مواقع الأسهم»: مواقع مهمة للأسهم والأوبشن في مربعات، وكل مربع يفتح الموقع في تبويب جديد.
// لإضافة موقع أو حذفه: عدّلي القائمة SITES أدناه.

type Site = { name: string; url: string; desc: string; mark: string; bg: string; fg?: string };

const SITES: Site[] = [
  { name: "Investing.com", url: "https://sa.investing.com", desc: "أسعار وأخبار وتقويم اقتصادي (النسخة العربية)", mark: "In", bg: "linear-gradient(135deg,#2b2b2b,#111)", fg: "#ffd34e" },
  { name: "Yahoo Finance", url: "https://finance.yahoo.com/", desc: "أسعار الأسهم والعقود وبيانات الشركات", mark: "Y!", bg: "linear-gradient(135deg,#7b2ff7,#4a10b5)" },
  { name: "Finviz", url: "https://finviz.com", desc: "فلترة الأسهم والشارتات وأخبار الشركات", mark: "Fz", bg: "linear-gradient(135deg,#2a3d66,#14213d)" },
  { name: "خريطة S&P 500", url: "https://finviz.com/map?t=sec&st=d1", desc: "خريطة حرارية لأداء الشركات والقطاعات اليوم", mark: "🗺️", bg: "linear-gradient(135deg,#1f8f4e,#0f5a30)" },
  { name: "CNBC", url: "https://www.cnbc.com/world/?region=world", desc: "أخبار الأسواق والاقتصاد العالمي", mark: "CN", bg: "linear-gradient(135deg,#0b5cad,#063a6e)" },
  { name: "Webull", url: "https://www.webull.com", desc: "منصة تداول وبيانات الأسهم والأوبشن", mark: "Wb", bg: "linear-gradient(135deg,#1f6feb,#0d3a8a)" },
  { name: "Earnings Whispers", url: "https://www.earningswhispers.com", desc: "مواعيد نتائج الشركات الأسبوعية", mark: "EW", bg: "linear-gradient(135deg,#c2410c,#7c2d12)" },
];

export function StockSites() {
  return (
    <section className="gt-sites">
      <div className="gt-sites-hero">
        <h1>🌐 مواقع الأسهم</h1>
        <p>مواقع مهمة لمتابعة الأسهم والأوبشن والأخبار ومواعيد نتائج الشركات. الضغط على المربع يفتح الموقع في تبويب جديد.</p>
      </div>
      <div className="gt-sites-grid">
        {SITES.map((s) => (
          <a key={s.url} className="gt-site" href={s.url} target="_blank" rel="noopener noreferrer">
            <span className="gt-site-icon" style={{ background: s.bg, color: s.fg || "#fff" }} aria-hidden="true">
              {s.mark}
            </span>
            <b>{s.name}</b>
            <small>{s.desc}</small>
            <em>فتح الموقع ↗</em>
          </a>
        ))}
      </div>
      <p className="gt-sites-note">المواقع خارجية وغير تابعة لمنصة التداول الذهبي، وتُعرض لأغراض تعليمية وتدريبية.</p>
      <style>{`
.gt-sites{width:100%;box-sizing:border-box;padding:24px;direction:rtl}
.gt-sites-hero{padding:22px 24px;margin-bottom:18px;border-radius:19px;border:1px solid rgba(216,170,25,.28);background:radial-gradient(circle at 90% 0%,rgba(216,170,25,.12),transparent 45%),linear-gradient(180deg,#17191f,#0e1014)}
.gt-sites-hero h1{margin:0 0 6px;font-size:26px;color:#f4d35e}
.gt-sites-hero p{margin:0;color:#c9c9c9;font-size:14.5px;line-height:1.8}
.gt-sites-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
.gt-site{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:20px 14px 16px;border-radius:18px;border:1px solid #2c2f36;background:linear-gradient(180deg,#16181d,#0f1115);text-decoration:none;color:#eee;transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease}
.gt-site:hover{transform:translateY(-3px);border-color:rgba(244,211,94,.6);box-shadow:0 12px 28px rgba(0,0,0,.35)}
.gt-site-icon{width:72px;height:72px;border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:1000;letter-spacing:.5px;direction:ltr;box-shadow:0 8px 18px rgba(0,0,0,.35);margin-bottom:6px}
.gt-site b{font-size:16px;color:#fff}
.gt-site small{font-size:12.5px;color:#aaa;line-height:1.6;min-height:40px}
.gt-site em{font-style:normal;font-size:12px;color:#f4d35e;font-weight:900}
.gt-sites-note{margin:16px 0 0;text-align:center;color:#888;font-size:12px}
@media (max-width:560px){.gt-sites{padding:14px}.gt-sites-grid{grid-template-columns:repeat(2,1fr);gap:10px}.gt-site{padding:16px 10px 12px}.gt-site-icon{width:60px;height:60px;font-size:20px;border-radius:16px}.gt-site small{min-height:0}}
.gt-shell.gt-theme-light .gt-sites-hero{background:#fffdf6;border-color:#e2c766}
.gt-shell.gt-theme-light .gt-sites-hero h1{color:#8a6d16}
.gt-shell.gt-theme-light .gt-sites-hero p{color:#555}
.gt-shell.gt-theme-light .gt-site{background:#fff;border-color:#e6e6e6;color:#222}
.gt-shell.gt-theme-light .gt-site b{color:#111}
.gt-shell.gt-theme-light .gt-site small{color:#666}
.gt-shell.gt-theme-light .gt-site em{color:#8a6d16}
      `}</style>
    </section>
  );
}
