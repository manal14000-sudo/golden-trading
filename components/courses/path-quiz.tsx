"use client";

import { useState } from "react";

// اختبار «أيهما يناسبني؟» — يقترح مسارًا تعليميًا، وليس توصية استثمارية.

type Q = { id: string; q: string; options: { label: string; score: number }[] };

const QUESTIONS: Q[] = [
  {
    id: "money",
    q: "المبلغ المخصص للتداول، بعيدًا عن المدخرات والاحتياجات الأساسية؟",
    options: [
      { label: "لا يوجد مبلغ مخصص بعد", score: 0 },
      { label: "أقل من 5,000 ريال", score: 1 },
      { label: "من 5,000 إلى 50,000 ريال", score: 2 },
      { label: "أكثر من 50,000 ريال", score: 2 },
    ],
  },
  {
    id: "time",
    q: "الوقت المتاح لمتابعة السوق الأمريكي يوميًا (مساءً بتوقيت السعودية)؟",
    options: [
      { label: "أقل من ساعة", score: 0 },
      { label: "من ساعة إلى ثلاث ساعات", score: 1 },
      { label: "أكثر من ثلاث ساعات", score: 2 },
    ],
  },
  {
    id: "loss",
    q: "لو خسرت صفقة مبلغها كاملًا، ما أثر ذلك؟",
    options: [
      { label: "يؤثر عليّ كثيرًا", score: 0 },
      { label: "أتضايق لكن أتحمله", score: 1 },
      { label: "مبلغ مخصص للمخاطرة وأتقبل خسارته", score: 2 },
    ],
  },
  {
    id: "exp",
    q: "مستوى الخبرة في التحليل الفني الآن؟",
    options: [
      { label: "البداية من الصفر", score: 0 },
      { label: "أعرف الأساسيات", score: 1 },
      { label: "أقرأ الشارت والمؤشرات", score: 2 },
    ],
  },
];

type Result = { title: string; text: string; steps: { id: string; label: string }[] };

function resultFor(answers: Record<string, number>): Result {
  const total = Object.values(answers).reduce((a, b) => a + b, 0);
  const lowLoss = answers.loss === 0 || answers.money === 0;
  const base = [
    { id: "us", label: "مدخل إلى الأسواق الأمريكية (مجاني)" },
    { id: "tv", label: "دورة منصة: TradingView أو تكرتشارت" },
    { id: "ta1", label: "التحليل الفني – المستوى الأول" },
  ];
  if (lowLoss || total <= 3) {
    return {
      title: "البداية الأنسب: التأسيس ثم مسار الأسهم",
      text: "الإجابات تشير إلى أن البدء بالأسهم والتعلم والمحاكاة أنسب في هذه المرحلة، مع تأجيل الأوبشن حتى تتضح القدرة على تحمل المخاطرة.",
      steps: [...base, { id: "ta2", label: "المستوى الثاني ثم الثالث" }, { id: "risk", label: "أساسيات إدارة المخاطر (مجاني)" }],
    };
  }
  if (total >= 6 && answers.time >= 1 && answers.loss === 2) {
    return {
      title: "البداية الأنسب: التأسيس ثم دورة الأوبشن",
      text: "الإجابات تشير إلى وقت متابعة كافٍ ومبلغ مخصص للمخاطرة، فيمكن الانتقال إلى الأوبشن بعد التأسيس، مع تخصيص جزء صغير فقط من رأس المال للمضاربة.",
      steps: [...base, { id: "diff", label: "الفرق بين الأسهم والأوبشن (مجاني)" }, { id: "opt", label: "دورة التداول في عقود الخيارات" }],
    };
  }
  return {
    title: "البداية الأنسب: التأسيس، ثم القرار بعد اللقاء المجاني",
    text: "الإجابات متوازنة، لذلك يُقترح التأسيس أولًا، ثم حضور لقاء الفرق بين الأسهم والأوبشن قبل اختيار التخصص.",
    steps: [...base, { id: "diff", label: "الفرق بين الأسهم والأوبشن (مجاني)" }, { id: "ta2", label: "المستوى الثاني أو دورة الأوبشن" }],
  };
}

export function PathQuiz({ onOpenCourse }: { onOpenCourse: (id: string) => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const done = step >= QUESTIONS.length;
  const current = QUESTIONS[step];
  const result = done ? resultFor(answers) : null;

  return (
    <div className="gc-quiz">
      <div className="gc-quiz-progress" aria-hidden="true">
        {QUESTIONS.map((q, i) => (
          <span key={q.id} className={i < step ? "done" : i === step ? "now" : ""} />
        ))}
      </div>

      {!done && current ? (
        <div className="gc-quiz-q" key={current.id}>
          <small>سؤال {step + 1} من {QUESTIONS.length}</small>
          <h4>{current.q}</h4>
          <div className="gc-quiz-options">
            {current.options.map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => {
                  setAnswers((a) => ({ ...a, [current.id]: o.score }));
                  setStep((s) => s + 1);
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          {step > 0 ? (
            <button type="button" className="gc-link-btn" onClick={() => setStep((s) => s - 1)}>
              → السؤال السابق
            </button>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <div className="gc-quiz-result">
          <span className="gc-chip">النتيجة</span>
          <h4>{result.title}</h4>
          <p>{result.text}</p>
          <ol>
            {result.steps.map((s) => (
              <li key={s.id + s.label}>
                <button type="button" className="gc-link-btn" onClick={() => onOpenCourse(s.id)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
          <p className="gc-fine">النتيجة اقتراح تعليمي لترتيب الدورات، وليست توصية استثمارية أو تقييمًا للملاءة المالية.</p>
          <button
            type="button"
            className="gc-btn gc-btn-ghost"
            onClick={() => {
              setAnswers({});
              setStep(0);
            }}
          >
            ↺ إعادة الاختبار
          </button>
        </div>
      ) : null}
    </div>
  );
}
