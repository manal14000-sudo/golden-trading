import Image from "next/image";
import { BackArrow } from "@/components/back-arrow";
import Link from "next/link";

import { requestPasswordReset } from "./actions";
import ForgotPasswordSubmitButton from "./submit-button";

type SearchParams = {
  error?: string;
  success?: string;
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;

  const isSuccess = p.success === "1";

  return (
    <main className="auth-page">
      <style>{`
        .forgot-card {
          width: min(92vw, 500px);
        }

        .forgot-description {
          line-height: 1.8;
          margin-bottom: 18px;
        }

        .forgot-form {
          display: grid;
          gap: 14px;
        }

        .forgot-form .field {
          display: grid;
          gap: 7px;
        }

        .forgot-form label {
          font-size: 14px;
          font-weight: 700;
        }

        .forgot-form input {
          width: 100%;
          box-sizing: border-box;
        }

        .forgot-success {
          margin: 14px 0;
          padding: 13px 14px;
          border-radius: 10px;
          border: 1px solid rgba(70, 190, 110, 0.45);
          background: rgba(70, 190, 110, 0.10);
          color: #9ee2b5;
          text-align: center;
          font-size: 14px;
          line-height: 1.8;
        }

        .forgot-error {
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

        .forgot-submit-button {
          width: 100%;
          cursor: pointer;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            box-shadow 0.18s ease;
        }

        .forgot-submit-button:hover:not(:disabled) {
          filter: brightness(1.12);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.18);
        }

        .forgot-submit-button:active:not(:disabled) {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.9);
        }

        .forgot-submit-button:disabled {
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
          transition:
            color 0.18s ease,
            transform 0.12s ease;
        }

        .back-login:hover {
          color: #f3d56b;
          text-decoration: underline;
        }

        .back-login:active {
          transform: scale(0.98);
        }

        @media (max-width: 600px) {
          .forgot-card {
            width: calc(100% - 28px);
            max-width: 460px;
          }
        }
      `}</style>

      <section className="auth-card forgot-card">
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

        <h2>
          استعادة كلمة المرور
        </h2>

        <p className="muted forgot-description">
          أدخل بريدك الإلكتروني المسجل وسنرسل لك
          رابطًا آمنًا لإنشاء كلمة مرور جديدة.
        </p>

        {isSuccess ? (
          <div className="forgot-success">
            ✅ تم إرسال رابط استعادة كلمة المرور.
            <br />
            راجع بريدك الإلكتروني واضغط على رابط
            الاستعادة لإكمال العملية.
          </div>
        ) : null}

        {p.error ? (
          <div className="forgot-error">
            {p.error}
          </div>
        ) : null}

        {!isSuccess ? (
          <form
            className="forgot-form"
            action={requestPasswordReset}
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
                placeholder="example@email.com"
                required
              />
            </div>

            <ForgotPasswordSubmitButton />
          </form>
        ) : null}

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
