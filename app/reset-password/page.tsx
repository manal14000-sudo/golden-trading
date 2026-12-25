import Image from "next/image";
import { BackArrow } from "@/components/back-arrow";
import Link from "next/link";

import { updatePassword } from "./actions";
import ResetPasswordSubmitButton from "./submit-button";

type SearchParams = {
  error?: string;
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;

  return (
    <main className="auth-page">
      <style>{`
        .reset-card {
          width: min(92vw, 500px);
        }

        .reset-description {
          line-height: 1.8;
          margin-bottom: 18px;
        }

        .reset-form {
          display: grid;
          gap: 14px;
        }

        .reset-form .field {
          display: grid;
          gap: 7px;
        }

        .reset-form label {
          font-size: 14px;
          font-weight: 700;
        }

        .reset-form input {
          width: 100%;
          box-sizing: border-box;
        }

        .reset-error {
          margin: 14px 0;
          padding: 13px 14px;
          border-radius: 10px;
          border: 1px solid rgba(255, 90, 90, 0.40);
          background: rgba(180, 30, 30, 0.10);
          color: #ffaaaa;
          text-align: center;
          font-size: 14px;
          line-height: 1.8;
        }

        .reset-submit-button {
          width: 100%;
          cursor: pointer;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            box-shadow 0.18s ease;
        }

        .reset-submit-button:hover:not(:disabled) {
          filter: brightness(1.12);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.18);
        }

        .reset-submit-button:active:not(:disabled) {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.9);
        }

        .reset-submit-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          transform: none;
        }

        .back-login {
          display: block;
          margin-top: 20px;
          text-align: center;
          color: #d8aa19;
          text-decoration: none;
        }

        .back-login:hover {
          color: #f3d56b;
          text-decoration: underline;
        }

        @media (max-width: 600px) {
          .reset-card {
            width: calc(100% - 28px);
            max-width: 460px;
          }
        }
      `}</style>

      <section className="auth-card reset-card">
        <div className="logo-row">
          <span className="gt-tiger" data-tiger>
            <Image
              src="/tiger-logo.png"
              alt="شعار التداول الذهبي"
              width={68}
              height={68}
              className="brand-logo"
              priority
            />
          </span>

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

        <h2>إنشاء كلمة مرور جديدة</h2>

        <p className="muted reset-description">
          أدخل كلمة المرور الجديدة ثم أعد كتابتها
          للتأكيد.
        </p>

        {p.error ? (
          <div className="reset-error">
            {p.error}
          </div>
        ) : null}

        <form
          className="reset-form"
          action={updatePassword}
        >
          <div className="field">
            <label htmlFor="password">
              كلمة المرور الجديدة
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="confirm_password">
              تأكيد كلمة المرور الجديدة
            </label>

            <input
              id="confirm_password"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <ResetPasswordSubmitButton />
        </form>

        <Link
          href="/login"
          className="back-login gt-back-pill gt-back-center"
        >
          <BackArrow />
          العودة إلى تسجيل الدخول
        </Link>
      </section>
    </main>
  );
}
