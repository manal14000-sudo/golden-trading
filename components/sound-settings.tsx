"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SOUND_PREFS,
  playSound,
  readSoundPrefs,
  saveSoundPrefs,
  type SoundPrefs,
} from "@/lib/ui/sound";
import { emitPlatformAlert } from "@/components/ui-effects";

/*
 * بطاقة "الأصوات والمؤثرات" في صفحة الإعدادات.
 * الإعداد محفوظ في هذا الجهاز فقط ولا يغيّر أي بيانات في المنصة.
 */
export function SoundSettings() {
  const [prefs, setPrefs] =
    useState<SoundPrefs>(DEFAULT_SOUND_PREFS);

  useEffect(() => {
    setPrefs(readSoundPrefs());
  }, []);

  function update(next: Partial<SoundPrefs>) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    saveSoundPrefs(merged);
  }

  return (
    <div className="gt-sound-card">
      <style>{`
        .gt-sound-card {
          margin: 18px 0;
          padding: 18px;
          border-radius: 16px;
          border: 1px solid rgba(214,167,43,.35);
          background: linear-gradient(180deg, rgba(18,20,25,.98), rgba(11,13,17,.98));
          direction: rtl;
        }
        .gt-sound-card h3 {
          margin: 0 0 6px;
          color: #f1cf69;
          font-size: 18px;
        }
        .gt-sound-card p {
          margin: 0 0 14px;
          color: #9ca4b0;
          font-size: 13px;
          line-height: 1.8;
        }
        .gt-sound-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 0;
          border-top: 1px solid rgba(255,255,255,.06);
          color: #f5f5f3;
          font-size: 14px;
        }
        .gt-sound-row input[type="range"] {
          width: 160px;
          accent-color: #d6a72b;
        }
        .gt-sound-switch {
          width: 20px;
          height: 20px;
          accent-color: #d6a72b;
        }
        .gt-sound-tests {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 12px;
        }
        .gt-sound-tests button {
          border: 1px solid #5b4819;
          background: #17191f;
          color: #f1cf69;
          padding: 8px 12px;
          border-radius: 10px;
          font-weight: 800;
          font-size: 13px;
          cursor: pointer;
        }
        .gt-sound-card[data-off="true"] .gt-sound-sub {
          opacity: .45;
        }
      `}</style>

      <h3>🔔 الأصوات والمؤثرات</h3>
      <p>
        أصوات خفيفة عند النقر وعند تحقق أهداف الصفقات.
        الإعداد محفوظ في هذا الجهاز فقط.
      </p>

      <div data-off={!prefs.enabled}>
        <label className="gt-sound-row">
          <span>تفعيل الأصوات</span>
          <input
            className="gt-sound-switch"
            type="checkbox"
            checked={prefs.enabled}
            onChange={(e) =>
              update({ enabled: e.target.checked })
            }
          />
        </label>

        <div className="gt-sound-sub">
          <label className="gt-sound-row">
            <span>صوت النقر على الأزرار</span>
            <input
              className="gt-sound-switch"
              type="checkbox"
              checked={prefs.clicks}
              disabled={!prefs.enabled}
              onChange={(e) =>
                update({ clicks: e.target.checked })
              }
            />
          </label>

          <label className="gt-sound-row">
            <span>صوت تحقق الأهداف والتنبيهات</span>
            <input
              className="gt-sound-switch"
              type="checkbox"
              checked={prefs.alerts}
              disabled={!prefs.enabled}
              onChange={(e) =>
                update({ alerts: e.target.checked })
              }
            />
          </label>

          <label className="gt-sound-row">
            <span>مستوى الصوت</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.volume}
              disabled={!prefs.enabled}
              onChange={(e) =>
                update({ volume: Number(e.target.value) })
              }
            />
          </label>

          <div className="gt-sound-tests" data-no-sound>
            <button
              type="button"
              onClick={() => {
                const p = readSoundPrefs();
                if (p.enabled && p.clicks) playSound("click");
              }}
            >
              ▶ تجربة النقرة
            </button>
            <button
              type="button"
              onClick={() =>
                emitPlatformAlert({
                  alertType: "contract_target1",
                })
              }
            >
              ▶ تجربة تحقق هدف
            </button>
            <button
              type="button"
              onClick={() =>
                emitPlatformAlert({
                  alertType: "all_targets_hit",
                })
              }
            >
              ▶ تجربة اكتمال جميع الأهداف
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
