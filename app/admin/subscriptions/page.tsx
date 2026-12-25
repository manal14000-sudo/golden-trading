import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";
import {
  SUBSCRIPTION_SETTING_KEYS,
  isPlanKey,
  mergePlans,
  planLabel,
  riyalText,
} from "@/lib/membership/plans";
import { activateMembership, rejectMembershipRequest, savePaymentQr, saveSubscriptionSettings } from "./actions";
import { PaymentQrUpload } from "@/components/payment-qr-upload";

// إدارة الاشتراكات: طلبات العضوية، والتفعيل بعد السداد، وإعدادات الدفع والصلاحيات

type Member = {
  id: string;
  full_name: string | null;
  phone: string | null;
  contact_phone: string | null;
  membership_type: string | null;
  subscription_end_date: string | null;
  requested_membership: string | null;
  membership_requested_at: string | null;
};

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function AdminSubscriptionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
  if (!me || me.role !== "admin") redirect("/dashboard");

  const [{ data: requestRows }, { data: allRows }, { data: planRows }, { data: settingRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, phone, contact_phone, membership_type, subscription_end_date, requested_membership, membership_requested_at"
      )
      .eq("role", "trainee")
      .not("requested_membership", "is", null)
      .order("membership_requested_at", { ascending: true }),
    supabase.from("profiles").select("membership_type, subscription_end_date").eq("role", "trainee"),
    supabase.from("membership_plans").select("plan_key, price, duration_days, is_active"),
    supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", Object.values(SUBSCRIPTION_SETTING_KEYS)),
  ]);

  const requests = (requestRows || []) as Member[];
  const plans = mergePlans(planRows);
  const settings = new Map((settingRows || []).map((row) => [row.setting_key, row.setting_value]));
  const whatsapp = String(settings.get(SUBSCRIPTION_SETTING_KEYS.whatsapp) || "");
  const bank = String(settings.get(SUBSCRIPTION_SETTING_KEYS.bank) || "");
  const paymentQr = String(settings.get(SUBSCRIPTION_SETTING_KEYS.paymentQr) || "");
  const enforced = String(settings.get(SUBSCRIPTION_SETTING_KEYS.enforce) || "") === "true";

  const counts = new Map<string, number>();
  for (const row of allRows || []) {
    const key = row.membership_type || "none";
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return (
    <AppShell name={me.full_name || "المدربة"} role="admin">
      <style>{`
        .subs-page { display: grid; gap: 20px; }
        .subs-page h1 { margin: 0 0 4px; font-size: 26px; }
        .subs-muted { opacity: .72; line-height: 1.8; margin: 0; }
        .subs-counts { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
        .subs-counts > div { padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(216,170,25,.25); background: rgba(216,170,25,.05); }
        .subs-counts span { display: block; font-size: 13px; opacity: .75; }
        .subs-counts strong { font-size: 22px; }
        .subs-card { padding: 16px; border-radius: 16px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.02); }
        .subs-card h2 { margin: 0 0 12px; font-size: 19px; }
        .subs-table { width: 100%; border-collapse: collapse; }
        .subs-table th, .subs-table td { padding: 10px 8px; border-bottom: 1px solid rgba(255,255,255,.07); text-align: right; font-size: 14px; vertical-align: middle; }
        .subs-table th { color: #f4d35e; font-weight: 900; }
        .subs-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .subs-btn { border: 0; border-radius: 10px; padding: 8px 12px; font-weight: 900; cursor: pointer; font-family: inherit; }
        .subs-btn.ok { background: linear-gradient(135deg, #43c27c, #24935a); color: #fff; }
        .subs-btn.no { background: transparent; border: 1px solid rgba(227,93,93,.6); color: #ff8f8f; }
        .subs-empty { padding: 14px; text-align: center; opacity: .7; }
        .subs-form { display: grid; gap: 12px; }
        .payment-qr-box { display: grid; gap: 10px; margin-top: 16px; padding: 14px; border-radius: 14px; border: 1px dashed rgba(216,170,25,.45); }
        .payment-qr-title { font-weight: 800; }
        .payment-qr-preview { width: 180px; max-width: 100%; border-radius: 12px; background: #fff; padding: 8px; }
        .payment-qr-empty, .payment-qr-message { font-size: 13px; opacity: .8; }
        .payment-qr-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .payment-qr-button { padding: 10px 16px; border-radius: 999px; border: 1px solid #f4d35e; background: #d8aa19; color: #111; font-weight: 900; font-family: inherit; cursor: pointer; }
        .payment-qr-remove { padding: 10px 14px; border-radius: 999px; border: 1px solid rgba(227,93,93,.6); background: transparent; color: #ff8f8f; font-weight: 800; font-family: inherit; cursor: pointer; }
        .subs-form label { display: grid; gap: 6px; font-weight: 800; }
        .subs-form input[type=text], .subs-form textarea {
          width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; font-family: inherit; font-size: 14px;
          border: 1px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25); color: inherit;
        }
        .subs-form textarea { min-height: 110px; resize: vertical; }
        .subs-check { display: flex !important; grid-template-columns: none; align-items: flex-start; gap: 10px; padding: 12px; border-radius: 12px; border: 1px solid rgba(227,93,93,.4); background: rgba(227,93,93,.06); }
        .subs-check small { display: block; font-weight: 600; opacity: .8; line-height: 1.7; }
        .subs-status { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 900; }
        .subs-status.on { background: rgba(85,205,140,.15); color: #7fe3a8; }
        .subs-status.off { background: rgba(255,255,255,.08); }
        @media (max-width: 820px) {
          .subs-counts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .subs-table thead { display: none; }
          .subs-table tr { display: grid; gap: 4px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,.08); }
          .subs-table td { border: 0; padding: 2px 0; }
        }
      `}</style>

      <section className="subs-page">
        <div>
          <h1>💳 إدارة الاشتراكات</h1>
          <p className="subs-muted">
            طلبات العضوية من «عضويتي والاشتراك». بعد استلام التحويل والإيصال على واتساب، يُضغط «تفعيل» فتبدأ العضوية من
            اليوم لمدة 30 يومًا.
          </p>
        </div>

        <div className="subs-counts">
          <div>
            <span>طلبات بانتظار التفعيل</span>
            <strong>{requests.length}</strong>
          </div>
          <div>
            <span>🥈 الفضية</span>
            <strong>{counts.get("silver") || 0}</strong>
          </div>
          <div>
            <span>👑 الذهبية</span>
            <strong>{counts.get("gold") || 0}</strong>
          </div>
          <div>
            <span>💎 الماسية</span>
            <strong>{counts.get("diamond") || 0}</strong>
          </div>
          <div>
            <span>بدون عضوية محددة</span>
            <strong>{counts.get("none") || 0}</strong>
          </div>
        </div>

        <div className="subs-card">
          <h2>📥 طلبات العضوية</h2>
          {requests.length === 0 ? (
            <div className="subs-empty">لا توجد طلبات حاليًا.</div>
          ) : (
            <table className="subs-table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الجوال</th>
                  <th>العضوية الحالية</th>
                  <th>العضوية المطلوبة</th>
                  <th>المبلغ</th>
                  <th>وقت الطلب</th>
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((member) => {
                  const plan = plans.find((item) => item.key === member.requested_membership);
                  return (
                    <tr key={member.id}>
                      <td>{member.full_name || "—"}</td>
                      <td>
                        <bdi dir="ltr">{member.phone || member.contact_phone || "—"}</bdi>
                      </td>
                      <td>
                        {planLabel(member.membership_type)}
                        {member.subscription_end_date ? (
                          <div className="subs-muted" style={{ fontSize: 12 }}>
                            تنتهي {formatDate(member.subscription_end_date)}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <b>{planLabel(member.requested_membership)}</b>
                      </td>
                      <td>{plan ? riyalText(plan.offerPrice) : "—"}</td>
                      <td>{formatDateTime(member.membership_requested_at)}</td>
                      <td>
                        <div className="subs-actions">
                          {isPlanKey(member.requested_membership) ? (
                            <form action={activateMembership}>
                              <input type="hidden" name="member_id" value={member.id} />
                              <input type="hidden" name="plan" value={member.requested_membership} />
                              <button type="submit" className="subs-btn ok">
                                ✅ تفعيل
                              </button>
                            </form>
                          ) : null}
                          <form action={rejectMembershipRequest}>
                            <input type="hidden" name="member_id" value={member.id} />
                            <button type="submit" className="subs-btn no">
                              ✕ رفض
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="subs-card">
          <h2>⚙️ إعدادات الدفع والصلاحيات</h2>
          <form action={saveSubscriptionSettings} className="subs-form">
            <label>
              رقم واتساب الإدارة (مع مفتاح الدولة)
              <input type="text" name="whatsapp" defaultValue={whatsapp} placeholder="مثال: 9665xxxxxxxx" dir="ltr" />
            </label>

            <label>
              بيانات السداد: التحويل البنكي (تظهر للمتدربة في «عضويتي والاشتراك»)
              <textarea
                name="bank"
                defaultValue={bank}
                placeholder={"اسم البنك:\nاسم صاحب الحساب:\nرقم الحساب:\nرقم الآيبان:"}
              />
            </label>

            <label className="subs-check">
              <input type="checkbox" name="enforce" defaultChecked={enforced} />
              <span>
                تطبيق صلاحيات العضويات{" "}
                <span className={`subs-status ${enforced ? "on" : "off"}`}>{enforced ? "مفعّل" : "متوقف"}</span>
                <small>
                  عند التفعيل: الفضية تفتح الأسهم فقط، والذهبية تفتح الأوبشن فقط، والماسية تفتح الكل. المتدربون والمتدربات بدون
                  عضوية محددة يبقون على كل الأقسام. يُرجى مراجعة عضويات المتدربين والمتدربات الحالية قبل التفعيل.
                </small>
              </span>
            </label>

            <SettingsActionButton pendingText="جاري الحفظ..." style={{ width: "fit-content" }}>
              💾 حفظ الإعدادات
            </SettingsActionButton>
          </form>

          <PaymentQrUpload initialUrl={paymentQr} saveAction={savePaymentQr} />
        </div>
      </section>
    </AppShell>
  );
}
