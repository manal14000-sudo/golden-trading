/* ==================================================
   رأس بطاقة التداول
   الاسم يسار - الحالة سنتر - اللوقو يمين
   ================================================== */

.trade-card-header {
  position: relative;

  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  align-items: start;

  width: 100%;
  min-height: 128px;

  padding: 22px 20px 16px;

  box-sizing: border-box;
}


/* =========================
   اسم السهم - اليسار
   ========================= */

.trade-company {
  grid-column: 1;

  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;

  min-width: 0;

  text-align: left;
  direction: ltr;
}

.trade-symbol {
  font-size: 31px;
  line-height: 1.05;

  font-weight: 800;
  letter-spacing: 0.2px;

  color: #ffffff;

  white-space: nowrap;
}

.trade-company-name {
  margin-top: 6px;

  width: 100%;

  font-size: 15px;
  line-height: 1.2;
  font-weight: 700;

  color: #ffffff;

  text-align: center;
  direction: rtl;

  white-space: nowrap;
}


/* =========================
   حالة الصفقة - المنتصف تمامًا
   ========================= */

.trade-status-center {
  position: absolute;

  left: 50%;
  top: 34px;

  transform: translateX(-50%);

  display: flex;
  justify-content: center;
  align-items: center;

  z-index: 3;

  pointer-events: none;
}

.trade-status-badge {
  display: inline-flex;
  justify-content: center;
  align-items: center;

  min-width: 100px;
  height: 34px;

  padding: 0 18px;

  border-radius: 999px;

  font-size: 13px;
  font-weight: 700;

  line-height: 1;

  white-space: nowrap;

  direction: rtl;
  text-align: center;
}


/* تم الدخول */

.entered-status {
  color: #48e58d;

  background:
    rgba(30, 140, 86, 0.13);

  border:
    1px solid rgba(64, 210, 130, 0.45);
}


/* تحقق الهدف */

.target-status {
  color: #ffd54a;

  background:
    rgba(160, 125, 20, 0.13);

  border:
    1px solid rgba(220, 177, 35, 0.50);
}


/* =========================
   اللوقو - أقصى اليمين
   ========================= */

.trade-logo-area {
  grid-column: 3;

  display: flex;
  flex-direction: column;

  justify-self: end;
  align-items: center;

  gap: 9px;
}

.trade-logo {
  width: 52px;
  height: 52px;

  display: flex;
  justify-content: center;
  align-items: center;

  flex-shrink: 0;

  overflow: hidden;

  border-radius: 12px;

  background: #ffffff;

  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.20),
    0 4px 12px rgba(0, 0, 0, 0.20);
}

.trade-logo img {
  display: block;

  width: 100%;
  height: 100%;

  object-fit: contain;

  padding: 3px;

  box-sizing: border-box;
}


/* =========================
   نجمة المفضلة
   ========================= */

.favorite-star {
  display: flex;
  justify-content: center;
  align-items: center;

  width: 38px;
  height: 32px;

  padding: 0;

  border: 0;
  outline: 0;

  background: transparent;

  color: #ffffff;

  font-size: 29px;
  line-height: 1;

  cursor: pointer;

  transition:
    transform 0.15s ease,
    color 0.15s ease;
}

.favorite-star:hover {
  transform: scale(1.10);
}

.favorite-star.active {
  color: #ffd23f;
}


/* ==================================================
   Responsive
   ================================================== */

@media (max-width: 1200px) {

  .trade-card-header {
    min-height: 120px;
    padding: 20px 16px 14px;
  }

  .trade-symbol {
    font-size: 27px;
  }

  .trade-logo {
    width: 48px;
    height: 48px;
  }

  .trade-status-center {
    top: 32px;
  }

  .trade-status-badge {
    min-width: 92px;
    padding: 0 13px;
    font-size: 12px;
  }
}


@media (max-width: 700px) {

  .trade-card-header {
    min-height: 112px;
    padding: 16px 13px;
  }

  .trade-symbol {
    font-size: 24px;
  }

  .trade-company-name {
    font-size: 13px;
  }

  .trade-logo {
    width: 44px;
    height: 44px;
  }

  .favorite-star {
    font-size: 25px;
  }

  .trade-status-center {
    top: 27px;
  }

  .trade-status-badge {
    min-width: 84px;
    height: 31px;

    padding: 0 10px;

    font-size: 11px;
  }
}
