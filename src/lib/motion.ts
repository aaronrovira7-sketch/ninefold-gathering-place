import { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

/** Vibración corta (solo donde el navegador la soporta, p. ej. Android). */
export function haptic(pattern: number | number[] = 8) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* sin soporte */
  }
}

const isMobile = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** ¿El gesto empieza dentro de algo que ya hace scroll lateral, un campo de texto o una ventana modal? */
function gestureBlocked(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    if (el.matches("input, textarea, select, [contenteditable], [role='dialog'], .modal-backdrop"))
      return true;
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 4) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
    el = el.parentElement;
  }
  return false;
}

const TAB_ORDER = ["/home", "/wall", "/dump"];

/**
 * Gestos de móvil para toda la app:
 *  - deslizar a izquierda/derecha cambia entre INICIO · MURO · DUMP
 *  - tirar hacia abajo desde arriba refresca los datos
 *  - la barra inferior se esconde al bajar y reaparece al subir
 *  - vibración suave al pulsar pestañas y H
 */
export function useMobileGestures() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!isMobile()) return;
    let sx = 0,
      sy = 0,
      st = 0,
      tracking = false,
      pulling = false,
      pullPx = 0,
      lastY = window.scrollY,
      ticking = false;
    const root = document.querySelector<HTMLElement>(".network-app");

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0]!.clientX;
      sy = e.touches[0]!.clientY;
      st = Date.now();
      tracking = !gestureBlocked(e.target);
      pulling = tracking && window.scrollY <= 0;
      pullPx = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!pulling) return;
      const dy = e.touches[0]!.clientY - sy;
      const dx = Math.abs(e.touches[0]!.clientX - sx);
      if (dy > 0 && dx < dy && window.scrollY <= 0) {
        pullPx = Math.min(110, dy * 0.5);
        setPull(pullPx);
      } else if (dy < -4 || dx > 30) {
        pulling = false;
        pullPx = 0;
        setPull(0);
      }
    };
    const onEnd = async (e: TouchEvent) => {
      const t = e.changedTouches[0]!;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      const fast = Date.now() - st < 500;
      if (pulling && pullPx >= 70) {
        haptic([10, 30, 10]);
        setPull(56);
        setRefreshing(true);
        await Promise.allSettled([qc.invalidateQueries(), new Promise((r) => setTimeout(r, 700))]);
        setRefreshing(false);
      }
      setPull(0);
      if (tracking && !reduced() && fast && Math.abs(dx) > 80 && Math.abs(dy) < 45 && pullPx < 10) {
        const i = TAB_ORDER.indexOf(pathRef.current === "/chats" ? "/dump" : pathRef.current);
        if (i >= 0) {
          const next = TAB_ORDER[i + (dx < 0 ? 1 : -1)];
          if (next) {
            haptic(10);
            root?.setAttribute("data-swipe", dx < 0 ? "left" : "right");
            void navigate({ to: next as "/home" });
          }
        }
      }
      tracking = false;
      pulling = false;
      pullPx = 0;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 60;
        const hide = y > 120 && y > lastY + 4 && !nearEnd;
        const show = y < lastY - 4 || y < 80 || nearEnd;
        if (hide) root?.setAttribute("data-dock", "hidden");
        else if (show) root?.removeAttribute("data-dock");
        lastY = y;
        ticking = false;
      });
    };
    const onTap = (e: Event) => {
      const t = e.target as Element | null;
      if (
        t?.closest(
          ".mobile-tabs a, .mobile-tabs button, .h-button, .post-actions button, .story-tile",
        )
      )
        haptic(8);
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onTap, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onTap);
      root?.removeAttribute("data-dock");
    };
  }, [navigate, qc]);

  // La barra reaparece siempre al cambiar de pantalla.
  useEffect(() => {
    document.querySelector(".network-app")?.removeAttribute("data-dock");
  }, [pathname]);

  return { pull, refreshing };
}
