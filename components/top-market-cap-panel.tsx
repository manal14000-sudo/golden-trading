// أكبر 20 شركة أمريكية بالقيمة السوقية — لوحة ثابتة تظهر أعلى قائمة النخبة.
// البيانات لقطة بتاريخ محدد (MARKET_CAP_AS_OF)، وتُحدَّث يدويًا عند الطلب.
// المصدر: stocktitan.net (ترتيب الشركات بالقيمة السوقية) عند إغلاق 23 ديسمبر 2026،
// مع استبعاد الشركات غير الأمريكية المدرجة في السوق الأمريكي (TSM و SK hynix).

import { getStaticCompanyLogo } from "@/lib/company-logos-static";

type MarketCapCompany = {
  rank: number;
  symbol: string;
  name: string;
  cap: string;
};

export const MARKET_CAP_AS_OF = "إغلاق 23 ديسمبر 2026";
// تاريخ اللقطة نفسه بصيغة ISO — يُستخدم لتذكير الإدارة بالمراجعة كل أسبوعين.
export const MARKET_CAP_AS_OF_ISO = "2026-12-23";

export const TOP_MARKET_CAP_COMPANIES: MarketCapCompany[] = [
  { rank: 1, symbol: "AAPL", name: "أبل", cap: "4.98 تريليون" },
  { rank: 2, symbol: "GOOGL", name: "ألفابت (جوجل)", cap: "3.56 تريليون" },
  { rank: 3, symbol: "MSFT", name: "مايكروسوفت", cap: "3.42 تريليون" },
  { rank: 4, symbol: "NVDA", name: "إنفيديا", cap: "3.38 تريليون" },
  { rank: 5, symbol: "AMZN", name: "أمازون", cap: "2.95 تريليون" },
  { rank: 6, symbol: "SPCX", name: "سبيس إكس", cap: "2.10 تريليون" },
  { rank: 7, symbol: "ANT", name: "أنثروبيك", cap: "2.04 تريليون" },
  { rank: 8, symbol: "AVGO", name: "برودكوم", cap: "1.91 تريليون" },
  { rank: 9, symbol: "META", name: "ميتا", cap: "1.87 تريليون" },
  { rank: 10, symbol: "TSLA", name: "تسلا", cap: "1.56 تريليون" },
  { rank: 11, symbol: "BRK.B", name: "بيركشاير هاثاواي", cap: "1.24 تريليون" },
  { rank: 12, symbol: "LLY", name: "إيلي ليلي", cap: "1.18 تريليون" },
  { rank: 13, symbol: "WMT", name: "وول مارت", cap: "977 مليار" },
  { rank: 14, symbol: "MU", name: "ميكرون تكنولوجي", cap: "875 مليار" },
  { rank: 15, symbol: "V", name: "فيزا", cap: "822 مليار" },
  { rank: 16, symbol: "JPM", name: "جي بي مورغان", cap: "821 مليار" },
  { rank: 17, symbol: "AMD", name: "إيه إم دي", cap: "807 مليار" },
  { rank: 18, symbol: "XOM", name: "إكسون موبيل", cap: "649 مليار" },
  { rank: 19, symbol: "JNJ", name: "جونسون آند جونسون", cap: "617 مليار" },
  { rank: 20, symbol: "MA", name: "ماستركارد", cap: "587 مليار" },
];

// المراكز المتقاربة جدًا والتي تتبادل الترتيب مع حركة السعر
const CLOSE_RANKS = new Set([1, 2, 3, 4]);

type Props = {
  logos?: Record<string, string | null | undefined>;
};

