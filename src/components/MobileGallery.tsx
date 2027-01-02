import { useState, type ReactNode } from "react";
import { FRAME_RATIOS, frameSizes, frameStyle, imageRatio, recommendFrame, type ImageFrame } from "../galleryFraming";
import { galleryViewName } from "../productDetailLayout";
import { imageDimensions, responsiveImage } from "../responsiveImage";
import { useGalleryAnalysis, type SheetViews } from "../useGalleryAnalysis";
import GalleryZoom from "./GalleryZoom";
import MobileCollectImage from "./MobileCollectImage";
import TurnaroundStrip from "./TurnaroundStrip";

type Props = {
  id: number;
  title: string;
  category: string;
  sources: (string | null)[];
  model: ReactNode;
  frame?: ImageFrame;
  sheets?: SheetViews;
  onSave?: (target: "references" | "notes", src: string) => void;
};

type Zoom = {src: string; alt: string; focus?: {x:number; y:number}};

export default function MobileGallery({ id, title, category, sources, model, frame, sheets, onSave }: Props) {
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const candidates = sources.filter((src,index) => {
    if (!src || sheets?.[src]) return false;
    if (id <= 8) return /Discover_in_(?:elf0[34]|orc0[45]|(?:Street|Wyvern|Dinosaur)0[23]|Rhino0[34])\.png$/.test(src);
    return id > 60 || galleryViewName(id, index+1).includes("턴어라운드");
  });
  const detected = useGalleryAnalysis(candidates);
  // Keep the full height of the 3:2 originals whose props reach the frame edges.
  const coverRatio = id <= 60 ? imageRatio(sources[0]) : FRAME_RATIOS.mobile;
  const coverFrame = frame ?? recommendFrame(sources[0], "mobile", category, !!detected[sources[0]]?.length);
  return <section aria-label={title + " 이미지 갤러리"}
    className="-mx-4 mb-5 flex flex-col gap-1.5 sm:-mx-6 lg:hidden">
    {sources.map((src,index) => {
      if (src === null) return model;
      const cover = index === 0;
      const views = sheets?.[src] ?? detected[src];
      const alt = cover ? title : title + " " + (views?.length ? "턴어라운드" :
        id > 8 && id <= 60 ? galleryViewName(id, index + 1) : "상세 이미지 " + index);
      return <MobileCollectImage key={src} src={src} label={alt} onSave={onSave}>
        {views?.length ? <TurnaroundStrip src={src} alt={alt} views={views} coverFrame={cover ? coverFrame : undefined}
          onZoom={focus => setZoom({src, alt, focus})}/> :
        <button data-gallery-image type="button" aria-label={alt + " 크게 보기"} onClick={() => setZoom({src, alt})}
          className="relative block w-full cursor-zoom-in overflow-hidden bg-[#050505]"
          style={cover ? {aspectRatio: coverRatio} : undefined}>
          <img {...responsiveImage(src, cover ? frameSizes(src, coverRatio, coverFrame) : "100vw")}
            {...imageDimensions(src)} loading={cover ? "eager" : "lazy"} fetchPriority={cover ? "high" : "auto"}
            decoding="async" draggable={false} alt={alt} className={cover ? "h-full w-full object-cover" : "h-auto w-full"}
            style={cover ? frameStyle(coverFrame) : undefined}/>
        </button>}
      </MobileCollectImage>;
    })}
    {zoom && <GalleryZoom {...zoom} onClose={() => setZoom(null)}
      onSave={onSave ? target => { setZoom(null); onSave(target, zoom.src); } : undefined}/>}
  </section>;
}
