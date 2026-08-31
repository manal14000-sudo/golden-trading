"use client";

import {
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type Props = {
  children: ReactNode;
};

export function MembersHorizontalScroll({
  children,
}: Props) {
  const tableWrapRef = useRef<HTMLDivElement | null>(
    null
  );
  const fixedScrollRef =
    useRef<HTMLDivElement | null>(null);

  const syncingRef = useRef(false);

  const [barStyle, setBarStyle] = useState({
    left: 0,
    width: 0,
    innerWidth: 0,
    visible: false,
  });

  const updateBar = useCallback(() => {
    const tableWrap = tableWrapRef.current;

    if (!tableWrap) return;

    const rect = tableWrap.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    const tableIsOnScreen =
      rect.bottom > 0 && rect.top < viewportHeight;

    const hasHorizontalOverflow =
      tableWrap.scrollWidth > tableWrap.clientWidth + 1;

    setBarStyle({
      left: Math.max(0, rect.left),
      width: Math.min(
        rect.width,
        window.innerWidth - Math.max(0, rect.left)
      ),
      innerWidth: tableWrap.scrollWidth,
      visible:
        tableIsOnScreen && hasHorizontalOverflow,
    });

    const fixedScroll = fixedScrollRef.current;

    if (
      fixedScroll &&
      Math.abs(
        fixedScroll.scrollLeft - tableWrap.scrollLeft
      ) > 1
    ) {
      fixedScroll.scrollLeft = tableWrap.scrollLeft;
    }
  }, []);

  useEffect(() => {
    updateBar();

    window.addEventListener("resize", updateBar);
    window.addEventListener("scroll", updateBar, true);

    const observer = new ResizeObserver(updateBar);

    if (tableWrapRef.current) {
      observer.observe(tableWrapRef.current);
    }

    return () => {
      window.removeEventListener("resize", updateBar);
      window.removeEventListener(
        "scroll",
        updateBar,
        true
      );
      observer.disconnect();
    };
  }, [updateBar]);

  function handleTableScroll() {
    if (syncingRef.current) return;

    const tableWrap = tableWrapRef.current;
    const fixedScroll = fixedScrollRef.current;

    if (!tableWrap || !fixedScroll) return;

    syncingRef.current = true;
    fixedScroll.scrollLeft = tableWrap.scrollLeft;

    window.requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  }

  function handleFixedScroll() {
    if (syncingRef.current) return;

    const tableWrap = tableWrapRef.current;
    const fixedScroll = fixedScrollRef.current;

    if (!tableWrap || !fixedScroll) return;

    syncingRef.current = true;
    tableWrap.scrollLeft = fixedScroll.scrollLeft;

    window.requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  }

  return (
    <>
      <div
        ref={tableWrapRef}
        className="members-table-wrap"
        onScroll={handleTableScroll}
      >
        {children}
      </div>

      <div
        ref={fixedScrollRef}
        onScroll={handleFixedScroll}
        aria-label="شريط تمرير أفقي ثابت لجدول الأعضاء"
        style={{
          position: "fixed",
          left: barStyle.left,
          bottom: 0,
          width: barStyle.width,
          height: 20,
          overflowX: "auto",
          overflowY: "hidden",
          zIndex: 9999,
          display: barStyle.visible ? "block" : "none",
          background: "#111318",
          borderTop: "1px solid rgba(244,211,94,.28)",
          boxShadow: "0 -4px 14px rgba(0,0,0,.28)",
        }}
      >
        <div
          style={{
            width: barStyle.innerWidth,
            height: 1,
          }}
        />
      </div>
    </>
  );
}
