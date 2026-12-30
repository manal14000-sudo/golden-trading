"use client";

// شارة «جديد» وامضة للميزات الجديدة، تظهر أسبوعًا واحدًا ثم تختفي تلقائيًا.
// آخر يوم لظهورها: الأربعاء 6 يناير 2027 (تختفي مع بداية الخميس 7 يناير بتوقيت السعودية).
import { useEffect, useState, type ReactNode } from "react";

export const NEW_TAG_UNTIL = Date.parse("2027-01-07T00:00:00+03:00");

function useShowNew() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    setShow(Date.now() < NEW_TAG_UNTIL);
  }, []);
  return show;
}

const STYLES = `
.gt-new-tag{display:inline-flex;align-items:center;justify-content:center;margin-inline-start:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:900;line-height:1.6;color:#fff;background:linear-gradient(135deg,#e11d48,#f43f5e);box-shadow:0 0 0 0 rgba(244,63,94,.55);animation:gtNewBlink 1.6s ease-in-out infinite;white-space:nowrap;vertical-align:middle}
.gt-new-wrap{position:relative;display:inline-flex}
.gt-new-wrap > .gt-new-tag{position:absolute;top:-8px;inset-inline-end:-10px;margin:0;font-size:9.5px;padding:0 6px;z-index:3;pointer-events:none}
@keyframes gtNewBlink{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(244,63,94,.55)}50%{opacity:.55;box-shadow:0 0 0 5px rgba(244,63,94,0)}}
@media (prefers-reduced-motion:reduce){.gt-new-tag{animation:none}}
`;

/** شارة «جديد» بجانب نص (مثل عنصر في القائمة الجانبية) */
export function NewTag() {
  const show = useShowNew();
  if (!show) return null;
  return (
    <>
      <style>{STYLES}</style>
      <span className="gt-new-tag">جديد</span>
    </>
  );
}

/** يلف زرًا صغيرًا ويضع شارة «جديد» على زاويته */
export function NewCorner({ children }: { children: ReactNode }) {
  const show = useShowNew();
  if (!show) return <>{children}</>;
  return (
    <span className="gt-new-wrap">
      <style>{STYLES}</style>
      {children}
      <span className="gt-new-tag">جديد</span>
    </span>
  );
}
