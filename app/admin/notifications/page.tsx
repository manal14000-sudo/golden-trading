import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signedReceiptUrls } from "@/lib/payments/receipts";
import { whatsappLink } from "@/lib/phone";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";
import { archiveAllNotifications, archiveNotification, deleteNotification, restoreNotification, approveCourseRequest, rejectCourseRequest } from "./actions";
import { NotificationRowActions } from "@/components/notification-row-actions";

// تنبيهات المدربة: طلبات التسجيل في الدورات، وطلبات العضوية، والحسابات الجديدة.
// فتح الصفحة يعلّم التنبيهات كمقروءة، ويبقى الجديد مميزًا في هذه الزيارة.

type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
  archived_at?: string | null;
};

type RequestRow = {
  id: string;
  package: string | null;
  created_at: string;
  payment_reported_at: string | null;
  receipt_path: string | null;
  profiles: { full_name: string | null; phone: string | null } | null;
  academy_courses: { title: string; price_basic: number | null; price_gold: number | null; is_free: boolean | null } | null;
};

const PACKAGE_LABELS: Record<string, string> = {
  basic: "الباقة الأساسية",
  gold: "الباقة الذهبية",
  free: "مجانية",
};

const KIND_LABELS: Record<string, string> = {
  course_request: "تسجيل دورة",
  membership_request: "طلب عضوية",
  new_signup: "حساب جديد",
  membership_paid: "💰 سداد عضوية",
  course_paid: "💰 سداد دورة",
};

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const showArchive = (await searchParams).view === "archive";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();
  if (!me || me.role !== "admin") redirect("/dashboard");

  const [{ data: notificationRows, error: notificationsError }, { data: requestRows }] =
    await Promise.all([
      supabase
        .from("admin_notifications")
        .select("id, kind, title, body, link, read_at, created_at, archived_at")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("academy_course_requests")
        .select(
          "id, package, created_at, payment_reported_at, receipt_path, profiles(full_name, phone), academy_courses(title, price_basic, price_gold, is_free)"
        )
        .eq("status", "pending")
        .order("created_at", { ascending: true }),
    ]);

  const allNotifications = (notificationRows || []) as NotificationRow[];
  const archivedCount = allNotifications.filter((row) => row.archived_at).length;
  const notifications = allNotifications.filter((row) => (showArchive ? !!row.archived_at : !row.archived_at));
  const requests = (requestRows || []) as unknown as RequestRow[];
  const receiptUrls = await signedReceiptUrls(requests.map((request) => request.receipt_path));
  const unreadIds = allNotifications.filter((row) => !row.read_at && !row.archived_at).map((row) => row.id);

  if (unreadIds.length) {
    await supabase
      .from("admin_notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", unreadIds);
  }

  return (
    <AppShell name={me.full_name || "المدربة"} role="admin">
      <style>{`
        .an-page { display: grid; gap: 20px; }
        .gt-page-content .an-page h1 { margin: 0 0 4px; font-size: 26px !important; line-height: 1.4 !important; }
        .gt-page-content .an-page h2 { font-size: 18px !important; line-height: 1.5 !important; }
        .an-muted { opacity: .72; line-height: 1.8; margin: 0; }
        .an-card { padding: 16px; border-radius: 16px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.02); }
        .an-card h2 { margin: 0 0 12px; }
        .an-req { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,.07); }
        .an-req:last-child { border-bottom: 0; }
        .an-req strong { display: block; font-size: 15px; }
        .an-req span { display: block; font-size: 13px; opacity: .78; line-height: 1.7; }
        .an-actions { display: flex; flex-direction: row; gap: 6px; flex-wrap: wrap; align-items: center; justify-content: flex-end; }
        .an-btn.wa { display: inline-flex; align-items: center; text-decoration: none; background: #25d366 !important; color: #fff !important; border-color: #25d366 !important; }
        .an-req .an-paid { color: #7fe3a8; font-weight: 900; opacity: 1; }
        .an-kind.paid { background: rgba(85,205,140,.18) !important; color: #7fe3a8 !important; border-color: rgba(85,205,140,.55) !important; }
        .an-req .an-paid a { color: #f4d35e; text-decoration: none; }
        .an-btn { border: 0; border-radius: 9px; padding: 6px 10px; font-size: 13px; font-weight: 900; cursor: pointer; font-family: inherit; line-height: 1.4; }
        .an-btn.ok { background: linear-gradient(135deg, #43c27c, #24935a); color: #fff; }
        .an-btn.no { background: transparent; border: 1px solid rgba(227,93,93,.6); color: #ff8f8f; }
        .an-list { display: grid; gap: 8px; }
        .an-group { display: grid; gap: 8px; margin-bottom: 12px; }
        .an-group-title { margin: 4px 0 0; font-size: 15px !important; line-height: 1.5 !important; }
        .an-head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
        .an-head h2 { margin: 0 !important; }
        .an-tabs { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .an-tabs a, .an-archive-all { font-size: 13px; font-weight: 900; padding: 6px 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); color: inherit; text-decoration: none; background: transparent; font-family: inherit; cursor: pointer; }
        .an-tabs a.on { border-color: #f4d35e; background: linear-gradient(135deg,#b88a12,#f4d35e); color: #171208; }
        .an-archive-all { border-color: rgba(244,211,94,.45); color: #f4d35e; }
        .an-row { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 8px; align-items: stretch; }
        .an-row-acts { display: flex; flex-direction: column; gap: 6px; justify-content: center; }
        .an-row-acts form, .an-actions form { margin: 0; }
        .an-act { min-width: 38px; height: 34px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.04); color: inherit; cursor: pointer; font-family: inherit; font-size: 14px; }
        .an-act:hover { border-color: rgba(244,211,94,.5); }
        .an-act.danger { border-color: rgba(255,107,107,.6); color: #ff9a9a; font-weight: 900; }
        .an-confirm { display: flex; gap: 4px; align-items: center; font-size: 12px; }
        .an-confirm span { color: #ff9a9a; white-space: nowrap; }
        .an-time small { display: block; margin-top: 3px; opacity: .8; }
        .an-item { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: start; padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.015); color: inherit; text-decoration: none; }
        .an-item.new { border-color: rgba(244,211,94,.55); background: rgba(216,170,25,.08); }
        .an-item:hover { border-color: rgba(244,211,94,.4); }
        .an-kind { font-size: 12px; font-weight: 900; padding: 3px 9px; border-radius: 999px; background: rgba(216,170,25,.12); color: #f4d35e; white-space: nowrap; }
        .an-item b { display: block; font-size: 15px; }
        .an-item p { margin: 3px 0 0; white-space: pre-line; font-size: 13.5px; line-height: 1.7; opacity: .85; }
        .an-time { font-size: 12px; opacity: .65; white-space: nowrap; }
        .an-empty { padding: 14px; text-align: center; opacity: .7; }
        .an-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #f4d35e; margin-inline-start: 6px; vertical-align: middle; }
        .gt-shell.gt-theme-light .an-card, .gt-shell.gt-theme-light .an-item { border-color: rgba(0,0,0,.1); background: #fff; }
        .gt-shell.gt-theme-light .an-item.new { border-color: rgba(184,134,11,.55); background: #fffaf0; }
        .gt-shell.gt-theme-light .an-kind { color: #8a6400; background: rgba(184,134,11,.1); }
        .gt-shell.gt-theme-light .an-req { border-color: rgba(0,0,0,.08); }
        @media (max-width: 640px) {
          .an-req { grid-template-columns: 1fr; }
          .an-item { grid-template-columns: 1fr; gap: 6px; }
        }
      `}</style>

      <div className="an-page">
        <div>
          <h1>🔔 التنبيهات</h1>
          <p className="an-muted">
            كل طلب تسجيل في دورة أو طلب عضوية يصل هنا، ويصل إشعارًا على الجوال إذا كانت تنبيهات المنصة مفعّلة عليه.
          </p>
        </div>

        <section className="an-card">
          <h2>🎓 طلبات التسجيل في الدورات ({requests.length})</h2>
          {requests.length === 0 ? (
            <div className="an-empty">لا توجد طلبات تسجيل بانتظار السداد.</div>
          ) : (
            ([
              ["💰 سدد وبانتظار التأكيد", requests.filter((r) => r.payment_reported_at)],
              ["⏳ طلب بدون سداد", requests.filter((r) => !r.payment_reported_at)],
            ] as [string, RequestRow[]][]).map(([groupTitle, list]) =>
              list.length ? (
                <div key={groupTitle} className="an-group">
                  <h3 className="an-group-title">
                    {groupTitle} ({list.length})
                  </h3>
                  {list.map((request) => {
              const course = request.academy_courses;
              const price =
                request.package === "gold"
                  ? course?.price_gold
                  : request.package === "basic"
                    ? course?.price_basic
                    : null;
              return (
                <div className="an-req" key={request.id}>
                  <div>
                    <strong>
                      {request.profiles?.full_name || "عضو"} — {course?.title || "دورة"}
                    </strong>
                    <span>
                      {request.package ? PACKAGE_LABELS[request.package] : "بدون باقة"}
                      {price != null ? ` · ${price} ريال` : ""}
                      {request.profiles?.phone ? ` · الجوال: ${request.profiles.phone}` : ""}
                    </span>
                    <span>وصل الطلب: {formatDateTime(request.created_at)}</span>
                    {request.payment_reported_at ? (
                      <span className="an-paid">
                        💰 أبلغ بالسداد {formatDateTime(request.payment_reported_at)}
                        {request.receipt_path && receiptUrls.get(request.receipt_path) ? (
                          <>
                            {" · "}
                            <a href={receiptUrls.get(request.receipt_path)} target="_blank" rel="noopener noreferrer">📎 عرض الإيصال</a>
                          </>
                        ) : null}
                      </span>
                    ) : null}
                  </div>
                  <div className="an-actions">
                    {whatsappLink(request.profiles?.phone) ? (
                      <a
                        className="an-btn wa"
                        href={whatsappLink(
                          request.profiles?.phone,
                          `السلام عليكم ${request.profiles?.full_name || ""}، بخصوص طلب التسجيل في دورة «${course?.title || ""}» في منصة التداول الذهبي.`
                        )!}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="تواصل عبر واتساب"
                      >
                        💬 واتساب
                      </a>
                    ) : null}
                    <form action={approveCourseRequest}>
                      <input type="hidden" name="request_id" value={request.id} />
                      <SettingsActionButton className="an-btn ok" pendingText="⏳ جارٍ الفتح...">
                        🔓 تأكيد السداد وفتح الدورة
                      </SettingsActionButton>
                    </form>
                    <form action={rejectCourseRequest}>
                      <input type="hidden" name="request_id" value={request.id} />
                      <SettingsActionButton className="an-btn no" pendingText="⏳...">
                        رفض
                      </SettingsActionButton>
                    </form>
                  </div>
                </div>
              );
            })}
                </div>
              ) : null
            )
          )}
        </section>

        <section className="an-card">
          <div className="an-head">
            <h2>{showArchive ? "📁 أرشيف التنبيهات" : "آخر التنبيهات"}</h2>
            <div className="an-tabs">
              <Link href="/admin/notifications" className={showArchive ? "" : "on"}>
                الحالية
              </Link>
              <Link href="/admin/notifications?view=archive" className={showArchive ? "on" : ""}>
                📁 الأرشيف ({archivedCount})
              </Link>
              {!showArchive && notifications.length > 1 ? (
                <form action={archiveAllNotifications}>
                  <button type="submit" className="an-archive-all">📁 أرشفة الكل</button>
                </form>
              ) : null}
            </div>
          </div>
          {notificationsError ? (
            <div className="an-empty">تعذر قراءة التنبيهات حاليًا.</div>
          ) : notifications.length === 0 ? (
            <div className="an-empty">{showArchive ? "الأرشيف فارغ." : "لا توجد تنبيهات حالية."}</div>
          ) : (
            <div className="an-list">
              {notifications.map((row) => {
                const isNew = unreadIds.includes(row.id);
                const content = (
                  <>
                    <span className={`an-kind${row.kind === "membership_paid" || row.kind === "course_paid" ? " paid" : ""}`}>{KIND_LABELS[row.kind] || "تنبيه"}</span>
                    <div>
                      <b>
                        {row.title}
                        {isNew ? <span className="an-dot" aria-label="جديد" /> : null}
                      </b>
                      {row.body ? <p>{row.body}</p> : null}
                    </div>
                    <span className="an-time">
                      {formatDateTime(row.created_at)}
                      {row.archived_at ? <small>أُرشف: {formatDateTime(row.archived_at)}</small> : null}
                    </span>
                  </>
                );
                const actions = (
                  <NotificationRowActions
                    id={row.id}
                    archived={!!row.archived_at}
                    archiveAction={archiveNotification}
                    restoreAction={restoreNotification}
                    deleteAction={deleteNotification}
                  />
                );
                return (
                  <div key={row.id} className="an-row">
                    {row.link && row.link !== "/admin/notifications" ? (
                      <Link href={row.link} className={`an-item${isNew ? " new" : ""}`}>
                        {content}
                      </Link>
                    ) : (
                      <div className={`an-item${isNew ? " new" : ""}`}>{content}</div>
                    )}
                    {actions}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
