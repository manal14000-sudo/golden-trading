import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { EliteCompanyLogoUpload } from "@/components/elite-company-logo-upload";

type EliteCompany = {
  id: string;
  symbol: string;
  sector: string | null;
  logo_path: string | null;
  priority: number;
  created_at: string;
  updated_at: string;
};

async function requireAdmin() {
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

  return {
    supabase,
    user,
    profile,
  };
}

export default async function EliteCompaniesPage() {
  const {
    supabase,
    user,
    profile,
  } = await requireAdmin();

  const {
    data: companiesData,
    error: companiesError,
  } = await supabase
    .from("elite_companies")
    .select(`
      id,
      symbol,
      sector,
      logo_path,
      priority,
      created_at,
      updated_at
    `)
    .order("priority", {
      ascending: true,
    });

  if (companiesError) {
    throw new Error(
      "تعذر قراءة قائمة النخبة: " +
        companiesError.message
    );
  }

  const companies =
    (companiesData || []) as EliteCompany[];

  async function addEliteCompany(
    formData: FormData
  ) {
    "use server";

    const {
      supabase,
    } = await requireAdmin();

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    const sector =
      String(
        formData.get("sector") || ""
      ).trim() || null;

    const priority = Number(
      formData.get("priority")
    );

    const logoPath =
      String(
        formData.get("logo_path") || ""
      ).trim() || null;

    if (!symbol) {
      throw new Error(
        "رمز الشركة مطلوب."
      );
    }

    if (
      !Number.isInteger(priority) ||
      priority < 1 ||
      priority > 30
    ) {
      throw new Error(
        "ترتيب الأهمية يجب أن يكون من 1 إلى 30."
      );
    }

    const {
      data: existingSymbol,
    } = await supabase
      .from("elite_companies")
      .select("id")
      .eq("symbol", symbol)
      .maybeSingle();

    if (existingSymbol) {
      throw new Error(
        "هذه الشركة موجودة بالفعل في قائمة النخبة."
      );
    }

    const {
      data: existingPriority,
    } = await supabase
      .from("elite_companies")
      .select("symbol")
      .eq("priority", priority)
      .maybeSingle();

    if (existingPriority) {
      throw new Error(
        `ترتيب الأهمية رقم ${priority} مستخدم بالفعل لشركة ${existingPriority.symbol}.`
      );
    }

    const { error } = await supabase
      .from("elite_companies")
      .insert({
        symbol,
        sector,
        logo_path: logoPath,
        priority,
        updated_at:
          new Date().toISOString(),
      });

    if (error) {
      throw new Error(
        "تعذر إضافة الشركة: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/elite-companies"
    );
    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  async function updateEliteCompany(
    formData: FormData
  ) {
    "use server";

    const {
      supabase,
    } = await requireAdmin();

    const companyId = String(
      formData.get("company_id") || ""
    ).trim();

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    const sector =
      String(
        formData.get("sector") || ""
      ).trim() || null;

    const newPriority = Number(
      formData.get("priority")
    );

    const logoPath =
      String(
        formData.get("logo_path") || ""
      ).trim() || null;

    if (!companyId || !symbol) {
      throw new Error(
        "بيانات الشركة غير مكتملة."
      );
    }

    if (
      !Number.isInteger(newPriority) ||
      newPriority < 1 ||
      newPriority > 30
    ) {
      throw new Error(
        "ترتيب الأهمية يجب أن يكون من 1 إلى 30."
      );
    }

    const {
      data: currentCompany,
      error: currentError,
    } = await supabase
      .from("elite_companies")
      .select("id, symbol, priority, logo_path")
      .eq("id", companyId)
      .maybeSingle();

    if (
      currentError ||
      !currentCompany
    ) {
      throw new Error(
        "تعذر العثور على الشركة الحالية."
      );
    }

    const {
      data: duplicateSymbol,
    } = await supabase
      .from("elite_companies")
      .select("id")
      .eq("symbol", symbol)
      .neq("id", companyId)
      .maybeSingle();

    if (duplicateSymbol) {
      throw new Error(
        "رمز الشركة مستخدم بالفعل في قائمة النخبة."
      );
    }

    if (
      currentCompany.priority !==
      newPriority
    ) {
      const {
        data: occupiedPriority,
      } = await supabase
        .from("elite_companies")
        .select("id, priority")
        .eq("priority", newPriority)
        .maybeSingle();

      if (
        occupiedPriority &&
        occupiedPriority.id !== companyId
      ) {
        const tempPriority = -1;

        const { error: tempError } =
          await supabase
            .from("elite_companies")
            .update({
              priority: tempPriority,
              updated_at:
                new Date().toISOString(),
            })
            .eq(
              "id",
              occupiedPriority.id
            );

        if (tempError) {
          throw new Error(
            "تعذر إعادة ترتيب الشركات: " +
              tempError.message
          );
        }

        const { error: moveError } =
          await supabase
            .from("elite_companies")
            .update({
              symbol,
              sector,
              logo_path: logoPath,
              priority: newPriority,
              updated_at:
                new Date().toISOString(),
            })
            .eq("id", companyId);

        if (moveError) {
          await supabase
            .from("elite_companies")
            .update({
              priority: newPriority,
            })
            .eq(
              "id",
              occupiedPriority.id
            );

          throw new Error(
            "تعذر تعديل الشركة: " +
              moveError.message
          );
        }

        const {
          error: swapBackError,
        } = await supabase
          .from("elite_companies")
          .update({
            priority:
              currentCompany.priority,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            occupiedPriority.id
          );

        if (swapBackError) {
          throw new Error(
            "تم تعديل الشركة لكن تعذر إكمال تبديل الترتيب: " +
              swapBackError.message
          );
        }
      } else {
        const { error } =
          await supabase
            .from("elite_companies")
            .update({
              symbol,
              sector,
              logo_path: logoPath,
              priority: newPriority,
              updated_at:
                new Date().toISOString(),
            })
            .eq("id", companyId);

        if (error) {
          throw new Error(
            "تعذر تعديل الشركة: " +
              error.message
          );
        }
      }
    } else {
      const { error } = await supabase
        .from("elite_companies")
        .update({
          symbol,
          sector,
          logo_path: logoPath,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", companyId);

      if (error) {
        throw new Error(
          "تعذر تعديل الشركة: " +
            error.message
        );
      }
    }

    if (
      currentCompany.logo_path &&
      currentCompany.logo_path !== logoPath
    ) {
      const {
        error: removeOldLogoError,
      } = await supabase.storage
        .from("elite-company-logos")
        .remove([
          currentCompany.logo_path,
        ]);

      if (removeOldLogoError) {
        console.error(
          "ELITE COMPANY OLD LOGO REMOVE ERROR:",
          removeOldLogoError
        );
      }
    }

    revalidatePath(
      "/admin/elite-companies"
    );
    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  async function deleteEliteCompany(
    formData: FormData
  ) {
    "use server";

    const {
      supabase,
    } = await requireAdmin();

    const companyId = String(
      formData.get("company_id") || ""
    ).trim();

    if (!companyId) {
      throw new Error(
        "معرّف الشركة غير موجود."
      );
    }

    const {
      data: companyToDelete,
      error: readCompanyError,
    } = await supabase
      .from("elite_companies")
      .select("logo_path")
      .eq("id", companyId)
      .maybeSingle();

    if (readCompanyError) {
      throw new Error(
        "تعذر قراءة شعار الشركة قبل الحذف: " +
          readCompanyError.message
      );
    }

    const { error } = await supabase
      .from("elite_companies")
      .delete()
      .eq("id", companyId);

    if (error) {
      throw new Error(
        "تعذر حذف الشركة: " +
          error.message
      );
    }

    if (companyToDelete?.logo_path) {
      const {
        error: removeLogoError,
      } = await supabase.storage
        .from("elite-company-logos")
        .remove([
          companyToDelete.logo_path,
        ]);

      if (removeLogoError) {
        console.error(
          "ELITE COMPANY LOGO REMOVE ERROR:",
          removeLogoError
        );
      }
    }

    revalidatePath(
      "/admin/elite-companies"
    );
    revalidatePath(
      "/dashboard/elite-companies"
    );
  }

  const nextPriority =
    companies.length === 0
      ? 1
      : Math.min(
          30,
          Math.max(
            ...companies.map(
              (company) =>
                company.priority
            )
          ) + 1
        );

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="elite-page">
        <style>{`
          .elite-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .elite-hero {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 18px;
          }

          .elite-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .elite-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .elite-count {
            min-width: 135px;
            padding: 13px 16px;
            border-radius: 13px;
            text-align: center;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .26
              );
            background:
              rgba(
                216,
                170,
                25,
                .05
              );
          }

          .elite-count span {
            display: block;
            color: #aeb1b8;
            font-size: 12px;
            margin-bottom: 5px;
          }

          .elite-count strong {
            color: #f4d35e;
            font-size: 28px;
          }

          .elite-panel {
            padding: 18px;
            margin-bottom: 18px;
            border-radius: 16px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .20
              );
            background:
              rgba(
                255,
                255,
                255,
                .018
              );
          }

          .elite-panel h3 {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .elite-form {
            display: grid;
            grid-template-columns:
              minmax(160px, .8fr)
              minmax(210px, 1.2fr)
              minmax(150px, .65fr)
              minmax(240px, 1.2fr)
              auto;
            gap: 12px;
            align-items: end;
          }

          .elite-field {
            display: block;
            color: #f1f2f4;
            font-weight: 800;
            font-size: 13px;
          }

          .elite-input {
            width: 100%;
            box-sizing: border-box;
            margin-top: 6px;
            padding: 11px 12px;
            border-radius: 10px;
            border:
              1px solid
              #4a3b20;
            background: #0d0f13;
            color: #fff;
            outline: none;
          }

          .elite-input:focus {
            border-color: #d8aa19;
            box-shadow:
              0 0 0 2px
              rgba(
                216,
                170,
                25,
                .10
              );
          }

          .elite-add {
            min-height: 43px;
            padding: 0 18px;
            border-radius: 10px;
            border:
              1px solid
              #8b6d18;
            background:
              linear-gradient(
                180deg,
                #4d3d12,
                #33290e
              );
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
          }

          .elite-note {
            margin: 11px 0 0;
            color: #858a94;
            font-size: 11px;
            line-height: 1.7;
          }

          .elite-grid {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
          }

          .elite-card {
            position: relative;
            min-width: 0;
            padding: 14px;
            border-radius: 14px;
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
                  26,
                  .98
                ),
                rgba(
                  10,
                  12,
                  16,
                  .98
                )
              );
            box-shadow:
              0 10px 24px
              rgba(
                0,
                0,
                0,
                .15
              );
          }

          .elite-rank {
            position: absolute;
            top: 12px;
            left: 12px;
            min-width: 31px;
            height: 31px;
            padding: 0 7px;
            border-radius: 999px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .32
              );
            background:
              rgba(
                244,
                211,
                94,
                .09
              );
            color: #f4d35e;
            font-size: 13px;
            font-weight: 900;
          }

          .elite-company-head {
            display: flex;
            align-items: center;
            gap: 11px;
            padding-left: 42px;
          }

          .elite-logo-wrap {
            width: 48px;
            height: 48px;
            flex: 0 0 48px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: visible;
            border-radius: 0;
            border: 0;
            background: transparent;
            box-shadow: none;
          }

          .elite-logo-wrap img {
            width: 38px;
            height: 38px;
            max-width: 38px;
            max-height: 38px;
            object-fit: contain;
            display: block;
            padding: 0;
            margin: 0;
            background: transparent;
          }

          .elite-logo-fallback {
            color: #f4d35e;
            font-size: 21px;
            font-weight: 950;
          }

          .elite-symbol {
            color: #fff;
            font-size: 25px;
            font-weight: 950;
            letter-spacing: .7px;
          }

          .elite-sector {
            margin-top: 7px;
            color: #c7cad0;
            font-size: 13px;
            font-weight: 700;
            min-height: 20px;
          }

          .elite-sector.empty {
            color: #666b74;
          }

          .elite-card-actions {
            display: flex;
            align-items: center;
            gap: 7px;
            margin-top: 12px;
            padding-top: 11px;
            border-top:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
          }

          .elite-edit-details {
            position: relative;
          }

          .elite-edit-summary,
          .elite-delete {
            border-radius: 8px;
            padding: 7px 10px;
            font-size: 12px;
            font-weight: 850;
            cursor: pointer;
            white-space: nowrap;
          }

          .elite-edit-summary {
            display: inline-block;
            list-style: none;
            color: #ffd84d;
            border:
              1px solid
              #75601f;
            background: #3b3012;
          }

          .elite-edit-summary::-webkit-details-marker {
            display: none;
          }

          .elite-delete {
            color: #ff9a9a;
            border:
              1px solid
              rgba(
                255,
                100,
                100,
                .28
              );
            background:
              rgba(
                180,
                40,
                40,
                .11
              );
          }

          .elite-edit-box {
            position: absolute;
            z-index: 30;
            top: 38px;
            right: 0;
            width: 280px;
            max-width:
              min(280px, 80vw);
            padding: 13px;
            border-radius: 12px;
            border:
              1px solid
              #6a5620;
            background: #111318;
            box-shadow:
              0 12px 30px
              rgba(
                0,
                0,
                0,
                .5
              );
          }

          .elite-edit-box label {
            display: block;
            color: #f1f2f4;
            font-size: 12px;
            font-weight: 800;
            margin-bottom: 9px;
          }

          .elite-save {
            width: 100%;
            margin-top: 4px;
            min-height: 39px;
            border-radius: 9px;
            border:
              1px solid
              #80691f;
            background: #443613;
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
          }

          .elite-empty {
            padding: 34px 16px;
            text-align: center;
            color: #aeb1b8;
            border:
              1px dashed
              rgba(
                216,
                170,
                25,
                .20
              );
            border-radius: 13px;
          }

          @media (
            max-width: 1250px
          ) {
            .elite-grid {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }

            .elite-form {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }
          }

          @media (
            max-width: 900px
          ) {
            .elite-page {
              padding: 18px;
            }

            .elite-hero {
              align-items: stretch;
              flex-direction: column;
            }

            .elite-count {
              width: 100%;
              box-sizing: border-box;
            }

            .elite-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }
          }

          @media (
            max-width: 620px
          ) {
            .elite-page {
              padding: 14px;
            }

            .elite-form,
            .elite-grid {
              grid-template-columns: 1fr;
            }

            .elite-edit-box {
              right: auto;
              left: 0;
            }
          }
        `}</style>

        <div className="elite-hero">
          <div>
            <h2>
              🏆 قائمة النخبة
            </h2>

            <p>
              الشركات المختارة للمتابعة،
              مرتبة حسب الأهمية من 1 إلى 30.
            </p>
          </div>

          <div className="elite-count">
            <span>
              عدد الشركات
            </span>
            <strong>
              {companies.length} / 30
            </strong>
          </div>
        </div>

        <div className="elite-panel">
          <h3>
            ➕ إضافة شركة
          </h3>

          <form
            action={addEliteCompany}
            className="elite-form"
          >
            <label className="elite-field">
              رمز الشركة *
              <input
                name="symbol"
                required
                maxLength={12}
                placeholder="NVDA"
                className="elite-input"
              />
            </label>

            <label className="elite-field">
              القطاع — اختياري
              <input
                name="sector"
                placeholder="مثال: التكنولوجيا"
                className="elite-input"
              />
            </label>

            <label className="elite-field">
              ترتيب الأهمية *
              <input
                name="priority"
                type="number"
                min={1}
                max={30}
                required
                defaultValue={
                  nextPriority
                }
                className="elite-input"
              />
            </label>

            <div className="elite-field">
              شعار الشركة — اختياري
              <EliteCompanyLogoUpload
                userId={user.id}
                name="logo_path"
                label="🖼️ رفع شعار الشركة"
              />
            </div>

            <button
              type="submit"
              className="elite-add"
            >
              إضافة للقائمة
            </button>
          </form>

          <p className="elite-note">
            الرقم 1 هو الأعلى أهمية.
            لا يمكن تكرار رمز الشركة أو
            استخدام نفس رقم الترتيب لشركتين.
          </p>
        </div>

        <div className="elite-panel">
          <h3>
            🏆 الشركات حسب الأهمية
          </h3>

          {companies.length === 0 ? (
            <div className="elite-empty">
              لم تتم إضافة أي شركة إلى
              قائمة النخبة حتى الآن.
            </div>
          ) : (
            <div className="elite-grid">
              {companies.map(
                (company) => (
                  <article
                    key={company.id}
                    className="elite-card"
                  >
                    <span className="elite-rank">
                      #{company.priority}
                    </span>

                    <div className="elite-company-head">
                      <div className="elite-logo-wrap">
                        {company.logo_path ? (
                          <img
                            src={
                              supabase.storage
                                .from("elite-company-logos")
                                .getPublicUrl(
                                  company.logo_path
                                ).data.publicUrl
                            }
                            alt={`شعار ${company.symbol}`}
                            loading="lazy"
                          />
                        ) : (
                          <span className="elite-logo-fallback">
                            {company.symbol
                              .slice(0, 1)}
                          </span>
                        )}
                      </div>

                      <div className="elite-symbol">
                        {company.symbol}
                      </div>
                    </div>

                    <div
                      className={`elite-sector ${
                        company.sector
                          ? ""
                          : "empty"
                      }`}
                    >
                      {company.sector ||
                        "بدون قطاع"}
                    </div>

                    <div className="elite-card-actions">
                      <details className="elite-edit-details">
                        <summary className="elite-edit-summary">
                          ✏️ تعديل
                        </summary>

                        <div className="elite-edit-box">
                          <form
                            action={
                              updateEliteCompany
                            }
                          >
                            <input
                              type="hidden"
                              name="company_id"
                              value={
                                company.id
                              }
                            />

                            <label>
                              رمز الشركة
                              <input
                                name="symbol"
                                required
                                defaultValue={
                                  company.symbol
                                }
                                className="elite-input"
                              />
                            </label>

                            <label>
                              القطاع
                              <input
                                name="sector"
                                defaultValue={
                                  company.sector ||
                                  ""
                                }
                                className="elite-input"
                              />
                            </label>

                            <label>
                              ترتيب الأهمية
                              <input
                                name="priority"
                                type="number"
                                min={1}
                                max={30}
                                required
                                defaultValue={
                                  company.priority
                                }
                                className="elite-input"
                              />
                            </label>

                            <label>
                              شعار الشركة
                              <EliteCompanyLogoUpload
                                userId={user.id}
                                name="logo_path"
                                label={
                                  company.logo_path
                                    ? "🖼️ الشعار الحالي — حذف أو استبدال"
                                    : "🖼️ إضافة شعار"
                                }
                                initialPath={
                                  company.logo_path
                                }
                              />
                            </label>

                            <button
                              type="submit"
                              className="elite-save"
                            >
                              💾 حفظ التعديل
                            </button>
                          </form>
                        </div>
                      </details>

                      <form
                        action={
                          deleteEliteCompany
                        }
                      >
                        <input
                          type="hidden"
                          name="company_id"
                          value={
                            company.id
                          }
                        />

                        <button
                          type="submit"
                          className="elite-delete"
                        >
                          🗑 حذف
                        </button>
                      </form>
                    </div>
                  </article>
                )
              )}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
