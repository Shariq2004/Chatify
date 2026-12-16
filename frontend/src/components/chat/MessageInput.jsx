import { useRef, useState, useEffect } from "react";
import { Image, Send, X } from "lucide-react";
import useKeyboardSound from "../../hooks/useKeyboardSound.js";
import { useChatStore } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";
import toast from "react-hot-toast";

const MessageInput = () => {
  const { playRandomKeyStrokeSound } = useKeyboardSound();
  const [text, setText] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  const { sendMessage, isKeypressSoundEnabled, selectedUser, typingUserId } =
    useChatStore();
  const { socket } = useAuthStore();

  const stopTyping = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isTypingRef.current && selectedUser?._id) {
      socket?.emit("stopTyping", {
        receiverId: selectedUser._id,
      });

      isTypingRef.current = false;
    }
  };

  const handleTyping = (value) => {
    if (!selectedUser?._id || !socket) return;

    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isTypingRef.current) {
      socket.emit("typing", {
        receiverId: selectedUser._id,
      });

      isTypingRef.current = true;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 2000);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();

    if (!text.trim() && !selectedImage) return;

    if (isKeypressSoundEnabled) playRandomKeyStrokeSound();

    sendMessage({
      text: text.trim(),
      image: selectedImage,
    });

    stopTyping();

    if (selectedImage?.preview) {
      URL.revokeObjectURL(selectedImage.preview);
    }

    setText("");
    setSelectedImage(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      event.target.value = "";
      return;
    }

    setSelectedImage({
      file,
      preview: URL.createObjectURL(file),
    });

    event.target.value = "";
  };

  const removeImage = () => {
    if (selectedImage?.preview) {
      URL.revokeObjectURL(selectedImage.preview);
    }

    setSelectedImage(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      if (isTypingRef.current && selectedUser?._id) {
        socket?.emit("stopTyping", {
          receiverId: selectedUser._id,
        });

        isTypingRef.current = false;
      }
    };
  }, [selectedUser?._id, socket]);

  return (
    <form
      onSubmit={handleSendMessage}
      className="w-full min-w-0 shrink-0 border-t border-[#E6E8F2] bg-white px-3 py-3 sm:px-5 sm:py-4"
    >
      {typingUserId === selectedUser?._id && (
        <div className="typing-indicator mb-2 px-2 text-xs font-medium text-[#7F84F7]">
          {selectedUser.fullName} is typing
          <span className="typing-dots">
            <span />
            <span />
            <span />
          </span>
        </div>
      )}

      {selectedImage && (
        <div className="mb-2.5 flex min-w-0 items-center gap-3 rounded-2xl border border-[#E6E8F2] bg-[#F8F9FD] p-2.5">
          <div className="relative shrink-0">
            <img
              src={selectedImage.preview}
              alt="Selected image preview"
              className="h-16 w-16 rounded-xl object-cover"
            />

            <button
              type="button"
              onClick={removeImage}
              aria-label="Remove image"
              className="absolute -right-2 -top-2 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[#3F4354] text-white shadow-sm transition-colors hover:bg-[#2F3342] active:scale-95"
            >
              <X size={12} strokeWidth={2.5} />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#3F4354]">
              Image ready to send
            </p>
            <p className="mt-0.5 text-[11px] leading-4 text-[#9AA0B5]">
              Add a message or send the image directly
            </p>
          </div>
        </div>
      )}

      <div className="flex w-full min-w-0 items-center gap-2 sm:gap-3">
        <div className="flex min-h-12 min-w-0 flex-1 items-center gap-1 rounded-full border border-[#d4d7e3] bg-[#F8F9FD] transition-colors duration-200 focus-within:border-[#7F84F7] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#7F84F7]/10 sm:min-h-12 sm:gap-1.5 px-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach image"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#7F84F7] text-white transition-colors hover:bg-[#7076E8] active:scale-95"
          >
            <Image size={18} strokeWidth={2} />
          </button>

          <input
            type="text"
            value={text}
            onChange={(event) => {
              const value = event.target.value;

              setText(value);
              handleTyping(value);

              if (isKeypressSoundEnabled) {
                playRandomKeyStrokeSound();
              }
            }}
            placeholder="Type a message..."
            className="min-w-0 flex-1 bg-transparent px-1 text-sm font-medium text-[#3F4354] outline-none placeholder:font-normal placeholder:text-[#9AA0B5] sm:text-[15px]"
          />

          <button
            type="submit"
            aria-label="Send message"
            disabled={!text.trim() && !selectedImage}
            className="flex h-9 w-13 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#7F84F7] text-white transition-colors hover:bg-[#7076E8] active:scale-95 disabled:cursor-not-allowed sm:hidden"
          >
            <Send size={17} strokeWidth={2.2} />
          </button>
        </div>

        <button
          type="submit"
          aria-label="Send message"
          disabled={!text.trim() && !selectedImage}
          className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#7F84F7] text-white shadow-sm shadow-[#7F84F7]/20 transition-colors hover:bg-[#7076E8] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:flex sm:h-11 sm:w-11"
        >
          <Send size={18} strokeWidth={2.2} />
        </button>
      </div>
    </form>
  );
};

export default MessageInput;
