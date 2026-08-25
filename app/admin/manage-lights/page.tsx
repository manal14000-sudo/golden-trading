
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { TradingLightImageUpload } from "@/components/trading-light-image-upload";
import {
  createTradingLight,
  updateTradingLight,
  updateTradingLightStatus,
  deleteTradingLight,
} from "./actions";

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

function statusLabel(
  status: TradingLight["status"]
) {
  switch (status) {
    case "published":
      return "منشورة";
    case "archived":
      return "مؤرشفة";
    default:
      return "مسودة";
  }
}

function typeLabel(
  type: TradingLight["light_type"]
) {
  return type === "image"
    ? "🖼️ صورة"
    : "📝 نص";
}

function formatDate(
  value: string | null
) {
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

export default async function ManageLightsPage() {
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
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile
  ) {
    throw new Error(
      "تعذر قراءة بيانات الإدارة."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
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
        .map(
          (light) =>
            light.image_path
        )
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
    } = await supabase.storage
      .from("trading-lights")
      .createSignedUrls(
        imagePaths,
        60 * 60
      );

    signedData?.forEach(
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

  const total = lights.length;

  const published =
    lights.filter(
      (light) =>
        light.status ===
        "published"
    ).length;

  const drafts =
    lights.filter(
      (light) =>
        light.status === "draft"
    ).length;

  const archived =
    lights.filter(
      (light) =>
        light.status ===
        "archived"
    ).length;

  const inputStyle = {
    width: "100%",
    boxSizing:
      "border-box" as const,
    padding: "11px 12px",
    borderRadius: "10px",
    border:
      "1px solid #4a3b20",
    background: "#0d0f13",
    color: "#ffffff",
    outline: "none",
  };

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="lights-page">
        <style>{`
          .lights-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .lights-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .lights-hero p {
            margin: 8px 0 18px;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .lights-kpis {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
            margin-bottom: 18px;
          }

          .light-kpi {
            padding: 16px;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .18
              );
            background:
              rgba(
                255,
                255,
                255,
                .02
              );
          }

          .light-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 7px;
          }

          .light-kpi strong {
            font-size: 27px;
          }

          .light-kpi.total strong {
            color: #f4d35e;
          }

          .light-kpi.published strong {
            color: #69e58c;
          }

          .light-kpi.draft strong {
            color: #78b7ff;
          }

          .light-kpi.archived strong {
            color: #aeb1b8;
          }

          .lights-card {
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              rgba(
                255,
                255,
                255,
                .018
              );
            border-radius: 16px;
            padding: 18px;
            margin-bottom: 18px;
          }

          .lights-card-title {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .light-form-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 12px;
          }

          .light-form-grid label,
          .light-edit-grid label {
            color: #d8d9dd;
            font-size: 13px;
            font-weight: 800;
          }

          .light-form-grid label span,
          .light-edit-grid label span {
            display: block;
            margin-bottom: 6px;
          }

          .light-wide {
            grid-column: span 2;
          }

          .light-full {
            grid-column: 1 / -1;
          }

          .light-textarea {
            min-height: 130px;
            resize: vertical;
          }

          .light-hint {
            margin-top: 6px;
            color: #91969f;
            font-size: 11px;
            line-height: 1.7;
          }

          .light-submit-row,
          .light-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
            margin-top: 14px;
          }

          .light-primary {
            min-height: 44px;
            padding: 10px 18px;
            border-radius: 10px;
            border:
              1px solid #f4d35e;
            background:
              linear-gradient(
                135deg,
                #c99508,
                #f4d35e
              );
            color: #18130a;
            font-weight: 900;
            cursor: pointer;
            transition:
              transform .13s ease,
              filter .18s ease,
              box-shadow .18s ease;
          }

          .light-primary:hover {
            filter: brightness(1.08);
            transform: translateY(-1px);
            box-shadow:
              0 8px 20px
              rgba(
                216,
                170,
                25,
                .18
              );
          }

          .light-primary:active {
            transform: scale(.97);
          }

          .lights-list {
            display: grid;
            gap: 14px;
          }

          .light-item {
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .07
              );
            background:
              rgba(
                255,
                255,
                255,
                .015
              );
            border-radius: 15px;
            overflow: hidden;
          }

          .light-item-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            padding: 14px 16px;
            border-bottom:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
            background:
              rgba(
                255,
                255,
                255,
                .018
              );
          }

          .light-item-title {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
          }

          .light-item-title strong {
            color: #fff;
            font-size: 18px;
          }

          .light-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
          }

          .light-badge.type {
            color: #f4d35e;
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .25
              );
            background:
              rgba(
                244,
                211,
                94,
                .06
              );
          }

          .light-badge.published {
            color: #69e58c;
            border:
              1px solid
              rgba(
                105,
                229,
                140,
                .28
              );
            background:
              rgba(
                105,
                229,
                140,
                .07
              );
          }

          .light-badge.draft {
            color: #78b7ff;
            border:
              1px solid
              rgba(
                120,
                183,
                255,
                .28
              );
            background:
              rgba(
                120,
                183,
                255,
                .07
              );
          }

          .light-badge.archived {
            color: #aeb1b8;
            border:
              1px solid
              rgba(
                174,
                177,
                184,
                .22
              );
            background:
              rgba(
                174,
                177,
                184,
                .05
              );
          }

          .light-item-body {
            display: grid;
            grid-template-columns:
              minmax(0, 1fr)
              minmax(260px, 380px);
            gap: 16px;
            padding: 16px;
          }

          .light-text-content {
            padding: 14px;
            border-radius: 12px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .12
              );
            background:
              rgba(
                216,
                170,
                25,
                .025
              );
            color: #e7e8eb;
            line-height: 2;
            white-space: pre-wrap;
          }

          .light-image-wrap {
            min-height: 220px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            overflow: hidden;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .15
              );
            background: #080a0e;
          }

          .light-image-wrap img {
            width: 100%;
            height: auto;
            max-height: 440px;
            object-fit: contain;
            display: block;
            background: #080a0e;
          }

          .light-no-image {
            padding: 25px;
            color: #7b8088;
            text-align: center;
            font-size: 12px;
          }

          .light-meta {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            color: #8f939c;
            font-size: 11px;
            margin: 12px 0;
          }

          .light-edit-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 10px;
            margin-top: 14px;
          }

          .light-edit-details {
            margin-top: 14px;
            border-radius: 12px;
          }

          .light-edit-details summary {
            list-style: none;
            min-height: 42px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
            padding: 8px 12px;
            border-radius: 10px;
            border: 1px solid rgba(120,183,255,.34);
            background: rgba(120,183,255,.07);
            color: #a9d0ff;
            font-size: 13px;
            font-weight: 900;
            cursor: pointer;
            user-select: none;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease;
          }

          .light-edit-details summary::-webkit-details-marker {
            display: none;
          }

          .light-edit-details summary:hover {
            transform: translateY(-1px);
            background: rgba(120,183,255,.12);
            border-color: rgba(120,183,255,.56);
          }

          .light-edit-panel {
            margin-top: 10px;
            padding: 14px;
            border-radius: 12px;
            border: 1px solid rgba(255,255,255,.07);
            background: rgba(0,0,0,.13);
          }

          .light-edit-image-box {
            grid-column: 1 / -1;
            padding: 12px;
            border-radius: 12px;
            border: 1px solid rgba(216,170,25,.14);
            background: rgba(216,170,25,.025);
          }

          .light-edit-image-note {
            margin-top: 7px;
            color: #969ba4;
            font-size: 11px;
            line-height: 1.75;
          }

          .empty-lights {
            padding: 34px;
            text-align: center;
            color: #aeb1b8;
          }

          @media (
            max-width: 1100px
          ) {
            .lights-kpis {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .light-form-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .light-item-body {
              grid-template-columns: 1fr;
            }
          }

          @media (
            max-width: 760px
          ) {
            .lights-page {
              padding: 14px;
            }

            .light-form-grid,
            .light-edit-grid {
              grid-template-columns: 1fr;
            }

            .light-wide,
            .light-full {
              grid-column: auto;
            }

            .light-actions {
              align-items: stretch;
              flex-direction: column;
            }

            .light-actions form,
            .light-actions button {
              width: 100%;
            }
          }

          @media (
            max-width: 460px
          ) {
            .lights-kpis {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="lights-hero">
          <h2>
            ✨ إدارة إضاءات التداول
          </h2>

          <p>
            أنشئي إضاءة نصية أو إضاءة بصورة،
            ثم احفظيها كمسودة أو انشريها للمتدربات.
          </p>
        </div>

        <div className="lights-kpis">
          <div className="light-kpi total">
            <span>إجمالي الإضاءات</span>
            <strong>{total}</strong>
          </div>

          <div className="light-kpi published">
            <span>المنشورة</span>
            <strong>{published}</strong>
          </div>

          <div className="light-kpi draft">
            <span>المسودات</span>
            <strong>{drafts}</strong>
          </div>

          <div className="light-kpi archived">
            <span>المؤرشفة</span>
            <strong>{archived}</strong>
          </div>
        </div>

        <div className="lights-card">
          <h3 className="lights-card-title">
            ➕ إضاءة جديدة
          </h3>

          <form action={createTradingLight}>
            <div className="light-form-grid">
              <label>
                <span>
                  نوع الإضاءة *
                </span>
                <select
                  name="light_type"
                  defaultValue="text"
                  style={inputStyle}
                >
                  <option value="text">
                    📝 إضاءة نصية
                  </option>
                  <option value="image">
                    🖼️ إضاءة بصورة
                  </option>
                </select>
                <div className="light-hint">
                  اختاري نص إذا كانت الإضاءة عبارة مكتوبة،
                  أو صورة إذا كانت الإضاءة تصميمًا جاهزًا.
                </div>
              </label>

              <label className="light-wide">
                <span>
                  عنوان الإضاءة
                </span>
                <input
                  name="title"
                  placeholder="مثال: لا تطارد السعر"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  الحالة
                </span>
                <select
                  name="status"
                  defaultValue="draft"
                  style={inputStyle}
                >
                  <option value="draft">
                    مسودة
                  </option>
                  <option value="published">
                    نشر مباشرة
                  </option>
                  <option value="archived">
                    مؤرشفة
                  </option>
                </select>
              </label>

              <label className="light-wide">
                <span>
                  نص الإضاءة
                </span>
                <textarea
                  name="body"
                  placeholder="اكتبي هنا نص الإضاءة إذا اخترتِ إضاءة نصية..."
                  className="light-textarea"
                  style={inputStyle}
                />
                <div className="light-hint">
                  عند اختيار «إضاءة نصية» يجب كتابة النص.
                </div>
              </label>

              <div className="light-full">
                <TradingLightImageUpload
                  userId={user.id}
                  name="image_path"
                  label="🖼️ صورة الإضاءة"
                />
                <div className="light-hint">
                  عند اختيار «إضاءة بصورة» ارفعي الصورة هنا.
                </div>
              </div>
            </div>

            <div className="light-submit-row">
              <button
                type="submit"
                className="light-primary"
              >
                💾 حفظ الإضاءة
              </button>
            </div>
          </form>
        </div>

        <div className="lights-card">
          <h3 className="lights-card-title">
            📚 الإضاءات المحفوظة
          </h3>

          {lights.length === 0 ? (
            <div className="empty-lights">
              لا توجد إضاءات محفوظة حتى الآن.
            </div>
          ) : (
            <div className="lights-list">
              {lights.map((light) => {
                const imageUrl =
                  light.image_path
                    ? signedUrlMap.get(
                        light.image_path
                      )
                    : undefined;

                return (
                  <article
                    key={light.id}
                    className="light-item"
                  >
                    <div className="light-item-header">
                      <div className="light-item-title">
                        <strong>
                          {light.title ||
                            "إضاءة بدون عنوان"}
                        </strong>

                        <span className="light-badge type">
                          {typeLabel(
                            light.light_type
                          )}
                        </span>

                        <span
                          className={`light-badge ${light.status}`}
                        >
                          {statusLabel(
                            light.status
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="light-item-body">
                      <div>
                        {light.light_type ===
                        "text" ? (
                          <div className="light-text-content">
                            {light.body ||
                              "لا يوجد نص."}
                          </div>
                        ) : (
                          <div className="light-text-content">
                            إضاءة مصورة
                          </div>
                        )}

                        <div className="light-meta">
                          <span>
                            أُنشئت:
                            {" "}
                            {formatDate(
                              light.created_at
                            )}
                          </span>

                          {light.published_at ? (
                            <span>
                              نُشرت:
                              {" "}
                              {formatDate(
                                light.published_at
                              )}
                            </span>
                          ) : null}
                        </div>

                        <details className="light-edit-details">
                          <summary>
                            ✏️ تعديل الإضاءة
                          </summary>

                          <div className="light-edit-panel">
                            <form
                              action={updateTradingLight}
                              className="light-edit-grid"
                            >
                              <input
                                type="hidden"
                                name="light_id"
                                value={light.id}
                              />

                              <label>
                                <span>
                                  النوع
                                </span>
                                <select
                                  name="light_type"
                                  defaultValue={
                                    light.light_type
                                  }
                                  style={inputStyle}
                                >
                                  <option value="text">
                                    📝 نص
                                  </option>
                                  <option value="image">
                                    🖼️ صورة
                                  </option>
                                </select>
                              </label>

                              <label>
                                <span>
                                  العنوان
                                </span>
                                <input
                                  name="title"
                                  defaultValue={
                                    light.title ||
                                    ""
                                  }
                                  style={inputStyle}
                                />
                              </label>

                              <label className="light-full">
                                <span>
                                  النص
                                </span>
                                <textarea
                                  name="body"
                                  defaultValue={
                                    light.body ||
                                    ""
                                  }
                                  className="light-textarea"
                                  style={inputStyle}
                                />
                              </label>

                              <div className="light-edit-image-box">
                                <TradingLightImageUpload
                                  userId={user.id}
                                  name="image_path"
                                  label={
                                    light.image_path
                                      ? "🖼️ الصورة الحالية — حذف أو استبدال"
                                      : "🖼️ إضافة صورة للإضاءة"
                                  }
                                  initialPath={
                                    light.image_path
                                  }
                                />

                                <div className="light-edit-image-note">
                                  إذا كانت هناك صورة محفوظة سيظهر زر ✕ لحذفها،
                                  ويمكنك اختيار صورة جديدة لاستبدالها. إذا حذفتِ
                                  الصورة وتركتِ النوع «صورة» فيجب رفع صورة أخرى
                                  قبل حفظ التعديل.
                                </div>
                              </div>

                              <div className="light-full light-actions">
                                <AdminActionButton
                                  variant="success"
                                  pendingText="جاري حفظ التعديل..."
                                >
                                  💾 حفظ التعديل
                                </AdminActionButton>
                              </div>
                            </form>
                          </div>
                        </details>

                        <div className="light-actions">
                          {light.status !==
                          "published" ? (
                            <form action={updateTradingLightStatus}>
                              <input
                                type="hidden"
                                name="light_id"
                                value={light.id}
                              />

                              <input
                                type="hidden"
                                name="status"
                                value="published"
                              />

                              <AdminActionButton
                                variant="success"
                                pendingText="جاري النشر..."
                              >
                                ✅ نشر الإضاءة
                              </AdminActionButton>
                            </form>
                          ) : (
                            <form action={updateTradingLightStatus}>
                              <input
                                type="hidden"
                                name="light_id"
                                value={light.id}
                              />

                              <input
                                type="hidden"
                                name="status"
                                value="draft"
                              />

                              <AdminActionButton
                                variant="warning"
                                pendingText="جاري إرجاعها لمسودة..."
                              >
                                ↩️ إرجاع لمسودة
                              </AdminActionButton>
                            </form>
                          )}

                          {light.status !==
                          "archived" ? (
                            <form action={updateTradingLightStatus}>
                              <input
                                type="hidden"
                                name="light_id"
                                value={light.id}
                              />

                              <input
                                type="hidden"
                                name="status"
                                value="archived"
                              />

                              <AdminActionButton
                                variant="warning"
                                pendingText="جاري الأرشفة..."
                              >
                                🗂️ أرشفة
                              </AdminActionButton>
                            </form>
                          ) : null}

                          <form action={deleteTradingLight}>
                            <input
                              type="hidden"
                              name="light_id"
                              value={light.id}
                            />

                            <AdminActionButton
                              variant="danger"
                              pendingText="جاري الحذف..."
                            >
                              🗑️ حذف الإضاءة
                            </AdminActionButton>
                          </form>
                        </div>
                      </div>

                      {light.light_type ===
                      "image" ? (
                        <div className="light-image-wrap">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={
                                light.title ||
                                "إضاءة تداول"
                              }
                              loading="lazy"
                            />
                          ) : (
                            <div className="light-no-image">
                              لا توجد صورة متاحة.
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="light-image-wrap">
                          <div className="light-no-image">
                            هذه إضاءة نصية.
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
