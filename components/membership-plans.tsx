import Link from "next/link";
import {
  PLAN_FEATURES,
  planDiscount,
  riyalText,
  usdText,
  type FeatureCell,
  type PlanInfo,
  type PlanKey,
} from "@/lib/membership/plans";

// بطاقات العضويات وجدول المقارنة — مشتركة بين صفحة العضويات العامة وصفحة «عضويتي والاشتراك»

type Action = (formData: FormData) => Promise<void>;

export function MembershipPlanCards({
  plans,
  requestAction,
  currentPlan,
  requestedPlan,
}: {
  plans: PlanInfo[];
  requestAction?: Action;
  currentPlan?: string | null;
  requestedPlan?: string | null;
}) {
  return (
    <>
    <div className="plans-grid">
      {plans.map((plan) => {
        const discount = planDiscount(plan);
        const isCurrent = currentPlan === plan.key;
        const isRequested = requestedPlan === plan.key;

        return (
          <section
            key={plan.key}
            className={`plan ${plan.key}${isCurrent ? " is-current" : ""}${isRequested ? " is-requested" : ""}`}
          >
            {isCurrent ? (
              <span className="plan-badge current">عضويتك الحالية</span>
            ) : isRequested ? (
              <span className="plan-badge requested">طلبك الحالي</span>
            ) : plan.badge ? (
              <span className="plan-badge">{plan.badge}</span>
            ) : null}

            <div className="plan-icon" aria-hidden>
              {plan.icon}
            </div>
            <div className="plan-name">{plan.name}</div>
            <div className="plan-scope">{plan.scope}</div>
            {discount > 0 ? <span className="plan-discount">خصم {discount}%</span> : null}
            {discount > 0 ? (
              <>
                <div className="plan-old">{riyalText(plan.basePrice)}</div>
                <div className="plan-old usd">{usdText(plan.basePrice)}</div>
              </>
            ) : null}
            <div className="plan-price">{riyalText(plan.offerPrice)}</div>
            <div className="plan-usd">{usdText(plan.offerPrice)}</div>
            <div className="plan-period">شهريًا</div>
            {discount > 0 ? (
              <div className="plan-save">توفير {riyalText(plan.basePrice - plan.offerPrice)}</div>
            ) : null}

            {requestAction ? (
              <form action={requestAction} className="plan-form">
                <input type="hidden" name="plan" value={plan.key} />
                <button type="submit" className="plan-cta" disabled={isRequested}>
                  {isRequested
                    ? "✓ تم إرسال الطلب"
                    : isCurrent
                      ? `تجديد العضوية ${plan.name}`
                      : `طلب العضوية ${plan.name}`}
                </button>
              </form>
            ) : (
              <Link href="/signup" className="plan-cta">
                طلب العضوية {plan.name}
              </Link>
            )}
          </section>
        );
      })}
    </div>
    <p className="plans-refund-note">⚠️ رسوم الاشتراك غير قابلة للاسترداد.</p>
    </>
  );
}

function CellValue({ value }: { value: FeatureCell }) {
  if (value === true)
    return (
      <span className="mark yes" aria-label="متاح">
        ✓
      </span>
    );
  if (value === false)
    return (
      <span className="mark no" aria-label="غير متاح">
        ✕
      </span>
    );
  return <span className="cell-text">{value}</span>;
}

