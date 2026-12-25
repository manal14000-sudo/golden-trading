// قواعد العرض المختصر: تبقى رأس البطاقة ونوعها وسعر الدخول ومنطقته ونتيجة الصفقة المغلقة فقط
export const COMPACT_CARDS_CSS = `
  .card-details-toggle {
    display: none;
    width: 100%;
    margin-top: 10px;
    padding: 9px 12px;
    border-radius: 12px;
    border: 1px solid rgba(244,211,94,.30);
    background: rgba(216,170,25,.08);
    color: #f4d35e;
    font-size: 13px;
    font-weight: 900;
    cursor: pointer;
    font-family: inherit;
  }

  .trades-grid[data-compact="1"] .card-details-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin-top: auto;
  }

  .trades-grid[data-compact="1"] .card-details-toggle.has-days {
    justify-content: space-between;
    padding-inline: 14px 8px;
  }

  .card-details-toggle .card-days-left {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid rgba(244,211,94,.35);
    background: rgba(244,211,94,.10);
    color: #f4d35e;
    font-size: 13px;
    font-weight: 900;
    line-height: 1.4;
    direction: rtl;
  }

  .card-details-toggle .card-days-left b {
    font-weight: 1000;
    font-size: 15px;
  }

  .card-details-toggle .card-days-left.safe {
    border-color: rgba(52,211,153,.50);
    background: rgba(52,211,153,.12);
    color: #4ade80;
  }

  .card-details-toggle .card-days-left.warn {
    border-color: rgba(251,146,60,.55);
    background: rgba(251,146,60,.13);
    color: #fb923c;
  }

  .card-details-toggle .card-days-left.danger {
    border-color: rgba(255,92,92,.55);
    background: rgba(255,92,92,.14);
    color: #ff6b6b;
  }

  .card-details-toggle .card-days-left.critical {
    border-color: #ff3b3b;
    background: rgba(220,38,38,.30);
    color: #ffd6d6;
    box-shadow: 0 0 0 0 rgba(255,59,59,.55);
    animation: gtDaysPulse 1.6s ease-in-out infinite;
  }

  @keyframes gtDaysPulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(255,59,59,.55); }
    50% { box-shadow: 0 0 0 6px rgba(255,59,59,0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .card-details-toggle .card-days-left.critical { animation: none; }
  }

  .gt-shell.gt-theme-light .card-details-toggle .card-days-left.safe { color: #15803d !important; }
  .gt-shell.gt-theme-light .card-details-toggle .card-days-left.warn { color: #c2410c !important; }
  .gt-shell.gt-theme-light .card-details-toggle .card-days-left.danger { color: #b91c1c !important; }
  .gt-shell.gt-theme-light .card-details-toggle .card-days-left.critical { color: #7f1d1d !important; }

  /* بطاقات الصف الواحد بنفس الارتفاع، وزر التفاصيل في أسفل كل بطاقة على نفس الخط */
  .trades-grid[data-compact="1"] {
    align-items: stretch;
  }

  .trades-grid[data-compact="1"] .trade-card {
    display: flex;
    flex-direction: column;
  }

  .trades-grid[data-compact="1"] .trade-card > .trade-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .trades-grid[data-compact="1"] .trade-card:not(.expanded) .trade-body > :not(.trade-grid):not(.trade-result):not(.card-details-toggle) {
    display: none;
  }

  .trades-grid[data-compact="1"] .trade-card:not(.expanded) .trade-grid > :nth-child(n+3) {
    display: none;
  }

  .trades-grid[data-compact="1"] .trade-card:not(.expanded) .trade-result > :not(.trade-result-title) {
    display: none;
  }
`;
