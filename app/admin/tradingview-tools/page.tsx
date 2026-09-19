import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { TradingViewCopyButton } from "@/components/tradingview-copy-button";

type TradingViewTemplate = {
  key: string;
  icon: string;
  title: string;
  description: string;
  alertType: string;
  message: string;
};

const templates: TradingViewTemplate[] = [
  {
    key: "entry",
    icon: "🟢",
    title: "دخول",
    description:
      "تنبيه عند الوصول إلى منطقة الدخول.",
    alertType: "entry",
    message:
      "تم الوصول إلى منطقة الدخول",
  },
  // =========================
  // 🎯 أهداف الشارت الجديدة
  // =========================
  {
    key: "chart_target1",
    icon: "🎯",
    title: "هدف الشارت الأول",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت الأول.",
    alertType: "chart_target1",
    message:
      "🎯 تحقق هدف الشارت الأول",
  },
  {
    key: "chart_target2",
    icon: "🎯",
    title: "هدف الشارت الثاني",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت الثاني.",
    alertType: "chart_target2",
    message:
      "🎯 تحقق هدف الشارت الثاني",
  },
  {
    key: "chart_target3",
    icon: "🎯 🏆",
    title: "هدف الشارت الثالث",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت الثالث.",
    alertType: "chart_target3",
    message:
      "🎯 🏆 تحقق هدف الشارت الثالث",
  },
  {
    key: "chart_target4",
    icon: "🎯 🚀",
    title: "هدف الشارت الرابع",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت الرابع.",
    alertType: "chart_target4",
    message:
      "🎯 🚀 تحقق هدف الشارت الرابع",
  },
  {
    key: "chart_target5",
    icon: "🎯 ✈️",
    title: "هدف الشارت الخامس",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت الخامس.",
    alertType: "chart_target5",
    message:
      "🎯 ✈️ تحقق هدف الشارت الخامس",
  },
  {
    key: "chart_target6",
    icon: "🎯 🔥",
    title: "هدف الشارت السادس",
    description:
      "تنبيه تلقائي عند تحقق هدف الشارت السادس.",
    alertType: "chart_target6",
    message:
      "🎯 🔥 تحقق هدف الشارت السادس",
  },

  // =========================
  // 💰 أهداف العقد الجديدة
  // =========================
  {
    key: "contract_target1",
    icon: "💰",
    title: "هدف العقد الأول",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد الأول.",
    alertType: "contract_target1",
    message:
      "💰 تحقق هدف العقد الأول",
  },
  {
    key: "contract_target2",
    icon: "💰",
    title: "هدف العقد الثاني",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد الثاني.",
    alertType: "contract_target2",
    message:
      "💰 تحقق هدف العقد الثاني",
  },
  {
    key: "contract_target3",
    icon: "💰 🏆",
    title: "هدف العقد الثالث",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد الثالث.",
    alertType: "contract_target3",
    message:
      "💰 🏆 تحقق هدف العقد الثالث",
  },
  {
    key: "contract_target4",
    icon: "💰 🚀",
    title: "هدف العقد الرابع",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد الرابع.",
    alertType: "contract_target4",
    message:
      "💰 🚀 تحقق هدف العقد الرابع",
  },
  {
    key: "contract_target5",
    icon: "💰 ✈️",
    title: "هدف العقد الخامس",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد الخامس.",
    alertType: "contract_target5",
    message:
      "💰 ✈️ تحقق هدف العقد الخامس",
  },
  {
    key: "contract_target6",
    icon: "💰 🔥",
    title: "هدف العقد السادس",
    description:
      "تنبيه تلقائي عند تحقق هدف العقد السادس.",
    alertType: "contract_target6",
    message:
      "💰 🔥 تحقق هدف العقد السادس",
  },

  {
    key: "stop_loss",
    icon: "🛑",
    title: "وقف الخسارة",
    description:
      "تنبيه عند الوصول إلى مستوى وقف الخسارة.",
    alertType: "stop_loss",
    message:
      "تم الوصول إلى وقف الخسارة",
  },
  {
    key: "support_zone",
    icon: "🟢",
    title: "منطقة دعم",
    description:
      "تنبيه عند ملامسة منطقة دعم.",
    alertType: "support_zone",
    message:
      "الشركة عند منطقة دعم",
  },
  {
    key: "resistance_zone",
    icon: "🔴",
    title: "منطقة مقاومة",
    description:
      "تنبيه عند ملامسة منطقة مقاومة.",
    alertType: "resistance_zone",
    message:
      "الشركة عند منطقة مقاومة",
  },
  {
    key: "watch",
    icon: "👀",
    title: "مراقبة",
    description:
      "تنبيه لمتابعة الشركة عند مستوى مهم.",
    alertType: "watch",
    message:
      "الشركة عند منطقة تستحق المراقبة",
  },
  {
    key: "exit",
    icon: "🚪",
    title: "خروج",
    description:
      "تنبيه عند الوصول إلى منطقة الخروج.",
    alertType: "exit",
    message:
      "تم الوصول إلى منطقة الخروج",
  },
  {
    key: "average_adjustment",
    icon: "⚖️",
    title: "تعديل المتوسط",
    description:
      "تنبيه عند منطقة مناسبة لمراجعة تعديل المتوسط.",
    alertType: "average_adjustment",
    message:
      "منطقة محتملة لتعديل المتوسط",
  },
  {
    key: "positive_return",
    icon: "🟢",
    title: "العودة للإيجابية",
    description:
      "تنبيه عند تجاوز مستوى مهم قد يمثل أول إشارة لعودة الشركة للإيجابية.",
    alertType: "positive_return",
    message:
      "🟢 بدأت الشركة تعود للإيجابية بعد تجاوز مستوى مهم، ونراقب ثبات السعر فوق المستوى للتأكيد.",
  },
  {
    key: "negative_start",
    icon: "🔴",
    title: "بداية السلبية",
    description:
      "تنبيه عند كسر مستوى مهم قد يمثل أول إشارة لدخول الشركة في السلبية.",
    alertType: "negative_start",
    message:
      "🔴 بدأت الشركة تدخل في السلبية بعد كسر مستوى مهم، ونراقب استمرار التداول أسفل المستوى للتأكيد.",
  },
];

