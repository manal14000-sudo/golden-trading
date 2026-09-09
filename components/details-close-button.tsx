"use client";

type DetailsCloseButtonProps = {
  className?: string;
};

export function DetailsCloseButton({
  className,
}: DetailsCloseButtonProps) {
  function closeNearestDetails() {
    const activeElement =
      document.activeElement;

    const button =
      activeElement instanceof HTMLElement
        ? activeElement
        : null;

    const details =
      button?.closest("details");

    if (details) {
      details.removeAttribute("open");
    }
  }

  return (
    <button
      type="button"
      className={className}
      aria-label="إغلاق مربع الحوار"
      title="إغلاق"
      onClick={closeNearestDetails}
    >
      ×
    </button>
  );
}
