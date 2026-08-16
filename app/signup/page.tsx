import Image from "next/image";
import Link from "next/link";

export default function SignupPage() {
  return (
    <main className="auth-page">
      <style>{`
        .signup-card {
          width: min(92vw, 520px);
        }

        .signup-title {
          margin-top: 18px;
          margin-bottom: 8px;
        }

        .signup-description {
          line-height: 1.8;
          margin-bottom: 20px;
        }

        .signup-form {
          display: grid;
          gap: 14px;
        }

        .signup-form .field {
          display: grid;
          gap: 7px;
        }

        .signup-form label {
          font-size: 14px;
          font-weight: 700;
        }

        .signup-form input {
          width: 100%;
          box-sizing: border-box;
        }

        .membership-note {
          padding: 12px 14px;
          border-radius: 10px;
          border: 1px solid rgba(212, 175, 55, 0.35);
          background: rgba(212, 175, 55, 0.08);
          color: #e5e7eb;
          font-size: 13px;
          line-height: 1.8;
        }

        .signup-button {
          width: 100%;
          cursor: pointer;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            box-shadow 0.18s ease;
        }

        .signup-button:hover {
          filter: brightness(1.12);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.18);
        }

        .signup-button:active {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.9);
        }

        .back-login {
          display: block;
          margin-top: 18px;
          text-align: center;
          color: #d4af37;
          text-decoration: none;
          font-size: 14px;
        }

        .back-login:hover {
          text-decoration: underline;
        }
      `}</style>

      <section className="auth-card signup-card">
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
            <h1 className="gold" style={{ marginBottom: 4 }}>
              التداول الذهبي
            </h1>

            <div className="muted">
              تعلّم • تداول • احتراف
            </div>
          </div>
        </div>

        <h2 className="signup-title">
          طلب عضوية جديدة
        </h2>

        <p className="muted signup-description">
          أنشئ حسابك لإرسال طلب الانضمام إلى البرنامج التدريبي.
        </p>

        <form
          className="signup-form"
          action="/signup"
          method="post"
        >
          <div className="field">
            <label htmlFor="full_name">
              الاسم الكامل
            </label>

            <input
              id="full_name"
              name="full_name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
            />
          </div>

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
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>

          <div className="field">
            <label htmlFor="confirm_password">
              تأكيد كلمة المرور
            </label>

            <input
              id="confirm_password"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>

          <div className="membership-note">
            بعد إنشاء الحساب سيتم إرسال رسالة لتأكيد البريد الإلكتروني،
            وتبقى العضوية بانتظار موافقة الإدارة قبل السماح بالدخول إلى
            المحتوى التدريبي.
          </div>

          <button
            className="btn signup-button"
            type="submit"
          >
            إرسال طلب العضوية
          </button>
        </form>

        <Link
          href="/login"
          className="back-login"
        >
          لديك حساب بالفعل؟ تسجيل الدخول
        </Link>
      </section>
    </main>
  );
}
