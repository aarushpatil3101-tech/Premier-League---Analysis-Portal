import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import gsap from "gsap";

export const euros = (v: number) => `€${(v / 1e6).toFixed(1)}m`;

export function Tile({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(ref.current, { y: 40, opacity: 0, scale: 0.97, duration: 0.8, ease: "power3.out" });
    });
    return () => ctx.revert();
  }, []);
  return <div ref={ref} className={`glass ${className}`}>{children}</div>;
}

export function Money({ value }: { value: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const n = { v: 0 };
    const tween = gsap.to(n, { v: value, duration: 1.2, ease: "power2.out",
      onUpdate: () => { if (ref.current) ref.current.textContent = euros(n.v); } });
    return () => { tween.kill(); };
  }, [value]);
  return <div ref={ref} className="big" />;
}

export function useApi<T>(url: string, every = 0) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    const load = () => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => {});
    load();
    if (!every) return;
    const timer = setInterval(load, every);
    return () => clearInterval(timer);
  }, [url, every]);
  return data;
}
