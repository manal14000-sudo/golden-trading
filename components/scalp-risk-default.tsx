"use client";

import { useEffect, useRef } from "react";

// عند اختيار «مضاربة لحظية» في نموذج الصفقة تصبح درجة المخاطرة «عالية» تلقائيًا،
// ويبقى تغييرها بعد ذلك يدويًا متاحًا.
export function ScalpRiskDefault() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;

    const style = form.querySelector<HTMLSelectElement>('select[name="trading_style"]');
    const risk = form.querySelector<HTMLSelectElement>('select[name="risk_level"]');
    if (!style || !risk) return;

    const onChange = () => {
      if (style.value === "scalp") risk.value = "high";
    };

    style.addEventListener("change", onChange);
    return () => style.removeEventListener("change", onChange);
  }, []);

  return <span ref={ref} hidden />;
}
