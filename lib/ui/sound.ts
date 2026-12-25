/*
 * أصوات المنصة — تُولَّد برمجيًا عبر Web Audio (بدون ملفات صوت).
 * خفيفة وقصيرة، وتحترم إعداد المستخدم المحفوظ في هذا الجهاز.
 */

export type SoundName =
  | "click"
  | "target"
  | "allTargets"
  | "alert";

export type SoundPrefs = {
  enabled: boolean;
  clicks: boolean;
  alerts: boolean;
  volume: number; // 0..1
};

export const SOUND_PREFS_KEY = "gt-sound-prefs";
export const SOUND_PREFS_EVENT = "gt:sound-prefs";

export const DEFAULT_SOUND_PREFS: SoundPrefs = {
  enabled: true,
  clicks: true,
  alerts: true,
  volume: 0.6,
};

export function readSoundPrefs(): SoundPrefs {
  if (typeof window === "undefined") {
    return DEFAULT_SOUND_PREFS;
  }

  try {
    const raw = window.localStorage.getItem(
      SOUND_PREFS_KEY
    );

    if (!raw) {
      return DEFAULT_SOUND_PREFS;
    }

    const parsed = JSON.parse(raw) || {};

    return {
      enabled:
        typeof parsed.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_SOUND_PREFS.enabled,
      clicks:
        typeof parsed.clicks === "boolean"
          ? parsed.clicks
          : DEFAULT_SOUND_PREFS.clicks,
      alerts:
        typeof parsed.alerts === "boolean"
          ? parsed.alerts
          : DEFAULT_SOUND_PREFS.alerts,
      volume:
        typeof parsed.volume === "number" &&
        parsed.volume >= 0 &&
        parsed.volume <= 1
          ? parsed.volume
          : DEFAULT_SOUND_PREFS.volume,
    };
  } catch {
    return DEFAULT_SOUND_PREFS;
  }
}

export function saveSoundPrefs(prefs: SoundPrefs) {
  try {
    window.localStorage.setItem(
      SOUND_PREFS_KEY,
      JSON.stringify(prefs)
    );
  } catch {
    // التخزين غير متاح (وضع خاص مثلًا) — نكمل بدون حفظ
  }

  window.dispatchEvent(
    new CustomEvent(SOUND_PREFS_EVENT, {
      detail: prefs,
    })
  );
}

let context: AudioContext | null = null;
let lastClickAt = 0;

function getContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const Ctor =
    window.AudioContext ||
    (window as unknown as {
      webkitAudioContext?: typeof AudioContext;
    }).webkitAudioContext;

  if (!Ctor) {
    return null;
  }

  if (!context) {
    try {
      context = new Ctor();
    } catch {
      return null;
    }
  }

  if (context.state === "suspended") {
    context.resume().catch(() => {});
  }

  return context;
}

type Tone = {
  freq: number;
  start: number; // ثوانٍ من الآن
  duration: number;
  gain: number;
  type?: OscillatorType;
  glideTo?: number;
};

function playTones(tones: Tone[], volume: number) {
  const ctx = getContext();

  if (!ctx || volume <= 0) {
    return;
  }

  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);

  const now = ctx.currentTime + 0.005;

  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = tone.type || "sine";
    osc.frequency.setValueAtTime(
      tone.freq,
      now + tone.start
    );

    if (tone.glideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        tone.glideTo,
        now + tone.start + tone.duration
      );
    }

    const t0 = now + tone.start;
    const t1 = t0 + tone.duration;

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(
      tone.gain,
      t0 + Math.min(0.012, tone.duration / 4)
    );
    env.gain.exponentialRampToValueAtTime(
      0.0001,
      t1
    );

    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  window.setTimeout(() => {
    try {
      master.disconnect();
    } catch {}
  }, 2500);
}

