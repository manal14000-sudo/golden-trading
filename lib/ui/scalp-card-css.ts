// بطاقة المضاربة اللحظية على العقود: شريط أحمر عريض يومض ثلاث مرات عند فتح الصفحة
// ثم يثبت بلون أحمر هادئ، حتى تتميز البطاقة بسرعة بدون إزعاج للعين.
export const SCALP_CARD_CSS = `
.trade-card.is-scalp {
  border-color: rgba(255, 64, 64, .78) !important;
  box-shadow: 0 0 0 1px rgba(255, 64, 64, .35), 0 14px 34px rgba(0, 0, 0, .24);
  animation: scalp-card-glow .6s ease-in-out 3;
}
.scalp-alert-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 12px;
  background: linear-gradient(90deg, #9f1018, #e0262f 50%, #9f1018);
  border-top: 6px solid #ff3434;
  color: #fff;
  font-weight: 900;
  font-size: 15px;
  line-height: 1.4;
  text-align: center;
  letter-spacing: 0;
  animation: scalp-bar-flash .6s ease-in-out 3;
}
.scalp-alert-bar small {
  font-weight: 700;
  font-size: 12.5px;
  opacity: .9;
}
@keyframes scalp-bar-flash {
  0%, 100% { filter: brightness(1); opacity: 1; }
  50% { filter: brightness(1.9); opacity: .35; }
}
@keyframes scalp-card-glow {
  0%, 100% { box-shadow: 0 0 0 1px rgba(255, 64, 64, .35), 0 14px 34px rgba(0, 0, 0, .24); }
  50% { box-shadow: 0 0 0 3px rgba(255, 52, 52, .95), 0 0 34px rgba(255, 40, 40, .7); }
}
@media (prefers-reduced-motion: reduce) {
  .trade-card.is-scalp, .scalp-alert-bar { animation: none; }
}
`;
