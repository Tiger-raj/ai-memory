import { useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";

function storageKey() {
  try {
    const payload = localStorage.getItem("token")?.split(".")[1] ?? "";
    const { userId } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof userId === "string" ? "ai-memory-note-order:" + userId : null;
  } catch {
    return null;
  }
}

function Tile({ id, column, position, children }: { id: string; column?: number; position: number; children: ReactNode }) {
  const tile = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = tile.current!;
    const content = inner.current!;
    const resize = () => {
      const unit = parseFloat(getComputedStyle(element).getPropertyValue("--masonry-row"));
      element.style.gridRowEnd = "span " + Math.max(1, Math.ceil(content.offsetHeight / unit));
    };
    const observer = new ResizeObserver(resize);
    observer.observe(content);
    resize();
    return () => observer.disconnect();
  }, []);
  return <div ref={tile} className="note-tile" data-note-id={id} style={{ gridColumn: column, order: position }}><div ref={inner} className="note-tile-inner">{children}</div></div>;
}

interface Note { _id: string; title: string }
type Target = { id: string; after: boolean };
type Point = { x: number; y: number };
type Columns = Record<string, number>;
type Drag = {
  id: string;
  start: Point;
  offset: Point;
  columns?: Columns;
  order: string[];
  ghost?: HTMLElement;
  count?: number;
};

function place(order: string[], id: string, destination: Target) {
  const next = order.filter(item => item !== id);
  const index = next.indexOf(destination.id);
  if (index === -1) return order;
  next.splice(index + Number(destination.after), 0, id);
  return next;
}

