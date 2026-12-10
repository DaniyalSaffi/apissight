/**
 * Hold-open exit hook (Stage 2 redesign, H): keep a menu / drawer /
 * toast in the DOM for its exit animation, then let the caller hide or
 * remove it. Durations come from the CSS motion tokens
 * (--d-menu-exit / --d-layout-exit / --d-base-exit); reduced motion
 * resolves immediately. Reopening cancels a pending exit.
 */
export type ExitKind = "menu" | "drawer" | "toast";
const TOKEN: Record<ExitKind, string> = {
  menu: "--d-menu-exit",
  drawer: "--d-layout-exit",
  toast: "--d-base-exit",
};
const FALLBACK: Record<ExitKind, number> = { menu: 180, drawer: 240, toast: 135 };

export function reducedMotion(): boolean {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function tokenMs(kind: ExitKind): number {
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue(TOKEN[kind]).trim();
    const ms = raw.endsWith("ms") ? parseFloat(raw)
      : raw.endsWith("s") ? parseFloat(raw) * 1000 : NaN;
    return Number.isFinite(ms) && ms >= 0 ? ms : FALLBACK[kind];
  } catch { return FALLBACK[kind]; }
}
/** Cancel a pending exit (element reopened before it finished). */
export function cancelExit(element: HTMLElement): void {
  element.dataset.exitToken = String(Number(element.dataset.exitToken ?? 0) + 1);
  element.classList.remove("is-exiting");
  element.removeAttribute("data-exiting");
}
/**
 * Add .is-exiting and resolve after the exit duration (or at once for
 * reduced motion / hidden elements). Resolves false when cancelled by
 * cancelExit()/reopen, true when the caller should hide/remove.
 */
export function holdOpenExit(
  element: HTMLElement | null | undefined,
  kind: ExitKind = "menu",
): Promise<boolean> {
  if (!element || element.hidden || reducedMotion()) return Promise.resolve(true);
  const token = String(Number(element.dataset.exitToken ?? 0) + 1);
  element.dataset.exitToken = token;
  element.classList.add("is-exiting");
  element.dataset.exiting = kind;
  const ms = tokenMs(kind);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const current = element.dataset.exitToken === token;
      if (current) {
        element.classList.remove("is-exiting");
        element.removeAttribute("data-exiting");
      }
      resolve(current);
    };
    element.addEventListener("animationend", finish, { once: true });
    window.setTimeout(finish, ms + 30);
  });
}