const SOUNDS: Record<SoundName, Tone[]> = {
  // نقرة ناعمة قصيرة جدًا
  click: [
    {
      freq: 1650,
      glideTo: 1250,
      start: 0,
      duration: 0.035,
      gain: 0.07,
      type: "triangle",
    },
  ],

  // تحقق هدف: نغمتان صاعدتان هادئتان
  target: [
    { freq: 880, start: 0, duration: 0.18, gain: 0.16 },
    { freq: 1318.5, start: 0.11, duration: 0.32, gain: 0.15 },
    { freq: 2637, start: 0.11, duration: 0.25, gain: 0.025 },
  ],

  // جميع الأهداف: ثلاث نغمات ذهبية ثم لمعة خفيفة
  allTargets: [
    { freq: 784, start: 0, duration: 0.22, gain: 0.15 },
    { freq: 1046.5, start: 0.13, duration: 0.24, gain: 0.15 },
    { freq: 1318.5, start: 0.26, duration: 0.3, gain: 0.15 },
    { freq: 1568, start: 0.4, duration: 0.65, gain: 0.14 },
    { freq: 3136, start: 0.4, duration: 0.5, gain: 0.03 },
    { freq: 2093, start: 0.55, duration: 0.5, gain: 0.03, type: "triangle" },
  ],

  // تنبيه عام: نغمة واحدة واضحة
  alert: [
    { freq: 988, start: 0, duration: 0.22, gain: 0.13 },
    { freq: 1976, start: 0, duration: 0.16, gain: 0.02 },
  ],
};

export function playSound(name: SoundName) {
  const prefs = readSoundPrefs();

  if (!prefs.enabled) {
    return;
  }

  if (name === "click") {
    if (!prefs.clicks) {
      return;
    }

    // منع تراكم النقرات عند الضغط السريع
    const now = Date.now();

    if (now - lastClickAt < 60) {
      return;
    }

    lastClickAt = now;
  } else if (!prefs.alerts) {
    return;
  }

  playTones(SOUNDS[name], prefs.volume);
}

/* تحديد نوع الصوت من نوع التنبيه */
export function soundForAlertType(
  alertType: string | null | undefined,
  title?: string | null
): SoundName {
  const type = String(alertType || "");

  if (
    type === "all_targets_hit" ||
    String(title || "").includes("جميع أهداف")
  ) {
    return "allTargets";
  }

  if (
    /^(chart_|contract_)?target\d$/.test(type)
  ) {
    return "target";
  }

  return "alert";
}

/* زئير النمر عند المرور على الشعار — ملف صوت قصير مُولَّد (بدون حقوق لأحد) */
const ROAR_SRC = "/sounds/tiger-roar.mp3";
let roarBuffer: AudioBuffer | null = null;
let roarLoading: Promise<AudioBuffer | null> | null = null;
let lastRoarAt = 0;

function loadRoar(ctx: AudioContext) {
  if (roarBuffer) {
    return Promise.resolve(roarBuffer);
  }

  if (!roarLoading) {
    roarLoading = fetch(ROAR_SRC)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject()))
      .then(
        (data) =>
          new Promise<AudioBuffer>((resolve, reject) =>
            ctx.decodeAudioData(data, resolve, reject)
          )
      )
      .then((buffer) => {
        roarBuffer = buffer;
        return buffer;
      })
      .catch(() => {
        roarLoading = null;
        return null;
      });
  }

  return roarLoading;
}

/* تجهيز الصوت مسبقًا بعد أول نقرة حتى يشتغل فورًا عند المرور */
export function preloadRoar() {
  const ctx = getContext();

  if (ctx) {
    void loadRoar(ctx);
  }
}

export function playRoar(fromGesture = false) {
  const prefs = readSoundPrefs();

  if (!prefs.enabled || prefs.volume <= 0) {
    return false;
  }

  const now = Date.now();

  // لا يتكرر الزئير إذا مرّ المؤشر على الشعار عدة مرات بسرعة
  if (now - lastRoarAt < 2500) {
    return false;
  }

  const ctx = getContext();

  // المتصفح يمنع الصوت قبل أول نقرة على الصفحة
  // (اللمسة أو النقرة على الشعار نفسها تكفي لتشغيله)
  if (!ctx || (!fromGesture && ctx.state !== "running")) {
    return false;
  }

  lastRoarAt = now;

  void loadRoar(ctx).then((buffer) => {
    if (!buffer) {
      return;
    }

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();

    source.buffer = buffer;
    gain.gain.value = Math.min(1, prefs.volume * 0.75);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  });

  return true;
}
