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
    display: block;
    margin-top: auto;
  }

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
