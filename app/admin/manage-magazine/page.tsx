import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { MagazineFileUpload } from "@/components/magazine-file-upload";
import {
  createMagazineIssue,
  updateMagazineIssue,
  updateMagazineIssueStatus,
  deleteMagazineIssue,
} from "./actions";

type MagazineIssue = {
  id: string;
  issue_number: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  cover_image_path: string | null;
  pdf_file_path: string | null;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  created_at: string | null;
};

function statusLabel(
  status: MagazineIssue["status"]
) {
  switch (status) {
    case "published":
      return "منشور";
    case "archived":
      return "مؤرشف";
    default:
      return "مسودة";
  }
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

export default async function ManageMagazinePage() {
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
    data: issuesData,
    error: issuesError,
  } = await supabase
    .from("magazine_issues")
    .select(`
      id,
      issue_number,
      title,
      subtitle,
      description,
      cover_image_path,
      pdf_file_path,
      status,
      published_at,
      created_at
    `)
    .order("issue_number", {
      ascending: false,
    });

  if (issuesError) {
    throw new Error(
      "تعذر قراءة إصدارات المجلة: " +
        issuesError.message
    );
  }

  const issues =
    (issuesData || []) as MagazineIssue[];

  const filePaths = Array.from(
    new Set(
      issues.flatMap((issue) => [
        issue.cover_image_path,
        issue.pdf_file_path,
      ])
      .filter(
        (value): value is string =>
          Boolean(value)
      )
    )
  );

  const signedUrlMap =
    new Map<string, string>();

  if (filePaths.length > 0) {
    const {
      data: signedData,
    } = await supabase.storage
      .from("magazine-files")
      .createSignedUrls(
        filePaths,
        60 * 60
      );

    signedData?.forEach(
      (item, index) => {
        const path = filePaths[index];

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

  const total = issues.length;
  const published = issues.filter(
    (issue) =>
      issue.status === "published"
  ).length;
  const drafts = issues.filter(
    (issue) =>
      issue.status === "draft"
  ).length;
  const archived = issues.filter(
    (issue) =>
      issue.status === "archived"
  ).length;

  const nextIssueNumber =
    issues.length > 0
      ? Math.max(
          ...issues.map(
            (issue) =>
              issue.issue_number
          )
        ) + 1
      : 1;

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
      <section className="magazine-page">
        <style>{`
          .magazine-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .magazine-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .magazine-hero p {
            margin: 8px 0 18px;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .magazine-kpis {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
            margin-bottom: 18px;
          }

          .magazine-kpi {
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

          .magazine-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 7px;
          }

          .magazine-kpi strong {
            font-size: 27px;
          }

          .magazine-kpi.total strong {
            color: #f4d35e;
          }

          .magazine-kpi.published strong {
            color: #69e58c;
          }

          .magazine-kpi.draft strong {
            color: #78b7ff;
          }

          .magazine-kpi.archived strong {
            color: #aeb1b8;
          }

          .magazine-card {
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

          .magazine-card-title {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .magazine-form-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 12px;
          }

          .magazine-form-grid label,
          .issue-edit-grid label {
            color: #d8d9dd;
            font-size: 13px;
            font-weight: 800;
          }

          .magazine-form-grid label span,
          .issue-edit-grid label span {
            display: block;
            margin-bottom: 6px;
          }

          .magazine-wide {
            grid-column: span 2;
          }

          .magazine-full {
            grid-column: 1 / -1;
          }

          .magazine-textarea {
            min-height: 92px;
            resize: vertical;
          }

          .magazine-submit-row,
          .issue-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
            margin-top: 14px;
          }

          .magazine-primary {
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

          .magazine-primary:hover {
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

          .magazine-primary:active {
            transform: scale(.97);
          }

          .issues-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 14px;
          }

          .issue-card {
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

          .issue-cover {
            min-height: 240px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #080a0e;
            border-bottom:
              1px solid
              rgba(
                216,
                170,
                25,
                .12
              );
          }

          .issue-cover img {
            width: 100%;
            height: auto;
            max-height: 520px;
            object-fit: contain;
            display: block;
            background: #080a0e;
          }

          .issue-cover-empty {
            color: #747982;
            font-size: 12px;
            text-align: center;
            padding: 24px;
          }

          .issue-content {
            padding: 16px;
          }

          .issue-topline {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 10px;
          }

          .issue-number {
            color: #f4d35e;
            font-weight: 900;
          }

          .issue-status {
            display: inline-flex;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
          }

          .issue-status.published {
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

          .issue-status.draft {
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

          .issue-status.archived {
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

          .issue-title {
            margin: 0;
            color: #fff;
            font-size: 21px;
          }

          .issue-subtitle {
            margin: 6px 0 0;
            color: #f4d35e;
            font-size: 13px;
          }

          .issue-description {
            margin: 10px 0;
            color: #c9cbd0;
            line-height: 1.8;
            font-size: 13px;
          }

          .issue-meta {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            color: #8f939c;
            font-size: 11px;
            margin-bottom: 12px;
          }

          .issue-pdf-link {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 38px;
            padding: 7px 12px;
            border-radius: 9px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .38
              );
            color: #f4d35e;
            text-decoration: none;
            font-weight: 800;
            transition:
              background .18s ease,
              transform .13s ease;
          }

          .issue-pdf-link:hover {
            background:
              rgba(
                216,
                170,
                25,
                .09
              );
            transform: translateY(-1px);
          }

          .issue-edit-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 10px;
            margin-top: 14px;
          }

          .issue-edit-details {
            margin-top: 14px;
            border-radius: 12px;
          }

          .issue-edit-details summary {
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

          .issue-edit-details summary::-webkit-details-marker {
            display: none;
          }

          .issue-edit-details summary:hover {
            transform: translateY(-1px);
            background: rgba(120,183,255,.12);
            border-color: rgba(120,183,255,.56);
          }

          .issue-edit-panel {
            margin-top: 10px;
            padding: 14px;
            border-radius: 12px;
            border: 1px solid rgba(255,255,255,.07);
            background: rgba(0,0,0,.13);
          }

          .issue-edit-files {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .issue-edit-file-box {
            padding: 12px;
            border-radius: 12px;
            border: 1px solid rgba(216,170,25,.14);
            background: rgba(216,170,25,.025);
          }

          .issue-edit-file-note {
            margin-top: 7px;
            color: #969ba4;
            font-size: 11px;
            line-height: 1.75;
          }

          .empty-issues {
            padding: 34px;
            text-align: center;
            color: #aeb1b8;
          }

          @media (
            max-width: 1100px
          ) {
            .magazine-kpis {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .magazine-form-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .issues-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (
            max-width: 760px
          ) {
            .magazine-page {
              padding: 14px;
            }

            .magazine-form-grid,
            .issue-edit-grid {
              grid-template-columns: 1fr;
            }

            .magazine-wide,
            .magazine-full {
              grid-column: auto;
            }

            .issue-edit-files {
              grid-template-columns: 1fr;
            }

            .issue-actions {
              align-items: stretch;
              flex-direction: column;
            }

            .issue-actions form,
            .issue-actions button,
            .issue-pdf-link {
              width: 100%;
              box-sizing: border-box;
            }
          }

          @media (
            max-width: 460px
          ) {
            .magazine-kpis {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="magazine-hero">
          <h2>
            📰 إدارة المجلة
          </h2>

          <p>
            إنشاء وإدارة الإصدارات التعليمية
            الدورية ورفع الغلاف وملف PDF
            ونشر العدد عندما يصبح جاهزًا.
          </p>
        </div>

        <div className="magazine-kpis">
          <div className="magazine-kpi total">
            <span>إجمالي الإصدارات</span>
            <strong>{total}</strong>
          </div>

          <div className="magazine-kpi published">
            <span>المنشورة</span>
            <strong>{published}</strong>
          </div>

          <div className="magazine-kpi draft">
            <span>المسودات</span>
            <strong>{drafts}</strong>
          </div>

          <div className="magazine-kpi archived">
            <span>المؤرشفة</span>
            <strong>{archived}</strong>
          </div>
        </div>

        <div className="magazine-card">
          <h3 className="magazine-card-title">
            ➕ إصدار جديد
          </h3>

          <form
            action={createMagazineIssue}
          >
            <div className="magazine-form-grid">
              <label>
                <span>
                  رقم الإصدار *
                </span>
                <input
                  name="issue_number"
                  type="number"
                  min="1"
                  defaultValue={
                    nextIssueNumber
                  }
                  required
                  style={inputStyle}
                />
              </label>

              <label className="magazine-wide">
                <span>
                  عنوان الإصدار *
                </span>
                <input
                  name="title"
                  placeholder="مثال: فرص السوق وتقلبات المرحلة"
                  required
                  style={inputStyle}
                />
              </label>

              <label className="magazine-wide">
                <span>
                  عنوان فرعي
                </span>
                <input
                  name="subtitle"
                  placeholder="مثال: قراءة فنية وتعليمية لأهم تحركات السوق"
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
                    مؤرشف
                  </option>
                </select>
              </label>

              <label className="magazine-full">
                <span>
                  وصف الإصدار
                </span>
                <textarea
                  name="description"
                  placeholder="اكتبي نبذة مختصرة عن محتوى هذا الإصدار..."
                  className="magazine-textarea"
                  style={inputStyle}
                />
              </label>

              <div>
                <MagazineFileUpload
                  userId={user.id}
                  kind="cover"
                  name="cover_image_path"
                  label="🖼️ غلاف المجلة"
                />
              </div>

              <div className="magazine-wide">
                <MagazineFileUpload
                  userId={user.id}
                  kind="pdf"
                  name="pdf_file_path"
                  label="📄 ملف PDF"
                />
              </div>
            </div>

            <div className="magazine-submit-row">
              <button
                type="submit"
                className="magazine-primary"
              >
                💾 حفظ الإصدار
              </button>
            </div>
          </form>
        </div>

        <div className="magazine-card">
          <h3 className="magazine-card-title">
            📚 الإصدارات
          </h3>

          {issues.length === 0 ? (
            <div className="empty-issues">
              لا توجد إصدارات محفوظة حتى الآن.
            </div>
          ) : (
            <div className="issues-grid">
              {issues.map((issue) => {
                const coverUrl =
                  issue.cover_image_path
                    ? signedUrlMap.get(
                        issue.cover_image_path
                      )
                    : undefined;

                const pdfUrl =
                  issue.pdf_file_path
                    ? signedUrlMap.get(
                        issue.pdf_file_path
                      )
                    : undefined;

                return (
                  <article
                    key={issue.id}
                    className="issue-card"
                  >
                    <div className="issue-cover">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={issue.title}
                          loading="lazy"
                        />
                      ) : (
                        <div className="issue-cover-empty">
                          لا يوجد غلاف لهذا الإصدار.
                        </div>
                      )}
                    </div>

                    <div className="issue-content">
                      <div className="issue-topline">
                        <span className="issue-number">
                          الإصدار رقم {issue.issue_number}
                        </span>

                        <span
                          className={`issue-status ${issue.status}`}
                        >
                          {statusLabel(
                            issue.status
                          )}
                        </span>
                      </div>

                      <h3 className="issue-title">
                        {issue.title}
                      </h3>

                      {issue.subtitle ? (
                        <p className="issue-subtitle">
                          {issue.subtitle}
                        </p>
                      ) : null}

                      {issue.description ? (
                        <p className="issue-description">
                          {issue.description}
                        </p>
                      ) : null}

                      <div className="issue-meta">
                        <span>
                          أُنشئ:
                          {" "}
                          {formatDate(
                            issue.created_at
                          )}
                        </span>

                        {issue.published_at ? (
                          <span>
                            نُشر:
                            {" "}
                            {formatDate(
                              issue.published_at
                            )}
                          </span>
                        ) : null}
                      </div>

                      {pdfUrl ? (
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="issue-pdf-link"
                        >
                          📖 فتح PDF
                        </a>
                      ) : null}

                      <details className="issue-edit-details">
                        <summary>
                          ✏️ تعديل الإصدار
                        </summary>

                        <div className="issue-edit-panel">
                          <form
                            action={updateMagazineIssue}
                            className="issue-edit-grid"
                          >
                            <input
                              type="hidden"
                              name="issue_id"
                              value={issue.id}
                            />

                            <label>
                              <span>
                                رقم الإصدار
                              </span>
                              <input
                                name="issue_number"
                                type="number"
                                min="1"
                                defaultValue={
                                  issue.issue_number
                                }
                                required
                                style={inputStyle}
                              />
                            </label>

                            <label>
                              <span>
                                العنوان *
                              </span>
                              <input
                                name="title"
                                defaultValue={
                                  issue.title
                                }
                                required
                                style={inputStyle}
                              />
                            </label>

                            <label className="magazine-full">
                              <span>
                                العنوان الفرعي
                              </span>
                              <input
                                name="subtitle"
                                defaultValue={
                                  issue.subtitle ||
                                  ""
                                }
                                style={inputStyle}
                              />
                            </label>

                            <label className="magazine-full">
                              <span>
                                الوصف
                              </span>
                              <textarea
                                name="description"
                                defaultValue={
                                  issue.description ||
                                  ""
                                }
                                className="magazine-textarea"
                                style={inputStyle}
                              />
                            </label>

                            <div className="issue-edit-files">
                              <div className="issue-edit-file-box">
                                <MagazineFileUpload
                                  userId={user.id}
                                  kind="cover"
                                  name="cover_image_path"
                                  label={
                                    issue.cover_image_path
                                      ? "🖼️ الغلاف الحالي — حذف أو استبدال"
                                      : "🖼️ إضافة غلاف"
                                  }
                                  initialPath={
                                    issue.cover_image_path
                                  }
                                />

                                <div className="issue-edit-file-note">
                                  يمكنك حذف الغلاف الحالي أو اختيار غلاف جديد
                                  لاستبداله ثم حفظ التعديل.
                                </div>
                              </div>

                              <div className="issue-edit-file-box">
                                <MagazineFileUpload
                                  userId={user.id}
                                  kind="pdf"
                                  name="pdf_file_path"
                                  label={
                                    issue.pdf_file_path
                                      ? "📄 ملف PDF الحالي — حذف أو استبدال"
                                      : "📄 إضافة ملف PDF"
                                  }
                                  initialPath={
                                    issue.pdf_file_path
                                  }
                                />

                                <div className="issue-edit-file-note">
                                  يمكنك حذف ملف PDF الحالي أو رفع ملف جديد
                                  بدلًا منه ثم حفظ التعديل.
                                </div>
                              </div>
                            </div>

                            <div className="magazine-full issue-actions">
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

                      <div className="issue-actions">
                        {issue.status !== "published" ? (
                          <form action={updateMagazineIssueStatus}>
                            <input
                              type="hidden"
                              name="issue_id"
                              value={issue.id}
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
                              ✅ نشر الإصدار
                            </AdminActionButton>
                          </form>
                        ) : (
                          <form action={updateMagazineIssueStatus}>
                            <input
                              type="hidden"
                              name="issue_id"
                              value={issue.id}
                            />
                            <input
                              type="hidden"
                              name="status"
                              value="draft"
                            />

                            <AdminActionButton
                              variant="warning"
                              pendingText="جاري إرجاعه لمسودة..."
                            >
                              ↩️ إرجاع لمسودة
                            </AdminActionButton>
                          </form>
                        )}

                        {issue.status !== "archived" ? (
                          <form action={updateMagazineIssueStatus}>
                            <input
                              type="hidden"
                              name="issue_id"
                              value={issue.id}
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

                        <form action={deleteMagazineIssue}>
                          <input
                            type="hidden"
                            name="issue_id"
                            value={issue.id}
                          />

                          <AdminActionButton
                            variant="danger"
                            pendingText="جاري الحذف..."
                          >
                            🗑️ حذف الإصدار
                          </AdminActionButton>
                        </form>
                      </div>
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
