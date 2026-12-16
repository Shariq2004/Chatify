import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create((set, get) => ({
  allContacts: [],
  chats: [],
  messages: [],
  typingUserId: null,

  isActiveTab: "Chats",
  selectedUser: null,

  isSidebarOpen: false,
  isProfileOpen: false,

  isUsersLoading: false,
  isMessagesLoading: false,

  isNotificationEnabled:
    localStorage.getItem("isNotificationEnabled") !== "false",

  isKeypressSoundEnabled:
    localStorage.getItem("isKeypressSoundEnabled") !== "false",

  resetChatStoreState: () => {
    set({
      allContacts: [],
      chats: [],
      messages: [],
      typingUserId: null,
      isActiveTab: "Chats",
      selectedUser: null,
      isSidebarOpen: false,
      isProfileOpen: false,
      isUsersLoading: false,
      isMessagesLoading: false,
    });
  },

  toggleNotificationSound: () => {
    const newValue = !get().isNotificationEnabled;
    localStorage.setItem("isNotificationEnabled", String(newValue));
    set({ isNotificationEnabled: newValue });
  },

  toggleKeypressSound: () => {
    const newValue = !get().isKeypressSoundEnabled;
    localStorage.setItem("isKeypressSoundEnabled", String(newValue));
    set({ isKeypressSoundEnabled: newValue });
  },

  toggleSidebar: () =>
    set((state) => ({
      isSidebarOpen: !state.isSidebarOpen,
    })),

  toggleProfile: () =>
    set((state) => ({
      isProfileOpen: !state.isProfileOpen,
    })),

  setIsActiveTab: (tab) => set({ isActiveTab: tab }),

  setSelectedUser: (selectedUser) => set({ selectedUser, typingUserId: null }),

  setTypingUser: (userId) =>
    set({
      typingUserId: userId,
    }),

  clearTypingUser: () =>
    set({
      typingUserId: null,
    }),

  getAllContacts: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/contacts");
      set({ allContacts: res.data });
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMyChats: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/chats");

      const sortedChats = [...res.data].sort((a, b) => {
        const aUnread = Number(a.unreadCount) || 0;
        const bUnread = Number(b.unreadCount) || 0;

        if (aUnread > 0 && bUnread === 0) return -1;
        if (aUnread === 0 && bUnread > 0) return 1;

        return (
          new Date(b.lastMessageTime || 0) - new Date(a.lastMessageTime || 0)
        );
      });

      console.log("Chats API Response:", res.data);
      set({ chats: sortedChats });
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessagesByUserId: async (userId) => {
    set({ isMessagesLoading: true });

    try {
      const res = await axiosInstance.get(`/messages/${userId}`);

      set((state) => ({
        messages: res.data,
        chats: state.chats.map((chat) =>
          String(chat._id) === String(userId)
            ? { ...chat, unreadCount: 0 }
            : chat,
        ),
      }));
    } catch (error) {
      console.error(
        "Error fetching messages:",
        error.response?.data?.message || error.message,
      );
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser } = get();
    const { authUser } = useAuthStore.getState();

    const tempId = `temp-${Date.now()}`;

    const optimisticMessage = {
      _id: tempId,
      senderId: authUser._id,
      receiverId: selectedUser._id,
      text: messageData.text,
      image: messageData.image?.preview || "",
      createdAt: new Date().toISOString(),
      isOptimistic: true,
      isUploading: Boolean(messageData.image),
    };

    set((state) => ({
      messages: [...state.messages, optimisticMessage],
    }));

    try {
      const formData = new FormData();

      formData.append("text", messageData.text);

      if (messageData.image) {
        formData.append("image", messageData.image.file);
      }

      const res = await axiosInstance.post(
        `/messages/send/${selectedUser._id}`,
        formData,
      );

      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === tempId ? res.data : message,
        ),
      }));
    } catch (error) {
      set((state) => ({
        messages: state.messages.filter((message) => message._id !== tempId),
      }));

      toast.error(error.response?.data?.message || "Something went wrong");
    }
  },

  editMessage: async (messageId, text) => {
    try {
      const res = await axiosInstance.patch(`/messages/${messageId}`, {
        text,
      });

      set((state) => ({
        messages: state.messages.map((message) =>
          String(message._id) === String(messageId) ? res.data : message,
        ),

        chats: state.chats.map((chat) => {
          const isLastMessage =
            new Date(chat.lastMessageTime).getTime() ===
            new Date(res.data.createdAt).getTime();

          return String(chat._id) === String(res.data.receiverId) ||
            String(chat._id) ===
              String(res.data.senderId?._id ?? res.data.senderId)
            ? isLastMessage
              ? { ...chat, lastMessage: res.data.text }
              : chat
            : chat;
        }),
      }));

      toast.success("Message updated");
      return res.data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to edit message");
      return null;
    }
  },

  deleteMessage: async (messageId) => {
    try {
      const res = await axiosInstance.delete(`/messages/${messageId}`);

      const deletedMessage = res.data;

      const currentUserId = String(useAuthStore.getState().authUser?._id);

      const senderId = String(
        deletedMessage.senderId?._id ?? deletedMessage.senderId,
      );

      const receiverId = String(
        deletedMessage.receiverId?._id ?? deletedMessage.receiverId,
      );

      const partnerId = senderId === currentUserId ? receiverId : senderId;

      set((state) => ({
        messages: state.messages.map((message) =>
          String(message._id) === String(messageId)
            ? { ...message, ...deletedMessage }
            : message,
        ),

        chats: state.chats.map((chat) => {
          const isLastMessage =
            new Date(chat.lastMessageTime).getTime() ===
            new Date(deletedMessage.createdAt).getTime();

          return String(chat._id) === partnerId && isLastMessage
            ? {
                ...chat,
                lastMessage: "This message was deleted",
              }
            : chat;
        }),
      }));

      toast.success("Message deleted");
      return deletedMessage;
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to delete message");
      return null;
    }
  },

  listenForMessages: () => {
    const socket = useAuthStore.getState().socket;

    if (!socket) return;

    socket.off("newMessage");
    socket.off("messagesRead");
    socket.off("userTyping");
    socket.off("userStoppedTyping");
    socket.off("messageEdited");
    socket.off("messageDeleted");

    const handleNewMessage = (newMessage) => {
      const { selectedUser, isNotificationEnabled, isActiveTab } = get();

      const currentUserId = String(useAuthStore.getState().authUser?._id);

      const senderId = String(newMessage.senderId?._id ?? newMessage.senderId);

      const receiverId = String(
        newMessage.receiverId?._id ?? newMessage.receiverId,
      );

      const otherUserId = senderId === currentUserId ? receiverId : senderId;

      const isIncoming = receiverId === currentUserId;

      const isChatOpen =
        String(selectedUser?._id) === otherUserId && isActiveTab === "Chats";

      const partner =
        isIncoming && typeof newMessage.senderId === "object"
          ? newMessage.senderId
          : selectedUser?._id && String(selectedUser._id) === otherUserId
            ? selectedUser
            : null;

      set((state) => {
        const chatExists = state.chats.some(
          (chat) => String(chat._id) === otherUserId,
        );

        const updatedChats = state.chats.map((chat) => {
          if (String(chat._id) !== otherUserId) {
            return chat;
          }

          return {
            ...chat,
            lastMessage: newMessage.text || (newMessage.image ? "Photo" : ""),
            lastMessageTime: newMessage.createdAt,
            unreadCount: isIncoming
              ? isChatOpen
                ? 0
                : (Number(chat.unreadCount) || 0) + 1
              : Number(chat.unreadCount) || 0,
          };
        });

        // Agar chat list mein partner nahi hai, to nayi chat add karo.
        if (!chatExists && partner?._id) {
          updatedChats.push({
            ...partner,
            lastMessage: newMessage.text || (newMessage.image ? "Photo" : ""),
            lastMessageTime: newMessage.createdAt,
            unreadCount: isIncoming && !isChatOpen ? 1 : 0,
          });
        }

        updatedChats.sort((a, b) => {
          const aUnread = Number(a.unreadCount) || 0;
          const bUnread = Number(b.unreadCount) || 0;

          if (aUnread > 0 && bUnread === 0) return -1;
          if (aUnread === 0 && bUnread > 0) return 1;

          return (
            new Date(b.lastMessageTime || 0) - new Date(a.lastMessageTime || 0)
          );
        });

        const updatedMessages = isChatOpen
          ? state.messages.some(
              (message) => String(message._id) === String(newMessage._id),
            )
            ? state.messages
            : [...state.messages, newMessage]
          : state.messages;

        return {
          chats: updatedChats,
          messages: updatedMessages,
        };
      });

      // Open chat mein incoming message ko read mark karo.
      if (isIncoming && isChatOpen) {
        socket.emit("markMessagesRead", { senderId });
      }

      if (isIncoming && isNotificationEnabled) {
        const notificationSound = new Audio("/sounds/notification.mp3");

        notificationSound.play().catch((error) => {
          console.log("Audio play failed:", error);
        });
      }
    };

    const handleMessagesRead = ({ messageIds = [], readerId } = {}) => {
      const currentUserId = String(useAuthStore.getState().authUser?._id);

      const selectedUserId = String(get().selectedUser?._id);

      if (String(readerId) !== selectedUserId) return;

      const readIds = new Set(messageIds.map(String));

      set((state) => ({
        messages: state.messages.map((message) => {
          const messageSenderId = String(
            message.senderId?._id ?? message.senderId,
          );

          if (
            readIds.has(String(message._id)) &&
            messageSenderId === currentUserId
          ) {
            return {
              ...message,
              isRead: true,
            };
          }

          return message;
        }),
      }));
    };

    const handleUserTyping = ({ senderId } = {}) => {
      if (!senderId) return;

      const selectedUserId = String(get().selectedUser?._id);

      if (String(senderId) !== selectedUserId) return;

      set({
        typingUserId: String(senderId),
      });
    };

    const handleUserStoppedTyping = ({ senderId } = {}) => {
      set((state) => ({
        typingUserId:
          state.typingUserId === String(senderId) ? null : state.typingUserId,
      }));
    };

    const handleMessageEdited = (updatedMessage) => {
      const currentUserId = String(useAuthStore.getState().authUser?._id);

      const senderId = String(
        updatedMessage.senderId?._id ?? updatedMessage.senderId,
      );

      const receiverId = String(
        updatedMessage.receiverId?._id ?? updatedMessage.receiverId,
      );

      const partnerId = senderId === currentUserId ? receiverId : senderId;

      set((state) => ({
        messages: state.messages.map((message) =>
          String(message._id) === String(updatedMessage._id)
            ? updatedMessage
            : message,
        ),

        chats: state.chats.map((chat) => {
          const isLastMessage =
            new Date(chat.lastMessageTime).getTime() ===
            new Date(updatedMessage.createdAt).getTime();

          return String(chat._id) === partnerId && isLastMessage
            ? { ...chat, lastMessage: updatedMessage.text }
            : chat;
        }),
      }));
    };

    const handleMessageDeleted = (deletedMessage) => {
      const currentUserId = String(useAuthStore.getState().authUser?._id);

      const senderId = String(
        deletedMessage.senderId?._id ?? deletedMessage.senderId,
      );

      const receiverId = String(
        deletedMessage.receiverId?._id ?? deletedMessage.receiverId,
      );

      const partnerId = senderId === currentUserId ? receiverId : senderId;

      set((state) => ({
        messages: state.messages.map((message) =>
          String(message._id) === String(deletedMessage._id)
            ? { ...message, ...deletedMessage }
            : message,
        ),

        chats: state.chats.map((chat) => {
          const isLastMessage =
            new Date(chat.lastMessageTime).getTime() ===
            new Date(deletedMessage.createdAt).getTime();

          return String(chat._id) === partnerId && isLastMessage
            ? {
                ...chat,
                lastMessage: "This message was deleted",
              }
            : chat;
        }),
      }));
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("messagesRead", handleMessagesRead);
    socket.on("userTyping", handleUserTyping);
    socket.on("userStoppedTyping", handleUserStoppedTyping);
    socket.on("messageEdited", handleMessageEdited);
    socket.on("messageDeleted", handleMessageDeleted);
  },

  stopListeningToMessages: () => {
    const socket = useAuthStore.getState().socket;

    if (!socket) return;

    socket.off("newMessage");
    socket.off("messagesRead");
    socket.off("userTyping");
    socket.off("userStoppedTyping");
    socket.off("messageEdited");
    socket.off("messageDeleted");

    set({ typingUserId: null });
  },
}));
