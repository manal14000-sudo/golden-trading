"use client";

import { useMemo, useState } from "react";

function num(value: string) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function money(value: number, currency = "$") {
  if (!Number.isFinite(value)) return "—";
  return `${currency}${value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}`;
}

type ToolCardProps = {
  icon: string;
  title: string;
  description: string;
  children: React.ReactNode;
};

function ToolCard({
  icon,
  title,
  description,
  children,
}: ToolCardProps) {
  return (
    <article className="attachment-tool-card">
      <div className="attachment-tool-banner">
        <span className="attachment-tool-icon">{icon}</span>

        <div className="attachment-tool-banner-text">
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>

      <div className="attachment-tool-body">{children}</div>
    </article>
  );
}

function Result({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="attachment-result">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function AttachmentsTools() {
  const [oldContracts, setOldContracts] = useState("");
  const [oldContractPrice, setOldContractPrice] = useState("");
  const [newContracts, setNewContracts] = useState("");
  const [newContractPrice, setNewContractPrice] = useState("");

  const contractAverage = useMemo(() => {
    const q1 = Math.max(0, Math.floor(num(oldContracts)));
    const p1 = Math.max(0, num(oldContractPrice));
    const q2 = Math.max(0, Math.floor(num(newContracts)));
    const p2 = Math.max(0, num(newContractPrice));

    const totalContracts = q1 + q2;

    const oldPremiumCost =
      q1 * p1 * 100;

    const newPremiumCost =
      q2 * p2 * 100;

    const totalPremiumCost =
      oldPremiumCost + newPremiumCost;

    const averagePrice =
      totalContracts > 0
        ? totalPremiumCost /
          (totalContracts * 100)
        : 0;

    return {
      totalContracts,
      oldPremiumCost,
      newPremiumCost,
      totalPremiumCost,
      averagePrice,
    };
  }, [
    oldContracts,
    oldContractPrice,
    newContracts,
    newContractPrice,
  ]);

  const [currencyMode, setCurrencyMode] =
    useState<"sar-to-usd" | "usd-to-sar">("sar-to-usd");
  const [currencyAmount, setCurrencyAmount] = useState("");
  const SAR_PER_USD = 3.75;

  const currencyResult = useMemo(() => {
    const amount = num(currencyAmount);

    if (!currencyAmount || amount < 0) {
      return "";
    }

    return currencyMode === "sar-to-usd"
      ? (amount / SAR_PER_USD).toFixed(2)
      : (amount * SAR_PER_USD).toFixed(2);
  }, [currencyAmount, currencyMode]);

  const [entryPrice, setEntryPrice] = useState("");
  const [exitPrice, setExitPrice] = useState("");
  const [quantity, setQuantity] = useState("");

  const pnl = useMemo(() => {
    const entry = num(entryPrice);
    const exit = num(exitPrice);
    const qty = num(quantity);
    const profit = (exit - entry) * qty;
    const cost = entry * qty;
    const percent = cost > 0 ? (profit / cost) * 100 : 0;
    return { profit, percent };
  }, [entryPrice, exitPrice, quantity]);

  const [oldShares, setOldShares] = useState("");
  const [oldSharePrice, setOldSharePrice] = useState("");
  const [newShares, setNewShares] = useState("");
  const [newSharePrice, setNewSharePrice] = useState("");

  const shareAverage = useMemo(() => {
    const q1 = num(oldShares);
    const p1 = num(oldSharePrice);
    const q2 = num(newShares);
    const p2 = num(newSharePrice);
    const total = q1 + q2;
    return total > 0 ? (q1 * p1 + q2 * p2) / total : 0;
  }, [oldShares, oldSharePrice, newShares, newSharePrice]);

  const [targetEntry, setTargetEntry] = useState("");
  const [targetPercent, setTargetPercent] = useState("");

  const targetPrice = useMemo(() => {
    const entry = num(targetEntry);
    const percent = num(targetPercent);
    return entry > 0 ? entry * (1 + percent / 100) : 0;
  }, [targetEntry, targetPercent]);

  const [capital, setCapital] = useState("");
  const [allocationPercent, setAllocationPercent] = useState("");
  const [financialEntry, setFinancialEntry] = useState("");
  const [stopLossPercent, setStopLossPercent] = useState("");

  const financial = useMemo(() => {
    const cap = num(capital);
    const allocation = num(allocationPercent);
    const entry = num(financialEntry);
    const stopPercent = num(stopLossPercent);

    const tradeBudget =
      cap > 0 && allocation >= 0
        ? cap * (allocation / 100)
        : 0;

    const shares =
      entry > 0 && tradeBudget > 0
        ? Math.floor(tradeBudget / entry)
        : 0;

    const actualCost = shares * entry;
    const remaining = Math.max(0, tradeBudget - actualCost);

    const stopPrice =
      entry > 0 && stopPercent >= 0
        ? entry * (1 - stopPercent / 100)
        : 0;

    const expectedLoss =
      shares > 0 && entry > 0 && stopPrice >= 0
        ? shares * Math.max(0, entry - stopPrice)
        : 0;

    return {
      tradeBudget,
      shares,
      actualCost,
      remaining,
      stopPrice,
      expectedLoss,
    };
  }, [
    capital,
    allocationPercent,
    financialEntry,
    stopLossPercent,
  ]);

  return (
    <section className="attachments-tools">
      <style>{`
        .attachments-tools {
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow: hidden;
          direction: rtl;
        }

        .attachments-tools-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }

        .attachment-tool-card {
          border: 1px solid rgba(216, 170, 25, .22);
          border-radius: 18px;
          background: linear-gradient(180deg, #14161b, #0e1014);
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow: hidden;
          box-shadow: 0 10px 28px rgba(0,0,0,.16);
        }

        .attachment-tool-banner {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          min-width: 0;
          padding: 16px 16px 15px;
          background: linear-gradient(135deg, rgba(216,170,25,.18), rgba(216,170,25,.08));
          border-bottom: 1px solid rgba(255,255,255,.07);
        }

        .attachment-tool-banner-text {
          min-width: 0;
        }

        .attachment-tool-icon {
          width: 46px;
          height: 46px;
          flex: 0 0 46px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          background: rgba(255,255,255,.08);
          border: 1px solid rgba(255,255,255,.14);
          font-size: 22px;
          box-shadow: inset 0 1px 0 rgba(255,255,255,.06);
        }

        .attachment-tool-banner h3 {
          margin: 0;
          color: #f7deb0;
          font-size: 20px;
          font-weight: 900;
          line-height: 1.45;
        }

        .attachment-tool-banner p {
          margin: 6px 0 0;
          color: #d1d6df;
          font-size: 14px;
          line-height: 1.8;
        }

        .attachment-tool-body {
          display: grid;
          gap: 10px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          padding: 16px;
        }

        .attachment-field {
          display: grid;
          gap: 6px;
          min-width: 0;
          max-width: 100%;
          color: #d7dae0;
          font-size: 13px;
          font-weight: 800;
        }

        .attachment-input {
          width: 100%;
          box-sizing: border-box;
          min-height: 42px;
          border-radius: 10px;
          border: 1px solid #3c3f46;
          background: #0b0d11;
          color: #fff;
          padding: 10px 12px;
          outline: none;
          font-size: 14px;
        }

        .attachment-input:focus {
          border-color: #c9a94e;
          box-shadow: 0 0 0 2px rgba(201,169,78,.10);
        }

        .attachment-two-cols {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
        }

        .currency-converter {
          display: grid;
          gap: 10px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }

        .currency-direction {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
        }

        .currency-direction-btn {
          min-width: 0;
          max-width: 100%;
          min-height: 44px;
          padding: 9px 11px;
          border-radius: 10px;
          border: 1px solid #343840;
          background: #0b0d11;
          color: #b7bbc4;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          transition:
            background .18s ease,
            border-color .18s ease,
            color .18s ease,
            transform .12s ease;
        }

        .currency-direction-btn span {
          display: inline-block;
          margin: 0 5px;
          color: #f4d35e;
        }

        .currency-direction-btn:hover {
          border-color: rgba(244,211,94,.45);
          color: #fff;
        }

        .currency-direction-btn:active {
          transform: scale(.98);
        }

        .currency-direction-btn.active {
          color: #16130a;
          border-color: #f4d35e;
          background:
            linear-gradient(
              135deg,
              #c99508,
              #f4d35e
            );
        }

        .currency-main-box {
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          padding: 12px;
          border-radius: 12px;
          border: 1px solid rgba(216,170,25,.16);
          background:
            linear-gradient(
              180deg,
              rgba(255,255,255,.025),
              rgba(255,255,255,.012)
            );
        }

        .currency-output-box {
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          min-height: 76px;
          padding: 13px 14px;
          border-radius: 12px;
          border: 1px solid rgba(105,229,140,.18);
          background:
            linear-gradient(
              180deg,
              rgba(105,229,140,.075),
              rgba(105,229,140,.025)
            );
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .currency-output-label {
          color: #9ba0aa;
          font-size: 13px;
          font-weight: 800;
        }

        .currency-output-value {
          min-width: 0;
          max-width: 100%;
          color: #8ff0aa;
          font-size: clamp(19px, 2.1vw, 24px);
          direction: ltr;
          text-align: left;
          overflow-wrap: anywhere;
          word-break: break-word;
        }

        @media (max-width: 520px) {
          .currency-direction {
            grid-template-columns: 1fr;
          }

          .currency-output-box,
          .currency-rate {
            align-items: flex-start;
            flex-direction: column;
          }

          .currency-output-value {
            width: 100%;
            text-align: right;
          }
        }

        .currency-box {
          padding: 12px;
          border-radius: 12px;
          border: 1px solid rgba(216,170,25,.16);
          background:
            linear-gradient(
              180deg,
              rgba(255,255,255,.025),
              rgba(255,255,255,.012)
            );
        }

        .currency-box-head {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 10px;
        }

        .currency-flag {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(216,170,25,.07);
          border: 1px solid rgba(216,170,25,.16);
          font-size: 19px;
        }

        .currency-box-head strong {
          display: block;
          color: #f2f3f5;
          font-size: 14px;
        }

        .currency-box-head small {
          display: block;
          margin-top: 2px;
          color: #8f949d;
          font-size: 11px;
          font-weight: 800;
        }

        .currency-input-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          min-height: 48px;
          box-sizing: border-box;
          padding: 0 11px;
          border-radius: 10px;
          border: 1px solid #3c3f46;
          background: #090b0f;
        }

        .currency-input-wrap:focus-within {
          border-color: #c9a94e;
          box-shadow: 0 0 0 2px rgba(201,169,78,.10);
        }

        .currency-input {
          flex: 1;
          min-width: 0;
          border: 0;
          outline: none;
          background: transparent;
          color: #fff;
          font-size: 19px;
          font-weight: 900;
          direction: ltr;
        }

        .currency-input-wrap > span {
          color: #f4d35e;
          font-size: 14px;
          font-weight: 900;
        }

        .currency-swap {
          width: 42px;
          height: 42px;
          margin: -3px auto;
          border-radius: 50%;
          border: 1px solid rgba(244,211,94,.34);
          background:
            linear-gradient(
              180deg,
              rgba(244,211,94,.14),
              rgba(216,170,25,.06)
            );
          color: #f4d35e;
          font-size: 22px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .15s ease,
            background .18s ease,
            box-shadow .18s ease;
        }

        .currency-swap:hover {
          transform: rotate(180deg);
          background: rgba(244,211,94,.16);
          box-shadow: 0 0 16px rgba(244,211,94,.12);
        }

        .currency-rate {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          padding: 10px 11px;
          border-radius: 10px;
          background: rgba(105,229,140,.045);
          border: 1px solid rgba(105,229,140,.15);
        }

        .currency-rate span {
          color: #9fa4ad;
          font-size: 11px;
        }

        .currency-rate strong {
          min-width: 0;
          max-width: 100%;
          color: #8ff0aa;
          font-size: 13px;
          direction: ltr;
          overflow-wrap: anywhere;
        }

        .attachment-result {
          margin-top: 2px;
          padding: 12px 13px;
          border-radius: 11px;
          border: 1px solid rgba(216,170,25,.18);
          background: rgba(216,170,25,.055);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .attachment-result span {
          color: #aaaeb7;
          font-size: 13px;
          font-weight: 800;
        }

        .attachment-result strong {
          color: #f4d35e;
          font-size: 17px;
          font-weight: 900;
          direction: ltr;
        }

        .attachment-note {
          color: #777d87;
          font-size: 11px;
          line-height: 1.8;
          margin: 0;
        }

        .contract-carry-button {
          width: 100%;
          min-height: 42px;
          margin-top: 2px;
          border-radius: 10px;
          border: 1px solid rgba(216,170,25,.30);
          background:
            linear-gradient(
              180deg,
              rgba(216,170,25,.14),
              rgba(216,170,25,.07)
            );
          color: #f4d35e;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .14s ease,
            filter .16s ease,
            border-color .16s ease;
        }

        .contract-carry-button:hover:not(:disabled) {
          filter: brightness(1.12);
          border-color: rgba(244,211,94,.55);
          transform: translateY(-1px);
        }

        .contract-carry-button:active:not(:disabled) {
          transform: scale(.985);
        }

        .contract-carry-button:disabled {
          opacity: .45;
          cursor: not-allowed;
        }

        .contract-action-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          width: 100%;
        }

        .contract-reset-button {
          width: 100%;
          min-height: 42px;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,.14);
          background: rgba(255,255,255,.05);
          color: #cfd3da;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .14s ease,
            filter .16s ease,
            border-color .16s ease;
        }

        .contract-reset-button:hover {
          filter: brightness(1.12);
          border-color: rgba(255,255,255,.28);
          transform: translateY(-1px);
        }

        .contract-reset-button:active {
          transform: scale(.985);
        }

        /* LIGHT THEME */
        .gt-shell.gt-theme-light .attachments-tools {
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 1) {
          background: linear-gradient(135deg, #d8eff1, #bfe1e4) !important;
          border-color: rgba(47,127,134,.28) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 2) {
          background: linear-gradient(135deg, #dce8f5, #bfd4eb) !important;
          border-color: rgba(91,143,198,.28) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 3) {
          background: linear-gradient(135deg, #dfeee6, #c6dfd1) !important;
          border-color: rgba(72,157,104,.27) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 4) {
          background: linear-gradient(135deg, #e7def3, #cec0e4) !important;
          border-color: rgba(138,115,184,.28) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 5) {
          background: linear-gradient(135deg, #eef0c9, #dde3a1) !important;
          border-color: rgba(150,167,63,.28) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n) {
          background: linear-gradient(135deg, #f2e1e5, #e4c3ca) !important;
          border-color: rgba(190,78,91,.25) !important;
        }

        .gt-shell.gt-theme-light .attachment-tool-card {
          box-shadow: 0 10px 24px rgba(47,127,134,.08) !important;
        }

        /* Darker banners matching each card */
        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 1)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #7bbfc5, #5da8b0) !important;
          border-bottom-color: rgba(27,92,98,.16) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 2)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #8db8e0, #6ea0d0) !important;
          border-bottom-color: rgba(54,95,138,.16) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 3)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #95c9ab, #75b58f) !important;
          border-bottom-color: rgba(45,111,69,.16) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 4)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #b49bd7, #9f84c8) !important;
          border-bottom-color: rgba(90,66,133,.16) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n + 5)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #d7d46a, #c2bf4e) !important;
          border-bottom-color: rgba(108,113,29,.16) !important;
        }

        .gt-shell.gt-theme-light
        .attachments-tools-grid
        .attachment-tool-card:nth-child(6n)
        .attachment-tool-banner {
          background: linear-gradient(135deg, #d7a0ae, #c98597) !important;
          border-bottom-color: rgba(118,56,73,.16) !important;
        }

        .gt-shell.gt-theme-light .attachment-tool-icon {
          background: rgba(255,255,255,.36) !important;
          border-color: rgba(255,255,255,.45) !important;
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .attachment-tool-banner h3 {
          color: #ffffff !important;
          text-shadow: 0 1px 0 rgba(0,0,0,.08);
        }

        .gt-shell.gt-theme-light .attachment-tool-banner p {
          color: rgba(255,255,255,.92) !important;
        }

        .gt-shell.gt-theme-light .attachment-field {
          color: #294b50 !important;
        }

        .gt-shell.gt-theme-light .attachment-input {
          border-color: rgba(79,191,195,.30) !important;
          background: rgba(255,255,255,.88) !important;
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .attachment-input:focus {
          border-color: #4fbfc3 !important;
          box-shadow: 0 0 0 3px rgba(79,191,195,.11) !important;
        }

        .gt-shell.gt-theme-light .currency-direction-btn {
          border-color: rgba(79,191,195,.24) !important;
          background: rgba(255,255,255,.72) !important;
          color: #385b60 !important;
        }

        .gt-shell.gt-theme-light .currency-direction-btn span {
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .currency-direction-btn:hover {
          border-color: #4fbfc3 !important;
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .currency-direction-btn.active {
          color: #17343a !important;
          border-color: #4fbfc3 !important;
          background: linear-gradient(135deg, #9edadd, #74c6cb) !important;
        }

        .gt-shell.gt-theme-light .currency-main-box,
        .gt-shell.gt-theme-light .currency-box {
          border-color: rgba(79,191,195,.20) !important;
          background: rgba(255,255,255,.64) !important;
        }

        .gt-shell.gt-theme-light .currency-box-head strong {
          color: #17343a !important;
          font-size: 15px !important;
        }

        .gt-shell.gt-theme-light .currency-box-head small {
          color: #61767a !important;
          font-size: 12px !important;
        }

        .gt-shell.gt-theme-light .currency-flag {
          background: rgba(255,255,255,.62) !important;
          border-color: rgba(79,191,195,.18) !important;
        }

        .gt-shell.gt-theme-light .currency-input-wrap {
          border-color: rgba(79,191,195,.28) !important;
          background: rgba(255,255,255,.88) !important;
        }

        .gt-shell.gt-theme-light .currency-input-wrap:focus-within {
          border-color: #4fbfc3 !important;
          box-shadow: 0 0 0 3px rgba(79,191,195,.11) !important;
        }

        .gt-shell.gt-theme-light .currency-input {
          color: #17343a !important;
        }

        .gt-shell.gt-theme-light .currency-input-wrap > span {
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .currency-swap {
          border-color: rgba(79,191,195,.34) !important;
          background: linear-gradient(180deg, #eef8f8, #d8eff1) !important;
          color: #2f7f86 !important;
        }

        .gt-shell.gt-theme-light .currency-swap:hover {
          background: #dff1f2 !important;
          box-shadow: 0 0 16px rgba(79,191,195,.13) !important;
        }

        .gt-shell.gt-theme-light .currency-output-box,
        .gt-shell.gt-theme-light .currency-rate {
          border-color: #82bd98 !important;
          background: linear-gradient(135deg, #dcefe4, #c8e6d3) !important;
        }

        .gt-shell.gt-theme-light .currency-output-label,
        .gt-shell.gt-theme-light .currency-rate span {
          color: #426a52 !important;
          font-size: 12px !important;
          font-weight: 800 !important;
        }

        .gt-shell.gt-theme-light .currency-output-value,
        .gt-shell.gt-theme-light .currency-rate strong {
          color: #1f633f !important;
        }

        .gt-shell.gt-theme-light .attachment-result {
          border-color: rgba(184,134,11,.27) !important;
          background: linear-gradient(135deg, #f4edc8, #e7dca1) !important;
        }

        .gt-shell.gt-theme-light .attachment-result span {
          color: #6a6040 !important;
        }

        .gt-shell.gt-theme-light .attachment-result strong {
          color: #7a5d08 !important;
        }

        .gt-shell.gt-theme-light .attachment-note {
          color: #526d72 !important;
        }

        .gt-shell.gt-theme-light .contract-carry-button {
          border-color: rgba(184,134,11,.30) !important;
          background:
            linear-gradient(
              180deg,
              #f4edc8,
              #e7dca1
            ) !important;
          color: #6f5508 !important;
        }

        .gt-shell.gt-theme-light .contract-reset-button {
          border-color: rgba(79,191,195,.24) !important;
          background: rgba(255,255,255,.72) !important;
          color: #385b60 !important;
        }

        @media (max-width: 1150px) {
          .attachments-tools-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .attachments-tools-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 430px) {
          .attachment-two-cols {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="attachments-tools-grid">
        <ToolCard
          icon="🧾"
          title="تعديل متوسط العقود"
          description="احسبي متوسط العقد بعد إضافة كمية جديدة لنفس العقد."
        >
          <div className="attachment-two-cols">
            <label className="attachment-field">
              عدد العقود الحالية
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="1"
                value={oldContracts}
                onChange={(e) => setOldContracts(e.target.value)}
                placeholder="مثال: 5"
              />
            </label>
            <label className="attachment-field">
              متوسط السعر الحالي
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={oldContractPrice}
                onChange={(e) => setOldContractPrice(e.target.value)}
                placeholder="2.20"
              />
            </label>
            <label className="attachment-field">
              عدد العقود المضافة
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="1"
                value={newContracts}
                onChange={(e) => setNewContracts(e.target.value)}
                placeholder="مثال: 3"
              />
            </label>
            <label className="attachment-field">
              سعر العقود المضافة
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={newContractPrice}
                onChange={(e) => setNewContractPrice(e.target.value)}
                placeholder="1.70"
              />
            </label>
          </div>
          <Result
            label="المتوسط الجديد"
            value={
              contractAverage.averagePrice
                ? money(
                    contractAverage.averagePrice
                  )
                : "—"
            }
          />

          <Result
            label="إجمالي العقود"
            value={
              contractAverage.totalContracts > 0
                ? contractAverage.totalContracts.toLocaleString(
                    "en-US"
                  )
                : "—"
            }
          />

          <Result
            label="إجمالي تكلفة العقود"
            value={
              contractAverage.totalPremiumCost > 0
                ? money(
                    contractAverage.totalPremiumCost
                  )
                : "—"
            }
          />

          <div className="contract-action-row">
            <button
              type="button"
              className="contract-carry-button"
              disabled={
                contractAverage.totalContracts <= 0 ||
                contractAverage.averagePrice <= 0
              }
              onClick={() => {
                setOldContracts(
                  String(
                    contractAverage.totalContracts
                  )
                );

                setOldContractPrice(
                  String(
                    contractAverage.averagePrice
                  )
                );

                setNewContracts("");
                setNewContractPrice("");
              }}
            >
              ↻ اعتماد النتيجة
            </button>

            <button
              type="button"
              className="contract-reset-button"
              onClick={() => {
                setOldContracts("");
                setOldContractPrice("");
                setNewContracts("");
                setNewContractPrice("");
              }}
            >
              ⟲ تصفير الحاسبة
            </button>
          </div>

          <p className="attachment-note">
            عند شراء عقود إضافية لاحقًا، اضغطي
            «اعتماد النتيجة كمتوسط حالي»، ثم أدخلي
            عدد العقود المضافة وسعرها فقط. تحتفظ
            الحاسبة بالدقة الكاملة للمتوسط داخليًا.
            ويجب أن تكون الإضافة لنفس عقد الأوبشن
            تمامًا: نفس الرمز والنوع والسترايك
            وتاريخ الانتهاء.
          </p>
        </ToolCard>

        <ToolCard
          icon="💱"
          title="حاسبة الريال والدولار"
          description="تحويل فوري بين الريال السعودي والدولار الأمريكي."
        >
          <div className="currency-converter">
            <div className="currency-direction">
              <button
                type="button"
                className={
                  currencyMode === "sar-to-usd"
                    ? "currency-direction-btn active"
                    : "currency-direction-btn"
                }
                onClick={() => {
                  setCurrencyMode("sar-to-usd");
                  setCurrencyAmount("");
                }}
              >
                🇸🇦 ريال
                <span>→</span>
                🇺🇸 دولار
              </button>

              <button
                type="button"
                className={
                  currencyMode === "usd-to-sar"
                    ? "currency-direction-btn active"
                    : "currency-direction-btn"
                }
                onClick={() => {
                  setCurrencyMode("usd-to-sar");
                  setCurrencyAmount("");
                }}
              >
                🇺🇸 دولار
                <span>→</span>
                🇸🇦 ريال
              </button>
            </div>

            <div className="currency-main-box">
              <div className="currency-box-head">
                <span className="currency-flag">
                  {currencyMode === "sar-to-usd" ? "🇸🇦" : "🇺🇸"}
                </span>

                <div>
                  <strong>
                    {currencyMode === "sar-to-usd"
                      ? "المبلغ بالريال السعودي"
                      : "المبلغ بالدولار الأمريكي"}
                  </strong>
                  <small>
                    {currencyMode === "sar-to-usd" ? "SAR" : "USD"}
                  </small>
                </div>
              </div>

              <div className="currency-input-wrap">
                <input
                  className="currency-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={currencyAmount}
                  onChange={(e) =>
                    setCurrencyAmount(e.target.value)
                  }
                  placeholder="0.00"
                />

                <span>
                  {currencyMode === "sar-to-usd" ? "ر.س" : "$"}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="currency-swap"
              onClick={() => {
                setCurrencyMode((current) =>
                  current === "sar-to-usd"
                    ? "usd-to-sar"
                    : "sar-to-usd"
                );
                setCurrencyAmount("");
              }}
              title="عكس اتجاه التحويل"
              aria-label="عكس اتجاه التحويل"
            >
              ⇅
            </button>

            <div className="currency-output-box">
              <span className="currency-output-label">
                {currencyMode === "sar-to-usd"
                  ? "القيمة بالدولار"
                  : "القيمة بالريال"}
              </span>

              <strong className="currency-output-value">
                {currencyResult
                  ? currencyMode === "sar-to-usd"
                    ? `$${Number(currencyResult).toLocaleString(
                        "en-US",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }
                      )}`
                    : `${Number(currencyResult).toLocaleString(
                        "en-US",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }
                      )} ر.س`
                  : "—"}
              </strong>
            </div>

            <div className="currency-rate">
              <span>سعر التحويل المعتمد</span>
              <strong>1 USD = 3.75 SAR</strong>
            </div>
          </div>
        </ToolCard>

        <ToolCard
          icon="📈"
          title="الربح والخسارة"
          description="احسبي نتيجة الصفقة بالقيمة والنسبة."
        >
          <div className="attachment-two-cols">
            <label className="attachment-field">
              سعر الدخول
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="100"
              />
            </label>
            <label className="attachment-field">
              سعر الخروج
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
                placeholder="110"
              />
            </label>
          </div>
          <label className="attachment-field">
            الكمية
            <input
              className="attachment-input"
              type="number"
              min="0"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="10"
            />
          </label>
          <Result label="الربح / الخسارة" value={money(pnl.profit)} />
          <Result
            label="النسبة"
            value={`${pnl.percent.toFixed(2)}%`}
          />
        </ToolCard>

        <ToolCard
          icon="📊"
          title="متوسط الأسهم"
          description="احسبي متوسط تكلفة السهم بعد تعزيز الكمية."
        >
          <div className="attachment-two-cols">
            <label className="attachment-field">
              الأسهم الحالية
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="1"
                value={oldShares}
                onChange={(e) => setOldShares(e.target.value)}
                placeholder="100"
              />
            </label>
            <label className="attachment-field">
              متوسط السعر الحالي
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={oldSharePrice}
                onChange={(e) => setOldSharePrice(e.target.value)}
                placeholder="25"
              />
            </label>
            <label className="attachment-field">
              الأسهم الجديدة
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="1"
                value={newShares}
                onChange={(e) => setNewShares(e.target.value)}
                placeholder="50"
              />
            </label>
            <label className="attachment-field">
              سعر الشراء الجديد
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={newSharePrice}
                onChange={(e) => setNewSharePrice(e.target.value)}
                placeholder="20"
              />
            </label>
          </div>
          <Result
            label="متوسط السهم الجديد"
            value={shareAverage ? money(shareAverage) : "—"}
          />
        </ToolCard>

        <ToolCard
          icon="🎯"
          title="حاسبة الهدف"
          description="حددي سعر الدخول ونسبة الهدف لمعرفة السعر المستهدف."
        >
          <label className="attachment-field">
            سعر الدخول
            <input
              className="attachment-input"
              type="number"
              min="0"
              step="0.01"
              value={targetEntry}
              onChange={(e) => setTargetEntry(e.target.value)}
              placeholder="100"
            />
          </label>
          <label className="attachment-field">
            نسبة الهدف %
            <input
              className="attachment-input"
              type="number"
              step="0.01"
              value={targetPercent}
              onChange={(e) => setTargetPercent(e.target.value)}
              placeholder="10"
            />
          </label>
          <Result
            label="السعر المستهدف"
            value={targetPrice ? money(targetPrice) : "—"}
          />
        </ToolCard>

        <ToolCard
          icon="🧮"
          title="الحاسبة المالية"
          description="تقدير ميزانية الصفقة والكمية ووقف الخسارة بناءً على رأس المال."
        >
          <div className="attachment-two-cols">
            <label className="attachment-field">
              رأس المال
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={capital}
                onChange={(e) => setCapital(e.target.value)}
                placeholder="5000"
              />
            </label>

            <label className="attachment-field">
              النسبة المخصصة للصفقة %
              <input
                className="attachment-input"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={allocationPercent}
                onChange={(e) =>
                  setAllocationPercent(e.target.value)
                }
                placeholder="50"
              />
            </label>

            <label className="attachment-field">
              سعر الدخول
              <input
                className="attachment-input"
                type="number"
                min="0"
                step="0.01"
                value={financialEntry}
                onChange={(e) => setFinancialEntry(e.target.value)}
                placeholder="200"
              />
            </label>

            <label className="attachment-field">
              نسبة وقف الخسارة %
              <input
                className="attachment-input"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={stopLossPercent}
                onChange={(e) =>
                  setStopLossPercent(e.target.value)
                }
                placeholder="5"
              />
            </label>
          </div>

          <Result
            label="ميزانية الصفقة"
            value={money(financial.tradeBudget)}
          />

          <Result
            label="عدد الأسهم الممكن"
            value={financial.shares.toLocaleString("en-US")}
          />

          <Result
            label="التكلفة الفعلية"
            value={money(financial.actualCost)}
          />

          <Result
            label="المبلغ المتبقي"
            value={money(financial.remaining)}
          />

          <Result
            label="سعر وقف الخسارة"
            value={
              financial.stopPrice
                ? money(financial.stopPrice)
                : "—"
            }
          />

          <Result
            label="الخسارة المتوقعة عند الوقف"
            value={money(financial.expectedLoss)}
          />

          <p className="attachment-note">
            مثال: رأس مال 5,000$، تخصيص 50% للصفقة،
            دخول 200$، ووقف 5% يعني ميزانية 2,500$،
            كمية 12 سهمًا تقريبًا، ووقف عند 190$.
            الأداة تعليمية ولا تحدد وقفًا فنيًا مناسبًا للشارت.
          </p>
        </ToolCard>
      </div>
    </section>
  );
}