export function NoteBoard<T extends Note>({ notes, allIds, renderNote }: {
  notes: T[];
  allIds: string[];
  renderNote: (note: T, handle: ReactNode) => ReactNode;
}) {
  const [key] = useState(storageKey);
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(key ? localStorage.getItem(key) ?? "[]" : "[]");
      return Array.isArray(stored) ? stored.filter(id => typeof id === "string") : [];
    } catch {
      return [];
    }
  });
  const [dragging, setDragging] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ order: string[]; columns: Columns } | null>(null);
  const [columnCount, setColumnCount] = useState(1);
  const [savedColumns, setSavedColumns] = useState<Record<number, Columns>>(() => {
    try {
      const value = key ? JSON.parse(localStorage.getItem(key + ":columns") ?? "{}") : {};
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  });
  const [announcement, setAnnouncement] = useState("");
  const drag = useRef<Drag | null>(null);
  const before = useRef<Map<string, { visual: DOMRect; slot: DOMRect; landing?: boolean }> | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const known = new Set(saved);
  const all = new Set(allIds);
  const order = [...allIds.filter(id => !known.has(id)), ...saved.filter(id => all.has(id))];
  const visible = new Map(notes.map(note => [note._id, note]));
  const arranged = order.filter(id => visible.has(id));
  const positions = new Map((preview?.order ?? order).map((id, index) => [id, index]));
  const columns = preview?.columns ?? savedColumns[columnCount] ?? {};

  useLayoutEffect(() => {
    const grid = board.current!;
    const measure = () => {
      const style = getComputedStyle(grid);
      const gap = parseFloat(style.columnGap);
      const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const minWidth = parseFloat(style.getPropertyValue("--masonry-min")) * rootSize;
      setColumnCount(Math.max(1, Math.floor((grid.clientWidth + gap) / (minWidth + gap))));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    measure();
    return () => observer.disconnect();
  }, []);

  function tiles() {
    return Array.from(board.current?.querySelectorAll<HTMLElement>(".note-tile") ?? []);
  }

  function rememberPositions() {
    before.current = new Map(tiles().map(tile => [
      tile.dataset.noteId!,
      { visual: tile.querySelector(".note-drop-surface")!.getBoundingClientRect(), slot: tile.getBoundingClientRect() },
    ]));
  }

  useLayoutEffect(() => {
    const previous = before.current;
    before.current = null;
    if (!previous || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const moves = tiles().flatMap(tile => {
      const id = tile.dataset.noteId!;
      const from = previous.get(id);
      const to = tile.getBoundingClientRect();
      if (!from || id === dragging || (!from.landing && Math.hypot(from.slot.left - to.left, from.slot.top - to.top) < 1)) return [];
      return [{ element: tile.querySelector<HTMLElement>(".note-drop-surface")!, x: from.visual.left - to.left, y: from.visual.top - to.top }];
    });
    moves.forEach(({ element, x, y }) => {
      element.getAnimations().forEach(animation => animation.cancel());
      if (Math.hypot(x, y) > 1) {
        element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
          { duration: 225, easing: "cubic-bezier(.2,.7,.25,1)" });
      }
    });
  });

  function save(next: string[], placement?: Columns, count = columnCount) {
    const layouts = placement ? { ...savedColumns, [count]: placement } : savedColumns;
    if (placement) setSavedColumns(layouts);
    setSaved(next);
    if (key) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        if (placement) localStorage.setItem(key + ":columns", JSON.stringify(layouts));
      } catch { /* Keep the order for this session. */ }
    }
  }

  function move(id: string, destination: Target) {
    rememberPositions();
    const column = columns[destination.id];
    save(place(order, id, destination), column ? { ...columns, [id]: column } : undefined);
    setAnnouncement((visible.get(id)?.title ?? "Note") + " moved " + (destination.after ? "after " : "before ") + visible.get(destination.id)?.title);
  }

  function start(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (!event.isPrimary || event.button !== 0) return;
    const card = event.currentTarget.closest(".note-drop-surface")!.getBoundingClientRect();
    const point = { x: event.clientX, y: event.clientY };
    drag.current = { id, start: point, offset: { x: point.x - card.left, y: point.y - card.top }, order };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function slide(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || !event.isPrimary) return;
    const point = { x: event.clientX, y: event.clientY };
    const grid = event.currentTarget;
    const bounds = grid.getBoundingClientRect();
    const style = getComputedStyle(grid);
    const widths = style.gridTemplateColumns.split(" ").map(parseFloat);
    const gap = parseFloat(style.columnGap);
    const unit = parseFloat(style.getPropertyValue("--masonry-row"));
    const columnAt = (x: number) => {
      let edge = bounds.left;
      for (const [index, width] of widths.entries()) {
        edge += width + gap / 2;
        if (x < edge) return index + 1;
        edge += gap / 2;
      }
      return widths.length;
    };
    if (!active.ghost) {
      if (Math.hypot(point.x - active.start.x, point.y - active.start.y) < 5) return;
      const source = tiles().find(tile => tile.dataset.noteId === active.id)?.querySelector<HTMLElement>(".note-drop-surface");
      if (!source) return;
      active.columns = {
        ...savedColumns[widths.length],
        ...Object.fromEntries(tiles().map(tile => [tile.dataset.noteId!, columnAt(tile.getBoundingClientRect().left + 1)])),
      };
      active.count = widths.length;
      const ghost = source.cloneNode(true) as HTMLElement;
      ghost.querySelectorAll("iframe").forEach((frame, index) => {
        const placeholder = document.createElement("div");
        placeholder.className = "note-ghost-media";
        placeholder.style.height = source.querySelectorAll("iframe")[index]?.offsetHeight + "px";
        frame.replaceWith(placeholder);
      });
      ghost.className = "note-drag-ghost";
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.width = source.offsetWidth + "px";
      event.currentTarget.append(ghost);
      active.ghost = ghost;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(active.id);
    }
    active.ghost.style.transform = `translate3d(${point.x - active.offset.x}px, ${point.y - active.offset.y}px, 0)`;
    if (widths.length !== active.count || point.x < bounds.left || point.x > bounds.right || point.y < bounds.top - 24) return;
    const placements = active.columns!;
    const column = columnAt(point.x);
    const heights = new Map(tiles().map(tile => [tile.dataset.noteId!, Math.ceil(tile.offsetHeight / unit) * unit]));
    const neighbors = active.order.filter(id => id !== active.id && placements[id] === column && heights.has(id));
    // Measure insertion slots as if the dragged card had already been removed.
    let top = bounds.top;
    const nextNeighbor = neighbors.find(id => {
      const height = heights.get(id)!;
      const before = point.y < top + height / 2;
      top += height;
      return before;
    });
    const last = neighbors[neighbors.length - 1];
    const next = nextNeighbor ? place(active.order, active.id, { id: nextNeighbor, after: false })
      : last ? place(active.order, active.id, { id: last, after: true }) : active.order;
    if (placements[active.id] === column && next.every((id, index) => id === active.order[index])) return;

    rememberPositions();
    active.order = next;
    active.columns = { ...placements, [active.id]: column };
    setPreview({ order: next, columns: active.columns });

  }

  function finish(commit: boolean) {
    const active = drag.current;
    drag.current = null;
    if (!active?.ghost) return;
    rememberPositions();
    const source = before.current?.get(active.id);
    if (source) before.current!.set(active.id, { ...source, visual: active.ghost.getBoundingClientRect(), landing: true });
    active.ghost.remove();
    if (commit) {
      save(active.order, active.columns, active.count);
      setAnnouncement((visible.get(active.id)?.title ?? "Note") + " reordered.");
    }
    setPreview(null);
    setDragging(null);
  }

  return (
    <div ref={board} className="library-grid" onPointerMove={slide}
      onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
      onLostPointerCapture={event => { if (event.target === event.currentTarget) finish(false); }}>
      <span className="sr-only" role="status">{announcement}</span>
      {arranged.map((id, index) => {
        const note = visible.get(id)!;
        function moveBy(step: number, control: HTMLButtonElement) {
          const destination = arranged[index + step];
          if (!destination) return;
          move(id, { id: destination, after: step > 0 });
          requestAnimationFrame(() => control.focus());
        }
        const handle = (
          <button type="button" className="note-drag-handle" aria-label={"Reorder " + note.title}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            onPointerDown={event => start(event, id)}
            onKeyDown={event => {
              const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
              if (!step) return;
              event.preventDefault();
              moveBy(step, event.currentTarget);
            }}>
            <span className="note-drag-grip" aria-hidden="true" />
          </button>
        );
        return (
          <Tile key={id} id={id} column={columns[id] <= columnCount ? columns[id] : undefined} position={positions.get(id)!}>
            <div className="note-drop-surface" data-dragging={dragging === id}>
              {renderNote(note, handle)}
            </div>
          </Tile>
        );
      })}
    </div>
  );
}
