"use client";

import {
  useEffect,
  useState,
} from "react";

type Props = {
  src: string;
  alt: string;
};

export function TradingLightImage({
  src,
  alt,
}: Props) {
  const [open, setOpen] =
    useState(false);

  useEffect(() => {
    if (!open) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    const handleKeyDown = (
      event: KeyboardEvent
    ) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="trading-light-image-button"
        onClick={() => setOpen(true)}
        aria-label={`تكبير الصورة: ${alt}`}
        title="اضغط لتكبير الصورة"
      >
        <img
          src={src}
          alt={alt}
          className="light-image"
          loading="lazy"
        />

        <span
          className="trading-light-zoom-hint"
          aria-hidden="true"
        >
          🔍 تكبير
        </span>
      </button>

      {open ? (
        <div
          className="trading-light-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`عرض الصورة: ${alt}`}
          onClick={() => setOpen(false)}
        >
          <button
            type="button"
            className="trading-light-modal-close"
            onClick={() => setOpen(false)}
            aria-label="إغلاق الصورة"
            title="إغلاق"
          >
            ✕
          </button>

          <div
            className="trading-light-modal-content"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <img
              src={src}
              alt={alt}
              className="trading-light-modal-image"
            />

            <div className="trading-light-modal-caption">
              {alt}
            </div>
          </div>
        </div>
      ) : null}

      <style jsx>{`
        .trading-light-image-button {
          position: relative;
          width: 100%;
          display: block;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: zoom-in;
          overflow: hidden;
          border-radius: 13px;
        }

        .trading-light-image-button :global(.light-image) {
          width: 100%;
          height: auto;
          max-height: 680px;
          object-fit: contain;
          display: block;
          transition:
            transform .18s ease,
            filter .18s ease;
        }

        .trading-light-image-button:hover
        :global(.light-image) {
          transform: scale(1.01);
          filter: brightness(1.04);
        }

        .trading-light-zoom-hint {
          position: absolute;
          left: 10px;
          bottom: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          min-height: 31px;
          padding: 5px 9px;
          border-radius: 999px;
          border:
            1px solid rgba(
              244,
              211,
              94,
              .35
            );
          background:
            rgba(8,10,14,.78);
          color: #f4d35e;
          font-size: 11px;
          font-weight: 1000;
          backdrop-filter:
            blur(8px);
          pointer-events: none;
        }

        .trading-light-modal {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 28px;
          box-sizing: border-box;
          background:
            rgba(0,0,0,.88);
          backdrop-filter:
            blur(8px);
          cursor: zoom-out;
        }

        .trading-light-modal-content {
          position: relative;
          max-width: min(
            1200px,
            94vw
          );
          max-height: 90vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          cursor: default;
        }

        .trading-light-modal-image {
          display: block;
          max-width: 100%;
          max-height: 82vh;
          width: auto;
          height: auto;
          object-fit: contain;
          border-radius: 14px;
          border:
            1px solid rgba(
              244,
              211,
              94,
              .28
            );
          background: #07090c;
          box-shadow:
            0 24px 70px
            rgba(0,0,0,.48);
        }

        .trading-light-modal-caption {
          max-width: 900px;
          color: #f0f1f4;
          font-size: 14px;
          font-weight: 900;
          text-align: center;
          line-height: 1.7;
        }

        .trading-light-modal-close {
          position: fixed;
          top: 18px;
          left: 18px;
          z-index: 10000;
          width: 44px;
          height: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          border:
            1px solid rgba(
              255,
              255,
              255,
              .22
            );
          background:
            rgba(15,17,21,.84);
          color: #ffffff;
          font-size: 20px;
          font-weight: 1000;
          cursor: pointer;
          transition:
            transform .14s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .trading-light-modal-close:hover {
          transform: scale(1.04);
          background:
            rgba(216,170,25,.16);
          border-color:
            rgba(244,211,94,.62);
        }

        .trading-light-modal-close:active {
          transform: scale(.95);
        }

        @media (
          max-width: 600px
        ) {
          .trading-light-modal {
            padding: 16px 10px;
          }

          .trading-light-modal-image {
            max-height: 78vh;
            border-radius: 10px;
          }

          .trading-light-modal-close {
            top: 10px;
            left: 10px;
            width: 40px;
            height: 40px;
          }

          .trading-light-zoom-hint {
            left: 7px;
            bottom: 7px;
            font-size: 10px;
          }
        }
      `}</style>
    </>
  );
}