export function MembershipCompareTable({ highlight }: { highlight?: PlanKey | null }) {
  const keys: PlanKey[] = ["silver", "gold", "diamond"];
  return (
    <div className="compare-wrap">
      <table className="compare">
        <thead>
          <tr>
            <th>الخدمات والمزايا</th>
            <th className={highlight === "silver" ? "hl" : ""}>🥈 الفضية</th>
            <th className={highlight === "gold" ? "hl" : ""}>👑 الذهبية</th>
            <th className={highlight === "diamond" ? "hl" : ""}>💎 الماسية</th>
          </tr>
        </thead>
        <tbody>
          {PLAN_FEATURES.map((feature) => (
            <tr key={feature.label}>
              <td>{feature.label}</td>
              {feature.values.map((value, index) => (
                <td key={index} className={highlight === keys[index] ? "hl" : ""}>
                  <CellValue value={value} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const MEMBERSHIP_PLANS_CSS = `
.plans-refund-note { margin: 10px 0 0; text-align: center; font-size: 13.5px; font-weight: 800; color: #ff9a9a; }
.plans-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.plan {
  position: relative;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 24px 18px 20px;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,.12);
  background: linear-gradient(180deg, rgba(20,22,27,.98), rgba(10,11,14,.98));
  text-align: center;
  color: #f3f0e6;
}
.plan.silver { border-color: rgba(190,198,210,.45); }
.plan.gold { border-color: rgba(216,170,25,.6); }
.plan.diamond { border-color: rgba(90,190,230,.75); box-shadow: 0 0 0 1px rgba(90,190,230,.25), 0 18px 40px rgba(40,140,200,.18); }
.plan.is-current { outline: 2px solid #55cd8c; outline-offset: 3px; }
.plan.is-requested { outline: 2px dashed #f4c542; outline-offset: 3px; }
.plan-icon { font-size: 46px; line-height: 1; }
.plan-name { font-size: 27px; font-weight: 900; }
.plan-scope { font-size: 19px; font-weight: 800; color: #f3f0e6; }
.plan-discount { padding: 4px 14px; border-radius: 999px; background: rgba(70,190,110,.18); color: #8ff0b8; font-weight: 900; font-size: 16px; }
.plan-old { color: rgba(243,240,230,.72); text-decoration: line-through; text-decoration-thickness: 2px; font-size: 18px; font-weight: 700; line-height: 1.5; }
.plan-old.usd { direction: ltr; }
.plan-price { font-size: 40px; font-weight: 900; color: #fff; margin-top: 4px; }
.plan-usd { font-size: 30px; font-weight: 900; color: #f4d35e; direction: ltr; line-height: 1.2; }
.plan-period { color: rgba(243,240,230,.8); font-size: 17px; font-weight: 700; }
.plan-save { color: #8ff0b8; font-size: 16px; font-weight: 900; }
.plan-badge {
  position: absolute; top: -12px; left: 50%; transform: translateX(-50%);
  padding: 4px 14px; border-radius: 999px;
  background: linear-gradient(135deg, #5bc6ef, #2b8fc4); color: #fff; font-weight: 900; font-size: 12.5px; white-space: nowrap;
}
.plan-badge.current { background: linear-gradient(135deg, #43c27c, #24935a); }
.plan-badge.requested { background: linear-gradient(135deg, #f4c542, #d39b12); color: #1b1300; }
.plan-form { width: 100%; margin-top: 8px; }
.plan-cta {
  width: 100%; margin-top: 8px;
  display: inline-flex; justify-content: center;
  padding: 11px 14px; border-radius: 12px; border: 0; cursor: pointer;
  background: linear-gradient(135deg, #f4c542, #d39b12); color: #1b1300;
  font-weight: 900; font-size: 17px; text-decoration: none; font-family: inherit;
}
.plan-form .plan-cta { margin-top: 0; }
.plan.diamond .plan-cta { background: linear-gradient(135deg, #5bc6ef, #2b8fc4); color: #fff; }
.plan-cta:disabled { opacity: .7; cursor: default; }
.compare-wrap { overflow-x: auto; border-radius: 16px; border: 1px solid rgba(255,255,255,.1); }
.compare { width: 100%; min-width: 620px; border-collapse: collapse; background: rgba(14,15,19,.95); color: #f3f0e6; }
.compare th, .compare td { padding: 12px 12px; border-bottom: 1px solid rgba(255,255,255,.07); text-align: center; font-size: 16px; }
.compare th { background: rgba(216,170,25,.08); color: #f4d35e; font-weight: 900; }
.compare td:first-child, .compare th:first-child { text-align: right; font-weight: 700; }
.compare tr:last-child td { border-bottom: 0; }
.compare .hl { background: rgba(85,205,140,.06); }
.mark { font-weight: 900; font-size: 19px; }
.mark.yes { color: #55cd8c; }
.mark.no { color: #e35d5d; }
.cell-text { font-weight: 800; color: rgba(243,240,230,.9); }
@media (max-width: 820px) {
  .plans-grid { grid-template-columns: 1fr; gap: 22px; }
}
`;
