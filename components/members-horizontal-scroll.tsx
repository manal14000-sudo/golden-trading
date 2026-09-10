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

export function MembersHorizontalScroll({
  children,
}: Props) {
  const tableWrapRef =
    useRef<HTMLDivElement | null>(null);

  const fixedScrollRef =
    useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] =
    useState(false);

  const [barStyle, setBarStyle] =
    useState({
      left: 0,
      width: 0,
      innerWidth: 0,
      visible: false,
    });

  const updateBar = useCallback(() => {
    const tableWrap =
      tableWrapRef.current;

    if (!tableWrap) return;

    const rect =
      tableWrap.getBoundingClientRect();

    const viewportHeight =
      window.innerHeight;

    const viewportWidth =
      window.innerWidth;

    const hasHorizontalOverflow =
      tableWrap.scrollWidth >
      tableWrap.clientWidth + 1;

    const tableIsVisible =
      rect.bottom > 0 &&
      rect.top < viewportHeight;

    const left = Math.max(
      0,
      rect.left
    );

    const right = Math.min(
      viewportWidth,
      rect.right
    );

    const width = Math.max(
      0,
      right - left
    );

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
  }, []);

  useEffect(() => {
    setMounted(true);

    return () => {
      setMounted(false);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;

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

  /*
   * الجدول والشريط الثابت كلاهما
   * يعملان LTR من ناحية التمرير فقط،
   * بينما محتوى الجدول يبقى RTL.
   *
   * بهذه الطريقة تكون قيم scrollLeft
   * متطابقة ولا يحصل تعليق أثناء السحب.
   */

  function handleTableScroll() {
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

    if (
      Math.abs(
        fixedScroll.scrollLeft -
          tableWrap.scrollLeft
      ) > 1
    ) {
      fixedScroll.scrollLeft =
        tableWrap.scrollLeft;
    }
  }

  function handleFixedScroll() {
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

    if (
      Math.abs(
        tableWrap.scrollLeft -
          fixedScroll.scrollLeft
      ) > 1
    ) {
      tableWrap.scrollLeft =
        fixedScroll.scrollLeft;
    }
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

              left:
                barStyle.left,

              bottom: 0,

              width:
                barStyle.width,

              height: 24,

              overflowX: "scroll",
              overflowY: "hidden",

              zIndex: 2147483647,

              background:
                "#111318",

              borderTop:
                "1px solid rgba(244,211,94,.45)",

              boxShadow:
                "0 -5px 18px rgba(0,0,0,.45)",

              /*
               * مهم جدًا:
               * الشريط نفسه LTR
               */
              direction: "ltr",
            }}
          >
            <div
              style={{
                width:
                  barStyle.innerWidth,

                minWidth:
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
        style={{
          /*
           * التمرير نفسه LTR
           */
          direction: "ltr",
        }}
      >
        <div
          style={{
            /*
             * لكن بيانات الجدول
             * تبقى عربية RTL
             */
            direction: "rtl",

            width: "max-content",

            minWidth: "100%",
          }}
        >
          {children}
        </div>
      </div>

      {fixedScrollbar}
    </>
  );
}
