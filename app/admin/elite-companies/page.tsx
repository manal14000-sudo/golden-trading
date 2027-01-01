import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { EliteCompanyLogoUpload, EliteCompanySaveButton } from "@/components/elite-company-logo-upload";
import { EliteCompanyAddButton } from "@/components/elite-company-add-button";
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
  priority: number;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
};


const ELITE_SECTOR_OPTIONS = [
  "التقنية",
  "الاتصالات والإعلام",
  "الاستهلاكي",
  "الخدمات الاستهلاكية",
  "المالية",
  "الصحة",
  "الطاقة",
  "الصناعة",
  "السيارات",
  "المواد والتعدين",
  "العقارات",
  "المرافق",
  "الصناديق المتداولة ETF",
  "أخرى",
] as const;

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

function getArabicCompanyNameBySymbol(
  symbol: string,
  fallback?: string | null
) {
  const normalizedSymbol =
    String(symbol || "")
      .trim()
      .toUpperCase();

  return (
    ARABIC_COMPANY_NAMES[normalizedSymbol] ||
    fallback ||
    normalizedSymbol
  );
}


async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  return {
    supabase,
    user,
    profile,
  };
}

function getActivityClass(activity?: string | null) {
  if (activity === "مرتفع جدًا") {
    return "very-high";
  }

  if (activity === "مرتفع") {
    return "high";
  }

  if (activity === "متوسط") {
    return "medium";
  }

  return "low";
}

function getActivityLabel(activity?: string | null) {
  if (activity === "مرتفع جدًا") {
    return "🔥🔥🔥 مرتفع جدًا";
  }

  if (activity === "مرتفع") {
    return "🔥🔥 مرتفع";
  }

  if (activity === "متوسط") {
    return "🔥 متوسط";
  }

  return "منخفض";
}

function getVolatilityClass(volatility?: string | null) {
  if (volatility === "مرتفع جدًا") {
    return "danger";
  }

  if (volatility === "مرتفع") {
    return "warning";
  }

  if (volatility === "متوسط") {
    return "normal";
  }

  return "calm";
}

