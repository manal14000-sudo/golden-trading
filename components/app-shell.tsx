import Image from "next/image";
import Link from "next/link";
import { LogoutButton } from "./logout-button";

type Props = {
  name: string;
  role: "trainee" | "admin";
  children: React.ReactNode;
};

export function AppShell({ name, role, children }: Props) {
  const isAdmin = role === "admin";

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Image
            src="/tiger-logo.png"
            width={62}
            height={62}
            alt="شعار التداول الذهبي"
            className="brand-logo"
          />

          <div>
            <h1>التداول الذهبي</h1>
            <small>تعلّم • تداول • احتراف</small>
          </div>
        </div>

        <nav className="nav">
          {isAdmin ? (
            <>
              <Link href="/admin">⌂ لوحة المدربة</Link>
              <Link href="/dashboard">👁 معاينة واجهة المتدربة</Link>
            </>
          ) : (
            <>
              <Link href="/dashboard">⌂ الرئيسية</Link>
              <span
                className="muted"
                style={{ padding: "8px 12px" }}
              >
                بقية الأقسام سنضيفها في المراحل التالية
              </span>
            </>
          )}
        </nav>

        <div className="side-card">
          <strong className="gold">
            {isAdmin ? "🐯 حساب المدربة" : "💎 العضوية الذهبية"}
          </strong>

          <p
            className="muted"
            style={{ marginBottom: 0 }}
          >
            {isAdmin
              ? "لديك صلاحيات إدارة المنصة."
              : "حساب متدربة نشط."}
          </p>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <strong>مرحبًا، {name}</strong>

            <div
              className={isAdmin ? "gold" : "green"}
              style={{ fontSize: 12 }}
            >
              {isAdmin
                ? "المدربة / الإدارة"
                : "عضوة نشطة"}
            </div>
          </div>

          <div style={{ marginRight: "auto" }}>
            <LogoutButton />
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
