import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type WatchlistItem = {
  id: string;
  symbol: string;
  company_name: string | null;
  watch_status:
    | "watching"
    | "near_support"
    | "near_resistance"
    | "waiting_confirmation"
    | "ready_entry"
    | "paused";
  important_level: string | null;
  note: string | null;
  display_order: number;
  created_at: string | null;
  status_updated_at: string | null;
};

function statusLabel(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "قرب الدعم";
    case "near_resistance":
      return "قرب المقاومة";
    case "waiting_confirmation":
      return "انتظار تأكيد";
    case "ready_entry":
      return "جاهزة للدخول";
    case "paused":
      return "موقوفة";
    default:
      return "تحت المراقبة";
  }
}

function statusEmoji(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "🟢";
    case "near_resistance":
      return "🔴";
    case "waiting_confirmation":
      return "🟡";
    case "ready_entry":
      return "✅";
    case "paused":
      return "⏸";
    default:
      return "◉";
  }
}

function statusClass(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "support";
    case "near_resistance":
      return "resistance";
    case "waiting_confirmation":
      return "waiting";
    case "ready_entry":
      return "ready";
    case "paused":
      return "paused";
    default:
      return "watching";
  }
}

function formatStatusUpdatedAt(
  value: string | null
) {
  if (!value) return "غير متوفر";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "غير متوفر";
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
      hour12: true,
    }
  ).format(date);
}

