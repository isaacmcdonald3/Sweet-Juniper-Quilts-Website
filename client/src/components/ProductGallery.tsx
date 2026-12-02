import { useState } from "react";
import type { CatalogProductMedia } from "@sweet-juniper/shared";
import { FullscreenMediaViewer } from "./FullscreenMediaViewer";

export function ProductGallery({
  media,
  productName,
}: {
  media: CatalogProductMedia[];
  productName: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const selected = media[selectedIndex];

  return (
    <div className="product-gallery">
      <div className="product-gallery__stage">
        {selected?.mediaType === "video" ? (
          <video
            aria-label={`Open ${productName} video in fullscreen`}
            controls
            onClick={() => setViewerIndex(selectedIndex)}
            playsInline
            poster={selected.posterUrl || media.find((item) => item.mediaType === "image")?.url}
          >
            <source src={selected.url} />
            Your browser does not support video playback.
          </video>
        ) : selected ? (
          <button
            aria-label={`View ${productName} image in fullscreen`}
            className="product-gallery__open-media"
            onClick={() => setViewerIndex(selectedIndex)}
            type="button"
          >
          <img
            src={selected?.url || "/images/intro/chair-quilt.jpg"}
            alt={selected?.altText || productName}
            decoding="async"
          />
          </button>
        ) : <img src="/images/intro/chair-quilt.jpg" alt={productName} />}
      </div>
      {media.length > 1 && (
        <div className="product-gallery__thumbs" aria-label="Product media">
          {media.map((item, index) => (
            <button
              aria-label={`Show ${item.mediaType === "video" ? "video" : `image ${index + 1}`}`}
              aria-pressed={selectedIndex === index}
              className={selectedIndex === index ? "is-selected" : ""}
              key={item.id}
              onClick={() => setSelectedIndex(index)}
              type="button"
            >
              {item.mediaType === "video" ? (
                item.posterUrl
                  ? <img alt="" decoding="async" loading="lazy" src={item.posterUrl} />
                  : <span className="product-gallery__video-thumb" aria-hidden="true">▶</span>
              ) : (
                <img decoding="async" loading="lazy" src={item.url} alt="" />
              )}
            </button>
          ))}
        </div>
      )}
      <FullscreenMediaViewer
        activeIndex={viewerIndex}
        label={productName}
        media={media}
        onClose={() => setViewerIndex(null)}
        onIndexChange={setViewerIndex}
      />
    </div>
  );
}
