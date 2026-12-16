import { useEffect, useRef, useState } from "react";
import {
  Check,
  MoreHorizontal,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useChatStore } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";
import ScrollToBottomButton from "./ScrollToBottomButton";
import formatMessageDateSeparator from "../../lib/formatMessageDateSeparator";
import Avatar from "../common/UserAvatar";

const MessageList = () => {
  const { messages, selectedUser, editMessage, deleteMessage } = useChatStore();

  const { authUser } = useAuthStore();

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const [showScrollButton, setShowScrollButton] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [activeMessageId, setActiveMessageId] = useState(null);

  const [deleteMessageId, setDeleteMessageId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const formatTime = (timestamp) =>
    new Date(timestamp).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  };

  const getSenderId = (message) =>
    String(message?.senderId?._id ?? message?.senderId ?? "");

  // Check whether two consecutive messages belong together
  const areWithinOneMinute = (first, second) => {
    if (!first || !second) return false;

    if (getSenderId(first) !== getSenderId(second)) {
      return false;
    }

    const firstTime = new Date(first.createdAt).getTime();
    const secondTime = new Date(second.createdAt).getTime();

    if (!Number.isFinite(firstTime) || !Number.isFinite(secondTime)) {
      return false;
    }

    return (
      Math.abs(secondTime - firstTime) < 60 * 1000 &&
      new Date(firstTime).toDateString() === new Date(secondTime).toDateString()
    );
  };

  const handleEditClick = (message) => {
    setEditingMessageId(message._id);
    setEditText(message.text || "");
    setOpenMenuId(null);
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditText("");
  };

  const handleSaveEdit = async (messageId) => {
    const trimmedText = editText.trim();

    if (!trimmedText || trimmedText.length > 2000 || isSaving) return;

    try {
      setIsSaving(true);

      await editMessage(messageId, trimmedText);

      setEditingMessageId(null);
      setEditText("");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = (messageId) => {
    setOpenMenuId(null);
    setDeleteMessageId(messageId);
  };

  const handleConfirmDelete = async () => {
    if (!deleteMessageId || isDeleting) return;

    try {
      setIsDeleting(true);
      await deleteMessage(deleteMessageId);
      setDeleteMessageId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMessageClick = (messageId) => {
    if (window.matchMedia("(hover: none)").matches) {
      setActiveMessageId(activeMessageId === messageId ? null : messageId);
    }
  };

  useEffect(() => {
    if (!selectedUser || messages.length === 0) return;

    bottomRef.current?.scrollIntoView({
      behavior: "auto",
      block: "end",
    });
  }, [selectedUser]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages.length]);

  useEffect(() => {
    const container = scrollContainerRef.current;

    if (!container) return;

    const handleScroll = () => {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;

      setShowScrollButton(distanceFromBottom > 100);
    };

    handleScroll();
    container.addEventListener("scroll", handleScroll);

    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = () => {
      setOpenMenuId(null);
    };

    if (openMenuId) {
      document.addEventListener("click", handleClickOutside);
    }

    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, [openMenuId]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollContainerRef}
        className="h-full overflow-y-auto bg-[#F5F6F8] px-3 md:px-6 pt-2"
      >
        <div className="flex w-full flex-col">
          {messages.map((message, index) => {
            const previousMessage = messages[index - 1];
            const nextMessage = messages[index + 1];

            const currentDate = new Date(message.createdAt).toDateString();

            const previousDate = previousMessage
              ? new Date(previousMessage.createdAt).toDateString()
              : null;

            const showDateSeparator = currentDate !== previousDate;

            const isSent = getSenderId(message) === String(authUser?._id);

            const isWithinPrevious = areWithinOneMinute(
              previousMessage,
              message,
            );

            const isWithinNext = areWithinOneMinute(message, nextMessage);

            const showAvatar = !isSent && !isWithinPrevious;
            const showTime = !isWithinNext;

            const isEditing = editingMessageId === message._id;
            const isDeleted = message.isDeleted;

            const imageUrl =
              typeof message.image === "string"
                ? message.image
                : message.image?.secure_url || message.image?.url || "";


            return (
              <div key={message._id}>
                {showDateSeparator && (
                  <div className="mb-5 mt-4 flex items-center justify-center">
                    <span className="rounded-lg border border-[#E5E7F0] bg-white px-3 py-1 text-[12px] font-medium text-slate-600 shadow-sm">
                      {formatMessageDateSeparator(message.createdAt)}
                    </span>
                  </div>
                )}

                <div
                  onClick={() => handleMessageClick(message._id)}
                  className={`group flex items-end gap-2 ${
                    isSent ? "justify-end" : "justify-start"
                  } ${isWithinPrevious ? "mt-0.5 sm:mt-1" : "mt-2.5 sm:mt-4"}`}
                >
                  {!isSent && (
                    <div className="w-7 shrink-0">
                      {showAvatar && (
                        <Avatar
                          src={message.senderId?.profilePic || ""}
                          name={
                            message.senderId?.fullName ||
                            selectedUser?.fullName ||
                            "User"
                          }
                          size="h-8 w-8"
                          alt=""
                        />
                      )}
                    </div>
                  )}

                  <div
                    className={`flex max-w-[70%] min-w-0 flex-col ${
                      isSent ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {/* Message options - only for your own messages */}
                      {isSent && !isDeleted && !isEditing && (
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            aria-label="Message options"
                            aria-expanded={openMenuId === message._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((prev) =>
                                prev === message._id ? null : message._id,
                              );
                            }}
                            className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200 text-[#7F84F7] ${
                              activeMessageId === message._id
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100"
                            }`}
                          >
                            <MoreHorizontal size={16} />
                          </button>

                          {openMenuId === message._id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute bottom-full -left-15 sm:-left-30 z-30 mb-2 w-30 sm:w-38 overflow-hidden rounded-xl border border-[#E8EAF2] bg-white p-1.5 shadow-lg"
                            >
                              {message.text && (
                                <button
                                  type="button"
                                  onClick={() => handleEditClick(message)}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#55596B] transition-colors hover:bg-[#F3F3FC] hover:text-[#7F84F7]"
                                >
                                  <Pencil size={14} />
                                  <span>
                                    Edit{" "}
                                    <span className="hidden sm:inline">
                                      message
                                    </span>
                                  </span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteClick(message._id)}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-500 transition-colors hover:bg-red-50"
                              >
                                <Trash2 size={14} />
                                <span>
                                  Delete{" "}
                                  <span className="hidden sm:inline">
                                    message
                                  </span>
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Message bubble */}
                      <div
                        className={`min-w-0 max-w-full overflow-hidden rounded-xl sm:rounded-[17px] ${
                          imageUrl && !isDeleted
                            ? "p-1.5"
                            : "px-2.5 sm:px-4 py-2 sm:py-2.5"
                        } text-[14px] ${
                          isDeleted
                            ? "border border-[#E7E9F2] bg-[#F0F1F5] text-[#969AAA]"
                            : isSent
                              ? "bg-[#7F84F7] text-white"
                              : "border border-[#E7E9F2] bg-white text-[#3F4354]"
                        }`}
                      >
                        {isDeleted ? (
                          <div className="flex items-center gap-2 text-[13px] italic">
                            <Trash2 size={14} />
                            This message was deleted
                          </div>
                        ) : (
                          <>
                            {/* Image */}
                            {imageUrl && (
                              <div className="relative w-full min-w-0 overflow-hidden rounded-lg">
                                {message.isUploading && (
                                  <div className="relative flex h-48 w-64 max-w-full items-center justify-center overflow-hidden rounded-xl border border-[#E5E7F2] bg-linear-to-br from-[#F0F1FA] via-[#E8EBF6] to-[#F3F0FF]">
                                    <div className="absolute inset-0 animate-pulse bg-linear-to-br from-white/40 via-transparent to-[#DCDFFF]/30" />

                                    <div className="relative flex flex-col items-center gap-2">
                                      <div className="flex h-12 w-12 animate-[pulse_1.8s_ease-in-out_infinite] items-center justify-center rounded-2xl border border-white/80 bg-white/70 text-[#8589D8] shadow-sm backdrop-blur-sm">
                                        <ImageIcon
                                          size={23}
                                          strokeWidth={1.7}
                                        />
                                      </div>

                                      <span className="text-xs font-medium tracking-wide text-[#8589D8]">
                                        Loading image...
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {!message.isUploading && (
                                  <img
                                    src={imageUrl}
                                    alt="Message attachment"
                                    className="block h-auto max-h-70 max-w-full rounded-lg sm:rounded-[15px] object-contain"
                                    onError={() => {
                                      console.error(
                                        "Message image failed to load:",
                                        imageUrl,
                                      );
                                    }}
                                  />
                                )}
                              </div>
                            )}

                            {/* Edit mode */}
                            {isEditing ? (
                              <div className="w-50 sm:w-64 max-w-full space-y-1">
                                <textarea
                                  value={editText}
                                  onChange={(e) => setEditText(e.target.value)}
                                  maxLength={2000}
                                  autoFocus
                                  rows={3}
                                  disabled={isSaving}
                                  className="w-full resize-none rounded-xl border border-[#E5E7F0] bg-white px-3 py-2.5 text-sm text-[#3F4354] shadow-sm outline-none transition-all placeholder:text-[#A5A8B7] focus:border-[#8589F7] focus:ring-2 focus:ring-[#8589F7]/15"
                                  placeholder="Edit your message..."
                                />

                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    disabled={isSaving}
                                    className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-[#777B8D] transition-all bg-white hover:text-[#4B5063] disabled:cursor-not-allowed disabled:opacity-70"
                                  >
                                    Cancel
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(message._id)}
                                    disabled={
                                      isSaving ||
                                      !editText.trim() ||
                                      editText.trim().length > 2000
                                    }
                                    className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg text-white bg-green-500 px-3 py-1 text-xs font-semibold shadow-sm shadow-[#7F84F7]/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#7F84F7]/30 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
                                  >
                                    {isSaving ? (
                                      <>
                                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                        Saving...
                                      </>
                                    ) : (
                                      "Save"
                                    )}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              message.text && (
                                <div
                                  className={`text-[14px] sm:text-sm font-normal ${
                                    imageUrl
                                      ? "px-1 py-1.5 sm:px-1.5 sm:py-2"
                                      : ""
                                  }`}
                                >
                                  {message.text}

                                  {message.isEdited && (
                                    <>
                                    {" "}
                                    <span
                                      className={`text-[10px] italic ${
                                        isSent
                                          ? "text-white/70"
                                          : "text-[#A0A3B2]"
                                      }`}
                                    >
                                      (Edited)
                                    </span>
                                    </>
                                  )}
                                </div>
                              )
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Timestamp and read receipts */}
                    {showTime && (
                      <div
                        className={`mt-1 flex items-center gap-1 px-1 text-[10px] text-[#9AA0B5] ${
                          isSent ? "justify-end" : "justify-start"
                        }`}
                      >
                        <span>{formatTime(message.createdAt)}</span>

                        {isSent && !isDeleted && (
                          <span className="relative flex h-4 w-5 items-center">
                            <Check
                              size={13}
                              strokeWidth={2.2}
                              className={`absolute left-0 ${
                                message.isRead
                                  ? "text-[#53C7E8]"
                                  : "text-[#B7BAE8]"
                              }`}
                            />

                            <Check
                              size={13}
                              strokeWidth={2.2}
                              className={`absolute left-1.25 ${
                                message.isRead
                                  ? "text-[#53C7E8]"
                                  : "text-[#B7BAE8]"
                              }`}
                            />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <div ref={bottomRef} className="pb-2"/>
        </div>
      </div>

      {deleteMessageId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5 backdrop-blur-[2px]"
          onClick={() => !isDeleting && setDeleteMessageId(null)}
        >
          {/* Mobile design */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-2.5 sm:hidden"
          >
            {/* Delete confirmation */}
            <div className="overflow-hidden rounded-[28px] bg-white shadow-xl">
              <div className="px-7 py-8 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                  <Trash2 size={23} />
                </div>

                <h3 className="text-lg font-semibold text-[#333647]">
                  Delete message?
                </h3>

                <p className="mt-2 text-sm leading-6 text-[#85899A]">
                  If you delete this message, no one in this conversation will
                  be able to see it anymore. This can't be undone.
                </p>
              </div>

              <div className="border-t border-[#E9EAF0]">
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="w-full py-3 text-base font-semibold text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>

            {/* Separate cancel button */}
            <button
              type="button"
              onClick={() => setDeleteMessageId(null)}
              disabled={isDeleting}
              className="w-full rounded-[28px] bg-white py-3   text-base font-semibold text-[#2684E8] shadow-xl transition-colors hover:bg-[#F7F9FC] disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {/* Desktop design */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="hidden w-full max-w-md overflow-hidden rounded-2xl border border-[#E8EAF2] bg-white shadow-2xl sm:block"
          >
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
                  <Trash2 size={21} />
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#343849]">
                    Delete message?
                  </h3>

                  <p className="mt-1.5 text-sm leading-6 text-[#85899A]">
                    This message will be deleted for everyone in this
                    conversation. This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-[#ECEEF4] bg-[#FAFAFC] px-6 py-4">
              <button
                type="button"
                onClick={() => setDeleteMessageId(null)}
                disabled={isDeleting}
                className="rounded-lg border border-[#E5E7F0] bg-white px-4 py-2 text-sm font-medium text-[#686C7D] transition-colors hover:bg-[#F3F4F8] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="rounded-lg bg-red-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ScrollToBottomButton show={showScrollButton} onClick={scrollToBottom} />
    </div>
  );
};

export default MessageList;