export function TopMarketCapPanel({ logos = {} }: Props) {
  return (
    <details className="mcap-panel" open>
      <style>{`
        .mcap-panel {
          margin-bottom: 18px;
          padding: 18px;
          border-radius: 17px;
          border: 1px solid rgba(216,170,25,.24);
          background:
            radial-gradient(circle at 10% 0%, rgba(216,170,25,.08), transparent 38%),
            linear-gradient(180deg, #15171c, #0f1115);
          direction: rtl;
        }

        .mcap-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          cursor: pointer;
          list-style: none;
        }

        .mcap-head::-webkit-details-marker { display: none; }

        .mcap-head h2 {
          margin: 0;
          color: #f4d35e;
          font-size: clamp(18px, 2.4vw, 22px);
          font-weight: 1000;
          line-height: 1.5;
        }

        .mcap-toggle {
          flex: 0 0 auto;
          padding: 5px 11px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,.1);
          background: rgba(255,255,255,.04);
          color: #cfd2d8;
          font-size: 12px;
          font-weight: 800;
        }

        .mcap-toggle::after { content: "إخفاء ▲"; }
        .mcap-panel:not([open]) .mcap-toggle::after { content: "عرض ▼"; }

        .mcap-sub {
          margin: 6px 0 14px;
          color: #aeb1b8;
          font-size: 13px;
          line-height: 1.8;
        }

        .mcap-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
          gap: 9px;
        }

        .mcap-item {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          padding: 9px 11px;
          border-radius: 12px;
          border: 1px solid rgba(255,255,255,.07);
          background: rgba(255,255,255,.028);
        }

        .mcap-item.close {
          border-color: rgba(216,170,25,.38);
          background: rgba(216,170,25,.06);
        }

        .mcap-rank {
          flex: 0 0 auto;
          width: 30px;
          height: 30px;
          display: grid;
          place-items: center;
          border-radius: 9px;
          background: rgba(216,170,25,.12);
          color: #f4d35e;
          font-size: 14px;
          font-weight: 1000;
        }

        .mcap-logo {
          flex: 0 0 auto;
          width: 30px;
          height: 30px;
          display: grid;
          place-items: center;
          overflow: hidden;
          border-radius: 50%;
          background: #fff;
          color: #111;
          font-size: 13px;
          font-weight: 1000;
        }

        .mcap-logo img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .mcap-logo.wide {
          width: 62px;
          padding: 0 5px;
          border-radius: 9px;
          box-sizing: border-box;
        }

        .mcap-text {
          min-width: 0;
          flex: 1 1 auto;
        }

        .mcap-name {
          color: #f2f2f2;
          font-size: 14px;
          font-weight: 900;
          line-height: 1.45;
        }

        .mcap-symbol {
          color: #8f949c;
          font-size: 11px;
          font-weight: 800;
          direction: ltr;
          text-align: right;
        }

        .mcap-cap {
          flex: 0 0 auto;
          color: #f4d35e;
          font-size: 13px;
          font-weight: 900;
          white-space: nowrap;
        }

        .mcap-note {
          margin-top: 13px;
          padding: 10px 13px;
          border-radius: 11px;
          border-right: 3px solid #d8aa19;
          background: rgba(216,170,25,.06);
          color: #e6d9ae;
          font-size: 13px;
          font-weight: 800;
          line-height: 1.8;
        }

        .gt-shell.gt-theme-light .mcap-panel {
          background: #fffaf0;
          border-color: rgba(176,132,10,.35);
        }

        .gt-shell.gt-theme-light .mcap-head h2,
        .gt-shell.gt-theme-light .mcap-rank,
        .gt-shell.gt-theme-light .mcap-cap {
          color: #8a6400 !important;
        }

        .gt-shell.gt-theme-light .mcap-item {
          background: #ffffff;
          border-color: rgba(0,0,0,.08);
        }

        .gt-shell.gt-theme-light .mcap-item.close {
          background: #fff3d1;
          border-color: rgba(176,132,10,.4);
        }

        .gt-shell.gt-theme-light .mcap-name { color: #1d2a2c !important; }
        .gt-shell.gt-theme-light .mcap-symbol,
        .gt-shell.gt-theme-light .mcap-sub,
        .gt-shell.gt-theme-light .mcap-toggle { color: #4a5a5d !important; }
        .gt-shell.gt-theme-light .mcap-note { color: #5a4300 !important; background: #fff3d1; }

        @media (max-width: 640px) {
          .mcap-panel { padding: 14px; }
          .mcap-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <summary className="mcap-head">
        <h2>💰 أكبر 20 شركة في السوق الأمريكي بالقيمة السوقية</h2>
        <span className="mcap-toggle" />
      </summary>

      <p className="mcap-sub">
        مرتبة من الأكبر إلى الأصغر حسب {MARKET_CAP_AS_OF} (بالدولار الأمريكي).
      </p>

      <div className="mcap-grid">
        {TOP_MARKET_CAP_COMPANIES.map((company) => {
          const staticLogo = getStaticCompanyLogo(company.symbol);
          const uploaded = logos[company.symbol];
          const logo = uploaded || staticLogo?.src;
          const wide =
            !!staticLogo?.wide &&
            (!uploaded || uploaded === staticLogo.src);

          return (
            <div
              key={company.symbol}
              className={`mcap-item ${CLOSE_RANKS.has(company.rank) ? "close" : ""}`}
            >
              <span className="mcap-rank">{company.rank}</span>

              <span className={`mcap-logo ${wide ? "wide" : ""}`}>
                {logo ? (
                  <img src={logo} alt={`شعار ${company.symbol}`} loading="lazy" />
                ) : (
                  company.symbol.slice(0, 1)
                )}
              </span>

              <span className="mcap-text">
                <span className="mcap-name" style={{ display: "block" }}>
                  {company.name}
                </span>
                <span className="mcap-symbol" style={{ display: "block" }}>
                  {company.symbol}
                </span>
              </span>

              <span className="mcap-cap">{company.cap}</span>
            </div>
          );
        })}
      </div>

      <div className="mcap-note">
        ⇅ المراكز من 1 إلى 4 متقاربة جدًا وتتبدل مع حركة السعر.
      </div>
    </details>
  );
}
