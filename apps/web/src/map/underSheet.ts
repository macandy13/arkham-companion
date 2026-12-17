import { useEffect, useState, type RefObject } from 'react';
import type { InstanceId } from '@arkham/engine';

/**
 * The neighbours of the location the phone's sheet shows (`LocationSheet`, MI.7) whose tiles lie
 * under that sheet, so it offers a way to them that the map can't (MI.7b), and a `measure` to run
 * when the map moves under it (a pan or a zoom). A tile counts as under the sheet once its middle
 * is: half a tile still shows where it is and takes a tap. Measured on the page rather than worked
 * out from the map's cells, as the players pan and zoom the drawing and the sheet's height follows
 * its page.
 */
export function useNeighboursUnderSheet(
  svg: RefObject<SVGSVGElement | null>,
  neighbours: readonly InstanceId[],
): [readonly InstanceId[], () => void] {
  const [under, setUnder] = useState<readonly InstanceId[]>([]);
  const measure = () => {
    const drawing = svg.current;
    const sheet = drawing?.closest('figure')?.querySelector('dialog[data-over-board][open]');
    const top = sheet?.getBoundingClientRect().top;
    const found =
      drawing && top !== undefined
        ? neighbours.filter((id) => {
            const tile = drawing.querySelector(`g[data-location="${CSS.escape(id)}"]`);
            if (!tile) return false;
            const { top: tileTop, height } = tile.getBoundingClientRect();
            return tileTop + height / 2 > top;
          })
        : [];
    setUnder((shown) => (shown.join(' ') === found.join(' ') ? shown : found));
  };
  useEffect(() => {
    // A frame on, once the sheet's own effect has shown it and the page is laid out.
    const frame = requestAnimationFrame(measure);
    const sheet = svg.current?.closest('figure')?.querySelector('dialog[data-over-board]');
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    if (sheet) resized?.observe(sheet);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      resized?.disconnect();
      window.removeEventListener('resize', measure);
    };
  });
  return [under, measure];
}
