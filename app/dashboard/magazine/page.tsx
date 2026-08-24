import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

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

export default async function TraineeMagazinePage() {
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
    .eq("status", "published")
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
      issues
        .flatMap((issue) => [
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
      error: signedError,
    } = await supabase.storage
      .from("magazine-files")
      .createSignedUrls(
        filePaths,
        60 * 60
      );

    if (!signedError && signedData) {
      signedData.forEach(
        (item, index) => {
          const path =
            filePaths[index];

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

  const latestIssue =
    issues.length > 0
      ? issues[0]
      : null;

  const withPdfCount =
    issues.filter(
      (issue) =>
        Boolean(issue.pdf_file_path)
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
      <section className="trainee-magazine-page">
        <style>{`
          .trainee-magazine-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .magazine-hero {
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
                circle at 84% 0%,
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

          .magazine-hero::after {
            content: "📰";
            position: absolute;
            left: 24px;
            top: 8px;
            font-size: 78px;
            opacity: .05;
            pointer-events: none;
          }

          .magazine-hero h1 {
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

          .magazine-hero p {
            max-width: 780px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .magazine-stats {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 11px;
            margin-bottom: 18px;
          }

          .magazine-stat {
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

          .magazine-stat span {
            display: block;
            margin-bottom: 7px;
            color: #9fa4ad;
            font-size: 12px;
            font-weight: 800;
          }

          .magazine-stat strong {
            display: block;
            color: #f4d35e;
            font-size: 25px;
            font-weight: 1000;
          }

          .magazine-stat.pdf strong {
            color: #72e7a0;
          }

          .magazine-stat.latest strong {
            color: #79b8ff;
          }

          .issues-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 17px;
          }

          .issue-card {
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

          .issue-card:hover {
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

          .issue-cover {
            min-height: 260px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            background: #07090c;
            border-bottom:
              1px solid
              rgba(
                216,
                170,
                25,
                .15
              );
          }

          .issue-cover img {
            width: 100%;
            height: auto;
            max-height: 600px;
            object-fit: contain;
            display: block;
          }

          .issue-cover-empty {
            padding: 55px 20px;
            text-align: center;
            color: #818690;
            font-size: 13px;
          }

          .issue-content {
            padding: 18px;
          }

          .issue-topline {
            display: flex;
            align-items: center;
            justify-content:
              space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 11px;
          }

          .issue-number {
            color: #f4d35e;
            font-size: 13px;
            font-weight: 1000;
          }

          .issue-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px 9px;
            border-radius: 999px;
            color: #72e7a0;
            background:
              rgba(
                105,
                229,
                140,
                .07
              );
            border:
              1px solid
              rgba(
                105,
                229,
                140,
                .27
              );
            font-size: 11px;
            font-weight: 1000;
          }

          .issue-title {
            margin: 0;
            color: #ffffff;
            font-size: 23px;
            line-height: 1.5;
            font-weight: 1000;
          }

          .issue-subtitle {
            margin: 7px 0 0;
            color: #f4d35e;
            font-size: 14px;
            line-height: 1.7;
            font-weight: 800;
          }

          .issue-description {
            margin: 13px 0 0;
            color: #d2d5da;
            font-size: 14px;
            line-height: 1.9;
            white-space: pre-wrap;
          }

          .issue-meta {
            margin-top: 14px;
            color: #8f949d;
            font-size: 10px;
            font-weight: 700;
          }

          .issue-actions {
            display: flex;
            gap: 9px;
            flex-wrap: wrap;
            margin-top: 16px;
          }

          .issue-pdf-link {
            min-height: 42px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 8px 14px;
            box-sizing: border-box;
            border-radius: 10px;
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .42
              );
            color: #f4d35e;
            background:
              rgba(
                216,
                170,
                25,
                .06
              );
            text-decoration: none;
            font-size: 13px;
            font-weight: 1000;
            transition:
              transform .13s ease,
              background .18s ease,
              border-color .18s ease;
          }

          .issue-pdf-link:hover {
            transform:
              translateY(-1px);
            background:
              rgba(
                216,
                170,
                25,
                .12
              );
            border-color:
              rgba(
                244,
                211,
                94,
                .78
              );
          }

          .issue-pdf-link:active {
            transform: scale(.97);
          }

          .issue-no-pdf {
            min-height: 42px;
            display: inline-flex;
            align-items: center;
            padding: 8px 12px;
            box-sizing: border-box;
            border-radius: 10px;
            color: #858a93;
            background:
              rgba(
                255,
                255,
                255,
                .025
              );
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .07
              );
            font-size: 12px;
            font-weight: 800;
          }

          .empty-magazine {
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

          .empty-magazine-icon {
            font-size: 44px;
            margin-bottom: 10px;
          }

          .empty-magazine h3 {
            margin: 0;
            color: #f4d35e;
            font-size: 20px;
          }

          .empty-magazine p {
            margin: 8px 0 0;
            color: #9da2ab;
            line-height: 1.8;
          }

          @media (
            max-width: 1000px
          ) {
            .issues-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (
            max-width: 760px
          ) {
            .trainee-magazine-page {
              padding: 13px;
            }

            .magazine-hero {
              padding: 20px 17px;
            }

            .magazine-stats {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }

            .magazine-stat {
              padding: 12px;
              text-align: center;
            }

            .magazine-stat strong {
              font-size: 22px;
            }

            .issue-cover {
              min-height: 210px;
            }

            .issue-content {
              padding: 16px;
            }

            .issue-title {
              font-size: 20px;
            }
          }

          @media (
            max-width: 480px
          ) {
            .magazine-stats {
              grid-template-columns: 1fr;
            }

            .magazine-stat {
              display: flex;
              align-items: center;
              justify-content:
                space-between;
              text-align: right;
            }

            .magazine-stat span {
              margin: 0;
            }

            .issue-actions {
              flex-direction: column;
            }

            .issue-pdf-link,
            .issue-no-pdf {
              width: 100%;
            }
          }
        `}</style>

        <div className="magazine-hero">
          <h1>
            📰 المجلة
          </h1>

          <p>
            إصدارات تعليمية دورية تجمع لك
            أهم الأفكار والقراءات والمحتوى
            التدريبي في ملف واحد مرتب.
          </p>
        </div>

        <div className="magazine-stats">
          <div className="magazine-stat">
            <span>
              الإصدارات المنشورة
            </span>
            <strong>
              {issues.length}
            </strong>
          </div>

          <div className="magazine-stat pdf">
            <span>
              إصدارات PDF
            </span>
            <strong>
              {withPdfCount}
            </strong>
          </div>

          <div className="magazine-stat latest">
            <span>
              أحدث إصدار
            </span>
            <strong>
              {latestIssue
                ? `#${latestIssue.issue_number}`
                : "—"}
            </strong>
          </div>
        </div>

        <div className="issues-grid">
          {issues.length === 0 ? (
            <div className="empty-magazine">
              <div className="empty-magazine-icon">
                📰
              </div>

              <h3>
                لا توجد إصدارات منشورة حاليًا
              </h3>

              <p>
                عند نشر إصدار جديد سيظهر
                لك هنا مباشرة.
              </p>
            </div>
          ) : (
            issues.map((issue) => {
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
                        📰 لا يوجد غلاف
                        لهذا الإصدار.
                      </div>
                    )}
                  </div>

                  <div className="issue-content">
                    <div className="issue-topline">
                      <span className="issue-number">
                        الإصدار رقم{" "}
                        {issue.issue_number}
                      </span>

                      <span className="issue-badge">
                        منشور
                      </span>
                    </div>

                    <h2 className="issue-title">
                      {issue.title}
                    </h2>

                    {issue.subtitle ? (
                      <div className="issue-subtitle">
                        {issue.subtitle}
                      </div>
                    ) : null}

                    {issue.description ? (
                      <div className="issue-description">
                        {issue.description}
                      </div>
                    ) : null}

                    <div className="issue-meta">
                      نُشر:{" "}
                      {formatDate(
                        issue.published_at ||
                          issue.created_at
                      )}
                    </div>

                    <div className="issue-actions">
                      {pdfUrl ? (
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="issue-pdf-link"
                        >
                          📖 فتح العدد PDF
                        </a>
                      ) : (
                        <span className="issue-no-pdf">
                          لا يوجد ملف PDF
                          لهذا الإصدار
                        </span>
                      )}
                    </div>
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
