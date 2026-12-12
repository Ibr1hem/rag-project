import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Send, Square, Plus, Brain, Menu, Paperclip, Loader2 } from "lucide-react";
import Sidebar from "./components/Sidebar";
import ChatMessage from "./components/ChatMessage";
import PromptSuggestions from "./components/PromptSuggestions";
import SourceDrawer from "./components/SourceDrawer";
import PersonalizationModal from "./components/PersonalizationModal";

const STORAGE_KEY = "instrurag_conversations_v1";

function createEmptyChat() {
  return {
    id: crypto.randomUUID(),
    title: "New Conversation",
    messages: [],
    createdAt: Date.now(),
  };
}

function loadSavedConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return [createEmptyChat()];
}

export default function App() {
  const [conversations, setConversations] = useState(loadSavedConversations);
  const [activeChatId, setActiveChatId] = useState(() => loadSavedConversations()[0].id);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedModel, setSelectedModel] = useState(
    () => localStorage.getItem("instrurag_model") || "google/gemini-3.8-flash"
  );
  const [thinkingLevel, setThinkingLevel] = useState(
    () => localStorage.getItem("instrurag_thinking") || "medium"
  );
  const [useTools, setUseTools] = useState(() => {
    const saved = localStorage.getItem("instrurag_use_tools");
    return saved === null ? true : saved === "true";
  });

  const [models, setModels] = useState([
    { id: "google/gemini-3.8-flash", name: "Gemini 3.8 Flash", provider: "Google", context_length: 1048576 },
  ]);
  const [status, setStatus] = useState(null);
  const [lectures, setLectures] = useState([]);
  const [reloading, setReloading] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [activeSource, setActiveSource] = useState(null);
  const [profile, setProfile] = useState({
    name: "",
    role: "Electrical Engineering Student",
    style: "step-by-step",
    custom_instructions: "",
    memories: [],
  });
  const [personalizationOpen, setPersonalizationOpen] = useState(false);

  const bottomRef = useRef(null);
  const abortRef = useRef(null);
  const quickUploadRef = useRef(null);

  const activeChat = conversations.find((c) => c.id === activeChatId) || conversations[0];
  const messages = activeChat?.messages || [];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // ignore quota errors
    }
  }, [conversations]);

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/profile");
      if (res.ok) setProfile(await res.json());
    } catch {
      // ignore
    }
  };

  const fetchMetadata = async () => {
    try {
      const [sRes, lRes, mRes] = await Promise.all([
        fetch("/api/status"),
        fetch("/api/lectures"),
        fetch("/api/models"),
      ]);
      if (sRes.ok) setStatus(await sRes.json());
      if (lRes.ok) {
        const lData = await lRes.json();
        setLectures(lData.lectures || []);
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        if (mData.models?.length) setModels(mData.models);
      }
    } catch {
      // Backend may not be running yet
    }
  };

  useEffect(() => {
    fetchMetadata();
    fetchProfile();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeChatId]);

  const handleModelChange = (modelId) => {
    setSelectedModel(modelId);
    try {
      localStorage.setItem("instrurag_model", modelId);
    } catch {
      // ignore
    }
  };

  const handleThinkingChange = (level) => {
    setThinkingLevel(level);
    try {
      localStorage.setItem("instrurag_thinking", level);
    } catch {
      // ignore
    }
  };

  const handleToggleTools = () => {
    setUseTools((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("instrurag_use_tools", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleUploadPdf = async (file) => {
    setUploadingPdf(true);
    setUploadMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload-pdf", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setUploadMessage(`Indexed ${data.filename} (+${data.added_chunks} chunks)`);
      await fetchMetadata();
      setTimeout(() => setUploadMessage(""), 5000);
    } catch (err) {
      setUploadMessage(`Error: ${err.message}`);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSaveProfile = async (updated) => {
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    if (res.ok) setProfile(await res.json());
  };

  const handleNewChat = () => {
    if (isStreaming) handleStop();
    const fresh = createEmptyChat();
    setConversations((prev) => [fresh, ...prev]);
    setActiveChatId(fresh.id);
    setActiveSource(null);
  };

  const handleSelectChat = (id) => {
    if (isStreaming) handleStop();
    setActiveChatId(id);
    setActiveSource(null);
  };

  const handleDeleteChat = (id) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const fresh = createEmptyChat();
        setActiveChatId(fresh.id);
        return [fresh];
      }
      if (id === activeChatId) setActiveChatId(next[0].id);
      return next;
    });
  };

  const handleReloadIndex = async () => {
    setReloading(true);
    try {
      await fetch("/api/reload-index", { method: "POST" });
      await fetchMetadata();
    } finally {
      setReloading(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const updateChatMessages = (chatId, updater) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, messages: updater(c.messages) } : c))
    );
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || isStreaming) return;

    const targetChatId = activeChat.id;
    const userMsg = { id: crypto.randomUUID(), role: "user", content: text };
    const assistantId = crypto.randomUUID();
    const assistantMsg = {
      id: assistantId,
      role: "assistant",
      content: "",
      toolCalls: [],
      sources: [],
    };

    const historyForApi = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== targetChatId) return c;
        const isFirst = c.messages.length === 0;
        return {
          ...c,
          title: isFirst ? text.slice(0, 42) + (text.length > 42 ? "..." : "") : c.title,
          messages: [...c.messages, userMsg, assistantMsg],
        };
      })
    );

    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyForApi,
          model: selectedModel,
          use_tools: useTools,
          thinking_level: thinkingLevel,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = JSON.parse(line.slice(6));

          if (payload.type === "memory_updated") {
            fetchProfile();
            continue;
          }

          updateChatMessages(targetChatId, (prevMsgs) =>
            prevMsgs.map((m) => {
              if (m.id !== assistantId) return m;
              if (payload.type === "token") {
                return { ...m, content: m.content + payload.content };
              }
              if (payload.type === "tool_start") {
                return {
                  ...m,
                  toolCalls: [
                    ...m.toolCalls,
                    {
                      id: payload.id,
                      name: payload.name,
                      arguments: payload.arguments,
                      status: "running",
                      result: null,
                    },
                  ],
                };
              }
              if (payload.type === "tool_result") {
                return {
                  ...m,
                  toolCalls: m.toolCalls.map((tc) =>
                    tc.id === payload.id ? { ...tc, status: "done", result: payload.result } : tc
                  ),
                };
              }
              if (payload.type === "sources") {
                return { ...m, sources: payload.sources || [] };
              }
              if (payload.type === "error") {
                return { ...m, content: `**Error:** ${payload.message}` };
              }
              return m;
            })
          );
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        updateChatMessages(targetChatId, (prevMsgs) =>
          prevMsgs.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content:
                    m.content ||
                    `**Connection Error:** ${err.message}. Make sure the FastAPI backend is running on port 8000.`,
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const activeModelObj = models.find((m) => m.id === selectedModel);

  return (
    <div className="h-[100dvh] w-screen flex bg-[#F6F6FB] text-slate-900 overflow-hidden relative">
      {/* Soft pastel ambient gradient wash */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full blur-3xl opacity-60"
          style={{ background: "radial-gradient(circle, #E6E3FF 0%, transparent 70%)" }}
        />
        <div
          className="absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full blur-3xl opacity-55"
          style={{ background: "radial-gradient(circle, #FFE5EC 0%, transparent 70%)" }}
        />
      </div>

      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        status={status}
        lectures={lectures}
        models={models}
        selectedModel={selectedModel}
        onModelChange={handleModelChange}
        thinkingLevel={thinkingLevel}
        onThinkingChange={handleThinkingChange}
        useTools={useTools}
        onToggleTools={handleToggleTools}
        onUploadPdf={handleUploadPdf}
        uploadingPdf={uploadingPdf}
        uploadMessage={uploadMessage}
        onNewChat={handleNewChat}
        conversations={conversations}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onOpenPersonalization={() => setPersonalizationOpen(true)}
        memoryCount={profile.memories?.length || 0}
        onReloadIndex={handleReloadIndex}
        reloading={reloading}
      />

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Bar */}
        <header className="h-14 border-b border-slate-200/70 px-3 sm:px-5 flex items-center justify-between bg-white/70 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-700 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <span className="font-semibold text-slate-900 truncate">
              {activeModelObj?.name || selectedModel}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200/70 font-mono text-[10px] uppercase text-violet-700 hidden xs:inline-block">
              {thinkingLevel}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full border font-mono text-[10px] uppercase hidden sm:inline-block ${
                useTools
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-slate-100 border-slate-200 text-slate-500"
              }`}
            >
              Tools: {useTools ? "ON" : "OFF"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-violet-50 border border-violet-200 text-xs font-medium text-violet-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={() => setPersonalizationOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700 cursor-pointer shadow-xs"
            >
              <Brain className="w-3.5 h-3.5 text-violet-600" />
              <span className="hidden sm:inline">Memory</span>
              <span className="text-violet-600 font-mono text-[10px]">
                {profile.memories?.length || 0}
              </span>
            </button>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          {messages.length === 0 ? (
            <PromptSuggestions onSelect={(p) => sendMessage(p)} userName={profile.name} />
          ) : (
            <div className="max-w-3xl mx-auto space-y-7">
              {messages.map((msg, i) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  isStreaming={isStreaming && i === messages.length - 1 && msg.role === "assistant"}
                  onSelectSource={setActiveSource}
                />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Floating Pill Input Composer */}
        <div className="p-3 sm:px-8 pb-4 sm:pb-6 bg-gradient-to-t from-[#F6F6FB] via-[#F6F6FB]/95 to-transparent shrink-0">
          <div className="max-w-3xl mx-auto">
            <input
              ref={quickUploadRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleUploadPdf(file);
                  e.target.value = "";
                }
              }}
              className="hidden"
            />

            <div className="flex items-end gap-2 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] focus-within:border-violet-400 transition-colors">
              <button
                type="button"
                disabled={uploadingPdf}
                onClick={() => quickUploadRef.current?.click()}
                title="Upload PDF to Vector DB"
                className="p-2 rounded-full text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {uploadingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                ) : (
                  <Paperclip className="w-4 h-4" />
                )}
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message AI-Assistant..."
                className="flex-1 bg-transparent py-2 text-sm text-slate-900 placeholder-slate-400 resize-none focus:outline-none max-h-32"
              />

              {isStreaming ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleStop}
                  className="p-2.5 rounded-full bg-rose-500 text-white shadow-md shadow-rose-500/25 cursor-pointer shrink-0"
                  title="Stop generation"
                >
                  <Square className="w-4 h-4 fill-current" />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  className="p-2.5 rounded-full bg-[#6D5DF6] hover:bg-[#5B4AE5] text-white shadow-md shadow-violet-500/30 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              )}
            </div>
          </div>
        </div>
      </main>

      <SourceDrawer source={activeSource} onClose={() => setActiveSource(null)} />
      <PersonalizationModal
        open={personalizationOpen}
        onClose={() => setPersonalizationOpen(false)}
        profile={profile}
        onSave={handleSaveProfile}
      />
    </div>
  );
}
