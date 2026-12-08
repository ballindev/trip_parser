"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** 변환이 걸린 조상 안에서도 fixed 좌표가 뷰포트 기준이 되도록 body에 붙입니다. */
export function BodyPortal({ children }: { children: ReactNode }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setRoot(document.body);
  }, []);

  if (!root) return null;
  return createPortal(children, root);
}
