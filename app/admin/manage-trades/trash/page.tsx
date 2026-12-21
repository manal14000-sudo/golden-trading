import { redirect } from "next/navigation";
import { BackArrow } from "@/components/back-arrow";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { restoreTrade } from "../actions";

export default async function TradesTrashPage() {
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
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  const {
    data: deletedTrades,
    error: tradesError,
  } = await supabase
    .from("trades")
    .select(`
      id,
      symbol,
      company_name,
      asset_type,
      option_type,
      strike_price,
      expiration_date,
      status,
      send_to_site,
      created_at,
      deleted_at
    `)
    .not("deleted_at", "is", null)
    .order("deleted_at", {
      ascending: false,
      nullsFirst: false,
    })
    .limit(100);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات المحذوفة: " +
        tradesError.message
    );
  }

  function formatDate(
    value: string | null | undefined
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
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    ).format(date);
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="trash-page">
        <style>{`
          .trash-page {
            width: 100%;
            padding: 26px;
            box-sizing: border-box;
          }

          .trash-head {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 20px;
          }

          .trash-head h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(26px, 3vw, 38px);
          }

          .trash-head p {
            margin: 8px 0 0;
            color: #b7bac2;
            line-height: 1.8;
          }

          .trash-back {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 11px 15px;
            border-radius: 11px;
            border: 1px solid rgba(216,170,25,.28);
            background: rgba(216,170,25,.07);
            color: #f4d35e;
            text-decoration: none;
            font-weight: 900;
            white-space: nowrap;
          }

          .trash-count {
            margin-bottom: 14px;
            color: #c7cad1;
            font-size: 13px;
            font-weight: 800;
          }

          .trash-list {
            display: grid;
            gap: 12px;
          }

          .trash-card {
            display: grid;
            grid-template-columns:
              minmax(150px, 1.3fr)
              repeat(3, minmax(110px, 1fr))
              auto;
            align-items: center;
            gap: 12px;
            padding: 16px;
            border-radius: 14px;
            border: 1px solid rgba(255,100,100,.20);
            background: rgba(180,40,40,.045);
          }

          .trash-symbol strong {
            display: block;
            color: #fff;
            font-size: 18px;
          }

          .trash-symbol span {
            display: block;
            margin-top: 4px;
            color: #aeb2bb;
            font-size: 12px;
          }

          .trash-field span {
            display: block;
            margin-bottom: 4px;
            color: #8f949d;
            font-size: 10px;
            font-weight: 800;
          }

          .trash-field strong {
            color: #e8eaed;
            font-size: 12px;
          }

          .trash-empty {
            padding: 34px 18px;
            border-radius: 14px;
            border: 1px dashed rgba(216,170,25,.24);
            background: rgba(216,170,25,.035);
            color: #c7cad1;
            text-align: center;
            line-height: 1.9;
          }

          @media (max-width: 900px) {
            .trash-page {
              padding: 16px;
            }

            .trash-head {
              align-items: stretch;
              flex-direction: column;
            }

            .trash-card {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .trash-symbol,
            .trash-card form {
              grid-column: 1 / -1;
            }

            .trash-card form button {
              width: 100%;
            }
          }
        `}</style>

        <div className="trash-head">
          <div>
            <h1>🗑 محذوفات الصفقات</h1>
            <p>
              الصفقات الموجودة هنا لم تُحذف نهائيًا.
              يمكنك استعادتها بنفس بياناتها ورقمها.
            </p>
          </div>

          <a
            href="/admin/manage-trades"
            className="trash-back gt-back-pill"
          >
            <BackArrow />
            العودة لإدارة الصفقات
          </a>
        </div>

        <div className="trash-count">
          عدد الصفقات في المحذوفات:{" "}
          {deletedTrades?.length || 0}
        </div>

        {!deletedTrades ||
        deletedTrades.length === 0 ? (
          <div className="trash-empty">
            ✨ لا توجد صفقات في المحذوفات حاليًا.
          </div>
        ) : (
          <div className="trash-list">
            {deletedTrades.map((trade) => (
              <article
                key={String(trade.id)}
                className="trash-card"
              >
                <div className="trash-symbol">
                  <strong>
                    {trade.symbol || "—"}
                  </strong>
                  <span>
                    {trade.company_name ||
                      "بدون اسم شركة"}
                  </span>
                </div>

                <div className="trash-field">
                  <span>رقم الصفقة</span>
                  <strong>
                    #{String(trade.id)}
                  </strong>
                </div>

                <div className="trash-field">
                  <span>نوع الصفقة</span>
                  <strong>
                    {trade.asset_type === "option"
                      ? trade.option_type === "put"
                        ? "PUT"
                        : "CALL"
                      : "سهم"}
                  </strong>
                </div>

                <div className="trash-field">
                  <span>تاريخ الحذف</span>
                  <strong>
                    {formatDate(
                      trade.deleted_at
                    )}
                  </strong>
                </div>

                <form action={restoreTrade}>
                  <input
                    type="hidden"
                    name="trade_id"
                    value={String(trade.id)}
                  />

                  <AdminActionButton
                    pendingText="جاري الاستعادة..."
                  >
                    ♻️ استعادة
                  </AdminActionButton>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
