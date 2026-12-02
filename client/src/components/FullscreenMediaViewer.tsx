import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import type { CatalogProductMedia } from "@sweet-juniper/shared";

interface Point {
  x: number;
  y: number;
}

type ImageGesture =
  | { kind: "pinch"; distance: number; scale: number; offset: Point }
  | { kind: "pan"; x: number; y: number; offset: Point }
  | { kind: "swipe"; x: number; y: number };

interface FullscreenMediaViewerProps {
  media: CatalogProductMedia[];
  activeIndex: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  label: string;
}

export function FullscreenMediaViewer({
  media,
  activeIndex,
  onIndexChange,
  onClose,
  label,
}: FullscreenMediaViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef<number | null>(null);
  const imagePointers = useRef(new Map<number, Point>());
  const imageGesture = useRef<ImageGesture | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomOffset, setZoomOffset] = useState<Point>({ x: 0, y: 0 });
  const stateRef = useRef({ media, activeIndex, onIndexChange, onClose });
  stateRef.current = { media, activeIndex, onIndexChange, onClose };
  const selected = activeIndex === null ? null : media[activeIndex] || null;
  const isOpen = Boolean(selected);

  useEffect(() => {
    setZoomScale(1);
    setZoomOffset({ x: 0, y: 0 });
    imagePointers.current.clear();
    imageGesture.current = null;
  }, [isOpen, selected?.id]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    const scrollPosition = { x: window.scrollX, y: window.scrollY };
    document.body.classList.add("fullscreen-media-open");
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    closeButtonRef.current?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      const current = stateRef.current;
      if (event.key === "Escape") {
        event.preventDefault();
        current.onClose();
      } else if (event.key === "ArrowLeft" && current.activeIndex !== null) {
        event.preventDefault();
        if (current.activeIndex > 0) current.onIndexChange(current.activeIndex - 1);
      } else if (event.key === "ArrowRight" && current.activeIndex !== null) {
        event.preventDefault();
        if (current.activeIndex < current.media.length - 1) current.onIndexChange(current.activeIndex + 1);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("fullscreen-media-open");
      if (dialog.open) dialog.close();
      window.requestAnimationFrame(() => window.scrollTo(scrollPosition.x, scrollPosition.y));
    };
  }, [isOpen]);

  if (!isOpen || activeIndex === null || !selected) return null;
  const currentIndex = activeIndex;
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === media.length - 1;

  function finishVideoSwipe(endX: number) {
    if (touchStartX.current === null) return;
    const distance = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) < 55 || media.length < 2) return;
    if (distance > 0 && !isFirst) onIndexChange(currentIndex - 1);
    if (distance < 0 && !isLast) onIndexChange(currentIndex + 1);
  }

  function setZoom(nextScale: number) {
    const scale = Math.min(4, Math.max(1, nextScale));
    setZoomScale(scale);
    if (scale === 1) setZoomOffset({ x: 0, y: 0 });
  }

  function handleImagePointerDown(event: ReactPointerEvent<HTMLImageElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const pointers = imagePointers.current;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      imageGesture.current = zoomScale > 1
        ? { kind: "pan", x: event.clientX, y: event.clientY, offset: zoomOffset }
        : { kind: "swipe", x: event.clientX, y: event.clientY };
    } else if (pointers.size === 2) {
      const [first, second] = [...pointers.values()];
      imageGesture.current = {
        kind: "pinch",
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        scale: zoomScale,
        offset: zoomOffset,
      };
    }
  }

  function handleImagePointerMove(event: ReactPointerEvent<HTMLImageElement>) {
    const pointers = imagePointers.current;
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const gesture = imageGesture.current;

    if (gesture?.kind === "pinch" && pointers.size === 2 && gesture.distance > 0) {
      const [first, second] = [...pointers.values()];
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const scale = Math.min(4, Math.max(1, gesture.scale * distance / gesture.distance));
      setZoomScale(scale);
      setZoomOffset(scale === 1 ? { x: 0, y: 0 } : gesture.offset);
    } else if (gesture?.kind === "pan" && pointers.size === 1) {
      const image = event.currentTarget;
      const maxX = image.clientWidth * (zoomScale - 1) / 2;
      const maxY = image.clientHeight * (zoomScale - 1) / 2;
      setZoomOffset({
        x: Math.max(-maxX, Math.min(maxX, gesture.offset.x + event.clientX - gesture.x)),
        y: Math.max(-maxY, Math.min(maxY, gesture.offset.y + event.clientY - gesture.y)),
      });
    }
  }

  function handleImagePointerEnd(
    event: ReactPointerEvent<HTMLImageElement>,
    cancelled = false,
  ) {
    const pointers = imagePointers.current;
    const point = pointers.get(event.pointerId);
    const gesture = imageGesture.current;
    if (point) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (!cancelled && gesture?.kind === "swipe" && point && pointers.size === 1) {
      const distanceX = event.clientX - gesture.x;
      const distanceY = event.clientY - gesture.y;
      if (Math.abs(distanceX) > 55 && Math.abs(distanceX) > Math.abs(distanceY) * 1.25) {
        if (distanceX > 0 && !isFirst) onIndexChange(currentIndex - 1);
        if (distanceX < 0 && !isLast) onIndexChange(currentIndex + 1);
      }
    }

    if (cancelled) pointers.clear();
    else pointers.delete(event.pointerId);
    imageGesture.current = null;
  }

  return createPortal(
    <dialog
      aria-label={`${label} media viewer`}
      aria-modal="true"
      className="fullscreen-media-viewer"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      ref={dialogRef}
    >
      <button
        aria-label="Close media viewer"
        className="fullscreen-media-viewer__close"
        onClick={onClose}
        ref={closeButtonRef}
        type="button"
      >
        <span aria-hidden="true">×</span>
      </button>
      <div
        className="fullscreen-media-viewer__stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        onTouchEnd={selected.mediaType === "video"
          ? (event) => finishVideoSwipe(event.changedTouches[0]?.clientX ?? 0)
          : undefined}
        onTouchStart={selected.mediaType === "video"
          ? (event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }
          : undefined}
      >
        {media.length > 1 && (
          <button
            aria-label="Previous media"
            className="fullscreen-media-viewer__nav fullscreen-media-viewer__nav--previous"
            disabled={isFirst}
            onClick={() => onIndexChange(activeIndex - 1)}
            type="button"
          >
            <span aria-hidden="true">‹</span>
          </button>
        )}
        {selected.mediaType === "video" ? (
          <video
            aria-label={selected.altText || `Video ${currentIndex + 1} of ${media.length}`}
            autoPlay={false}
            controls
            key={selected.id}
            playsInline
            poster={selected.posterUrl || undefined}
            preload="metadata"
          >
            <source src={selected.url} />
            Your browser does not support video playback.
          </video>
        ) : (
          <img
            alt={selected.altText || `Image ${currentIndex + 1} of ${media.length}`}
            draggable={false}
            key={selected.id}
            onPointerCancel={(event) => handleImagePointerEnd(event, true)}
            onPointerDown={handleImagePointerDown}
            onPointerMove={handleImagePointerMove}
            onPointerUp={handleImagePointerEnd}
            src={selected.url}
            style={{
              cursor: zoomScale > 1 ? "grab" : "zoom-in",
              transform: `translate3d(${zoomOffset.x}px, ${zoomOffset.y}px, 0) scale(${zoomScale})`,
            }}
          />
        )}
        {media.length > 1 && (
          <button
            aria-label="Next media"
            className="fullscreen-media-viewer__nav fullscreen-media-viewer__nav--next"
            disabled={isLast}
            onClick={() => onIndexChange(activeIndex + 1)}
            type="button"
          >
            <span aria-hidden="true">›</span>
          </button>
        )}
        {selected.mediaType === "image" && (
          <div
            aria-label="Image zoom controls"
            className="fullscreen-media-viewer__zoom"
            role="group"
          >
            <button
              aria-label="Zoom out"
              disabled={zoomScale <= 1}
              onClick={() => setZoom(zoomScale - 0.5)}
              type="button"
            >
              <span aria-hidden="true">−</span>
            </button>
            <span>{Math.round(zoomScale * 100)}%</span>
            <button
              aria-label="Zoom in"
              disabled={zoomScale >= 4}
              onClick={() => setZoom(zoomScale + 0.5)}
              type="button"
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>
        )}
      </div>
      {media.length > 1 && (
        <p aria-live="polite" className="fullscreen-media-viewer__position">
          {currentIndex + 1} / {media.length}
        </p>
      )}
    </dialog>,
    document.body,
  );
}
