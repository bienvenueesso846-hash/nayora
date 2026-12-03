"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { initMotion } from "./motion";

export function MotionRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => (ref.current ? initMotion(ref.current) : undefined), []);
  return <main ref={ref} className="ny">{children}</main>;
}
