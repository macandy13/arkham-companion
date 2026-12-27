import { useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { isTap, type Point } from './mapLayout';

/** The pointer handlers that make one piece draggable (`PieceDrag.handlers`). */
export interface DragHandlers {
  onPointerDown(event: PointerEvent<SVGGElement>): void;
  onPointerMove(event: PointerEvent<SVGGElement>): void;
  onPointerUp(event: PointerEvent<SVGGElement>): void;
  onPointerCancel(): void;
  onClick(event: MouseEvent<SVGGElement>): void;
}

/** A drag of one `Piece` on a map drawing (`usePieceDrag`). */
export interface PieceDrag<Piece> {
  /**
   * The piece being dragged and where it is, in the drawing's coordinates (`at`) and on the screen
   * (`client`, for a copy drawn over the whole page), with where in the drawing the press went
   * down (`from`, so a dragged tile keeps the spot it was grabbed by); absent while none is.
   */
  dragged?: { piece: Piece; at: Point; client: Point; from: Point };
  /** The handlers that make `piece` draggable. */
  handlers(piece: Piece): DragHandlers;
}

/**
 * Dragging pieces (pawns, enemy tokens, clues, a tile being repositioned) across the map drawing
 * `svg`. While the pointer is down on a piece, `dragged` follows it; letting go calls `onDrop` with
 * the piece and the point (in the drawing and on the screen, for a drop outside the drawing, and
 * where in the drawing the press went down), and the caller decides what
 * a drop there means. Letting go about where it went down (`isTap`) is a tap instead, which calls
 * `onTap` with the piece and the event (whose element and time tell a double tap): when it returns true the tap was the piece's own, and the click it
 * makes goes no further, so the tile under the piece does not open as well. A drop that means
 * nothing, or a refused one, leaves the piece where it was, since the board still shows it where
 * the game has it; the screen's rejection toast gives the reason for a refusal, so the drop needs
 * no hint of its own.
 */
export function usePieceDrag<Piece>(
  svg: RefObject<SVGSVGElement | null>,
  onDrop: (piece: Piece, point: Point, client: Point, from: Point) => void,
  onTap: (piece: Piece, event: PointerEvent<SVGGElement>) => boolean,
): PieceDrag<Piece> {
  const [dragged, setDragged] = useState<{ piece: Piece; at: Point; client: Point; from: Point }>();
  const pressedAt = useRef<Point>(undefined);
  const grabbedAt = useRef<Point>(undefined);
  const tapTaken = useRef(false);
  // The screen matrix includes the pan and zoom transform, so a point maps right at any zoom.
  const toDrawing = (event: PointerEvent<SVGGElement>): Point | undefined => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return undefined;
    const { a, b, c, d, e, f } = matrix.inverse();
    const { clientX: x, clientY: y } = event;
    return { x: a * x + c * y + e, y: b * x + d * y + f };
  };
  const follow = (piece: Piece, event: PointerEvent<SVGGElement>) => {
    const at = toDrawing(event);
    const from = grabbedAt.current ?? at;
    setDragged(at && from && { piece, at, client: { x: event.clientX, y: event.clientY }, from });
  };
  return {
    dragged,
    handlers: (piece) => ({
      onPointerDown(event) {
        // Captured, the piece keeps getting the pointer's moves once it leaves the piece.
        event.currentTarget.setPointerCapture(event.pointerId);
        pressedAt.current = { x: event.clientX, y: event.clientY };
        grabbedAt.current = toDrawing(event);
        follow(piece, event);
      },
      onPointerMove(event) {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(piece, event);
      },
      onPointerUp(event) {
        setDragged(undefined);
        const pressed = pressedAt.current;
        const released = { x: event.clientX, y: event.clientY };
        tapTaken.current = pressed !== undefined && isTap(pressed, released) && onTap(piece, event);
        if (tapTaken.current) return;
        const point = toDrawing(event);
        if (point) onDrop(piece, point, released, grabbedAt.current ?? point);
      },
      onPointerCancel() {
        setDragged(undefined);
      },
      onClick(event) {
        if (tapTaken.current) event.stopPropagation();
        tapTaken.current = false;
      },
    }),
  };
}

/**
 * The attributes a piece takes for dragging. A draggable piece is marked `data-drag`, which keeps
 * the map from panning when a drag starts on it. A `ghost` (`data-ghost`) is the copy that follows
 * the pointer during a drag; it is hidden from assistive technology, since the piece itself stays
 * in place until the move is played.
 */
export function dragAttributes({
  name,
  kind,
  drag,
  ghost,
}: {
  name: string;
  kind: 'pawn' | 'enemy';
  drag?: DragHandlers;
  ghost: boolean;
}) {
  return {
    ...(ghost ? { 'aria-hidden': true, 'data-ghost': true } : { role: 'img', 'aria-label': name }),
    ...(drag && { 'data-drag': kind, ...drag }),
  };
}
