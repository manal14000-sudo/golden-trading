import { Fragment } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";
import {
  SUBSCRIPTION_SETTING_KEYS,
  isPlanKey,
  memberLabel,
  mergePlans,
  planLabel,
  riyalText,
} from "@/lib/membership/plans";
import { activateMembership, grantTrialMembership, rejectMembershipRequest, savePaymentQr, saveSubscriptionSettings } from "./actions";
import { PaymentQrUpload } from "@/components/payment-qr-upload";
import { daysLeft, isPermanent } from "@/lib/membership/billing";
import { receiptsDb, signedReceiptUrls } from "@/lib/payments/receipts";
import { whatsappLink } from "@/lib/phone";
import { DEFAULT_LOCK_FROM, LOCK_FROM_KEY, isLockActive, isPaidActive } from "@/lib/membership/lock";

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
  payment_reported_at?: string | null;
  payment_receipt_path?: string | null;
  membership_trial?: boolean | null;
};

type Payment = {
  id: number;
  full_name: string | null;
  plan: string | null;
  amount: number;
  paid_at: string;
  period_start: string | null;
  period_end: string | null;
  note: string | null;
  receipt_path?: string | null;
};

function riyadhNow() {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  return { date, time };
}

const WA_GROUP: Record<string, string> = { silver: "مجموعة الأسهم", gold: "مجموعة الأوبشن", diamond: "مجموعتا الأسهم والأوبشن" };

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

  const [{ data: requestRows }, { data: allRows }, { data: planRows }, { data: settingRows }, { data: paymentRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, phone, contact_phone, membership_type, subscription_end_date, requested_membership, membership_requested_at, payment_reported_at, payment_receipt_path"
      )
      .eq("role", "trainee")
      .not("requested_membership", "is", null)
      .order("membership_requested_at", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, phone, contact_phone, membership_type, subscription_end_date, requested_membership, membership_requested_at, membership_trial")
      .eq("role", "trainee")
      .order("full_name", { ascending: true }),
    supabase.from("membership_plans").select("plan_key, price, duration_days, is_active"),
    supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [...Object.values(SUBSCRIPTION_SETTING_KEYS), LOCK_FROM_KEY]),
    (receiptsDb() || supabase)
      .from("membership_payments")
      .select("id, full_name, plan, amount, paid_at, period_start, period_end, note, receipt_path")
      .order("paid_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(80),
  ]);

  const requests = (requestRows || []) as Member[];
  const plans = mergePlans(planRows);
  const settings = new Map((settingRows || []).map((row) => [row.setting_key, row.setting_value]));
  const whatsapp = String(settings.get(SUBSCRIPTION_SETTING_KEYS.whatsapp) || "");
  const bank = String(settings.get(SUBSCRIPTION_SETTING_KEYS.bank) || "");
  const paymentQr = String(settings.get(SUBSCRIPTION_SETTING_KEYS.paymentQr) || "");
  const enforced = String(settings.get(SUBSCRIPTION_SETTING_KEYS.enforce) || "") === "true";
  const lockFrom = String(settings.get(LOCK_FROM_KEY) || "") || DEFAULT_LOCK_FROM;
  const lockActive = isLockActive(settings.get(SUBSCRIPTION_SETTING_KEYS.enforce), settings.get(LOCK_FROM_KEY));
  const trainees = (allRows || []) as Member[];
  const payments = (paymentRows || []) as Payment[];
  const nowParts = riyadhNow();
  const monthKey = nowParts.date.slice(0, 7);
  const monthTotal = payments.filter((p) => String(p.paid_at).startsWith(monthKey)).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const reported = requests.filter((m) => m.payment_reported_at).length;
  const receiptUrls = await signedReceiptUrls([
    ...requests.map((m) => m.payment_receipt_path),
    ...payments.map((p) => p.receipt_path),
  ]);

  const counts = new Map<string, number>();
  for (const row of trainees) {
    const key = !isPaidActive(row.membership_type, row.subscription_end_date)
      ? "none"
      : isPermanent(row.subscription_end_date)
        ? "permanent"
        : row.membership_trial
          ? "trial"
          : String(row.membership_type);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const expiring = trainees
    .filter((m) => isPaidActive(m.membership_type, m.subscription_end_date) && !isPermanent(m.subscription_end_date))
    .map((m) => ({ m, left: daysLeft(m.subscription_end_date) ?? 999 }))
    .filter((x) => x.left <= 7)
    .sort((a, b) => a.left - b.left);

  // انتهت عضويتهم خلال آخر 45 يومًا: لإزالتهم من مجموعات الواتساب
  const ended = trainees
    .filter((m) => ["silver", "gold", "diamond"].includes(String(m.membership_type)) && m.subscription_end_date && !isPaidActive(m.membership_type, m.subscription_end_date))
    .filter((m) => Date.now() - new Date(String(m.subscription_end_date)).getTime() < 45 * 86400000)
    .sort((a, b) => String(b.subscription_end_date).localeCompare(String(a.subscription_end_date)));

  const activationFields = (plan: string | null) => {
    const planInfo = plans.find((item) => item.key === plan);
    return (
      <>
        <label>
          تاريخ السداد
          <input type="date" name="paid_date" defaultValue={nowParts.date} required />
        </label>
        <label>
          وقت السداد
          <input type="time" name="paid_time" defaultValue={nowParts.time} required />
        </label>
        <label>
          المبلغ (ريال)
          <input type="number" name="amount" min="0" step="1" defaultValue={planInfo ? planInfo.offerPrice : ""} />
        </label>
        <label className="wide">
          ملاحظة (اختياري)
          <input type="text" name="note" placeholder="مثال: عرض خاص" />
        </label>
      </>
    );
  };

  return (
    <AppShell name={me.full_name || "المدربة"} role="admin">
      <style>{`
        .subs-page { display: grid; gap: 20px; }
        .gt-page-content .subs-page h1 { font-size: 26px !important; line-height: 1.4 !important; }
        .gt-page-content .subs-page h2 { font-size: 18px !important; line-height: 1.5 !important; margin: 0 0 12px !important; }
        .subs-page h1 { margin: 0 0 4px; font-size: 26px; }
        .subs-muted { opacity: .72; line-height: 1.8; margin: 0; }
        .subs-counts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .subs-counts > div { padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(216,170,25,.25); background: rgba(216,170,25,.05); }
        .subs-counts span { display: block; font-size: 13px; opacity: .75; }
        .subs-counts strong { font-size: 22px; }
        .subs-card { padding: 16px; border-radius: 16px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.02); }
        .subs-card h2 { margin: 0 0 12px; font-size: 19px; }
        .subs-group-row td { background: rgba(244,211,94,.08); color: #f4d35e; font-weight: 900; font-size: 14px; padding: 8px 10px !important; }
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
        .subs-paid-flag { display: block; margin-top: 4px; color: #7fe3a8; font-weight: 900; font-size: 12.5px; }
        .subs-lock { padding: 12px 14px; border-radius: 12px; font-weight: 800; border: 1px solid rgba(216,170,25,.4); background: rgba(216,170,25,.06); }
        .subs-lock.on { border-color: rgba(227,93,93,.5); background: rgba(227,93,93,.08); }
        .subs-activate summary { list-style: none; display: inline-block; }
        .subs-activate summary::-webkit-details-marker { display: none; }
        .subs-activate[open] { flex-basis: 100%; }
        .subs-mini { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; align-items: end; margin-top: 10px; }
        .subs-mini label { display: grid; gap: 4px; font-weight: 800; font-size: 13px; }
        .subs-mini label.wide { grid-column: 1 / -1; }
        .subs-mini input, .subs-mini select {
          width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 10px; font-family: inherit; font-size: 14px;
          border: 1px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25); color: inherit;
        }
        .subs-note { font-size: 12.5px; opacity: .8; }
        .subs-btn.wa { display: inline-flex; align-items: center; text-decoration: none; background: #25d366; color: #fff; }
        .subs-wa-link { color: #5fe39a; font-weight: 900; text-decoration: none; }
        .subs-receipt { display: inline-block; margin-top: 4px; color: #f4d35e; font-weight: 900; text-decoration: none; }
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
            بعد التأكد من التحويل يُكتب تاريخ السداد ووقته والمبلغ ثم «تفعيل». الاشتراك 30 يومًا من تاريخ السداد، ومن يسدد
            من الساعة 8 مساءً فما بعد يبدأ اشتراكه من اليوم التالي. كل تفعيل يُسجَّل في سجل المدفوعات.
          </p>
        </div>

        <div className="subs-counts">
          <div>
            <span>طلبات بانتظار التفعيل</span>
            <strong>{requests.length}</strong>
            {reported ? <small className="subs-paid-flag">💰 {reported} أبلغ بالسداد</small> : null}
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
            <span>🏆 دائمة</span>
            <strong>{counts.get("permanent") || 0}</strong>
          </div>
          <div>
            <span>🎁 تجريبية</span>
            <strong>{counts.get("trial") || 0}</strong>
          </div>
          <div>
            <span>بدون عضوية سارية</span>
            <strong>{counts.get("none") || 0}</strong>
          </div>
          <div>
            <span>مدفوعات هذا الشهر</span>
            <strong>{riyalText(monthTotal)}</strong>
          </div>
        </div>

        <div className={`subs-lock ${lockActive ? "on" : ""}`}>
          {lockActive
            ? "🔒 القفل مفعّل: غير المشتركين تنفتح لهم الدورات وصفحة الاشتراك فقط."
            : `⏳ المنصة مفتوحة للجميع حاليًا، ويبدأ القفل تلقائيًا ${formatDateTime(lockFrom)}.`}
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
                  <th>السداد</th>
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {[...requests]
                  .sort((a, b) => Number(!!b.payment_reported_at) - Number(!!a.payment_reported_at))
                  .map((member, index, sorted) => {
                  const plan = plans.find((item) => item.key === member.requested_membership);
                  const groupStart = index === 0 || !!sorted[index - 1].payment_reported_at !== !!member.payment_reported_at;
                  return (
                    <Fragment key={member.id}>
                    {groupStart ? (
                      <tr className="subs-group-row">
                        <td colSpan={8}>
                          {member.payment_reported_at
                            ? `💰 سدد وبانتظار التأكيد (${requests.filter((m) => m.payment_reported_at).length})`
                            : `⏳ طلب بدون سداد (${requests.filter((m) => !m.payment_reported_at).length})`}
                        </td>
                      </tr>
                    ) : null}
                    <tr>
                      <td>{member.full_name || "—"}</td>
                      <td>
                        <bdi dir="ltr">{member.phone || member.contact_phone || "—"}</bdi>
                      </td>
                      <td>
                        {memberLabel(member.membership_type, member.subscription_end_date, member.membership_trial)}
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
                        {member.payment_reported_at ? (
                          <>
                            <span className="subs-status on">💰 أبلغ {formatDateTime(member.payment_reported_at)}</span>
                            {member.payment_receipt_path && receiptUrls.get(member.payment_receipt_path) ? (
                              <a className="subs-receipt" href={receiptUrls.get(member.payment_receipt_path)} target="_blank" rel="noopener noreferrer">
                                📎 عرض الإيصال
                              </a>
                            ) : null}
                          </>
                        ) : (
                          <span className="subs-status off">لم يُبلغ</span>
                        )}
                      </td>
                      <td>
                        <div className="subs-actions">
                          {whatsappLink(member.phone || member.contact_phone) ? (
                            <a
                              className="subs-btn wa"
                              href={whatsappLink(
                                member.phone || member.contact_phone,
                                `السلام عليكم ${member.full_name || ""}، بخصوص طلب ${planLabel(member.requested_membership)} في منصة التداول الذهبي.`
                              )!}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              💬 واتساب
                            </a>
                          ) : null}
                          {isPlanKey(member.requested_membership) ? (
                            <details className="subs-activate">
                              <summary className="subs-btn ok">✅ تفعيل</summary>
                              <form action={activateMembership} className="subs-mini">
                                <input type="hidden" name="member_id" value={member.id} />
                                <input type="hidden" name="plan" value={member.requested_membership} />
                                {activationFields(member.requested_membership)}
                                <button type="submit" className="subs-btn ok">تأكيد التفعيل</button>
                              </form>
                            </details>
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
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="subs-card">
          <h2>➕ تفعيل أو تجديد يدوي</h2>
          <p className="subs-muted">لمن سدّد بدون طلب من المنصة، أو للتجديد. التجديد قبل انتهاء نفس العضوية يبدأ بعد نهايتها.</p>
          <form action={activateMembership} className="subs-mini">
            <label className="wide">
              المتدرب
              <select name="member_id" required defaultValue="">
                <option value="" disabled>اختيار المتدرب…</option>
                {trainees.map((m) => (
                  <option key={m.id} value={m.id}>
                    {(m.full_name || "—") + (m.phone || m.contact_phone ? ` — ${m.phone || m.contact_phone}` : "")}
                    {isPaidActive(m.membership_type, m.subscription_end_date) ? ` (${memberLabel(m.membership_type, m.subscription_end_date, m.membership_trial)})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              العضوية
              <select name="plan" required defaultValue="gold">
                {plans.map((plan) => (
                  <option key={plan.key} value={plan.key}>
                    {plan.icon} {plan.name}
                  </option>
                ))}
              </select>
            </label>
            {activationFields(null)}
            <button type="submit" className="subs-btn ok">✅ تفعيل</button>
          </form>
        </div>

        <div className="subs-card">
          <h2>🎁 منح عضوية تجريبية</h2>
          <p className="subs-muted">تفتح العضوية المختارة من اليوم لعدد الأيام المحدد بدون رسوم، وتنتهي تلقائيًا. لا تُحسب ضمن المسددين.</p>
          <form action={grantTrialMembership} className="subs-mini">
            <label className="wide">
              المتدرب
              <select name="member_id" required defaultValue="">
                <option value="" disabled>اختيار المتدرب…</option>
                {trainees.map((m) => (
                  <option key={m.id} value={m.id}>
                    {(m.full_name || "—") + (m.phone || m.contact_phone ? ` — ${m.phone || m.contact_phone}` : "")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              العضوية
              <select name="plan" required defaultValue="diamond">
                {plans.map((plan) => (
                  <option key={plan.key} value={plan.key}>
                    {plan.icon} {plan.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              عدد الأيام
              <input type="number" name="days" min="1" max="90" defaultValue={3} required />
            </label>
            <button type="submit" className="subs-btn ok">🎁 منح</button>
          </form>
        </div>

        <div className="subs-card">
          <h2>⏰ تنتهي خلال 7 أيام</h2>
          {expiring.length === 0 ? (
            <div className="subs-empty">لا توجد عضويات تنتهي قريبًا.</div>
          ) : (
            <table className="subs-table">
              <thead>
                <tr><th>الاسم</th><th>الجوال</th><th>العضوية</th><th>تنتهي</th><th>المتبقي</th></tr>
              </thead>
              <tbody>
                {expiring.map(({ m, left }) => (
                  <tr key={m.id}>
                    <td>{m.full_name || "—"}</td>
                    <td>
                      {whatsappLink(m.phone || m.contact_phone) ? (
                        <a className="subs-wa-link" href={whatsappLink(m.phone || m.contact_phone)!} target="_blank" rel="noopener noreferrer">
                          💬 <bdi dir="ltr">{m.phone || m.contact_phone}</bdi>
                        </a>
                      ) : (
                        <bdi dir="ltr">{m.phone || m.contact_phone || "—"}</bdi>
                      )}
                    </td>
                    <td>{memberLabel(m.membership_type, m.subscription_end_date, m.membership_trial)}</td>
                    <td>{formatDate(m.subscription_end_date)}</td>
                    <td><b>{left === 1 ? "آخر يوم" : `${left} أيام`}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="subs-card">
          <h2>📤 انتهت عضويتهم — للإزالة من مجموعات الواتساب</h2>
          {ended.length === 0 ? (
            <div className="subs-empty">لا يوجد أحد حاليًا.</div>
          ) : (
            <table className="subs-table">
              <thead>
                <tr><th>الاسم</th><th>الجوال</th><th>العضوية</th><th>انتهت</th><th>يُزال من</th></tr>
              </thead>
              <tbody>
                {ended.map((m) => (
                  <tr key={m.id}>
                    <td>{m.full_name || "—"}</td>
                    <td>
                      {whatsappLink(m.phone || m.contact_phone) ? (
                        <a className="subs-wa-link" href={whatsappLink(m.phone || m.contact_phone)!} target="_blank" rel="noopener noreferrer">
                          💬 <bdi dir="ltr">{m.phone || m.contact_phone}</bdi>
                        </a>
                      ) : (
                        <bdi dir="ltr">{m.phone || m.contact_phone || "—"}</bdi>
                      )}
                    </td>
                    <td>{memberLabel(m.membership_type, m.subscription_end_date, m.membership_trial)}</td>
                    <td>{formatDate(m.subscription_end_date)}</td>
                    <td>{WA_GROUP[String(m.membership_type)] || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="subs-card">
          <h2>🧾 سجل المدفوعات</h2>
          {payments.length === 0 ? (
            <div className="subs-empty">لا توجد مدفوعات مسجلة.</div>
          ) : (
            <table className="subs-table">
              <thead>
                <tr><th>الاسم</th><th>العضوية</th><th>المبلغ</th><th>تاريخ السداد</th><th>الفترة</th><th>الإيصال</th><th>ملاحظة</th></tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.full_name || "—"}</td>
                    <td>{planLabel(p.plan)}</td>
                    <td><b>{riyalText(Number(p.amount || 0))}</b></td>
                    <td>{formatDate(p.paid_at)}</td>
                    <td>{p.period_start ? `${formatDate(p.period_start)} ← ${formatDate(p.period_end)}` : "—"}</td>
                    <td>
                      {p.receipt_path && receiptUrls.get(p.receipt_path) ? (
                        <a className="subs-receipt" href={receiptUrls.get(p.receipt_path)} target="_blank" rel="noopener noreferrer">📎 عرض</a>
                      ) : "—"}
                    </td>
                    <td className="subs-note">{p.note || "—"}</td>
                  </tr>
                ))}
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
              بيانات السداد: التحويل البنكي (تظهر للمتدرب في «عضويتي والاشتراك»)
              <textarea
                name="bank"
                defaultValue={bank}
                placeholder={"اسم البنك:\nاسم صاحب الحساب:\nرقم الحساب:\nرقم الآيبان:"}
              />
            </label>

            <label className="subs-check">
              <input type="checkbox" name="enforce" defaultChecked={enforced} />
              <span>
                قفل الآن (قبل الموعد التلقائي){" "}
                <span className={`subs-status ${enforced ? "on" : "off"}`}>{enforced ? "مفعّل" : "متوقف"}</span>
                <small>
                  يبدأ القفل تلقائيًا في موعده، وهذا الخيار يقفل فورًا قبله. بعد القفل: الفضية الأسهم، والذهبية الأوبشن،
                  والماسية الكل، ومن ليس لديه عضوية سارية تنفتح له الدورات وصفحة الاشتراك فقط.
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
