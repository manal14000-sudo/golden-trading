import Image from "next/image";
import Link from "next/link";

export default function ForgotPasswordPage() {
  return (
    <main className="auth-page">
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
            <h1 className="gold" style={{ marginBottom: 4 }}>
              التداول الذهبي
            </h1>

            <div className="muted">
              تعلّم • تداول • احتراف
            </div>
          </div>
        </div>

        <h2>استعادة كلمة المرور</h2>

        <p className="muted">
          أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإنشاء كلمة مرور جديدة.
        </p>

        <form>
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

          <button className="btn" type="submit">
            إرسال رابط الاستعادة
          </button>
        </form>

        <div
          style={{
            textAlign: "center",
            marginTop: 20,
          }}
        >
          <Link
            href="/login"
            style={{
              color: "#d8aa19",
              textDecoration: "none",
            }}
          >
            العودة إلى تسجيل الدخول
          </Link>
        </div>
      </section>
    </main>
  );
}
