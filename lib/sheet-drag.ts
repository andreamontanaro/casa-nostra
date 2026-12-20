/** Una corsa decisa o un lancio breve verso il basso. Un tocco non basta.
 * Il campione recente evita di interpretare una pausa come uno swipe. */
export function shouldDismissSheet(distance: number, height: number, deltaY: number, elapsed: number) {
  const threshold = Math.min(140, Math.max(56, height * 0.25))
  return distance >= threshold ||
    (distance >= 32 && elapsed > 0 && elapsed <= 120 && deltaY / elapsed >= 0.65)
}
