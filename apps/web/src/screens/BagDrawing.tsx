/**
 * Our drawing of the cloth chaos bag, its cord in the stroke colour: the header's chaos bag button
 * (`ChaosBagButton`) and the bag to tap in its Draw view (`ChaosBagDraw`). Where it stands sets its
 * colours and size; it is decoration, the button around it carries the name.
 */
export function BagDrawing() {
  return (
    <svg viewBox="0 0 96 126" aria-hidden="true">
      <path d="M30 26c6 4 30 4 36 0l-4 12c14 10 24 30 24 50 0 22-16 32-38 32S10 110 10 88c0-20 10-40 24-50z" />
      <path data-part="cord" d="M34 38c8 3 20 3 28 0M30 26c-2-6 4-10 8-6M66 26c2-6-4-10-8-6" />
    </svg>
  );
}
