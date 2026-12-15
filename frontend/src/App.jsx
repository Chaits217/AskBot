
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useState } from "react";
import "./App.css";

function createChat() {
  return {
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    title: "New chat",
    messages: [],
    updatedAt: Date.now(),
    pinned: false,
  };
}

function loadSavedChats() {
  try {
    const saved = localStorage.getItem("askbot-chats");

    if (saved) {
      const chats = JSON.parse(saved);

      if (Array.isArray(chats) && chats.length > 0) {
        return {
          chats: chats.map((chat) => ({
            ...chat,
            pinned: chat.pinned || false,
          })),
          activeChatId: chats[0].id,
        };
      }
    }
  } catch (error) {
    console.error("Could not load chats:", error);
  }

  const firstChat = createChat();

  return {
    chats: [firstChat],
    activeChatId: firstChat.id,
  };
}

function App() {
  const [appState, setAppState] = useState(loadSavedChats);
  const [input, setInput] = useState("");
  const [loadingChatId, setLoadingChatId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);

  const activeChat = appState.chats.find(
    (chat) => chat.id === appState.activeChatId
  );

  const messages = activeChat?.messages || [];

  const recentChats = [...appState.chats]
    .filter((chat) => chat.messages.length > 0)
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });

  useEffect(() => {
    localStorage.setItem("askbot-chats", JSON.stringify(appState.chats));
  }, [appState.chats]);

  const suggestions = [
    "Explain Artificial Intelligence",
    "Give me project ideas",
    "Write a professional email",
    "Help me learn JavaScript",
  ];

  // Create a new conversation
  function newChat() {
    const chat = createChat();

    setAppState((previous) => ({
      chats: [chat, ...previous.chats],
      activeChatId: chat.id,
    }));

    setInput("");
    setOpenMenuId(null);
  }

  // Clear only the currently open conversation
  function clearChat() {
    if (!activeChat || messages.length === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to clear this chat?"
    );

    if (!confirmed) return;

    setAppState((previous) => ({
      ...previous,
      chats: previous.chats.map((chat) =>
        chat.id === previous.activeChatId
          ? {
              ...chat,
              title: "New chat",
              messages: [],
              updatedAt: Date.now(),
            }
          : chat
      ),
    }));

    setInput("");
    setOpenMenuId(null);
  }

  // Open an existing conversation
  function openChat(chatId) {
    setAppState((previous) => ({
      ...previous,
      activeChatId: chatId,
    }));

    setInput("");
    setOpenMenuId(null);
  }

  // Pin or unpin a conversation
  function pinChat(chatId) {
    setAppState((previous) => ({
      ...previous,
      chats: previous.chats.map((chat) =>
        chat.id === chatId
          ? { ...chat, pinned: !chat.pinned }
          : chat
      ),
    }));

    setOpenMenuId(null);
  }

  // Rename a conversation
  function renameChat(chatId) {
    const chat = appState.chats.find((item) => item.id === chatId);
    if (!chat) return;

    const newTitle = window.prompt("Enter a new chat name:", chat.title);

    if (newTitle && newTitle.trim()) {
      setAppState((previous) => ({
        ...previous,
        chats: previous.chats.map((item) =>
          item.id === chatId
            ? { ...item, title: newTitle.trim() }
            : item
        ),
      }));
    }

    setOpenMenuId(null);
  }

  // Delete a conversation
  function deleteChat(chatId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) {
      setOpenMenuId(null);
      return;
    }

    setAppState((previous) => {
      const remaining = previous.chats.filter(
        (chat) => chat.id !== chatId
      );

      if (remaining.length === 0) {
        const freshChat = createChat();

        return {
          chats: [freshChat],
          activeChatId: freshChat.id,
        };
      }

      return {
        chats: remaining,
        activeChatId:
          previous.activeChatId === chatId
            ? remaining[0].id
            : previous.activeChatId,
      };
    });

    setOpenMenuId(null);
    setInput("");
  }

  // Copy conversation text to share
  async function shareChat(chatId) {
    const chat = appState.chats.find((item) => item.id === chatId);
    if (!chat) return;

    const content = [
      `AskBot conversation: ${chat.title}`,
      "",
      ...chat.messages.map((message) =>
        `${message.sender === "user" ? "You" : "AskBot"}:\n${message.text}`
      ),
    ].join("\n\n");

    try {
      await navigator.clipboard.writeText(content);
      alert("Conversation copied! You can now share it.");
    } catch (error) {
      console.error("Share error:", error);
      alert("Unable to copy conversation. Please check browser permissions.");
    }

    setOpenMenuId(null);
  }

  // Send message to AI
  async function sendMessage(text = input) {
    const message = text.trim();
    const chatId = appState.activeChatId;

    if (!message || loadingChatId) return;

    const currentChat = appState.chats.find(
      (chat) => chat.id === chatId
    );

    if (!currentChat) return;

    const conversation = [
      ...currentChat.messages.map((item) => ({
        role: item.sender === "bot" ? "assistant" : "user",
        content: item.text,
      })),
      { role: "user", content: message },
    ];

    setAppState((previous) => ({
      ...previous,
      chats: previous.chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              title:
                chat.messages.length === 0
                  ? message.slice(0, 35) +
                    (message.length > 35 ? "..." : "")
                  : chat.title,
              messages: [
                ...chat.messages,
                { text: message, sender: "user" },
              ],
              updatedAt: Date.now(),
            }
          : chat
      ),
    }));

    setInput("");
    setLoadingChatId(chatId);

    try {
      const response = await fetch("https://askbot-whwl.onrender.com/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messages: conversation }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      setAppState((previous) => ({
        ...previous,
        chats: previous.chats.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  { text: data.reply, sender: "bot" },
                ],
                updatedAt: Date.now(),
              }
            : chat
        ),
      }));
    } catch (error) {
      console.error("Chat error:", error);

      setAppState((previous) => ({
        ...previous,
        chats: previous.chats.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    text: "Sorry, I couldn't connect to the AI right now. Please try again.",
                    sender: "bot",
                  },
                ],
              }
            : chat
        ),
      }));
    } finally {
      setLoadingChatId(null);
    }
  }

  return (
    <div className="app" onClick={() => openMenuId && setOpenMenuId(null)}>
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand">
            <div className="brand-icon">A</div>
            <span>AskBot</span>
          </div>

          <button className="new-chat" onClick={newChat}>
            <span>＋</span> New chat
          </button>

          <div className="sidebar-label">YOUR CHATS</div>

          <div className="history-list">
            {recentChats.length === 0 ? (
              <p className="empty-history">
                Your conversations will appear here.
              </p>
            ) : (
              recentChats.map((chat) => (
                <div
                  key={chat.id}
                  className={`history-wrapper ${
                    chat.id === appState.activeChatId ? "selected" : ""
                  }`}
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    className="history-item"
                    onClick={() => openChat(chat.id)}
                    title={chat.title}
                  >
                    <span className="history-icon">
                      {chat.pinned ? "📌" : "◷"}
                    </span>
                    <span className="history-title">{chat.title}</span>
                  </button>

                  <button
                    className="more-button"
                    title="Chat options"
                    onClick={() =>
                      setOpenMenuId(
                        openMenuId === chat.id ? null : chat.id
                      )
                    }
                  >
                    ⋯
                  </button>

                  {openMenuId === chat.id && (
                    <div className="chat-menu">
                      <button onClick={() => pinChat(chat.id)}>
                        {chat.pinned ? "Unpin chat" : "Pin chat"}
                      </button>

                      <button onClick={() => renameChat(chat.id)}>
                        Rename
                      </button>

                      <button onClick={() => shareChat(chat.id)}>
                        Share
                      </button>

                      <button
                        className="delete-option"
                        onClick={() => deleteChat(chat.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">A</div>
            <div>
              <strong>AskBot User</strong>
              <small>Personal workspace</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">AskBot</div>

          <div className="model-label">
            <span className="online-dot"></span>
            AskBot Assistant
          </div>

          <button
            className="clear-chat-button"
            onClick={clearChat}
            disabled={messages.length === 0 || loadingChatId !== null}
          >
            Clear Chat
          </button>
        </header>

        <section className="chat-area" key={appState.activeChatId}>
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-icon">A</div>

              <p className="eyebrow">YOUR AI COMPANION</p>

              <h1>
                Hello there!
                <br />
                <span>What can I help you with?</span>
              </h1>

              <p className="welcome-description">
                Ask questions, explore ideas, or learn something new.
                I'm here to make things easier.
              </p>

              <div className="suggestions">
                <p className="suggestion-heading">TRY ASKING</p>

                <div className="suggestion-grid">
                  {suggestions.map((item) => (
                    <button
                      className="suggestion-card"
                      key={item}
                      onClick={() => sendMessage(item)}
                      disabled={loadingChatId !== null}
                    >
                      <span>{item}</span>
                      <span className="arrow">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((message, index) => (
                <div
                  className={`message-row ${message.sender}`}
                  key={index}
                >
                  {message.sender === "bot" && (
                    <div className="message-avatar bot-avatar">A</div>
                  )}

                  <div className="message-content">
                    {message.sender === "bot" && (
                      <strong className="message-name">AskBot</strong>
                    )}

                    {message.sender === "user" ? (
                      <div className="user-bubble">{message.text}</div>
                    ) : (
                      <div className="markdown-content">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.text}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loadingChatId === appState.activeChatId && (
                <div className="message-row bot">
                  <div className="message-avatar bot-avatar">A</div>
                  <div className="message-content">
                    <strong className="message-name">AskBot</strong>
                    <p className="thinking">Thinking...</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="composer-area">
          <div className="composer">
            <input
              type="text"
              placeholder="Message AskBot..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
              disabled={loadingChatId !== null}
            />

            <button
              className="send-button"
              onClick={() => sendMessage()}
              disabled={!input.trim() || loadingChatId !== null}
            >
              ↑
            </button>
          </div>

          <p className="footer-note">
            AskBot can make mistakes. Check important information.
          </p>
        </div>
      </main>
    </div>
  );
}

export default App;
