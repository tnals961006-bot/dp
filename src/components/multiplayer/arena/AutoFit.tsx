import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * TV 게임 패널 안의 화면을 패널 크기에 맞춰 통째로 키우거나 줄인다.
 * 게임 화면은 px 기준으로 만들어져 있어서, 큰 TV에서는 작게 보이고
 * 세로 화면에서는 넘친다. 내용의 실제 높이를 재서 패널에 꼭 맞는 배율을 찾는다.
 */
export function AutoFit({
  children,
  min = 0.55,
  max = 2.4,
}: {
  children: ReactNode;
  min?: number;
  max?: number;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    let raf = 0;
    let lastW = 0;
    let lastH = 0;

    const apply = (s: number, W: number, H: number) => {
      inner.style.width = `${W / s}px`;
      const h = inner.offsetHeight;
      inner.style.transform = `translate(0px, ${Math.max(0, (H - h * s) / 2)}px) scale(${s})`;
      return h;
    };

    const fit = (force: boolean) => {
      const W = outer.clientWidth;
      const H = outer.clientHeight;
      if (!W || !H) return;
      const s0 = scaleRef.current;
      if (!force && W === lastW && H === lastH) {
        // 내용만 바뀐 경우: 지금 배율로 여전히 잘 맞으면 다시 계산하지 않는다
        inner.style.width = `${W / s0}px`;
        const h = inner.offsetHeight * s0;
        if (h <= H && h >= H * 0.9) {
          apply(s0, W, H);
          return;
        }
      }
      lastW = W;
      lastH = H;
      let lo = min;
      let hi = max;
      for (let k = 0; k < 14; k++) {
        const m = (lo + hi) / 2;
        inner.style.width = `${W / m}px`;
        if (inner.offsetHeight * m <= H) lo = m;
        else hi = m;
      }
      scaleRef.current = lo;
      apply(lo, W, H);
    };

    const schedule = (force: boolean) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => fit(force));
    };

    fit(true);
    const ro = new ResizeObserver(() => schedule(true));
    ro.observe(outer);
    const mo = new MutationObserver(() => schedule(false));
    mo.observe(inner, { subtree: true, childList: true, characterData: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, [min, max]);

  return (
    <div ref={outerRef} className="relative h-full w-full overflow-hidden">
      <div
        ref={innerRef}
        data-autofit
        className="absolute left-0 top-0 flex flex-col"
        style={{ transformOrigin: 'top left' }}
      >
        {children}
      </div>
    </div>
  );
}
