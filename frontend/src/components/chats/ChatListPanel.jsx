import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Volume2,
  VolumeX,
  X,
  Check,
  MoreVertical,
  UserRound,
  LogOut,
} from "lucide-react";
import ChatFilters from "./ChatFilters";
import ChatItem from "./ChatItem";
import NoChatsFound from "./NoChatsFound";
import { useChatStore } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";
import formatChatListTime from "../../lib/formatChatListTime";
import ChatItemSkeleton from "./ChatItemSkeleton";
import SearchInput from "../common/SearchInput";

const mouseClickSound = new Audio("/sounds/mouse-click.mp3");

const ChatListPanel = () => {
  const {
    chats,
    setIsActiveTab,
    isUsersLoading,
    selectedUser,
    setSelectedUser,
    getMyChats,
    listenForMessages,
    stopListeningToMessages,
    resetChatStoreState,
  } = useChatStore();
  const { socket, logout } = useAuthStore();

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isSearchActive = search.trim().length > 0;
  const isUnreadFilter = activeFilter === "Unread";

  const filteredChats = chats.filter((chat) => {
    const matchesSearch = chat.fullName
      ?.toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter = activeFilter === "All" || chat.unreadCount > 0;

    return matchesSearch && matchesFilter;
  });

  const unreadCount = chats.reduce(
    (total, chat) => total + (chat.unreadCount || 0),
    0,
  );

  const handleLogout = async () => {
    const success = await logout();

    if (success) {
      resetChatStoreState();
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    getMyChats();
  }, [getMyChats]);

  useEffect(() => {
    if (!socket) return;

    listenForMessages();

    return () => {
      stopListeningToMessages();
    };
  }, [socket, listenForMessages, stopListeningToMessages]);

  return (
    <section className="flex h-full w-full flex-col border-r border-[#E6E8F2] bg-[#FFFFFF]">
      <div className="flex h-15 shrink-0 items-center justify-between px-5 md:h-19">
        <h2 className="text-xl font-semibold tracking-tight text-slate-800">
          Chats
        </h2>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="flex h-9 cursor-pointer items-center justify-end rounded-xl text-slate-500 transition-colors hover:text-[#7F84F7]"
          >
            <MoreVertical size={21} strokeWidth={2.2} />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-9 z-50 w-44 overflow-hidden rounded-xl border border-[#E6E8F2] bg-white p-1.5 shadow-lg shadow-slate-200/50">
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsActiveTab("Profile");
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#3F4354] transition-colors hover:bg-[#F5F5FF] hover:text-[#7F84F7]"
              >
                <UserRound size={17} />
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  handleLogout();
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-500 transition-colors hover:bg-rose-50"
              >
                <LogOut size={17} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <SearchInput
        search={search}
        setSearch={setSearch}
        placeholder="Search conversations..."
      />

      <div className="flex shrink-0 items-center justify-between px-4 py-3">
        <ChatFilters
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          unreadCount={unreadCount}
        />

        <button
          type="button"
          onClick={() => setIsActiveTab("Contacts")}
          className="fixed bottom-20 right-4 z-30 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#7F84F7] text-white shadow-lg shadow-[#7F84F7]/25 transition-all duration-200 hover:bg-[#7076E8] active:scale-95 md:static md:ml-3 md:h-9 md:w-9 md:rounded-xl md:shadow-sm"
        >
          <Plus size={22} strokeWidth={2.3} />
        </button>
      </div>

      <div className="chatuser-scrollbar h-full overflow-y-auto  pb-3">
        {isUsersLoading ? (
          <div className="flex flex-col gap-1">
            {Array.from({ length: 7 }).map((_, index) => (
              <ChatItemSkeleton key={index} />
            ))}
          </div>
        ) : chats.length === 0 ? (
          <NoChatsFound onViewContacts={() => setIsActiveTab("Contacts")} />
        ) : filteredChats.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            {isUnreadFilter && !isSearchActive && (
              <div className="mb-4 flex h-13 w-13 items-center justify-center rounded-full border border-[#E6E8F2] bg-[#F0F1FF]">
                <Check size={27} strokeWidth={3} className="text-[#7F84F7]" />
              </div>
            )}

            <h3 className="text-base font-semibold text-slate-700">
              {isSearchActive
                ? "No conversations found"
                : isUnreadFilter
                  ? "You're all caught up!"
                  : "No conversations found"}
            </h3>

            <p className="mt-1.5 max-w-58 text-sm text-slate-400">
              {isSearchActive
                ? "Try searching for another name to find your conversations."
                : isUnreadFilter
                  ? "There are no unread messages waiting for you."
                  : "Your conversations will appear here."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1 px-2">
            {filteredChats.map((chat) => (
              <ChatItem
                key={chat._id}
                id={chat._id}
                name={chat.fullName}
                message={chat.lastMessage}
                time={formatChatListTime(chat.lastMessageTime)}
                avatar={chat.profilePic}
                unread={chat.unreadCount}
                click={() => setSelectedUser(chat)}
                selectedUser={selectedUser}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default ChatListPanel;
