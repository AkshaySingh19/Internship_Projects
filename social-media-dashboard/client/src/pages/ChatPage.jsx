import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

export default function ChatPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUserId = searchParams.get("user") || "";

  const [conversations, setConversations] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [partnerTyping, setPartnerTyping] = useState(false);

  const typingTimeoutRef = useRef(null);
  const bottomRef = useRef(null);

  // Load conversation list and all users to allow starting new chats
  useEffect(() => {
    Promise.all([api.get("/messages/conversations"), api.get("/users")])
      .then(([convRes, usersRes]) => {
        setConversations(convRes.data.conversations || []);
        const others = (usersRes.data.users || []).filter(
          (u) => String(u._id) !== String(user?._id)
        );
        setAllUsers(others);
      })
      .catch(() => {});
  }, [user?._id]);

  // Load selected conversation history from MongoDB
  useEffect(() => {
    if (!selectedUserId) {
      setActivePartner(null);
      setMessages([]);
      return;
    }

    setPartnerTyping(false);
    api
      .get(`/messages/${selectedUserId}`)
      .then((res) => {
        setActivePartner(res.data.user);
        setMessages(res.data.messages || []);
      })
      .catch(() => {
        setActivePartner(null);
        setMessages([]);
      });
  }, [selectedUserId]);

  // Listen for live Socket.IO messages and typing indicators
  useEffect(() => {
    if (!socket) return;

    function handleNewMessage(msg) {
      const senderId = String(msg.sender);
      const receiverId = String(msg.receiver);
      const isCurrentThread =
        selectedUserId &&
        ((senderId === selectedUserId && receiverId === String(user._id)) ||
          (senderId === String(user._id) && receiverId === selectedUserId));

      if (isCurrentThread) {
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]
        );
      }

      // Refresh conversation preview list
      api
        .get("/messages/conversations")
        .then((res) => setConversations(res.data.conversations || []))
        .catch(() => {});
    }

    function handleTyping({ fromUserId }) {
      if (String(fromUserId) === selectedUserId) {
        setPartnerTyping(true);
      }
    }

    function handleStopTyping({ fromUserId }) {
      if (String(fromUserId) === selectedUserId) {
        setPartnerTyping(false);
      }
    }

    socket.on("new_message", handleNewMessage);
    socket.on("user_typing", handleTyping);
    socket.on("user_stop_typing", handleStopTyping);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("user_typing", handleTyping);
      socket.off("user_stop_typing", handleStopTyping);
    };
  }, [socket, selectedUserId, user?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  function handleInputChange(value) {
    setText(value);
    if (!socket || !selectedUserId) return;

    socket.emit("typing", { receiverId: selectedUserId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop_typing", { receiverId: selectedUserId });
    }, 1000);
  }

  async function handleSend(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !selectedUserId) return;

    setText("");
    if (socket?.connected) {
      socket.emit("stop_typing", { receiverId: selectedUserId });
      socket.emit("send_message", { receiverId: selectedUserId, text: clean });
    } else {
      const res = await api.post(`/messages/${selectedUserId}`, { text: clean });
      setMessages((prev) => [...prev, res.data.message]);
    }
  }

  return (
    <div className="grid h-[75vh] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-3">
      {/* Left column: Conversations & People */}
      <aside className="flex flex-col border-r border-slate-200 overflow-y-auto">
        <div className="border-b border-slate-200 p-4">
          <h1 className="text-lg font-bold text-slate-900">Messages</h1>
        </div>

        <div className="p-3 space-y-4">
          <div>
            <p className="px-2 text-xs font-semibold uppercase text-slate-400">
              Conversations
            </p>
            <div className="mt-1 space-y-1">
              {conversations.length === 0 ? (
                <p className="px-2 py-2 text-xs text-slate-500">
                  No conversations yet.
                </p>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.user._id}
                    type="button"
                    onClick={() => setSearchParams({ user: conv.user._id })}
                    className={`w-full rounded-lg px-3 py-2 text-left transition cursor-pointer ${
                      selectedUserId === String(conv.user._id)
                        ? "bg-indigo-50 text-indigo-900"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-sm font-semibold">@{conv.user.username}</p>
                    <p className="truncate text-xs text-slate-500">
                      {conv.lastMessage}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          <div>
            <p className="px-2 text-xs font-semibold uppercase text-slate-400">
              Start New Chat
            </p>
            <div className="mt-1 space-y-1">
              {allUsers.map((u) => (
                <button
                  key={u._id}
                  type="button"
                  onClick={() => setSearchParams({ user: u._id })}
                  className={`w-full rounded-lg px-3 py-1.5 text-left text-sm cursor-pointer ${
                    selectedUserId === String(u._id)
                      ? "bg-indigo-50 font-semibold text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  @{u.username}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right column: Active chat window */}
      <section className="flex flex-col md:col-span-2 overflow-hidden">
        {!activePartner ? (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500">
            Select a conversation or user on the left to start chatting.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="font-bold text-slate-900">
                  @{activePartner.username}
                </h2>
                {partnerTyping && (
                  <p className="text-xs italic text-indigo-600">typing...</p>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5 bg-slate-50">
              {messages.map((msg) => {
                const isMine = String(msg.sender) === String(user._id);
                return (
                  <div
                    key={msg._id}
                    className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-xs rounded-xl px-3.5 py-2 text-sm sm:max-w-md ${
                        isMine
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p>{msg.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex gap-2 border-t border-slate-200 bg-white p-3"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={`Message @${activePartner.username}...`}
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
              >
                Send
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
