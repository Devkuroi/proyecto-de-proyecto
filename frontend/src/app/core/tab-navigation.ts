export function moverTabConTeclado<T extends string>(
  event: KeyboardEvent,
  orden: readonly T[],
  actual: T,
  seleccionar: (tab: T) => void
): void {
  const idx = orden.indexOf(actual);
  if (idx === -1) return;

  let nextIdx = -1;
  if (event.key === 'ArrowRight') nextIdx = (idx + 1) % orden.length;
  else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + orden.length) % orden.length;
  else if (event.key === 'Home') nextIdx = 0;
  else if (event.key === 'End') nextIdx = orden.length - 1;
  else return;

  event.preventDefault();
  const siguiente = orden[nextIdx];
  seleccionar(siguiente);

  const tablist = (event.currentTarget as HTMLElement | null)?.closest('[role="tablist"]');
  const botones = tablist?.querySelectorAll<HTMLElement>('[role="tab"]');
  botones?.[nextIdx]?.focus();
}