export default async function TraineeWatchlistPage() {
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

  if (profileError || !profile) {
    throw new Error(
      "تعذر قراءة بيانات الحساب."
    );
  }

  if (profile.role !== "trainee") {
    redirect("/admin");
  }

  const {
    data: itemsData,
    error: itemsError,
  } = await supabase
    .from("watchlist_items")
    .select(`
      id,
      symbol,
      company_name,
      watch_status,
      important_level,
      note,
      display_order,
      created_at,
      status_updated_at
    `)
    .eq("is_visible", true)
    .order("display_order", {
      ascending: true,
    })
    .order("created_at", {
      ascending: false,
    });

  if (itemsError) {
    throw new Error(
      "تعذر تحميل قائمة المراقبة: " +
        itemsError.message
    );
  }

  const items =
    (itemsData || []) as WatchlistItem[];

  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", "watchlist");

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const favoriteIds = new Set(
    (favoriteRows || []).map((row) =>
      String(row.item_id)
    )
  );

  async function toggleFavorite(
    formData: FormData
  ) {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
      error: actionUserError,
    } = await actionSupabase.auth.getUser();

    if (
      actionUserError ||
      !actionUser
    ) {
      redirect("/login");
    }

    const {
      data: actionProfile,
      error: actionProfileError,
    } = await actionSupabase
      .from("profiles")
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "trainee"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل المفضلة."
      );
    }

    const itemId = String(
      formData.get("item_id") || ""
    ).trim();

    const favoriteAction = String(
      formData.get("favorite_action") || ""
    ).trim();

    if (!itemId) {
      throw new Error(
        "معرّف العنصر غير موجود."
      );
    }

    if (favoriteAction === "remove") {
      const { error } =
        await actionSupabase
          .from("favorites")
          .delete()
          .eq("user_id", actionUser.id)
          .eq("item_type", "watchlist")
          .eq("item_id", itemId);

      if (error) {
        throw new Error(
          "تعذر حذف العنصر من المفضلة: " +
            error.message
        );
      }
    } else {
      const { error } =
        await actionSupabase
          .from("favorites")
          .upsert(
            {
              user_id: actionUser.id,
              item_type: "watchlist",
              item_id: itemId,
            },
            {
              onConflict:
                "user_id,item_type,item_id",
              ignoreDuplicates: true,
            }
          );

      if (error) {
        throw new Error(
          "تعذر إضافة العنصر إلى المفضلة: " +
            error.message
        );
      }
    }

    revalidatePath(
      "/dashboard/watchlist"
    );
    revalidatePath(
      "/dashboard/favorites"
    );
    revalidatePath("/dashboard");
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="trainee-watchlist-page">
        <style>{`
          .trainee-watchlist-page {
            width: 100%;
            box-sizing: border-box;
            padding: 28px;
          }

          .trainee-watchlist-hero {
            margin-bottom: 22px;
          }

          .trainee-watchlist-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px,3vw,42px);
          }

          .trainee-watchlist-hero p {
            margin: 9px 0 0;
            color: #b8bbc2;
            font-size: 15px;
            line-height: 1.9;
          }

          .trainee-watchlist-grid {
            display: grid;
            grid-template-columns: repeat(3,minmax(0,1fr));
            gap: 16px;
          }

          .trainee-watch-card {
            min-height: 190px;
            display: flex;
            flex-direction: column;
            padding: 18px;
            border-radius: 16px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(
                circle at 85% 10%,
                rgba(216,170,25,.09),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                rgba(20,22,26,.98),
                rgba(10,12,16,.98)
              );
            box-shadow: 0 12px 26px rgba(0,0,0,.18);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trainee-watch-card:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.52);
            box-shadow: 0 15px 30px rgba(0,0,0,.24);
          }

          .trainee-watch-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 14px;
          }

          .trainee-watch-symbol {
            color: #f4d35e;
            font-size: 25px;
            font-weight: 900;
            letter-spacing: .4px;
            line-height: 1;
          }

          .trainee-watch-company {
            margin-top: 6px;
            color: #d7d9de;
            font-size: 13px;
            font-weight: 800;
          }

          .trainee-watch-status {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            border: 1px solid rgba(255,255,255,.10);
            white-space: nowrap;
          }

          .trainee-watch-status.support,
          .trainee-watch-status.ready {
            color: #69e58c;
            background: rgba(105,229,140,.07);
            border-color: rgba(105,229,140,.25);
          }

          .trainee-watch-status.resistance {
            color: #ff8a8a;
            background: rgba(255,107,107,.07);
            border-color: rgba(255,107,107,.25);
          }

          .trainee-watch-status.waiting,
          .trainee-watch-status.watching {
            color: #f4d35e;
            background: rgba(244,211,94,.06);
            border-color: rgba(244,211,94,.22);
          }

          .trainee-watch-status.paused {
            color: #aeb1b8;
            background: rgba(174,177,184,.05);
            border-color: rgba(174,177,184,.20);
          }

          .trainee-watch-level {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 11px 12px;
            margin-bottom: 12px;
            border-radius: 11px;
            border: 1px solid rgba(216,170,25,.12);
            background: rgba(216,170,25,.025);
          }

          .trainee-watch-level span {
            color: #8f939c;
            font-size: 11px;
          }

          .trainee-watch-level strong {
            color: #fff;
            font-size: 15px;
          }

          .trainee-watch-note {
            flex: 1;
            color: #eceef2;
            font-size: 14px;
            line-height: 1.9;
            white-space: pre-wrap;
          }

          .trainee-watch-footer {
            margin-top: 14px;
            padding-top: 12px;
            border-top: 1px solid rgba(255,255,255,.055);
            color: #aeb3bc;
            font-size: 11px;
            line-height: 1.8;
          }

          .trainee-watch-updated {
            display: flex;
            align-items: center;
            gap: 7px;
            flex-wrap: wrap;
          }

          .trainee-watch-updated strong {
            color: #f4d35e;
            font-weight: 1000;
          }

          .trainee-watch-actions {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            flex-shrink: 0;
          }

          .trainee-favorite-form {
            margin: 0;
          }

          .trainee-favorite-button {
            width: 38px;
            height: 38px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.28);
            background: rgba(216,170,25,.055);
            color: #8f939c;
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
            transition:
              transform .14s ease,
              color .18s ease,
              background .18s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trainee-favorite-button:hover {
            transform: translateY(-1px);
            color: #f4d35e;
            border-color: rgba(244,211,94,.62);
            background: rgba(216,170,25,.12);
          }

          .trainee-favorite-button:active {
            transform: scale(.95);
          }

          .trainee-favorite-button.active {
            color: #f4d35e;
            border-color: rgba(244,211,94,.56);
            background: rgba(216,170,25,.13);
            box-shadow: 0 0 16px rgba(216,170,25,.12);
          }

          .trainee-watch-empty {
            padding: 40px 20px;
            border-radius: 15px;
            border: 1px solid rgba(216,170,25,.16);
            background: rgba(255,255,255,.018);
            color: #b7bac1;
            text-align: center;
            line-height: 1.9;
          }

          @media (max-width: 1150px) {
            .trainee-watchlist-grid {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }
          }

          @media (max-width: 760px) {
            .trainee-watchlist-page {
              padding: 14px;
            }

            .trainee-watchlist-grid {
              grid-template-columns: 1fr;
            }

            .trainee-watch-card {
              min-height: 0;
            }
          }

          @media (max-width: 460px) {
            .trainee-watch-top {
              flex-direction: column;
              align-items: stretch;
            }

            .trainee-watch-status {
              align-self: flex-start;
            }
          }
        `}</style>

        <div className="trainee-watchlist-hero">
          <h2>◉ قائمة المراقبة</h2>
          <p>
            شركات من اختيار التداول الذهبي نتابعها قبل الدخول.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="trainee-watch-empty">
            لا توجد شركات ظاهرة في قائمة المراقبة حاليًا.
          </div>
        ) : (
          <div className="trainee-watchlist-grid">
            {items.map((item) => (
              <article
                key={item.id}
                className="trainee-watch-card"
              >
                <div className="trainee-watch-top">
                  <div>
                    <div className="trainee-watch-symbol">
                      {item.symbol}
                    </div>

                    <div className="trainee-watch-company">
                      {item.company_name || ""}
                    </div>
                  </div>

                  <div className="trainee-watch-actions">
                    <form
                      action={toggleFavorite}
                      className="trainee-favorite-form"
                    >
                      <input
                        type="hidden"
                        name="item_id"
                        value={item.id}
                      />
                      <input
                        type="hidden"
                        name="favorite_action"
                        value={
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "remove"
                            : "add"
                        }
                      />
                      <button
                        type="submit"
                        className={`trainee-favorite-button ${
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "active"
                            : ""
                        }`}
                        title={
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "إزالة من المفضلة"
                            : "إضافة إلى المفضلة"
                        }
                        aria-label={
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "إزالة من المفضلة"
                            : "إضافة إلى المفضلة"
                        }
                      >
                        {favoriteIds.has(
                          String(item.id)
                        )
                          ? "★"
                          : "☆"}
                      </button>
                    </form>

                    <span
                      className={`trainee-watch-status ${statusClass(
                        item.watch_status
                      )}`}
                    >
                      <span>
                        {statusEmoji(
                          item.watch_status
                        )}
                      </span>
                      {statusLabel(
                        item.watch_status
                      )}
                    </span>
                  </div>
                </div>

                {item.important_level ? (
                  <div className="trainee-watch-level">
                    <span>المستوى المهم</span>
                    <strong>
                      {item.important_level}
                    </strong>
                  </div>
                ) : null}

                <div className="trainee-watch-note">
                  {item.note ||
                    "تحت المراقبة حاليًا."}
                </div>

                <div className="trainee-watch-footer">
                  <div className="trainee-watch-updated">
                    <span aria-hidden="true">🕒</span>
                    <span>
                      <strong>آخر تحديث للحالة:</strong>{" "}
                      {formatStatusUpdatedAt(
                        item.status_updated_at
                      )}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
