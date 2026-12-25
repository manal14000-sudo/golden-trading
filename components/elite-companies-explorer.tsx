
"use client";

import { useMemo, useState } from "react";
import { TopMarketCapPanel } from "@/components/top-market-cap-panel";
import { getStaticCompanyLogo } from "@/lib/company-logos-static";

type EliteCompany = {
  id: string;
  symbol: string;
  company_name: string | null;
  sector: string | null;
  sector_group: string | null;
  option_activity: string | null;
  volatility: string | null;
  note: string | null;
  logo_path: string | null;
  logo_url: string | null;
  priority: number;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
};

type Props = {
  companies: EliteCompany[];
};

const ALL_FILTER = "الكل";
const HOT_OPTIONS_FILTER = "🔥 أوبشن مرتفع";

const ARABIC_COMPANY_NAMES: Record<string, string> = {
  NVDA: "إنفيديا",
  TSLA: "تسلا",
  AAPL: "أبل",
  AMZN: "أمازون",
  MSFT: "مايكروسوفت",
  META: "ميتا",
  GOOGL: "ألفابت (جوجل)",
  GOOG: "ألفابت (جوجل)",
  AVGO: "برودكوم",
  AMD: "إيه إم دي",
  NFLX: "نتفليكس",
  PLTR: "بالانتير",
  MU: "ميكرون تكنولوجي",
  COIN: "كوين بيس",
  MSTR: "ستراتيجي",
  JPM: "جي بي مورغان",
  BAC: "بنك أوف أمريكا",
  GS: "غولدمان ساكس",
  V: "فيزا",
  LLY: "إيلي ليلي",
  UNH: "يونايتد هيلث",
  WMT: "وول مارت",
  COST: "كوستكو",
  XOM: "إكسون موبيل",
  CVX: "شيفرون",
  CAT: "كاتربيلر",
  GLD: "صندوق الذهب SPDR",
  CAR: "أفيس بدجت جروب",
  SMCI: "سوبر مايكرو كمبيوتر",
  ARM: "آرم هولدينغز",
  LULU: "لولوليمون",
  FSLR: "فيرست سولار",
  CRM: "سيلزفورس",
  SNOW: "سنوفليك",
  ADBE: "أدوبي",
  INTC: "إنتل",
  DELL: "دِل تكنولوجيز",
};

function getArabicCompanyName(company: EliteCompany) {
  return (
    ARABIC_COMPANY_NAMES[
      company.symbol.toUpperCase()
    ] ||
    company.company_name ||
    company.symbol
  );
}

function normalize(value: string | null | undefined) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase("ar");
}

function isHighOptions(
  value: string | null | undefined
) {
  return (
    value === "مرتفع" ||
    value === "مرتفع جدًا"
  );
}

function optionActivityText(
  value: string | null | undefined
) {
  if (value === "مرتفع جدًا") {
    return "🔥🔥🔥 مرتفع جدًا";
  }

  if (value === "مرتفع") {
    return "🔥🔥 مرتفع";
  }

  if (value === "متوسط") {
    return "🔥 متوسط";
  }

  return value || "منخفض";
}

