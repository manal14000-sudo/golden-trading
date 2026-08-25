import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type EliteCompany = {
  id: string;
  symbol: string;
  sector: string | null;
  logo_path: string | null;
  priority: number;
  created_at: string;
  updated_at: string;
};

export default async function TraineeEliteCompaniesPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select(
      "full_name, role, subscription_status, membership_status"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المستخدم: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف المستخدم."
    );
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  const membershipStatus =
    profile.membership_status || "pending";

  const subscriptionStatus =
    profile.subscription_status || "inactive";

  if (
    membershipStatus !== "approved" ||
    subscriptionStatus !== "active"
  ) {
    await supabase.auth.signOut();

    const reason =
      membershipStatus === "pending"
        ? "pending"
        : membershipStatus === "rejected"
          ? "rejected"
          : membershipStatus === "suspended"
            ? "suspended"
            : "inactive";

    redirect(`/login?membership=${reason}`);
  }

  const {
    data: companiesData,
    error: companiesError,
  } = await supabase
    .from("elite_companies")
    .select(`
      id,
      symbol,
      sector,
      logo_path,
      priority,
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

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="trainee-elite-page">
        <style>{`
          .trainee-elite-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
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
                minmax(0, 1fr)
              );
            gap: 13px;
          }

          .elite-card {
            position: relative;
            min-width: 0;
            padding: 17px;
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
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.50);
            box-shadow:
              0 17px 34px
              rgba(0,0,0,.25);
          }

          .elite-rank {
            position: absolute;
            top: 13px;
            left: 13px;
            min-width: 34px;
            height: 34px;
            padding: 0 8px;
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

          .elite-medal {
            margin-bottom: 10px;
            font-size: 24px;
          }

          .elite-company-head {
            display: flex;
            align-items: center;
            gap: 12px;
            padding-left: 45px;
            margin-top: 2px;
          }

          .elite-logo-wrap {
            width: 54px;
            height: 54px;
            flex: 0 0 54px;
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
            width: 42px;
            height: 42px;
            max-width: 42px;
            max-height: 42px;
            object-fit: contain;
            display: block;
            padding: 0;
            margin: 0;
            background: transparent;
          }

          .elite-logo-fallback {
            color: #f4d35e;
            font-size: 22px;
            font-weight: 1000;
            letter-spacing: .5px;
          }

          .elite-symbol {
            color: #fff;
            font-size: 27px;
            font-weight: 1000;
            letter-spacing: .8px;
            direction: ltr;
            text-align: right;
          }

          .elite-sector {
            margin-top: 8px;
            color: #c7cad0;
            font-size: 13px;
            font-weight: 800;
            min-height: 20px;
          }

          .elite-sector.empty {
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

          @media (max-width: 1200px) {
            .elite-grid {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }
          }

          @media (max-width: 900px) {
            .elite-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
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

        <div className="elite-note">
          الرقم 1 يمثل أعلى شركة في ترتيب
          الأهمية داخل قائمة النخبة.
        </div>

        <div className="elite-grid">
          {companies.length === 0 ? (
            <div className="elite-empty">
              <div className="elite-empty-icon">
                🏆
              </div>

              <h3>
                قائمة النخبة فارغة حاليًا
              </h3>

              <p>
                عند إضافة الشركات من لوحة
                المدربة ستظهر لك هنا مباشرة.
              </p>
            </div>
          ) : (
            companies.map((company) => {
              const medal =
                company.priority === 1
                  ? "🥇"
                  : company.priority === 2
                    ? "🥈"
                    : company.priority === 3
                      ? "🥉"
                      : "⭐";

              return (
                <article
                  key={company.id}
                  className="elite-card"
                >
                  <span className="elite-rank">
                    #{company.priority}
                  </span>

                  <div className="elite-medal">
                    {medal}
                  </div>

                  <div className="elite-company-head">
                    <div className="elite-logo-wrap">
                      {company.logo_path ? (
                        <img
                          src={
                            supabase.storage
                              .from("elite-company-logos")
                              .getPublicUrl(
                                company.logo_path
                              ).data.publicUrl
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
                </article>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
