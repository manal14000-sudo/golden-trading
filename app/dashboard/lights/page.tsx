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
            font-size: 12px;
            font-weight: 800;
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
            cursor: zoom-in;
            text-decoration: none;
          }

          .light-image-zoom-hint {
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

          .lightbox {
            position: fixed;
            inset: 0;
            z-index: 9999;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 28px;
            box-sizing: border-box;
            background: rgba(0,0,0,.90);
            backdrop-filter: blur(8px);
          }

          .lightbox:target {
            display: flex;
          }

          .lightbox-backdrop {
            position: absolute;
            inset: 0;
            cursor: zoom-out;
          }

          .lightbox-content {
            position: relative;
            z-index: 2;
            max-width: min(1200px,94vw);
            max-height: 90vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 10px;
          }

          .lightbox-image {
            display: block;
            max-width: 100%;
            max-height: 82vh;
            width: auto;
            height: auto;
            object-fit: contain;
            border-radius: 14px;
            border: 1px solid rgba(244,211,94,.28);
            background: #07090c;
            box-shadow: 0 24px 70px rgba(0,0,0,.48);
          }

          .lightbox-caption {
            color: #f0f1f4;
            font-size: 14px;
            font-weight: 900;
            text-align: center;
            line-height: 1.7;
          }

          .lightbox-close {
            position: fixed;
            top: 18px;
            left: 18px;
            z-index: 3;
            width: 44px;
            height: 44px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            border: 1px solid rgba(255,255,255,.22);
            background: rgba(15,17,21,.84);
            color: #fff;
            font-size: 20px;
            font-weight: 1000;
            text-decoration: none;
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

            .lightbox {
              padding: 16px 10px;
            }

            .lightbox-image {
              max-height: 78vh;
              border-radius: 10px;
            }

            .lightbox-close {
              top: 10px;
              left: 10px;
              width: 40px;
              height: 40px;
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
                  className="light-card"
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
                          <>
                            <a
                              href={`#lightbox-${light.id}`}
                              className="light-image-link"
                              title="اضغط لتكبير الصورة"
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
                                className="light-image-zoom-hint"
                                aria-hidden="true"
                              >
                                🔍 تكبير
                              </span>
                            </a>

                            <div
                              id={`lightbox-${light.id}`}
                              className="lightbox"
                              role="dialog"
                              aria-modal="true"
                              aria-label={
                                light.title ||
                                "عرض صورة إضاءة التداول"
                              }
                            >
                              <a
                                href="#"
                                className="lightbox-backdrop"
                                aria-label="إغلاق الصورة"
                              />

                              <a
                                href="#"
                                className="lightbox-close"
                                aria-label="إغلاق الصورة"
                                title="إغلاق"
                              >
                                ✕
                              </a>

                              <div className="lightbox-content">
                                <img
                                  src={imageUrl}
                                  alt={
                                    light.title ||
                                    "إضاءة تداول"
                                  }
                                  className="lightbox-image"
                                />

                                <div className="lightbox-caption">
                                  {light.title ||
                                    "إضاءة تداول"}
                                </div>
                              </div>
                            </div>
                          </>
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
