import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type TradingLight = {
  id: string;
  light_type: "text" | "image";
  title: string | null;
  body: string | null;
  image_path: string | null;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  created_at: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

export default async function TraineeLightsPage() {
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
    data: lightsData,
    error: lightsError,
  } = await supabase
    .from("trading_lights")
    .select(`
      id,
      light_type,
      title,
      body,
      image_path,
      status,
      published_at,
      created_at
    `)
    .eq("status", "published")
    .order("published_at", {
      ascending: false,
      nullsFirst: false,
    })
    .order("created_at", {
      ascending: false,
    });

  if (lightsError) {
    throw new Error(
      "تعذر قراءة إضاءات التداول: " +
        lightsError.message
    );
  }

  const lights =
    (lightsData || []) as TradingLight[];

  const imagePaths = Array.from(
    new Set(
      lights
        .map((light) => light.image_path)
        .filter(
          (value): value is string =>
            Boolean(value)
        )
    )
  );

  const signedUrlMap =
    new Map<string, string>();

  if (imagePaths.length > 0) {
    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from("trading-lights")
      .createSignedUrls(
        imagePaths,
        60 * 60
      );

    if (!signedError && signedData) {
      signedData.forEach(
        (item, index) => {
          const path =
            imagePaths[index];

          if (
            path &&
            item?.signedUrl
          ) {
            signedUrlMap.set(
              path,
              item.signedUrl
            );
          }
        }
      );
    }
  }

  const textCount =
    lights.filter(
      (item) =>
        item.light_type === "text"
    ).length;

  const imageCount =
    lights.filter(
      (item) =>
        item.light_type === "image"
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="trainee-lights-page">
        <style>{`
          .trainee-lights-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .lights-hero {
            position: relative;
            overflow: hidden;
            padding: 25px;
            margin-bottom: 18px;
            border-radius: 19px;
            border:
              1px solid rgba(
                216,
                170,
                25,
                .28
              );
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(
                  216,
                  170,
                  25,
                  .15
                ),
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

          .lights-hero::after {
            content: "✨";
            position: absolute;
            left: 24px;
            top: 8px;
            font-size: 80px;
            opacity: .05;
            pointer-events: none;
          }

          .lights-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size:
              clamp(
                30px,
                4vw,
                42px
              );
            font-weight: 1000;
          }

          .lights-hero p {
            max-width: 760px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .lights-stats {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 11px;
            margin-bottom: 18px;
          }

          .lights-stat {
            padding: 15px 17px;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .075
              );
            background:
              linear-gradient(
                180deg,
                rgba(
                  22,
                  24,
                  29,
                  .98
                ),
                rgba(
                  14,
                  16,
                  20,
                  .98
                )
              );
          }

          .lights-stat span {
            display: block;
            margin-bottom: 7px;
            color: #9fa4ad;
            font-size: 15px;
            font-weight: 900;
            line-height: 1.55;
          }

          .lights-stat strong {
            display: block;
            color: #f4d35e;
            font-size: 25px;
            font-weight: 1000;
          }

          .lights-stat.text strong {
            color: #79b8ff;
          }

          .lights-stat.image strong {
            color: #72e7a0;
          }

          .lights-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 16px;
          }

          .light-card {
            min-width: 0;
            overflow: hidden;
            border-radius: 18px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              linear-gradient(
                180deg,
                rgba(
                  20,
                  22,
                  27,
                  .99
                ),
                rgba(
                  11,
                  13,
                  17,
                  .99
                )
              );
            box-shadow:
              0 14px 32px
              rgba(0,0,0,.18);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .light-card:hover {
            transform:
              translateY(-2px);
            border-color:
              rgba(
                244,
                211,
                94,
                .50
              );
            box-shadow:
              0 18px 38px
              rgba(0,0,0,.27);
          }

          .light-card-head {
            display: flex;
            align-items: flex-start;
            justify-content:
              space-between;
            gap: 12px;
            padding: 17px 18px 13px;
            border-bottom:
              1px solid
              rgba(
                255,
                255,
                255,
                .055
              );
          }

          .light-title-area {
            min-width: 0;
          }

          .light-title {
            margin: 0;
            color: #ffffff;
            font-size: 20px;
            font-weight: 1000;
            line-height: 1.5;
          }

          .light-date {
            margin-top: 6px;
            color: #8f949d;
            font-size: 10px;
            font-weight: 700;
          }

          .light-type {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px 9px;
            border-radius: 999px;
            color: #f4d35e;
            background:
              rgba(
                244,
                211,
                94,
                .07
              );
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .25
              );
            font-size: 11px;
            font-weight: 1000;
            white-space: nowrap;
          }

          .light-text-body {
            padding: 20px;
            color: #f0f1f4;
            font-size: 17px;
            font-weight: 700;
            line-height: 2;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }

          .light-text-accent {
            margin: 0 18px 18px;
            height: 3px;
            border-radius: 999px;
            background:
              linear-gradient(
                90deg,
                transparent,
                rgba(
                  244,
                  211,
                  94,
                  .75
                ),
                transparent
              );
          }

          .light-image-area {
            padding: 14px;
          }

          .light-image-frame {
            width: 100%;
            min-height: 230px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .07
              );
            background: #07090c;
          }

          .light-image {
            width: 100%;
            height: auto;
            max-height: 680px;
            object-fit: contain;
            display: block;
          }

          .light-image-link {
            position: relative;
            display: block;
            width: 100%;
            cursor: pointer;
            text-decoration: none;
          }

          .light-image-link:hover .light-image {
            filter: brightness(1.04);
            transform: scale(1.01);
          }

          .light-image {
            transition:
              transform .18s ease,
              filter .18s ease;
          }

          .light-image-open-hint {
            position: absolute;
            left: 10px;
            bottom: 10px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 31px;
            padding: 5px 9px;
            border-radius: 999px;
            border: 1px solid rgba(244,211,94,.35);
            background: rgba(8,10,14,.78);
            color: #f4d35e;
            font-size: 11px;
            font-weight: 1000;
            backdrop-filter: blur(8px);
            pointer-events: none;
          }

          .light-image-missing {
            padding: 40px 20px;
            text-align: center;
            color: #868b94;
            font-size: 13px;
          }

          .empty-lights {
            grid-column: 1 / -1;
            padding: 60px 20px;
            text-align: center;
            border-radius: 18px;
            border:
              1px dashed
              rgba(
                216,
                170,
                25,
                .30
              );
            background:
              rgba(
                255,
                255,
                255,
                .015
              );
          }

          .empty-lights-icon {
            font-size: 44px;
            margin-bottom: 10px;
          }

          .empty-lights h3 {
            margin: 0;
            color: #f4d35e;
            font-size: 20px;
          }

          .empty-lights p {
            margin: 8px 0 0;
            color: #9da2ab;
            line-height: 1.8;
          }


          /* =========================================
             LIGHT THEME — TRADING LIGHTS
             Colors only. Existing typography and sizing stay unchanged.
             ========================================= */

          .gt-shell.gt-theme-light .trainee-lights-page {
            color: #17343a;
          }

          .gt-shell.gt-theme-light .lights-hero {
            border-color: rgba(79,191,195,.30) !important;
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(79,191,195,.17),
                transparent 34%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 54%,
                #f2f4dd
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .lights-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .lights-hero p {
            color: #385b60 !important;
          }

          /* Top statistics — decorative pastel colors */
          .gt-shell.gt-theme-light .lights-stat {
            text-align: center !important;
            border-color: rgba(79,191,195,.20) !important;
            box-shadow:
              0 8px 20px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .lights-stat span,
          .gt-shell.gt-theme-light .lights-stat strong {
            text-align: center !important;
          }

          .gt-shell.gt-theme-light .lights-stat span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .lights-stat:not(.text):not(.image) {
            background:
              linear-gradient(
                180deg,
                #d8eff1,
                #bfe1e4
              ) !important;
            border-color: rgba(47,127,134,.30) !important;
          }

          .gt-shell.gt-theme-light .lights-stat:not(.text):not(.image) strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .lights-stat.text {
            background:
              linear-gradient(
                180deg,
                #dce8f5,
                #bfd4eb
              ) !important;
            border-color: rgba(91,143,198,.30) !important;
          }

          .gt-shell.gt-theme-light .lights-stat.text strong {
            color: #426f9f !important;
          }

          .gt-shell.gt-theme-light .lights-stat.image {
            background:
              linear-gradient(
                180deg,
                #e8def3,
                #d0c1e6
              ) !important;
            border-color: rgba(138,115,184,.30) !important;
          }

          .gt-shell.gt-theme-light .lights-stat.image strong {
            color: #725b9c !important;
          }

          /* Main light cards */
          .gt-shell.gt-theme-light .light-card {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f8fbfb
              ) !important;
            border-color: rgba(79,191,195,.22) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .light-card:hover {
            border-color: rgba(47,127,134,.38) !important;
            box-shadow:
              0 16px 34px rgba(47,127,134,.12) !important;
          }

          /* Different colored header banners by content type */
          .gt-shell.gt-theme-light .light-card.text .light-card-head {
            background:
              linear-gradient(
                135deg,
                #b8d5ee,
                #8ebbe0
              ) !important;
            border-bottom-color: rgba(91,143,198,.32) !important;
          }

          .gt-shell.gt-theme-light .light-card.image .light-card-head {
            background:
              linear-gradient(
                135deg,
                #d4c4ea,
                #b7a0d8
              ) !important;
            border-bottom-color: rgba(138,115,184,.32) !important;
          }

          .gt-shell.gt-theme-light .light-card-head,
          .gt-shell.gt-theme-light .light-title-area,
          .gt-shell.gt-theme-light .light-title,
          .gt-shell.gt-theme-light .light-date {
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light .light-title,
          .gt-shell.gt-theme-light .light-date {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
          }

          .gt-shell.gt-theme-light .light-title {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .light-date {
            color: #385b60 !important;
          }

          /* Type pill — gold cylinder, clearly visible */
          .gt-shell.gt-theme-light .light-type {
            color: #5b4300 !important;
            border-color: rgba(163,120,8,.70) !important;
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.56),
                rgba(205,159,35,.34)
              ) !important;
            box-shadow:
              inset 0 0 10px rgba(255,235,142,.20),
              0 3px 8px rgba(135,101,12,.08) !important;
          }

          .gt-shell.gt-theme-light .light-text-body {
            color: #294b50 !important;
            background: #ffffff !important;
          }

          .gt-shell.gt-theme-light .light-text-accent {
            background:
              linear-gradient(
                90deg,
                transparent,
                rgba(79,191,195,.78),
                transparent
              ) !important;
          }

          .gt-shell.gt-theme-light .light-image-area {
            background: #ffffff !important;
          }

          .gt-shell.gt-theme-light .light-image-frame {
            border-color: rgba(79,191,195,.22) !important;
            background: #eef3f4 !important;
          }

          .gt-shell.gt-theme-light .light-image-open-hint {
            border-color: rgba(47,127,134,.42) !important;
            background: rgba(238,248,248,.92) !important;
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .light-image-missing {
            color: #64777c !important;
          }

          .gt-shell.gt-theme-light .empty-lights {
            border-color: rgba(79,191,195,.30) !important;
            background: #f5f9f9 !important;
          }

          .gt-shell.gt-theme-light .empty-lights h3 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .empty-lights p {
            color: #5a7176 !important;
          }

          @media (
            max-width: 1000px
          ) {
            .lights-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (
            max-width: 760px
          ) {
            .trainee-lights-page {
              padding: 13px;
            }

            .lights-hero {
              padding: 20px 17px;
            }

            .lights-stats {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }

            .lights-stat {
              padding: 12px;
              text-align: center;
            }

            .lights-stat strong {
              font-size: 22px;
            }

            .light-card-head {
              padding: 15px;
            }

            .light-title {
              font-size: 18px;
            }

            .light-text-body {
              padding: 17px;
              font-size: 16px;
            }

            .light-image-area {
              padding: 10px;
            }

          }

          @media (
            max-width: 480px
          ) {
            .lights-stats {
              grid-template-columns: 1fr;
            }

            .lights-stat {
              display: flex;
              align-items: center;
              justify-content:
                space-between;
              text-align: right;
            }

            .lights-stat span {
              margin: 0;
            }

            .light-card-head {
              flex-direction: column;
            }
          }
        `}</style>

        <div className="lights-hero">
          <h1>
            ✨ إضاءات التداول
          </h1>

          <p>
            إضاءات تعليمية وفنية مختصرة
            تساعدك على فهم السوق وتطوير
            قراراتك في التداول.
          </p>
        </div>

        <div className="lights-stats">
          <div className="lights-stat">
            <span>
              الإضاءات المنشورة
            </span>
            <strong>
              {lights.length}
            </strong>
          </div>

          <div className="lights-stat text">
            <span>
              إضاءات نصية
            </span>
            <strong>
              {textCount}
            </strong>
          </div>

          <div className="lights-stat image">
            <span>
              إضاءات مصورة
            </span>
            <strong>
              {imageCount}
            </strong>
          </div>
        </div>

        <div className="lights-grid">
          {lights.length === 0 ? (
            <div className="empty-lights">
              <div className="empty-lights-icon">
                ✨
              </div>

              <h3>
                لا توجد إضاءات منشورة حاليًا
              </h3>

              <p>
                عند نشر إضاءة جديدة ستظهر
                لك هنا مباشرة.
              </p>
            </div>
          ) : (
            lights.map((light) => {
              const imageUrl =
                light.image_path
                  ? signedUrlMap.get(
                      light.image_path
                    )
                  : undefined;

              return (
                <article
                  key={light.id}
                  className={`light-card ${light.light_type}`}
                >
                  <div className="light-card-head">
                    <div className="light-title-area">
                      <h2 className="light-title">
                        {light.title ||
                          "إضاءة تداول"}
                      </h2>

                      <div className="light-date">
                        نُشرت:{" "}
                        {formatDate(
                          light.published_at ||
                            light.created_at
                        )}
                      </div>
                    </div>

                    <span className="light-type">
                      {light.light_type ===
                      "image"
                        ? "🖼️ مصورة"
                        : "📝 نصية"}
                    </span>
                  </div>

                  {light.light_type ===
                  "text" ? (
                    <>
                      <div className="light-text-body">
                        {light.body ||
                          "لا يوجد نص لهذه الإضاءة."}
                      </div>

                      <div className="light-text-accent" />
                    </>
                  ) : (
                    <div className="light-image-area">
                      <div className="light-image-frame">
                        {imageUrl ? (
                          <a
                            href={imageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="light-image-link"
                            title="فتح الصورة في صفحة مستقلة"
                          >
                            <img
                              src={imageUrl}
                              alt={
                                light.title ||
                                "إضاءة تداول"
                              }
                              className="light-image"
                              loading="lazy"
                            />

                            <span
                              className="light-image-open-hint"
                              aria-hidden="true"
                            >
                              ↗ فتح الصورة
                            </span>
                          </a>
                        ) : (
                          <div className="light-image-missing">
                            تعذر عرض صورة
                            الإضاءة.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