function isTargetAlertType(alertType: string) {
  return (
    alertType.startsWith("chart_target") ||
    alertType.startsWith("contract_target")
  );
}

function buildTradingViewPayload(
  secret: string,
  alertType: string,
  message: string,
  tradeId: string,
  targetPrice: string
) {
  return JSON.stringify(
    {
      secret,
      trade_id: tradeId,
      symbol: "{{ticker}}",
      alert_type: alertType,
      price: "{{close}}",
      ...(isTargetAlertType(alertType)
        ? { target_price: targetPrice || null }
        : {}),
      message,
    },
    null,
    2
  );
}

function buildPreviewPayload(
  alertType: string,
  message: string,
  tradeId: string,
  targetPrice: string
) {
  return JSON.stringify(
    {
      secret: "••••••••••••••••",
      trade_id: tradeId || "أدخلي Trade ID",
      symbol: "{{ticker}}",
      alert_type: alertType,
      price: "{{close}}",
      ...(isTargetAlertType(alertType)
        ? {
            target_price:
              targetPrice || "أدخلي سعر الهدف",
          }
        : {}),
      message,
    },
    null,
    2
  );
}

export default async function TradingViewToolsPage({
  searchParams,
}: {
  searchParams: Promise<{
    trade_id?: string;
    target_price?: string;
  }>;
}) {
  const params = await searchParams;
  const tradeId = String(
    params?.trade_id || ""
  ).trim();

  const targetPrice = String(
    params?.target_price || ""
  ).trim();
  const supabase =
    await createClient();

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
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  const secret =
    process.env
      .TRADINGVIEW_WEBHOOK_SECRET ||
    "";

  const configuredHost =
    process.env
      .NEXT_PUBLIC_SITE_URL ||
    process.env
      .NEXT_PUBLIC_APP_URL ||
    (process.env
      .VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://golden-trading-xi.vercel.app");

  const webhookUrl =
    `${configuredHost.replace(
      /\/$/,
      ""
    )}/api/tradingview/webhook`;

  const secretReady =
    Boolean(secret);

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="tv-tools-page">
        <style>{`
          .tv-tools-page {
            padding: 24px;
            display: grid;
            gap: 18px;
            width: 100%;
            box-sizing: border-box;
          }

          .tv-tools-hero {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
          }

          .tv-tools-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(28px, 3vw, 38px);
          }

          .tv-tools-hero p {
            margin: 8px 0 0;
            color: #a9adb6;
            line-height: 1.8;
            max-width: 760px;
          }

          .tv-status {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            min-height: 36px;
            padding: 6px 11px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 900;
          }

          .tv-status.ok {
            color: #84e9a8;
            border: 1px solid rgba(80, 210, 115, .28);
            background: rgba(60, 180, 90, .08);
          }

          .tv-status.error {
            color: #ff9a9a;
            border: 1px solid rgba(255, 100, 100, .28);
            background: rgba(180, 40, 40, .10);
          }

          .tv-card {
            border: 1px solid rgba(216, 170, 25, .20);
            border-radius: 16px;
            background:
              linear-gradient(
                180deg,
                rgba(255,255,255,.025),
                rgba(255,255,255,.012)
              );
            padding: 18px;
            box-shadow:
              0 10px 26px
              rgba(0,0,0,.14);
          }

          .tv-card h2 {
            margin: 0 0 8px;
            color: #f4d35e;
            font-size: 20px;
          }

          .tv-card-subtitle {
            margin: 0 0 14px;
            color: #959aa4;
            font-size: 12px;
            line-height: 1.7;
          }

          .webhook-box {
            display: grid;
            grid-template-columns:
              minmax(0, 1fr) auto;
            gap: 10px;
            align-items: stretch;
          }

          .webhook-value {
            min-width: 0;
            display: flex;
            align-items: center;
            padding: 12px 13px;
            border-radius: 10px;
            border: 1px solid #383b42;
            background: #0b0d11;
            color: #dce1e8;
            direction: ltr;
            text-align: left;
            overflow-wrap: anywhere;
            font-family:
              ui-monospace,
              SFMono-Regular,
              Menlo,
              Monaco,
              Consolas,
              monospace;
            font-size: 12px;
          }

          .tv-copy-button {
            min-height: 44px;
            border-radius: 10px;
            border: 1px solid #80671e;
            background: #443510;
            color: #ffe16a;
            padding: 0 16px;
            font-weight: 950;
            cursor: pointer;
            white-space: nowrap;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease,
              color .18s ease;
          }

          .tv-copy-button:hover:not(:disabled) {
            background: #604b16;
            border-color: #d8aa19;
          }

          .tv-copy-button:active:not(:disabled) {
            transform: scale(.97);
          }

          .tv-copy-button.copied {
            background: #123a23;
            border-color: #378a55;
            color: #8cf0ad;
          }

          .tv-copy-button:disabled {
            opacity: .45;
            cursor: not-allowed;
          }

          .trade-id-form {
            display: grid;
            grid-template-columns:
              minmax(0, 1fr) minmax(0, 1fr) auto;
            gap: 10px;
            align-items: stretch;
          }

          .trade-id-input {
            min-width: 0;
            min-height: 44px;
            border-radius: 10px;
            border: 1px solid #383b42;
            background: #0b0d11;
            color: #ffffff;
            padding: 10px 13px;
            direction: ltr;
            text-align: left;
            font-size: 16px;
            font-weight: 900;
            outline: none;
          }

          .trade-id-input:focus {
            border-color: #d8aa19;
          }

          .trade-id-update {
            min-height: 44px;
            border-radius: 10px;
            border: 1px solid #80671e;
            background: #d8aa19;
            color: #111111;
            padding: 0 18px;
            font-weight: 950;
            cursor: pointer;
            white-space: nowrap;
          }

          .trade-id-ready {
            margin-top: 10px;
            color: #84e9a8;
            font-size: 12px;
            font-weight: 900;
          }

          .templates-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 14px;
          }

          .template-card {
            border: 1px solid #2d3138;
            border-radius: 14px;
            background: #101217;
            padding: 15px;
            display: grid;
            gap: 11px;
            min-width: 0;
          }

          .template-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
          }

          .template-title {
            display: flex;
            align-items: center;
            gap: 8px;
            color: #f4d35e;
            font-size: 17px;
            font-weight: 950;
          }

          .template-icon {
            font-size: 20px;
          }

          .template-type {
            color: #7f858f;
            font-size: 10px;
            direction: ltr;
            text-align: left;
            font-family:
              ui-monospace,
              SFMono-Regular,
              Menlo,
              Monaco,
              Consolas,
              monospace;
          }

          .template-description {
            margin: 0;
            color: #aeb2ba;
            line-height: 1.7;
            font-size: 12px;
          }

          .json-preview {
            margin: 0;
            padding: 12px;
            border-radius: 10px;
            border: 1px solid #292d33;
            background: #090b0f;
            color: #bfc5ce;
            overflow-x: auto;
            direction: ltr;
            text-align: left;
            font-size: 11px;
            line-height: 1.65;
            font-family:
              ui-monospace,
              SFMono-Regular,
              Menlo,
              Monaco,
              Consolas,
              monospace;
          }

          .template-actions {
            display: flex;
            justify-content: flex-end;
          }

          .tv-help {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 10px;
          }

          .help-step {
            border:
              1px solid
              rgba(216, 170, 25, .14);
            border-radius: 12px;
            background:
              rgba(216, 170, 25, .035);
            padding: 13px;
          }

          .help-step strong {
            display: block;
            color: #f4d35e;
            margin-bottom: 5px;
          }

          .help-step p {
            margin: 0;
            color: #9ba0aa;
            line-height: 1.7;
            font-size: 12px;
          }

          .security-note {
            border:
              1px solid
              rgba(100, 160, 255, .20);
            background:
              rgba(60, 110, 190, .055);
            color: #9ebee8;
            padding: 12px;
            border-radius: 11px;
            font-size: 11px;
            line-height: 1.8;
          }

          .warning-note {
            border:
              1px solid
              rgba(255, 100, 100, .22);
            background:
              rgba(180, 40, 40, .075);
            color: #ffabab;
            padding: 12px;
            border-radius: 11px;
            font-size: 12px;
            line-height: 1.8;
          }

          @media (max-width: 900px) {
            .tv-tools-page {
              padding: 16px;
            }

            .templates-grid {
              grid-template-columns: 1fr;
            }

            .tv-help {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 600px) {
            .tv-tools-page {
              padding: 13px;
            }

            .webhook-box,
            .trade-id-form {
              grid-template-columns: 1fr;
            }

            .tv-copy-button {
              width: 100%;
            }

            .template-head {
              align-items: flex-start;
            }
          }
        `}</style>

        <div className="tv-tools-hero">
          <div>
            <h1>
              🧩 أدوات TradingView
            </h1>

            <p>
              مولّد رسائل جاهزة لربط
              تنبيهات TradingView
              بمنصة التداول الذهبي
              وTelegram بدون كتابة
              JSON يدويًا.
            </p>
          </div>

          <div
            className={
              secretReady
                ? "tv-status ok"
                : "tv-status error"
            }
          >
            {secretReady
              ? "● الربط جاهز"
              : "● Secret غير موجود"}
          </div>
        </div>

        {!secretReady ? (
          <div className="warning-note">
            ⚠️ لم يتم العثور على
            TRADINGVIEW_WEBHOOK_SECRET
            في إعدادات الخادم. لن تعمل
            أزرار نسخ رسائل JSON حتى
            يتم ضبطه.
          </div>
        ) : null}

        <div className="tv-card">
          <h2>
            🔗 رابط Webhook
          </h2>

          <p className="tv-card-subtitle">
            ضعي هذا الرابط في خانة
            Webhook URL داخل تنبيه
            TradingView. الرابط واحد
            ويُستخدم مع جميع الشركات
            وجميع أنواع التنبيهات.
          </p>

          <div className="webhook-box">
            <div className="webhook-value">
              {webhookUrl}
            </div>

            <TradingViewCopyButton
              text={webhookUrl}
              label="📋 نسخ الرابط"
              successLabel="✅ تم النسخ"
            />
          </div>
        </div>

        <div className="tv-card">
          <h2>
            🆔 رقم الصفقة + 🎯 سعر الهدف
          </h2>

          <p className="tv-card-subtitle">
            انسخي رقم الصفقة من بطاقة المدربة،
            ثم أدخلي سعر الهدف الموجود على الخط الأفقي،
            واضغطي «تحديث الأكواد». سيتم إدخال رقم الصفقة
            وسعر الهدف تلقائيًا في رسالة JSON، مع الاحتفاظ
            بسعر العقد الفعلي وقت التنبيه عبر {"{{close}}"}.
          </p>

          <form
            method="get"
            className="trade-id-form"
          >
            <input
              name="trade_id"
              defaultValue={tradeId}
              className="trade-id-input"
              placeholder="رقم الصفقة — مثال: 43"
              inputMode="numeric"
              required
            />

            <input
              name="target_price"
              defaultValue={targetPrice}
              className="trade-id-input"
              placeholder="سعر الهدف — مثال: 3.50"
              inputMode="decimal"
            />

            <button
              type="submit"
              className="trade-id-update"
            >
              🔄 تحديث الأكواد
            </button>
          </form>

          {tradeId ? (
            <div className="trade-id-ready">
              ✅ الأكواد الحالية مرتبطة بالصفقة رقم: {tradeId}
              {targetPrice ? ` — الهدف: ${targetPrice}` : ""}
            </div>
          ) : null}
        </div>

        <div className="tv-card">
          <h2>
            🧩 رسائل JSON الجاهزة
          </h2>

          <p className="tv-card-subtitle">
            اختاري نوع التنبيه، ثم
            اضغطي نسخ الرسالة والصقيها
            مباشرة في خانة Message
            داخل TradingView. الرمز
            والسعر يتم تعبئتهما
            تلقائيًا بواسطة
            TradingView.
          </p>

          <div className="templates-grid">
            {templates.map(
              (template) => {
                const realPayload =
                  buildTradingViewPayload(
                    secret,
                    template.alertType,
                    template.message,
                    tradeId,
                    targetPrice
                  );

                const previewPayload =
                  buildPreviewPayload(
                    template.alertType,
                    template.message,
                    tradeId,
                    targetPrice
                  );

                const targetRequired =
                  isTargetAlertType(
                    template.alertType
                  );

                return (
                  <article
                    key={
                      template.key
                    }
                    className="template-card"
                  >
                    <div className="template-head">
                      <div>
                        <div className="template-title">
                          <span className="template-icon">
                            {
                              template.icon
                            }
                          </span>

                          <span>
                            {
                              template.title
                            }
                          </span>
                        </div>
                      </div>

                      <span className="template-type">
                        {
                          template.alertType
                        }
                      </span>
                    </div>

                    <p className="template-description">
                      {
                        template.description
                      }
                    </p>

                    <pre className="json-preview">
                      {previewPayload}
                    </pre>

                    <div className="template-actions">
                      <TradingViewCopyButton
                        text={
                          secretReady &&
                          tradeId &&
                          (!targetRequired ||
                            targetPrice)
                            ? realPayload
                            : ""
                        }
                        label="📋 نسخ الرسالة"
                        successLabel="✅ تم النسخ"
                        disabled={
                          !secretReady ||
                          !tradeId ||
                          (targetRequired &&
                            !targetPrice)
                        }
                      />
                    </div>
                  </article>
                );
              }
            )}
          </div>
        </div>

        <div className="tv-card">
          <h2>
            💡 طريقة الاستخدام
          </h2>

          <div className="tv-help">
            <div className="help-step">
              <strong>
                1 — أنشئي Alert
              </strong>

              <p>
                ضعي التنبيه على السعر
                أو الخط الذي تريدين
                مراقبته داخل
                TradingView.
              </p>
            </div>

            <div className="help-step">
              <strong>
                2 — الصقي الرابط
              </strong>

              <p>
                انسخي رابط Webhook من
                أعلى الصفحة والصقيه في
                Webhook URL.
              </p>
            </div>

            <div className="help-step">
              <strong>
                3 — الصقي JSON
              </strong>

              <p>
                اختاري البطاقة المناسبة
                وانسخي رسالتها إلى خانة
                Message ثم احفظي
                التنبيه.
              </p>
            </div>
          </div>
        </div>

        <div className="security-note">
          🔐 للحماية لا يتم إظهار قيمة
          Secret الحقيقية داخل معاينة
          JSON على الشاشة. زر «نسخ
          الرسالة» ينسخ الرسالة الكاملة
          بالقيمة الصحيحة تلقائيًا،
          والصفحة متاحة للإدارة فقط.
        </div>
      </section>
    </AppShell>
  );
}
