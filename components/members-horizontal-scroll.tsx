"use client";

import {
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { createPortal } from "react-dom";

type Props = {
  children: ReactNode;
};

type BarStyle = {
  left: number;
  width: number;
  innerWidth: number;
  visible: boolean;
};

export function MembersHorizontalScroll({
  children,
}: Props) {
  const tableWrapRef =
    useRef<HTMLDivElement | null>(null);

  const fixedScrollRef =
    useRef<HTMLDivElement | null>(null);

  const syncingRef = useRef(false);

  const [mounted, setMounted] =
    useState(false);

  const [barStyle, setBarStyle] =
    useState<BarStyle>({
      left: 0,
      width: 0,
      innerWidth: 0,
      visible: false,
    });

  const updateBar = useCallback(() => {
    const tableWrap =
      tableWrapRef.current;

    if (!tableWrap) {
      return;
    }

    const rect =
      tableWrap.getBoundingClientRect();

    const viewportHeight =
      window.innerHeight;

    const viewportWidth =
      window.innerWidth;

    const hasHorizontalOverflow =
      tableWrap.scrollWidth >
      tableWrap.clientWidth + 1;

    /*
     * نظهر الشريط طالما أن أي جزء
     * من جدول الأعضاء موجود داخل الشاشة.
     */
    const tableIsVisible =
      rect.bottom > 0 &&
      rect.top < viewportHeight;

    const left =
      Math.max(0, rect.left);

    const right =
      Math.min(
        viewportWidth,
        rect.right
      );

    const width =
      Math.max(0, right - left);

    setBarStyle({
      left,
      width,
      innerWidth:
        tableWrap.scrollWidth,
      visible:
        tableIsVisible &&
        hasHorizontalOverflow &&
        width > 0,
    });

    const fixedScroll =
      fixedScrollRef.current;

    if (
      fixedScroll &&
      Math.abs(
        fixedScroll.scrollLeft -
          tableWrap.scrollLeft
      ) > 1
    ) {
      fixedScroll.scrollLeft =
        tableWrap.scrollLeft;
    }
  }, []);

  useEffect(() => {
    setMounted(true);

    return () => {
      setMounted(false);
    };
  }, []);

  useEffect(() => {
    if (!mounted) {
      return;
    }

    updateBar();

    const handleUpdate = () => {
      window.requestAnimationFrame(
        updateBar
      );
    };

    window.addEventListener(
      "resize",
      handleUpdate
    );

    /*
     * true مهم لأن التمرير عندنا قد يكون
     * داخل gt-content وليس window نفسه.
     */
    window.addEventListener(
      "scroll",
      handleUpdate,
      true
    );

    const observer =
      new ResizeObserver(handleUpdate);

    if (tableWrapRef.current) {
      observer.observe(
        tableWrapRef.current
      );
    }

    return () => {
      window.removeEventListener(
        "resize",
        handleUpdate
      );

      window.removeEventListener(
        "scroll",
        handleUpdate,
        true
      );

      observer.disconnect();
    };
  }, [mounted, updateBar]);

  function handleTableScroll() {
    if (syncingRef.current) {
      return;
    }

    const tableWrap =
      tableWrapRef.current;

    const fixedScroll =
      fixedScrollRef.current;

    if (
      !tableWrap ||
      !fixedScroll
    ) {
      return;
    }

    syncingRef.current = true;

    fixedScroll.scrollLeft =
      tableWrap.scrollLeft;

    window.requestAnimationFrame(
      () => {
        syncingRef.current = false;
      }
    );
  }

  function handleFixedScroll() {
    if (syncingRef.current) {
      return;
    }

    const tableWrap =
      tableWrapRef.current;

    const fixedScroll =
      fixedScrollRef.current;

    if (
      !tableWrap ||
      !fixedScroll
    ) {
      return;
    }

    syncingRef.current = true;

    tableWrap.scrollLeft =
      fixedScroll.scrollLeft;

    window.requestAnimationFrame(
      () => {
        syncingRef.current = false;
      }
    );
  }

  const fixedScrollbar =
    mounted &&
    barStyle.visible
      ? createPortal(
          <div
            ref={fixedScrollRef}
            onScroll={
              handleFixedScroll
            }
            aria-label="شريط تمرير أفقي ثابت لجدول الأعضاء"
            style={{
              position: "fixed",
              left: barStyle.left,
              bottom: 0,
              width: barStyle.width,

              height: 22,

              overflowX: "scroll",
              overflowY: "hidden",

              zIndex: 2147483647,

              background: "#111318",

              borderTop:
                "1px solid rgba(244,211,94,.38)",

              boxShadow:
                "0 -5px 18px rgba(0,0,0,.38)",

              direction: "ltr",
            }}
          >
            <div
              style={{
                width:
                  barStyle.innerWidth,
                height: 1,
              }}
            />
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        ref={tableWrapRef}
        className="members-table-wrap"
        onScroll={
          handleTableScroll
        }
      >
        {children}
      </div>

      {fixedScrollbar}
    </>
  );
}