export default async function EliteCompaniesPage() {
  const { supabase, user, profile } =
    await requireAdmin();

  const { data: companiesData, error: companiesError } =
    await supabase
      .from("elite_companies")
      .select(`
        id,
        symbol,
        company_name,
        sector,
        sector_group,
        option_activity,
        volatility,
        note,
        logo_path,
        priority,
        is_visible,
        created_at,
        updated_at
      `)
      .order("priority", {
        ascending: true,
      });

  if (companiesError) {
    throw new Error(
      "تعذر قراءة قائمة النخبة: " +
        companiesError.message
    );
  }

  const companies =
    (companiesData || []) as EliteCompany[];

  async function addEliteCompany(
    formData: FormData
  ) {
    "use server";

    const { supabase } = await requireAdmin();

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    const companyName =
      getArabicCompanyNameBySymbol(symbol);

    const sector =
      String(
        formData.get("sector") || ""
      ).trim() || null;

    const sectorGroup =
      String(
        formData.get("sector_group") || ""
      ).trim() || null;

    const optionActivity =
      String(
        formData.get("option_activity") || "متوسط"
      ).trim() || "متوسط";

    const volatility =
      String(
        formData.get("volatility") || "متوسط"
      ).trim() || "متوسط";

    const note =
      String(
        formData.get("note") || ""
      ).trim() || null;

    const priority = Number(
      formData.get("priority")
    );

    const logoPath =
      String(
        formData.get("logo_path") || ""
      ).trim() || null;

    if (!symbol) {
      throw new Error(
        "رمز الشركة مطلوب."
      );
    }

    if (
      !Number.isInteger(priority) ||
      priority < 1 ||
      priority > 30
    ) {
      throw new Error(
        "ترتيب الأهمية يجب أن يكون من 1 إلى 30."
      );
    }

    if (companies.length >= 30) {
      throw new Error(
        "تم الوصول إلى الحد الأقصى وهو 30 شركة."
      );
    }

    const { data: existingSymbol } =
      await supabase
        .from("elite_companies")
        .select("id")
        .eq("symbol", symbol)
        .maybeSingle();

    if (existingSymbol) {
      throw new Error(
        "هذه الشركة موجودة بالفعل في قائمة النخبة."
      );
    }

    const { data: existingPriority } =
      await supabase
        .from("elite_companies")
        .select("symbol")
        .eq("priority", priority)
        .maybeSingle();

    if (existingPriority) {
      throw new Error(
        `ترتيب الأهمية رقم ${priority} مستخدم بالفعل لشركة ${existingPriority.symbol}.`
      );
    }

    const { error } = await supabase
      .from("elite_companies")
      .insert({
        company_name: companyName,
        symbol,
        sector,
        sector_group: sectorGroup,
        option_activity: optionActivity,
        volatility,
        note,
        logo_path: logoPath,
        priority,
        is_visible: true,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      throw new Error(
        "تعذر إضافة الشركة: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/elite-companies"
    );

    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  async function updateEliteCompany(
    formData: FormData
  ) {
    "use server";

    const { supabase } = await requireAdmin();

    const companyId = String(
      formData.get("company_id") || ""
    ).trim();

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    const companyName =
      getArabicCompanyNameBySymbol(symbol);

    const sector =
      String(
        formData.get("sector") || ""
      ).trim() || null;

    const sectorGroup =
      String(
        formData.get("sector_group") || ""
      ).trim() || null;

    const optionActivity =
      String(
        formData.get("option_activity") || "متوسط"
      ).trim() || "متوسط";

    const volatility =
      String(
        formData.get("volatility") || "متوسط"
      ).trim() || "متوسط";

    const note =
      String(
        formData.get("note") || ""
      ).trim() || null;

    const newPriority = Number(
      formData.get("priority")
    );

    const logoPath =
      String(
        formData.get("logo_path") || ""
      ).trim() || null;

    if (!companyId || !symbol) {
      throw new Error(
        "بيانات الشركة غير مكتملة."
      );
    }

    if (
      !Number.isInteger(newPriority) ||
      newPriority < 1 ||
      newPriority > 30
    ) {
      throw new Error(
        "ترتيب الأهمية يجب أن يكون من 1 إلى 30."
      );
    }

    const {
      data: currentCompany,
      error: currentError,
    } = await supabase
      .from("elite_companies")
      .select(
        "id, symbol, priority, logo_path"
      )
      .eq("id", companyId)
      .maybeSingle();

    if (
      currentError ||
      !currentCompany
    ) {
      throw new Error(
        "تعذر العثور على الشركة الحالية."
      );
    }

    const { data: duplicateSymbol } =
      await supabase
        .from("elite_companies")
        .select("id")
        .eq("symbol", symbol)
        .neq("id", companyId)
        .maybeSingle();

    if (duplicateSymbol) {
      throw new Error(
        "رمز الشركة مستخدم بالفعل في قائمة النخبة."
      );
    }

    const companyUpdateData = {
      company_name: companyName,
      symbol,
      sector,
      sector_group: sectorGroup,
      option_activity: optionActivity,
      volatility,
      note,
      logo_path: logoPath,
      updated_at: new Date().toISOString(),
    };

    if (
      currentCompany.priority !==
      newPriority
    ) {
      const oldPriority =
        currentCompany.priority;

      /*
        إعادة ترتيب تدريجية وآمنة داخل 1..30 فقط.

        مثال:
        AMD من 9 إلى 3:
        AMD -> رقم مؤقت فارغ
        8 -> 9
        7 -> 8
        ...
        3 -> 4
        AMD -> 3

        وإذا كانت من 3 إلى 9:
        AMD -> رقم مؤقت فارغ
        4 -> 3
        5 -> 4
        ...
        9 -> 8
        AMD -> 9
      */

      const {
        data: allPriorities,
        error: prioritiesError,
      } = await supabase
        .from("elite_companies")
        .select("id, priority");

      if (prioritiesError) {
        throw new Error(
          "تعذر قراءة ترتيب الشركات: " +
            prioritiesError.message
        );
      }

      const usedPrioritySet =
        new Set(
          (allPriorities || []).map(
            (row) =>
              Number(row.priority)
          )
        );

      let temporaryPriority:
        number | null = null;

      for (
        let candidate = 30;
        candidate >= 1;
        candidate -= 1
      ) {
        if (
          !usedPrioritySet.has(
            candidate
          )
        ) {
          temporaryPriority =
            candidate;
          break;
        }
      }

      if (temporaryPriority === null) {
        throw new Error(
          "لا يوجد رقم فارغ مؤقت لإعادة ترتيب الشركات. يجب أن يكون هناك رقم واحد فارغ على الأقل من 1 إلى 30."
        );
      }

      const {
        error: moveToTempError,
      } = await supabase
        .from("elite_companies")
        .update({
          priority:
            temporaryPriority,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", companyId);

      if (moveToTempError) {
        throw new Error(
          "تعذر بدء إعادة ترتيب الشركة: " +
            moveToTempError.message
        );
      }

      if (newPriority < oldPriority) {
        const {
          data: rowsToShift,
          error: rowsError,
        } = await supabase
          .from("elite_companies")
          .select("id, priority")
          .neq("id", companyId)
          .gte(
            "priority",
            newPriority
          )
          .lt(
            "priority",
            oldPriority
          )
          .order("priority", {
            ascending: false,
          });

        if (rowsError) {
          throw new Error(
            "تعذر قراءة الشركات التي سيتم تحريكها: " +
              rowsError.message
          );
        }

        for (
          const row of
            rowsToShift || []
        ) {
          const {
            error: shiftError,
          } = await supabase
            .from("elite_companies")
            .update({
              priority:
                Number(
                  row.priority
                ) + 1,
              updated_at:
                new Date().toISOString(),
            })
            .eq("id", row.id);

          if (shiftError) {
            throw new Error(
              "تعذر إعادة ترتيب الشركات: " +
                shiftError.message
            );
          }
        }
      } else {
        const {
          data: rowsToShift,
          error: rowsError,
        } = await supabase
          .from("elite_companies")
          .select("id, priority")
          .neq("id", companyId)
          .gt(
            "priority",
            oldPriority
          )
          .lte(
            "priority",
            newPriority
          )
          .order("priority", {
            ascending: true,
          });

        if (rowsError) {
          throw new Error(
            "تعذر قراءة الشركات التي سيتم تحريكها: " +
              rowsError.message
          );
        }

        for (
          const row of
            rowsToShift || []
        ) {
          const {
            error: shiftError,
          } = await supabase
            .from("elite_companies")
            .update({
              priority:
                Number(
                  row.priority
                ) - 1,
              updated_at:
                new Date().toISOString(),
            })
            .eq("id", row.id);

          if (shiftError) {
            throw new Error(
              "تعذر إعادة ترتيب الشركات: " +
                shiftError.message
            );
          }
        }
      }

      const {
        error: finalMoveError,
      } = await supabase
        .from("elite_companies")
        .update({
          ...companyUpdateData,
          priority: newPriority,
        })
        .eq("id", companyId);

      if (finalMoveError) {
        throw new Error(
          "تم تحريك بقية الشركات لكن تعذر تثبيت ترتيب الشركة الجديدة: " +
            finalMoveError.message
        );
      }
    } else {
      const { error } =
        await supabase
          .from("elite_companies")
          .update(companyUpdateData)
          .eq("id", companyId);

      if (error) {
        throw new Error(
          "تعذر تعديل الشركة: " +
            error.message
        );
      }
    }

    if (
      currentCompany.logo_path &&
      currentCompany.logo_path !==
        logoPath
    ) {
      const {
        error: removeOldLogoError,
      } = await supabase.storage
        .from("elite-company-logos")
        .remove([
          currentCompany.logo_path,
        ]);

      if (removeOldLogoError) {
        console.error(
          "ELITE COMPANY OLD LOGO REMOVE ERROR:",
          removeOldLogoError
        );
      }
    }

    revalidatePath(
      "/admin/elite-companies"
    );

    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  async function toggleEliteCompany(
    formData: FormData
  ) {
    "use server";

    const { supabase } =
      await requireAdmin();

    const companyId = String(
      formData.get("company_id") || ""
    ).trim();

    if (!companyId) {
      throw new Error(
        "معرّف الشركة غير موجود."
      );
    }

    const {
      data: company,
      error: readError,
    } = await supabase
      .from("elite_companies")
      .select("is_visible")
      .eq("id", companyId)
      .maybeSingle();

    if (readError || !company) {
      throw new Error(
        "تعذر قراءة حالة الشركة."
      );
    }

    const { error } = await supabase
      .from("elite_companies")
      .update({
        is_visible:
          !company.is_visible,
        updated_at:
          new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) {
      throw new Error(
        "تعذر تغيير حالة ظهور الشركة: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/elite-companies"
    );

    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  async function deleteEliteCompany(
    formData: FormData
  ) {
    "use server";

    const { supabase } =
      await requireAdmin();

    const companyId = String(
      formData.get("company_id") || ""
    ).trim();

    if (!companyId) {
      throw new Error(
        "معرّف الشركة غير موجود."
      );
    }

    const {
      data: companyToDelete,
      error: readCompanyError,
    } = await supabase
      .from("elite_companies")
      .select("logo_path")
      .eq("id", companyId)
      .maybeSingle();

    if (readCompanyError) {
      throw new Error(
        "تعذر قراءة شعار الشركة قبل الحذف: " +
          readCompanyError.message
      );
    }

    const { error } = await supabase
      .from("elite_companies")
      .delete()
      .eq("id", companyId);

    if (error) {
      throw new Error(
        "تعذر حذف الشركة: " +
          error.message
      );
    }

    if (
      companyToDelete?.logo_path
    ) {
      const {
        error: removeLogoError,
      } = await supabase.storage
        .from("elite-company-logos")
        .remove([
          companyToDelete.logo_path,
        ]);

      if (removeLogoError) {
        console.error(
          "ELITE COMPANY LOGO REMOVE ERROR:",
          removeLogoError
        );
      }
    }

    revalidatePath(
      "/admin/elite-companies"
    );

    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  const usedPriorities = new Set(
    companies.map(
      (company) => company.priority
    )
  );

  let nextPriority = 1;

  while (
    usedPriorities.has(nextPriority) &&
    nextPriority <= 30
  ) {
    nextPriority += 1;
  }

  if (nextPriority > 30) {
    nextPriority = 30;
  }

  const visibleCount =
    companies.filter(
      (company) => company.is_visible
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="elite-page">
        <style>{`
          .elite-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
            direction: rtl;
          }

          .elite-hero {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 18px;
          }

          .elite-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .elite-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .elite-stats {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
          }

          .elite-count {
            min-width: 125px;
            padding: 12px 15px;
            border-radius: 13px;
            text-align: center;
            border:
              1px solid
              rgba(216,170,25,.26);
            background:
              rgba(216,170,25,.05);
          }

          .elite-count span {
            display: block;
            color: #aeb1b8;
            font-size: 12px;
            margin-bottom: 5px;
          }

          .elite-count strong {
            color: #f4d35e;
            font-size: 25px;
          }

          .elite-panel {
            padding: 18px;
            margin-bottom: 18px;
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              rgba(255,255,255,.018);
          }

          .elite-panel h3 {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .elite-form {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0,1fr)
              );
            gap: 12px;
            align-items: end;
          }

          .elite-field {
            display: block;
            color: #f1f2f4;
            font-weight: 800;
            font-size: 13px;
          }

          .elite-field.wide {
            grid-column:
              span 2;
          }

          .elite-field.full {
            grid-column:
              1 / -1;
          }

          .elite-input,
          .elite-select,
          .elite-textarea {
            width: 100%;
            box-sizing: border-box;
            margin-top: 6px;
            padding: 11px 12px;
            border-radius: 10px;
            border:
              1px solid #4a3b20;
            background: #0d0f13;
            color: #fff;
            outline: none;
            font: inherit;
          }

          .elite-textarea {
            min-height: 88px;
            resize: vertical;
            line-height: 1.7;
          }

          .elite-input:focus,
          .elite-select:focus,
          .elite-textarea:focus {
            border-color: #d8aa19;
            box-shadow:
              0 0 0 2px
              rgba(216,170,25,.10);
          }

          .elite-auto-name-note {
            display: flex;
            align-items: center;
            min-height: 43px;
            box-sizing: border-box;
            margin-top: 6px;
            padding: 10px 12px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.22);
            background: rgba(216,170,25,.055);
            color: #f4d35e;
            font-size: 12px;
            font-weight: 900;
          }

          .elite-add {
            min-height: 45px;
            padding: 0 22px;
            border-radius: 10px;
            border:
              1px solid #8b6d18;
            background:
              linear-gradient(
                180deg,
                #4d3d12,
                #33290e
              );
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
          }

          .elite-add:hover:not(:disabled) {
            filter: brightness(1.1);
          }

          .elite-add:disabled {
            opacity: .72;
            cursor: wait;
            transform: none !important;
          }

          .elite-note {
            margin: 12px 0 0;
            color: #858a94;
            font-size: 11px;
            line-height: 1.8;
          }

          .elite-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0,1fr)
              );
            gap: 14px;
          }

          .elite-card {
            position: relative;
            min-width: 0;
            padding: 16px;
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.22);
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.98),
                rgba(10,12,16,.98)
              );
            box-shadow:
              0 10px 24px
              rgba(0,0,0,.15);
          }

          .elite-card.hidden-card {
            opacity: .58;
            border-style: dashed;
          }

          .elite-rank {
            position: absolute;
            top: 12px;
            left: 12px;
            min-width: 34px;
            height: 34px;
            padding: 0 7px;
            border-radius: 999px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border:
              1px solid
              rgba(244,211,94,.32);
            background:
              rgba(244,211,94,.09);
            color: #f4d35e;
            font-size: 13px;
            font-weight: 900;
          }

          .elite-hidden-badge {
            position: absolute;
            top: 53px;
            left: 12px;
            padding: 4px 8px;
            border-radius: 999px;
            background:
              rgba(255,100,100,.10);
            border:
              1px solid
              rgba(255,100,100,.25);
            color: #ffaaaa;
            font-size: 10px;
            font-weight: 900;
          }

          .elite-company-head {
            display: flex;
            align-items: center;
            gap: 12px;
            padding-left: 48px;
            margin-bottom: 12px;
          }

          .elite-logo-wrap {
            width: 56px;
            height: 56px;
            flex: 0 0 56px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            border-radius: 13px;
            background:
              rgba(255,255,255,.035);
            border:
              1px solid
              rgba(255,255,255,.07);
          }

          .elite-logo-wrap:has(img.elite-logo-wide) {
            width: auto;
            min-width: 56px;
            flex: 0 0 auto;
            padding: 0 6px;
          }

          .elite-logo-wrap img.elite-logo-wide {
            width: auto !important;
            height: auto !important;
            max-width: 84px !important;
            max-height: 32px !important;
          }

          .elite-logo-wrap img {
            width: 44px;
            height: 44px;
            max-width: 44px;
            max-height: 44px;
            object-fit: contain;
            display: block;
          }

          .elite-logo-fallback {
            color: #f4d35e;
            font-size: 23px;
            font-weight: 950;
          }

          .elite-company-title {
            min-width: 0;
          }

          .elite-company-name {
            color: #fff;
            font-size: 15px;
            font-weight: 900;
            line-height: 1.4;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .elite-symbol {
            margin-top: 3px;
            color: #f4d35e;
            font-size: 22px;
            font-weight: 950;
            letter-spacing: .7px;
            direction: ltr;
            text-align: right;
          }

          .elite-info-row {
            display: flex;
            flex-wrap: wrap;
            gap: 7px;
            margin-bottom: 10px;
          }

          .elite-tag {
            display: inline-flex;
            align-items: center;
            min-height: 26px;
            padding: 3px 9px;
            border-radius: 999px;
            border:
              1px solid
              rgba(255,255,255,.08);
            background:
              rgba(255,255,255,.035);
            color: #d7d9df;
            font-size: 11px;
            font-weight: 800;
          }

          .elite-activity {
            margin-top: 9px;
            padding: 9px 11px;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 900;
          }

          .elite-activity.very-high {
            background:
              rgba(255,94,58,.10);
            border:
              1px solid
              rgba(255,94,58,.25);
            color: #ff9c84;
          }

          .elite-activity.high {
            background:
              rgba(255,173,51,.09);
            border:
              1px solid
              rgba(255,173,51,.22);
            color: #ffc46b;
          }

          .elite-activity.medium {
            background:
              rgba(244,211,94,.08);
            border:
              1px solid
              rgba(244,211,94,.20);
            color: #f4d35e;
          }

          .elite-activity.low {
            background:
              rgba(130,140,150,.08);
            border:
              1px solid
              rgba(130,140,150,.18);
            color: #aeb4bd;
          }

          .elite-volatility {
            margin-top: 8px;
            font-size: 11px;
            font-weight: 800;
          }

          .elite-volatility.danger {
            color: #ff8585;
          }

          .elite-volatility.warning {
            color: #ffc15c;
          }

          .elite-volatility.normal {
            color: #d9d16b;
          }

          .elite-volatility.calm {
            color: #8ed6a5;
          }

          .elite-card-note {
            margin-top: 11px;
            min-height: 52px;
            padding: 10px 11px;
            border-radius: 10px;
            background:
              rgba(255,255,255,.025);
            border-right:
              3px solid
              rgba(244,211,94,.55);
            color: #b9bdc5;
            font-size: 11px;
            line-height: 1.75;
          }

          .elite-card-note.empty {
            color: #666b74;
          }

          .elite-card-actions {
            display: flex;
            align-items: center;
            gap: 7px;
            flex-wrap: wrap;
            margin-top: 13px;
            padding-top: 12px;
            border-top:
              1px solid
              rgba(255,255,255,.06);
          }

          .elite-edit-details {
            position: relative;
          }

          .elite-edit-summary,
          .elite-delete,
          .elite-toggle {
            border-radius: 8px;
            padding: 7px 10px;
            font-size: 11px;
            font-weight: 850;
            cursor: pointer;
            white-space: nowrap;
          }

          .elite-edit-summary {
            display: inline-block;
            list-style: none;
            color: #ffd84d;
            border:
              1px solid #75601f;
            background: #3b3012;
          }

          .elite-edit-summary::-webkit-details-marker {
            display: none;
          }

          .elite-toggle {
            color: #9dd9ff;
            border:
              1px solid
              rgba(85,170,230,.25);
            background:
              rgba(60,130,190,.10);
          }

          .elite-delete {
            color: #ff9a9a;
            border:
              1px solid
              rgba(255,100,100,.28);
            background:
              rgba(180,40,40,.11);
          }

          .elite-edit-box {
            position: absolute;
            z-index: 50;
            top: 38px;
            right: 0;
            width: 340px;
            max-width:
              min(340px,86vw);
            max-height: 72vh;
            overflow-y: auto;
            padding: 14px;
            border-radius: 13px;
            border:
              1px solid #6a5620;
            background: #111318;
            box-shadow:
              0 12px 30px
              rgba(0,0,0,.5);
          }

          .elite-edit-box label {
            display: block;
            color: #f1f2f4;
            font-size: 12px;
            font-weight: 800;
            margin-bottom: 10px;
          }

          .elite-edit-upload {
            display: block;
            margin-bottom: 10px;
          }

          .elite-edit-upload-title {
            color: #f1f2f4;
            font-size: 12px;
            font-weight: 800;
            margin-bottom: 6px;
          }

          .elite-save {
            width: 100%;
            margin-top: 5px;
            min-height: 41px;
            border-radius: 9px;
            border:
              1px solid #80691f;
            background: #443613;
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
            transition:
              transform .14s ease,
              filter .16s ease,
              border-color .16s ease,
              box-shadow .16s ease,
              background .16s ease;
          }

          .elite-save:hover:not(:disabled) {
            filter: brightness(1.18);
            border-color: #d8aa19;
            box-shadow: 0 0 0 2px rgba(216,170,25,.10);
            transform: translateY(-1px);
          }

          .elite-save:active:not(:disabled) {
            transform: translateY(0) scale(.985);
          }

          .elite-save:disabled {
            opacity: .72;
            cursor: wait;
          }

          .elite-edit-summary,
          .elite-toggle,
          .elite-delete,
          .elite-add {
            transition:
              transform .14s ease,
              filter .16s ease,
              border-color .16s ease,
              box-shadow .16s ease,
              background .16s ease;
          }

          .elite-edit-summary:hover,
          .elite-toggle:hover,
          .elite-delete:hover,
          .elite-add:hover {
            filter: brightness(1.15);
            transform: translateY(-1px);
          }

          .elite-edit-summary:active,
          .elite-toggle:active,
          .elite-delete:active,
          .elite-add:active {
            transform: translateY(0) scale(.985);
          }

          .elite-empty {
            padding: 34px 16px;
            text-align: center;
            color: #aeb1b8;
            border:
              1px dashed
              rgba(216,170,25,.20);
            border-radius: 13px;
          }

          @media (
            max-width: 1250px
          ) {
            .elite-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .elite-form {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }
          }

          @media (
            max-width: 900px
          ) {
            .elite-page {
              padding: 18px;
            }

            .elite-hero {
              align-items: stretch;
              flex-direction: column;
            }

            .elite-stats {
              width: 100%;
            }

            .elite-count {
              flex: 1;
            }
          }

          @media (
            max-width: 680px
          ) {
            .elite-page {
              padding: 14px;
            }

            .elite-form,
            .elite-grid {
              grid-template-columns:
                1fr;
            }

            .elite-field.wide,
            .elite-field.full {
              grid-column:
                auto;
            }

            .elite-edit-box {
              right: auto;
              left: 0;
            }

            .elite-company-head {
              padding-left: 42px;
            }
          }
        `}</style>

        <div className="elite-hero">
          <div>
            <h2>
              🏆 نخبة الشركات
            </h2>

            <p>
              إدارة أفضل الشركات المختارة
              للتداول في الأسهم والأوبشن
              بالسوق الأمريكي.
            </p>
          </div>

          <div className="elite-stats">
            <div className="elite-count">
              <span>
                إجمالي الشركات
              </span>

              <strong>
                {companies.length} / 30
              </strong>
            </div>

            <div className="elite-count">
              <span>
                الظاهرة للمتدربين
              </span>

              <strong>
                {visibleCount}
              </strong>
            </div>
          </div>
        </div>

        <TopMarketCapPanel
          logos={Object.fromEntries(
            companies.map((company) => [
              company.symbol.toUpperCase(),
              company.logo_path
                ? supabase.storage
                    .from("elite-company-logos")
                    .getPublicUrl(company.logo_path)
                    .data.publicUrl
                : null,
            ])
          )}
        />

        <div className="elite-panel">
          <h3>
            ➕ إضافة شركة جديدة
          </h3>

          <form
            action={addEliteCompany}
            className="elite-form"
          >
            <div className="elite-field">
              اسم الشركة بالعربي
              <div className="elite-auto-name-note">
                يُحدد تلقائيًا من رمز الشركة
              </div>
            </div>

            <label className="elite-field">
              رمز الشركة *
              <input
                name="symbol"
                required
                maxLength={12}
                placeholder="NVDA"
                className="elite-input"
              />
            </label>

            <label className="elite-field">
              القطاع الرئيسي
              <select
                name="sector"
                className="elite-select"
                defaultValue=""
              >
                <option value="">
                  اختر القطاع
                </option>

                {ELITE_SECTOR_OPTIONS.map(
                  (sectorOption) => (
                    <option
                      key={sectorOption}
                      value={sectorOption}
                    >
                      {sectorOption}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="elite-field">
              التخصص
              <input
                name="sector_group"
                placeholder="مثال: أشباه الموصلات والذكاء الاصطناعي"
                className="elite-input"
              />
            </label>

            <label className="elite-field">
              نشاط الأوبشن
              <select
                name="option_activity"
                className="elite-select"
                defaultValue="مرتفع"
              >
                <option value="مرتفع جدًا">
                  🔥🔥🔥 مرتفع جدًا
                </option>

                <option value="مرتفع">
                  🔥🔥 مرتفع
                </option>

                <option value="متوسط">
                  🔥 متوسط
                </option>

                <option value="منخفض">
                  منخفض
                </option>
              </select>
            </label>

            <label className="elite-field">
              التذبذب
              <select
                name="volatility"
                className="elite-select"
                defaultValue="مرتفع"
              >
                <option value="مرتفع جدًا">
                  مرتفع جدًا
                </option>

                <option value="مرتفع">
                  مرتفع
                </option>

                <option value="متوسط">
                  متوسط
                </option>

                <option value="منخفض">
                  منخفض
                </option>
              </select>
            </label>

            <label className="elite-field">
              ترتيب الأهمية *
              <input
                name="priority"
                type="number"
                min={1}
                max={30}
                required
                defaultValue={
                  nextPriority
                }
                className="elite-input"
              />
            </label>

            <div className="elite-field">
              شعار الشركة
              <EliteCompanyLogoUpload
                userId={user.id}
                name="logo_path"
                label="🖼️ رفع شعار الشركة"
              />
            </div>

            <label className="elite-field full">
              ملاحظة للمتدرب
              <textarea
                name="note"
                placeholder="مثال: من أكثر الأسهم نشاطًا في الأوبشن، يتميز بسيولة مرتفعة وحركة سريعة، لذلك يحتاج إلى إدارة مخاطرة جيدة."
                className="elite-textarea"
              />
            </label>

            <div className="elite-field full">
              <EliteCompanyAddButton />
            </div>
          </form>

          <p className="elite-note">
            الرقم 1 هو الأعلى أهمية.
            يمكن إضافة حد أقصى 30 شركة.
            مستوى نشاط الأوبشن يوضح
            السيولة والحركة ولا يعني أن
            السهم منخفض المخاطر.
          </p>
        </div>

        <div className="elite-panel">
          <h3>
            🏆 الشركات حسب الأهمية
          </h3>

          {companies.length === 0 ? (
            <div className="elite-empty">
              لم تتم إضافة أي شركة إلى
              قائمة النخبة حتى الآن.
            </div>
          ) : (
            <div className="elite-grid">
              {companies.map(
                (company) => {
                  const publicLogoUrl =
                    company.logo_path
                      ? supabase.storage
                          .from(
                            "elite-company-logos"
                          )
                          .getPublicUrl(
                            company.logo_path
                          ).data.publicUrl
                      : getStaticCompanyLogo(company.symbol)?.src ||
                        `/api/logo/${encodeURIComponent(company.symbol)}?v=3`;

                  return (
                    <article
                      key={company.id}
                      className={`elite-card ${
                        company.is_visible
                          ? ""
                          : "hidden-card"
                      }`}
                    >
                      <span className="elite-rank">
                        #{company.priority}
                      </span>

                      {!company.is_visible && (
                        <span className="elite-hidden-badge">
                          مخفية
                        </span>
                      )}

                      <div className="elite-company-head">
                        <div className="elite-logo-wrap">
                          {publicLogoUrl ? (
                            <img
                              src={publicLogoUrl}
                              className={
                                getStaticCompanyLogo(company.symbol)?.wide &&
                                publicLogoUrl ===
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
                                .slice(0, 1)}
                            </span>
                          )}
                        </div>

                        <div className="elite-company-title">
                          <div className="elite-company-name">
                            {getArabicCompanyNameBySymbol(
                              company.symbol,
                              company.company_name
                            )}
                          </div>

                          <div className="elite-symbol">
                            {company.symbol}
                          </div>
                        </div>
                      </div>

                      <div className="elite-info-row">
                        <span className="elite-tag">
                          {company.sector ||
                            "بدون قطاع"}
                        </span>

                        {company.sector_group && (
                          <span className="elite-tag">
                            {
                              company.sector_group
                            }
                          </span>
                        )}
                      </div>

                      <div
                        className={`elite-activity ${getActivityClass(
                          company.option_activity
                        )}`}
                      >
                        نشاط الأوبشن:{" "}
                        {getActivityLabel(
                          company.option_activity
                        )}
                      </div>

                      <div
                        className={`elite-volatility ${getVolatilityClass(
                          company.volatility
                        )}`}
                      >
                        التذبذب:{" "}
                        {company.volatility ||
                          "متوسط"}
                      </div>

                      <div
                        className={`elite-card-note ${
                          company.note
                            ? ""
                            : "empty"
                        }`}
                      >
                        {company.note ||
                          "لا توجد ملاحظة مضافة لهذه الشركة."}
                      </div>

                      <div className="elite-card-actions">
                        <details
                          key={`${company.id}-${company.updated_at}`}
                          className="elite-edit-details"
                        >
                          <summary className="elite-edit-summary">
                            ✏️ تعديل
                          </summary>

                          <div className="elite-edit-box">
                            <form
                              action={
                                updateEliteCompany
                              }
                            >
                              <input
                                type="hidden"
                                name="company_id"
                                value={
                                  company.id
                                }
                              />

                              <label>
                                اسم الشركة بالعربي
                                <div className="elite-auto-name-note">
                                  {getArabicCompanyNameBySymbol(
                                    company.symbol,
                                    company.company_name
                                  )}
                                </div>
                              </label>

                              <label>
                                رمز الشركة
                                <input
                                  name="symbol"
                                  required
                                  defaultValue={
                                    company.symbol
                                  }
                                  className="elite-input"
                                />
                              </label>

                              <label>
                                القطاع الرئيسي
                                <select
                                  name="sector"
                                  defaultValue={
                                    company.sector ||
                                    ""
                                  }
                                  className="elite-select"
                                >
                                  <option value="">
                                    اختر القطاع
                                  </option>

                                  {company.sector &&
                                  !ELITE_SECTOR_OPTIONS.includes(
                                    company.sector as
                                      (typeof ELITE_SECTOR_OPTIONS)[number]
                                  ) ? (
                                    <option
                                      value={company.sector}
                                    >
                                      {company.sector}
                                    </option>
                                  ) : null}

                                  {ELITE_SECTOR_OPTIONS.map(
                                    (sectorOption) => (
                                      <option
                                        key={sectorOption}
                                        value={sectorOption}
                                      >
                                        {sectorOption}
                                      </option>
                                    )
                                  )}
                                </select>
                              </label>

                              <label>
                                التخصص
                                <input
                                  name="sector_group"
                                  defaultValue={
                                    company.sector_group ||
                                    ""
                                  }
                                  className="elite-input"
                                />
                              </label>

                              <label>
                                نشاط الأوبشن
                                <select
                                  name="option_activity"
                                  defaultValue={
                                    company.option_activity ||
                                    "متوسط"
                                  }
                                  className="elite-select"
                                >
                                  <option value="مرتفع جدًا">
                                    🔥🔥🔥 مرتفع جدًا
                                  </option>

                                  <option value="مرتفع">
                                    🔥🔥 مرتفع
                                  </option>

                                  <option value="متوسط">
                                    🔥 متوسط
                                  </option>

                                  <option value="منخفض">
                                    منخفض
                                  </option>
                                </select>
                              </label>

                              <label>
                                التذبذب
                                <select
                                  name="volatility"
                                  defaultValue={
                                    company.volatility ||
                                    "متوسط"
                                  }
                                  className="elite-select"
                                >
                                  <option value="مرتفع جدًا">
                                    مرتفع جدًا
                                  </option>

                                  <option value="مرتفع">
                                    مرتفع
                                  </option>

                                  <option value="متوسط">
                                    متوسط
                                  </option>

                                  <option value="منخفض">
                                    منخفض
                                  </option>
                                </select>
                              </label>

                              <label>
                                ترتيب الأهمية
                                <input
                                  name="priority"
                                  type="number"
                                  min={1}
                                  max={30}
                                  required
                                  defaultValue={
                                    company.priority
                                  }
                                  className="elite-input"
                                />
                              </label>

                              <label>
                                ملاحظة المتدرب
                                <textarea
                                  name="note"
                                  defaultValue={
                                    company.note ||
                                    ""
                                  }
                                  className="elite-textarea"
                                />
                              </label>

                              <div className="elite-edit-upload">
                                <div className="elite-edit-upload-title">
                                  شعار الشركة
                                </div>

                                <EliteCompanyLogoUpload
                                  userId={user.id}
                                  name="logo_path"
                                  label={
                                    company.logo_path
                                      ? "🖼️ الشعار الحالي — حذف أو استبدال"
                                      : "🖼️ إضافة شعار"
                                  }
                                  initialPath={company.logo_path}
                                />
                              </div>

                              <EliteCompanySaveButton />
                            </form>
                          </div>
                        </details>

                        <form
                          action={
                            toggleEliteCompany
                          }
                        >
                          <input
                            type="hidden"
                            name="company_id"
                            value={
                              company.id
                            }
                          />

                          <button
                            type="submit"
                            className="elite-toggle"
                          >
                            {company.is_visible
                              ? "👁 إخفاء"
                              : "👁 إظهار"}
                          </button>
                        </form>

                        <form
                          action={
                            deleteEliteCompany
                          }
                        >
                          <input
                            type="hidden"
                            name="company_id"
                            value={
                              company.id
                            }
                          />

                          <button
                            type="submit"
                            className="elite-delete"
                          >
                            🗑 حذف
                          </button>
                        </form>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
