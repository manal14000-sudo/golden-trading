import Image from "next/image";
import { login } from "./actions";

type SearchParams = {
  error?: string;
  membership?: string;
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;

  function membershipMessage(status?: string) {
    switch (status) {
      case "pending":
        return {
          text: "⏳ عضويتك بانتظار موافقة الإدارة. سيتم السماح لك بالدخول بعد اعتماد العضوية.",
          className: "membership-message membership-pending",
        };

      case "rejected":
        return {
          text: "❌ تعذر تفعيل هذه العضوية. يرجى التواصل مع الإدارة.",
          className: "membership-message membership-rejected",
        };

      case "suspended":
        return {
          text: "⏸ العضوية موقوفة حاليًا. يرجى التواصل مع الإدارة.",
          className: "membership-message membership-suspended",
        };

      case "inactive":
        return {
          text: "⚠️ العضوية غير نشطة حاليًا. يرجى التواصل مع الإدارة.",
          className: "membership-message membership-inactive",
        };

      default:
        return null;
    }
  }

  const membershipNotice = membershipMessage(
    p.membership
  );

  return (
    <main className="auth-page">
      <style>{`
        .membership-message {
          margin: 14px 0;
          padding: 12px 14px;
          border-radius: 10px;
          text-align: center;
          font-size: 14px;
          line-height: 1.8;
        }

        .membership-pending {
          color: #f4d35e;
          background: rgba(216, 170, 25, 0.10);
          border: 1px solid rgba(216, 170, 25, 0.45);
        }

        .membership-rejected {
          color: #ff9b9b;
          background: rgba(160, 30, 30, 0.12);
          border: 1px solid rgba(255, 100, 100, 0.40);
        }

        .membership-suspended {
          color: #ffc66d;
          background: rgba(180, 100, 20, 0.12);
          border: 1px solid rgba(255, 180, 70, 0.40);
        }

        .membership-inactive {
          color: #d5d7dc;
          background: rgba(120, 120, 120, 0.10);
          border: 1px solid rgba(180, 180, 180, 0.30);
        }

        .remember-row {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 9px;
          margin: 12px 0 16px;
          cursor: pointer;
          user-select: none;
        }

        .remember-row input {
          width: 18px;
          height: 18px;
          accent-color: #d8aa19;
          cursor: pointer;
        }

        .remember-row span {
          color: #e5e7eb;
          font-size: 14px;
        }

        @media (max-width: 600px) {
          .auth-card {
            width: calc(100% - 28px);
            max-width: 460px;
          }

          .membership-message {
            font-size: 13px;
          }
        }
      `}</style>

      <section className="auth-card">
        <div className="logo-row">
          <Image
            src="/tiger-logo.png"
            alt="شعار التداول الذهبي"
            width={68}
            height={68}
            className="brand-logo"
            priority
          />

          <div>
            <h1
              className="gold"
              style={{ marginBottom: 4 }}
            >
              التداول الذهبي
            </h1>

            <div className="muted">
              تعلّم • تداول • احتراف
            </div>
          </div>
        </div>

        <h2>تسجيل الدخول</h2>

        <p className="muted">
          الدخول مخصص للمتدربين والإدارة.
        </p>

        {membershipNotice ? (
          <div
            className={
              membershipNotice.className
            }
          >
            {membershipNotice.text}
          </div>
        ) : null}

        {p.error ? (
          <div className="error">
            {p.error}
          </div>
        ) : null}

        <form action={login}>
          <div className="field">
            <label htmlFor="email">
              البريد الإلكتروني
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">
              كلمة المرور
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          <label className="remember-row">
            <input
              name="remember"
              type="checkbox"
              value="yes"
            />

            <span>
              تذكرني على هذا الجهاز
            </span>
          </label>

          <button
            className="btn"
            type="submit"
          >
            دخول المنصة
          </button>
        </form>
      </section>
    </main>
  );
}
