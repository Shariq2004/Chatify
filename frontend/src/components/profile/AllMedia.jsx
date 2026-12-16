import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useChatStore } from "../../store/useChatStore";
import MediaThumbnail from "./MediaThumbnail";

const AllMedia = ({ onBack }) => {
  const { messages } = useChatStore();
  const [selectedIndex, setSelectedIndex] = useState(null);

  const media = messages
    .filter((message) => message.image)
    .slice()
    .reverse();

  const closeViewer = () => setSelectedIndex(null);

  const showPrevious = () => {
    setSelectedIndex((prev) =>
      prev > 0 ? prev - 1 : media.length - 1
    );
  };

  const showNext = () => {
    setSelectedIndex((prev) =>
      prev < media.length - 1 ? prev + 1 : 0
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex h-19 shrink-0 items-center gap-3 border-b border-[#E7E9F2] px-2 md:px-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors duration-200 hover:bg-[#F3F4FA] hover:text-[#7F84F7]"
        >
          <ArrowLeft size={23} strokeWidth={2} />
        </button>

        <div>
          <h2 className="text-[15px] font-semibold text-[#3F4354]">
            Shared Media
          </h2>
          <p className="text-[11px] text-[#9AA0B5]">
            {media.length} {media.length === 1 ? "photo" : "photos"}
          </p>
        </div>
      </div>

      <div className="chatify-scrollbar min-h-0 flex-1 overflow-y-auto p-2 md:p-4">
        {media.length > 0 ? (
          <div className="grid grid-cols-3 gap-1">
            {media.map((item, index) => (
              <button
                key={item._id}
                type="button"
                onClick={() => setSelectedIndex(index)}
                className="min-w-0 cursor-pointer"
              >
                <MediaThumbnail
                  imageUrl={item.image}
                  rounded="rounded-sm"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="flex h-full min-h-60 flex-col items-center justify-center px-5 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2F3FF] text-[#7F84F7]">
              <ImageIcon size={26} strokeWidth={1.8} />
            </div>

            <h3 className="text-sm font-semibold text-[#3F4354]">
              No shared media yet
            </h3>

            <p className="mt-1.5 max-w-55 text-xs leading-5 text-[#9AA0B5]">
              Images shared in this conversation will appear here.
            </p>
          </div>
        )}
      </div>

      {/* Full Screen Image Viewer */}
      {selectedIndex !== null &&
        createPortal(
          <div
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 backdrop-blur-xs"
            onClick={closeViewer}
          >

            <button
              type="button"
              onClick={closeViewer}
              aria-label="Close image viewer"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <X size={23} />
            </button>

            <div className="absolute left-1/2 top-6 z-20 -translate-x-1/2 text-sm font-medium text-white/80">
              {selectedIndex + 1} / {media.length}
            </div>

            {/* Previous Button */}
            {media.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrevious();
                }}
                className="absolute left-2 md:left-4 top-1/2 z-20 flex h-10 w-10 md:h-12 md:w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-black/60 cursor-pointer"
              >
                <ChevronLeft size={26} />
              </button>
            )}

            {/* Image Container */}
            <div
              className="flex h-full w-full items-center justify-center overflow-hidden px-7 py-16 md:px-20 md:py-16"
              onClick={(e) => e.stopPropagation()}
              
            >
              <img
                key={media[selectedIndex]._id}
                src={media[selectedIndex].image}
                alt="Shared image"
                className="max-h-full max-w-full select-none object-contain"
              />
            </div>

            {/* Next Button */}
            {media.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showNext();
                }}
                className="absolute right-2 md:right-4 top-1/2 z-20 flex h-10 w-10 md:h-12 md:w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-black/60 cursor-pointer"
              >
                <ChevronRight size={26} />
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

export default AllMedia;