export function EliteCompaniesExplorer({
  companies,
}: Props) {
  const [search, setSearch] =
    useState("");

  const [activeFilter, setActiveFilter] =
    useState(ALL_FILTER);

  const sectors = useMemo(() => {
    const unique = new Set(
      companies
        .map((company) =>
          String(
            company.sector || ""
          ).trim()
        )
        .filter(Boolean)
    );

    return [
      ALL_FILTER,
      ...Array.from(unique),
      HOT_OPTIONS_FILTER,
    ];
  }, [companies]);

  const filteredCompanies =
    useMemo(() => {
      const query =
        normalize(search);

      return companies.filter(
        (company) => {
          const matchesFilter =
            activeFilter ===
              ALL_FILTER ||
            (
              activeFilter ===
                HOT_OPTIONS_FILTER
                ? isHighOptions(
                    company.option_activity
                  )
                : company.sector ===
                  activeFilter
            );

          if (!matchesFilter) {
            return false;
          }

          if (!query) {
            return true;
          }

          const haystack = [
            company.symbol,
            company.company_name,
            company.sector,
            company.sector_group,
            company.option_activity,
            company.volatility,
            company.note,
          ]
            .map(normalize)
            .join(" ");

          return haystack.includes(
            query
          );
        }
      );
    }, [
      companies,
      search,
      activeFilter,
    ]);

  return (
    <section className="trainee-elite-page">
      <style>{`
        .trainee-elite-page {
          width: 100%;
          box-sizing: border-box;
          padding: 24px;
          direction: rtl;
        }

        .elite-hero {
          position: relative;
          overflow: hidden;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
          padding: 25px;
          margin-bottom: 18px;
          border-radius: 19px;
          border: 1px solid rgba(216,170,25,.28);
          background:
            radial-gradient(
              circle at 84% 0%,
              rgba(216,170,25,.15),
              transparent 34%
            ),
            linear-gradient(
              180deg,
              #17191e,
              #0e1014
            );
          box-shadow:
            0 18px 40px
            rgba(0,0,0,.22);
        }

        .elite-hero::after {
          content: "🏆";
          position: absolute;
          left: 24px;
          top: 4px;
          font-size: 82px;
          opacity: .05;
          pointer-events: none;
        }

        .elite-hero h1 {
          margin: 0;
          color: #f4d35e;
          font-size: clamp(30px,4vw,42px);
          font-weight: 1000;
        }

        .elite-hero p {
          max-width: 760px;
          margin: 9px 0 0;
          color: #c4c7cd;
          font-size: 15px;
          line-height: 1.9;
        }

        .elite-count {
          min-width: 140px;
          padding: 13px 16px;
          border-radius: 14px;
          text-align: center;
          border: 1px solid rgba(216,170,25,.25);
          background: rgba(216,170,25,.055);
        }

        .elite-count span {
          display: block;
          margin-bottom: 5px;
          color: #aeb1b8;
          font-size: 12px;
          font-weight: 800;
        }

        .elite-count strong {
          display: block;
          color: #f4d35e;
          font-size: 29px;
          font-weight: 1000;
        }

        .elite-tools {
          margin-bottom: 18px;
          padding: 15px;
          border-radius: 15px;
          border: 1px solid rgba(216,170,25,.18);
          background: rgba(255,255,255,.018);
        }

        .elite-search-wrap {
          position: relative;
          margin-bottom: 12px;
        }

        .elite-search-icon {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
          opacity: .75;
          font-size: 16px;
        }

        .elite-search {
          width: 100%;
          box-sizing: border-box;
          min-height: 48px;
          padding: 11px 44px 11px 14px;
          border-radius: 12px;
          border: 1px solid #4a3b20;
          background: #0d0f13;
          color: #fff;
          outline: none;
          font: inherit;
          transition:
            border-color .18s ease,
            box-shadow .18s ease,
            background .18s ease;
        }

        .elite-search:focus {
          border-color: #d8aa19;
          box-shadow:
            0 0 0 3px
            rgba(216,170,25,.10);
        }

        .elite-search::placeholder {
          color: #777d86;
        }

        .elite-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .elite-filter {
          min-height: 36px;
          padding: 7px 12px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,.08);
          background: rgba(255,255,255,.035);
          color: #cfd2d8;
          font-size: 12px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .14s ease,
            filter .16s ease,
            border-color .16s ease,
            background .16s ease,
            color .16s ease;
        }

        .elite-filter:hover {
          transform: translateY(-1px);
          border-color: rgba(244,211,94,.38);
          color: #fff;
          filter: brightness(1.08);
        }

        .elite-filter:active {
          transform: scale(.985);
        }

        .elite-filter.active {
          border-color: #8b6d18;
          background:
            linear-gradient(
              180deg,
              #4d3d12,
              #33290e
            );
          color: #ffe16a;
        }

        .elite-results-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 10px 2px 0;
          color: #969ba4;
          font-size: 11px;
        }

        .elite-clear {
          border: 0;
          background: transparent;
          color: #f4d35e;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
        }

        .elite-note {
          margin-bottom: 18px;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid rgba(216,170,25,.17);
          background: rgba(216,170,25,.045);
          color: #c9ccd2;
          font-size: 12px;
          line-height: 1.8;
        }

        .elite-grid {
          display: grid;
          grid-template-columns:
            repeat(
              4,
              minmax(0,1fr)
            );
          gap: 13px;
        }

        .elite-card {
          position: relative;
          min-width: 0;
          padding: 14px;
          border-radius: 16px;
          border: 1px solid rgba(216,170,25,.22);
          background:
            linear-gradient(
              180deg,
              rgba(20,22,26,.99),
              rgba(10,12,16,.99)
            );
          box-shadow:
            0 12px 28px
            rgba(0,0,0,.17);
          transition:
            transform .16s ease,
            border-color .18s ease,
            box-shadow .18s ease;
        }

        .elite-card:hover {
          transform: translateY(-3px);
          border-color: rgba(244,211,94,.50);
          box-shadow:
            0 17px 34px
            rgba(0,0,0,.25);
        }

        .elite-rank {
          position: absolute;
          top: 12px;
          left: 12px;
          min-width: 32px;
          height: 32px;
          padding: 0 7px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid rgba(244,211,94,.34);
          background: rgba(244,211,94,.09);
          color: #f4d35e;
          font-size: 13px;
          font-weight: 1000;
        }

        .elite-company-head {
          display: flex;
          align-items: center;
          gap: 10px;
          padding-left: 44px;
          margin-top: 0;
          margin-bottom: 4px;
        }

        .elite-logo-wrap {
          width: 46px;
          height: 46px;
          flex: 0 0 46px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: visible;
          border-radius: 0;
          border: 0;
          background: transparent;
          box-shadow: none;
        }

        .elite-logo-wrap img {
          width: 38px;
          height: 38px;
          max-width: 38px;
          max-height: 38px;
          object-fit: contain;
          display: block;
          padding: 0;
          margin: 0;
          background: transparent;
        }

        .elite-logo-wrap:has(img.elite-logo-wide) {
          width: auto;
          flex: 0 0 auto;
        }

        .elite-logo-wrap img.elite-logo-wide {
          width: auto;
          height: auto;
          max-width: 84px;
          max-height: 30px;
        }

        .elite-logo-fallback {
          color: #f4d35e;
          font-size: 22px;
          font-weight: 1000;
          letter-spacing: .5px;
        }

        .elite-symbol {
          color: #fff;
          font-size: 24px;
          font-weight: 1000;
          letter-spacing: .8px;
          direction: ltr;
          text-align: right;
        }

        .elite-sector {
          margin-top: 5px;
          color: #c7cad0;
          font-size: 13px;
          font-weight: 800;
          min-height: 20px;
        }

        .elite-sector.empty {
          color: #6f747d;
        }

        .elite-company-name {
          margin-top: 4px;
          color: #f3f4f6;
          font-size: 14px;
          font-weight: 900;
          line-height: 1.5;
        }

        .elite-specialty {
          margin-top: 3px;
          color: #9ea4ad;
          font-size: 11px;
          line-height: 1.6;
        }

        .elite-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 9px;
        }

        .elite-badge {
          display: inline-flex;
          align-items: center;
          min-height: 25px;
          padding: 3px 8px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,.08);
          background: rgba(255,255,255,.035);
          color: #d6d9df;
          font-size: 10px;
          font-weight: 900;
        }

        .elite-badge.options {
          border-color: rgba(255,173,51,.24);
          background: rgba(255,173,51,.08);
          color: #ffc46b;
        }

        .elite-badge.volatility {
          border-color: rgba(255,100,100,.20);
          background: rgba(255,100,100,.07);
          color: #ffaaaa;
        }

        .elite-company-note {
          margin-top: 9px;
          min-height: 42px;
          padding: 8px 10px;
          border-radius: 11px;
          border-right: 3px solid rgba(244,211,94,.55);
          background: rgba(255,255,255,.025);
          color: #b7bbc3;
          font-size: 11px;
          line-height: 1.8;
        }

        .elite-company-note.empty {
          color: #6f747d;
        }

        .elite-empty {
          grid-column: 1 / -1;
          padding: 56px 20px;
          text-align: center;
          border-radius: 17px;
          border: 1px dashed rgba(216,170,25,.27);
          background: rgba(255,255,255,.015);
        }

        .elite-empty-icon {
          margin-bottom: 10px;
          font-size: 42px;
        }

        .elite-empty h3 {
          margin: 0;
          color: #f4d35e;
          font-size: 20px;
        }

        .elite-empty p {
          margin: 8px 0 0;
          color: #9ea3ac;
          line-height: 1.8;
        }

        .gt-shell.gt-theme-light .trainee-elite-page {
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .elite-hero {
          border-color: rgba(79,191,195,.30) !important;
          background:
            radial-gradient(
              circle at 84% 0%,
              rgba(79,191,195,.17),
              transparent 34%
            ),
            linear-gradient(
              135deg,
              #eef8f8,
              #f7fbfb 54%,
              #f3edd0
            ) !important;
          box-shadow:
            0 12px 28px rgba(47,127,134,.08) !important;
        }

        .gt-shell.gt-theme-light .elite-hero h1 {
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .elite-hero p {
          color: #385b60 !important;
        }

        .gt-shell.gt-theme-light .elite-count {
          border-color: rgba(184,134,11,.34) !important;
          background:
            linear-gradient(
              180deg,
              #f4edc8,
              #e7dca1
            ) !important;
          box-shadow:
            0 7px 18px rgba(156,119,19,.07) !important;
        }

        .gt-shell.gt-theme-light .elite-count span {
          color: #6a6040 !important;
        }

        .gt-shell.gt-theme-light .elite-count strong {
          color: #7a5d08 !important;
        }

        .gt-shell.gt-theme-light .elite-tools {
          border-color: rgba(79,191,195,.22) !important;
          background: rgba(255,255,255,.72) !important;
        }

        .gt-shell.gt-theme-light .elite-search {
          background: #fff !important;
          color: #17343a !important;
          border-color: rgba(79,191,195,.30) !important;
        }

        .gt-shell.gt-theme-light .elite-search:focus {
          border-color: #4fbfc3 !important;
          box-shadow:
            0 0 0 3px
            rgba(79,191,195,.11) !important;
        }

        .gt-shell.gt-theme-light .elite-filter {
          background: rgba(230,242,241,.94) !important;
          border-color: rgba(79,191,195,.22) !important;
          color: #3a646a !important;
        }

        .gt-shell.gt-theme-light .elite-filter:hover {
          border-color: rgba(47,127,134,.38) !important;
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .elite-filter.active {
          background:
            linear-gradient(
              180deg,
              #4fbfc3,
              #2f7f86
            ) !important;
          border-color: #2f7f86 !important;
          color: #fff !important;
        }

        .gt-shell.gt-theme-light .elite-results-row {
          color: #5a7176 !important;
        }

        .gt-shell.gt-theme-light .elite-clear {
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .elite-note {
          border-color: rgba(79,191,195,.22) !important;
          background:
            linear-gradient(
              135deg,
              #eaf6f6,
              #ddeff0
            ) !important;
          color: #385b60 !important;
        }

        .gt-shell.gt-theme-light .elite-card {
          border-color: rgba(79,191,195,.22) !important;
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #f8fbfb
            ) !important;
          box-shadow:
            0 10px 24px rgba(47,127,134,.07) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 1) {
          background:
            linear-gradient(
              135deg,
              #d7eeee,
              #b8dfe1
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 2) {
          background:
            linear-gradient(
              135deg,
              #dce8f5,
              #bfd4eb
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 3) {
          background:
            linear-gradient(
              135deg,
              #f2ecc8,
              #e4d997
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 4) {
          background:
            linear-gradient(
              135deg,
              #dfeee6,
              #c6dfd1
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 5) {
          background:
            linear-gradient(
              135deg,
              #f2e1e5,
              #e4c3ca
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n + 6) {
          background:
            linear-gradient(
              135deg,
              #e7def3,
              #cec0e4
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-grid .elite-card:nth-child(7n) {
          background:
            linear-gradient(
              135deg,
              #f4e5cf,
              #e9cda8
            ) !important;
        }

        .gt-shell.gt-theme-light .elite-card:hover {
          border-color: rgba(184,134,11,.46) !important;
          box-shadow:
            0 16px 34px rgba(47,127,134,.13) !important;
        }

        .gt-shell.gt-theme-light .elite-rank {
          border-color: rgba(163,120,8,.58) !important;
          background:
            linear-gradient(
              180deg,
              rgba(244,211,94,.50),
              rgba(205,159,35,.28)
            ) !important;
          color: #6a5000 !important;
        }

        .gt-shell.gt-theme-light .elite-logo-fallback {
          color: #7a5d08 !important;
        }

        .gt-shell.gt-theme-light .elite-symbol,
        .gt-shell.gt-theme-light .elite-company-name {
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .elite-sector,
        .gt-shell.gt-theme-light .elite-specialty {
          color: #526d72 !important;
        }

        .gt-shell.gt-theme-light .elite-badge {
          border-color: rgba(79,191,195,.18) !important;
          background: rgba(255,255,255,.45) !important;
          color: #315d63 !important;
        }

        .gt-shell.gt-theme-light .elite-badge.options {
          border-color: rgba(184,134,11,.25) !important;
          background: rgba(244,211,94,.22) !important;
          color: #6f5508 !important;
        }

        .gt-shell.gt-theme-light .elite-badge.volatility {
          border-color: rgba(180,90,90,.18) !important;
          background: rgba(245,224,224,.45) !important;
          color: #8b4c4c !important;
        }

        .gt-shell.gt-theme-light .elite-company-note {
          background: rgba(255,255,255,.45) !important;
          color: #405e63 !important;
          border-right-color: rgba(184,134,11,.55) !important;
        }

        .gt-shell.gt-theme-light .elite-empty {
          border-color: rgba(79,191,195,.28) !important;
          background: #f5f9f9 !important;
        }

        .gt-shell.gt-theme-light .elite-empty h3 {
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .elite-empty p {
          color: #5a7176 !important;
        }

        @media (max-width: 1200px) {
          .elite-grid {
            grid-template-columns:
              repeat(
                3,
                minmax(0,1fr)
              );
          }
        }

        @media (max-width: 900px) {
          .elite-grid {
            grid-template-columns:
              repeat(
                2,
                minmax(0,1fr)
              );
          }

          .elite-hero {
            align-items: stretch;
            flex-direction: column;
          }

          .elite-count {
            width: 100%;
            box-sizing: border-box;
          }
        }

        @media (max-width: 620px) {
          .trainee-elite-page {
            padding: 13px;
          }

          .elite-hero {
            padding: 20px 17px;
          }

          .elite-grid {
            grid-template-columns: 1fr;
          }

          .elite-card {
            padding: 13px;
          }

          .elite-filters {
            flex-wrap: nowrap;
            overflow-x: auto;
            padding-bottom: 4px;
          }

          .elite-filter {
            flex: 0 0 auto;
          }

          .elite-results-row {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      <div className="elite-hero">
        <div>
          <h1>
            🏆 قائمة النخبة
          </h1>

          <p>
            الشركات المختارة للمتابعة،
            مرتبة حسب الأهمية من الأعلى
            إلى الأقل.
          </p>
        </div>

        <div className="elite-count">
          <span>
            عدد الشركات
          </span>

          <strong>
            {companies.length} / 30
          </strong>
        </div>
      </div>

      <TopMarketCapPanel
        logos={Object.fromEntries(
          companies.map((company) => [
            company.symbol.toUpperCase(),
            company.logo_url,
          ])
        )}
      />

      <div className="elite-tools">
        <div className="elite-search-wrap">
          <span className="elite-search-icon">
            🔎
          </span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            className="elite-search"
            placeholder="البحث باسم الشركة أو الرمز مثل NVDA..."
            aria-label="البحث في شركات النخبة"
          />
        </div>

        <div className="elite-filters">
          {sectors.map(
            (filter) => (
              <button
                key={filter}
                type="button"
                className={`elite-filter ${
                  activeFilter ===
                  filter
                    ? "active"
                    : ""
                }`}
                onClick={() =>
                  setActiveFilter(
                    filter
                  )
                }
              >
                {filter}
              </button>
            )
          )}
        </div>

        <div className="elite-results-row">
          <span>
            النتائج:{" "}
            <strong>
              {
                filteredCompanies.length
              }
            </strong>{" "}
            من{" "}
            <strong>
              {companies.length}
            </strong>
          </span>

          {(search ||
            activeFilter !==
              ALL_FILTER) && (
            <button
              type="button"
              className="elite-clear"
              onClick={() => {
                setSearch("");
                setActiveFilter(
                  ALL_FILTER
                );
              }}
            >
              ✕ مسح البحث والفلاتر
            </button>
          )}
        </div>
      </div>

      <div className="elite-note">
        الرقم 1 يمثل أعلى شركة في ترتيب
        الأهمية داخل قائمة النخبة.
        مستوى نشاط الأوبشن يوضح قوة
        النشاط والسيولة ولا يعني انخفاض
        المخاطر.
      </div>

      <div className="elite-grid">
        {filteredCompanies.length ===
        0 ? (
          <div className="elite-empty">
            <div className="elite-empty-icon">
              🔎
            </div>

            <h3>
              لا توجد نتائج مطابقة
            </h3>

            <p>
              يمكنك البحث برمز مختلف أو
              اختيار قطاع آخر من
              الفلاتر.
            </p>
          </div>
        ) : (
          filteredCompanies.map(
            (company) => {
              return (
                <article
                  key={company.id}
                  className="elite-card"
                >
                  <span className="elite-rank">
                    #{company.priority}
                  </span>

                  <div className="elite-company-head">
                    <div className="elite-logo-wrap">
                      {company.logo_url ? (
                        <img
                          src={
                            company.logo_url
                          }
                          className={
                            getStaticCompanyLogo(company.symbol)?.wide &&
                            company.logo_url ===
                              getStaticCompanyLogo(company.symbol)?.src
                              ? "elite-logo-wide"
                              : undefined
                          }
                          alt={`شعار ${company.symbol}`}
                          loading="lazy"
                        />
                      ) : (
                        <span className="elite-logo-fallback">
                          {company.symbol
                            .slice(
                              0,
                              1
                            )}
                        </span>
                      )}
                    </div>

                    <div className="elite-symbol">
                      {company.symbol}
                    </div>
                  </div>

                  <div
                    className={`elite-sector ${
                      company.sector
                        ? ""
                        : "empty"
                    }`}
                  >
                    {company.sector ||
                      "بدون قطاع"}
                  </div>

                  <div className="elite-company-name">
                    {getArabicCompanyName(
                      company
                    )}
                  </div>

                  {company.sector_group ? (
                    <div className="elite-specialty">
                      {
                        company.sector_group
                      }
                    </div>
                  ) : null}

                  <div className="elite-meta">
                    <span className="elite-badge options">
                      نشاط الأوبشن:{" "}
                      {optionActivityText(
                        company.option_activity
                      )}
                    </span>

                    <span className="elite-badge volatility">
                      التذبذب:{" "}
                      {company.volatility ||
                        "متوسط"}
                    </span>
                  </div>

                  <div
                    className={`elite-company-note ${
                      company.note
                        ? ""
                        : "empty"
                    }`}
                  >
                    {company.note ||
                      "لا توجد ملاحظة مضافة لهذه الشركة."}
                  </div>
                </article>
              );
            }
          )
        )}
      </div>
    </section>
  );
}
