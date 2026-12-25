import Image from "next/image";
import Link from "next/link";

import { signup } from "./actions";
import SignupSubmitButton from "./submit-button";

type SearchParams = {
  error?: string;
  success?: string;
  approved?: string;
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;

  const isSuccess = p.success === "1";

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

        .required-star {
          color: #ff6b6b;
          margin-right: 4px;
          font-weight: 900;
        }

        .signup-form input,
        .signup-form select {
          width: 100%;
          box-sizing: border-box;
        }

        .phone-row {
          display: grid;
          grid-template-columns: 165px 1fr;
          gap: 8px;
          direction: ltr;
        }

        .country-select {
          height: 46px;
          border-radius: 10px;
          border: 1px solid rgba(212, 175, 55, 0.35);
          background: #111318;
          color: #fff;
          padding: 0 10px;
          font-size: 14px;
          cursor: pointer;
        }

        .phone-input {
          height: 46px;
          border-radius: 10px;
          border: 1px solid rgba(212, 175, 55, 0.35);
          background: #111318;
          color: #fff;
          padding: 0 12px;
          direction: ltr;
          text-align: left;
        }

        .phone-hint {
          color: #9ca3af;
          font-size: 12px;
          line-height: 1.6;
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

        .success-message {
          margin: 14px 0;
          padding: 13px 14px;
          border-radius: 10px;
          border: 1px solid rgba(70, 190, 110, 0.45);
          background: rgba(70, 190, 110, 0.10);
          color: #9ee2b5;
          font-size: 14px;
          line-height: 1.8;
          text-align: center;
        }

        .error-message {
          margin: 14px 0;
          padding: 13px 14px;
          border-radius: 10px;
          border: 1px solid rgba(255, 90, 90, 0.40);
          background: rgba(180, 30, 30, 0.10);
          color: #ffaaaa;
          font-size: 14px;
          line-height: 1.8;
          text-align: center;
        }

        .signup-button {
          width: 100%;
          cursor: pointer;
          transition:
            transform 0.12s ease,
            filter 0.18s ease,
            box-shadow 0.18s ease;
        }

        .signup-button:hover:not(:disabled) {
          filter: brightness(1.12);
          transform: translateY(-1px);
          box-shadow: 0 8px 22px rgba(212, 175, 55, 0.18);
        }

        .signup-button:active:not(:disabled) {
          transform: translateY(1px) scale(0.98);
          filter: brightness(0.9);
        }

        .signup-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          transform: none;
        }

        .back-login {
          display: block;
          margin-top: 18px;
          text-align: center;
          color: #d4af37;
          text-decoration: none;
          font-size: 14px;
          transition:
            color 0.18s ease,
            transform 0.12s ease;
        }

        .back-login:hover {
          color: #f3d56b;
          text-decoration: underline;
        }

        @media (max-width: 600px) {
          .signup-card {
            width: calc(100% - 28px);
          }

          .phone-row {
            grid-template-columns: 145px 1fr;
          }

          .country-select {
            font-size: 13px;
          }
        }
      `}</style>

      <section className="auth-card signup-card">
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

        <h2 className="signup-title">
          طلب عضوية جديدة
        </h2>

        <p className="muted signup-description">
          أنشئ حسابك لإرسال طلب الانضمام إلى البرنامج التدريبي.
        </p>

        {isSuccess ? (
          <div className="success-message">
            {p.approved === "1" ? (
              <>
                ✅ تم قبول عضويتك في التداول الذهبي.
                <br />
                افتح رسالة التفعيل التي وصلتك على بريدك الإلكتروني
                (وتحقق من البريد المهمل)، واضغط زر التفعيل ثم سجّل دخولك.
                <br />
                إذا لم يعمل الزر، اكتب رمز التفعيل الموجود في الرسالة
                في صفحة تسجيل الدخول.
              </>
            ) : (
              <>
                ✅ تم استلام طلب العضوية بنجاح.
                <br />
                يرجى مراجعة بريدك الإلكتروني لتأكيد الحساب،
                وبعد ذلك تبقى العضوية بانتظار موافقة الإدارة.
                <br />
                إذا لم يعمل زر الرسالة، اكتب رمز التفعيل في صفحة تسجيل الدخول.
              </>
            )}
          </div>
        ) : null}

        {p.error ? (
          <div className="error-message">
            {p.error}
          </div>
        ) : null}

        {!isSuccess ? (
          <form
            className="signup-form"
            action={signup}
          >
            <div className="field">
              <label htmlFor="full_name">
                الاسم الكامل
                <span className="required-star">*</span>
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
              <label htmlFor="phone">
                رقم الجوال
                <span className="required-star">*</span>
              </label>

              <div className="phone-row">
                <select
                  id="country_code"
                  name="country_code"
                  defaultValue="+966"
                  className="country-select"
                  aria-label="مفتاح الدولة"
                >
                  <option value="+966">
                    🇸🇦 السعودية +966
                  </option>

                  <option value="+965">
                    🇰🇼 الكويت +965
                  </option>

                  <option value="+973">
                    🇧🇭 البحرين +973
                  </option>

                  <option value="+971">
                    🇦🇪 الإمارات +971
                  </option>

                  <option value="+974">
                    🇶🇦 قطر +974
                  </option>

                  <option value="+968">
                    🇴🇲 عُمان +968
                  </option>

                  <option value="+962">
                    🇯🇴 الأردن +962
                  </option>

                  <option value="+20">
                    🇪🇬 مصر +20
                  </option>
                </select>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  inputMode="tel"
                  placeholder="05XXXXXXXX"
                  minLength={7}
                  maxLength={20}
                  className="phone-input"
                />
              </div>

              <div className="phone-hint">
                اختر الدولة ثم اكتب رقم الجوال المحلي.
              </div>
            </div>

            <div className="field">
              <label htmlFor="email">
                البريد الإلكتروني
                <span className="required-star">*</span>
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
                <span className="required-star">*</span>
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
                <span className="required-star">*</span>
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
              <Link href="/memberships" style={{ color: "#f4d35e", fontWeight: 800 }}>
                💎 العضويات والأسعار وآلية الاشتراك
              </Link>
              <br />
              بعد إنشاء الحساب سيتم إرسال رسالة لتأكيد البريد الإلكتروني.
              وبعد التأكيد تبقى العضوية بانتظار موافقة الإدارة قبل السماح
              بالدخول إلى المحتوى التدريبي.
            </div>

            <SignupSubmitButton />
          </form>
        ) : null}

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
