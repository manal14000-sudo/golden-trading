import Image from "next/image";
import Link from "next/link";

import { login } from "./actions";
import LoginSubmitButton from "./submit-button";

type SearchParams = {
  error?: string;
  membership?: string;
  signup?: string;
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
        .login-card {
          width: min(92vw, 500px);
        }

        .login-description {
          line-height: 1.8;
          margin-bottom: 18px;
        }

        .login-form {
          display: grid;
          gap: 14px;
        }

        .login-form .field {
          display: grid;
          gap: 7px;
        }

        .login-form label {
          font-size: 14px;
          font-weight: 700;
        }

        .login-form input {
          width: 100%;
          box-sizing: border-box;
        }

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

        .signup-confirmed {
          margin: 14px 0;
          padding: 12px 14px;
          border-radius: 10px;
          text-align: center;
          color: #9ee2b5;
          background: rgba(70, 190, 110, 0.10);
          border: 1px solid rgba(70, 190, 110, 0.45);
          font-size: 14px;
          line-height: 1.8;
        }

        .remember-row {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 9px;
          margin: 2px 0 4px;
          cursor: pointer;
          user-select: none;
        }

        .remember-row input {
          width: 18px;
          height: 18px;
          accent-color: #d4af37;
          cursor: pointer;
        }

        .remember-row span {
          color: #e5e7eb;
          font-size: 14px;
        }

        .login-submit-button {
          width: 100%;
          cursor: pointer;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            box-shadow 0.18s ease;
        }

        .login-submit-button:hover:not(:disabled) {
          filter: brightness(1.12);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.18);
        }

        .login-submit-button:active:not(:disabled) {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.90);
        }

        .login-submit-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          transform: none;
        }

        .forgot-link {
          display: block;
          margin-top: 16px;
          text-align: center;
          color: #a7abb3;
          text-decoration: none;
          font-size: 14px;
          transition:
            color 0.18s ease,
            transform 0.12s ease;
        }

        .forgot-link:hover {
          color: #d4af37;
        }

        .forgot-link:active {
          transform: scale(0.98);
        }

        .divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 18px 0;
          color: #777b84;
          font-size: 13px;
        }

        .divider::before,
        .divider::after {
          content: "";
          height: 1px;
          flex: 1;
          background: rgba(212, 175, 55, 0.18);
        }

        .signup-link {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 46px;
          box-sizing: border-box;
          border-radius: 10px;
          border: 1px solid rgba(212, 175, 55, 0.55);
          color: #d4af37;
          text-decoration: none;
          font-weight: 700;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            background-color 0.18s ease,
            box-shadow 0.18s ease;
        }

        .signup-link:hover {
          color: #f3d56b;
          background: rgba(212, 175, 55, 0.08);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.12);
        }

        .signup-link:active {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.9);
        }

        @media (max-width: 600px) {
          .login-card {
            width: calc(100% - 28px);
            max-width: 460px;
          }

          .membership-message {
            font-size: 13px;
          }
        }
      `}</style>

      <section className="auth-card login-card">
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

        <p className="muted login-description">
          الدخول مخصص للمتدربين والإدارة.
        </p>

        {p.signup === "confirmed" ? (
          <div className="signup-confirmed">
            ✅ تم تأكيد البريد الإلكتروني بنجاح.
            <br />
            إذا كانت العضوية بانتظار الموافقة،
            سيتم السماح بالدخول بعد اعتمادها من الإدارة.
          </div>
        ) : null}

        {membershipNotice ? (
          <div className={membershipNotice.className}>
            {membershipNotice.text}
          </div>
        ) : null}

        {p.error ? (
          <div className="error">
            {p.error}
          </div>
        ) : null}

        <form
          className="login-form"
          action={login}
        >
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

          <LoginSubmitButton />
        </form>

        <Link
          href="/forgot-password"
          className="forgot-link"
        >
          نسيت كلمة المرور؟
        </Link>

        <div className="divider">
          أو
        </div>

        <Link
          href="/signup"
          className="signup-link"
        >
          طلب عضوية جديدة
        </Link>
      </section>
    </main>
  );
}
