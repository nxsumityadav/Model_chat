"use client";

import { useEffect, useState, useRef } from "react";
import { cn } from "@/lib/utils";

const uuidv4 = () => crypto.randomUUID();
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useTheme } from "@/components/theme-provider";
import { useChatState } from "@/components/chat-state-provider";
import { SUPPORTED_MODELS, Model } from "@/lib/models";
import {
  Brain,
  ChevronDown,
  Check,
  Trash2,
  Bot,
  RefreshCw,
  X,
  ImageIcon,
  Send,
  Copy,
  StopCircle,
} from "lucide-react";
import { KrutimLogo } from "@/components/krutim-logo";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface Message {
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  reasoningDuration?: number;
  model?: string;
  images?: string[];
}

// Models that support image/vision input
const VISION_MODEL_REGEX = /gpt-4o|claude-3|gemini|vision|pixtral|llava|qwen.*vl/i;

function modelSupportsVision(model: Model | null): boolean {
  if (!model) return false;
  return VISION_MODEL_REGEX.test(model.model_identifier);
}

function parseThinkTags(raw: string): { reasoning: string; content: string } {
  const thinkRegex = /<think>([\s\S]*?)<\/think>/gi;
  let reasoning = "";
  let match;
  while ((match = thinkRegex.exec(raw)) !== null) {
    reasoning += match[1].trim() + "\n";
  }
  let content = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const lastOpenIdxCI = raw.toLowerCase().lastIndexOf("<think>");
  if (lastOpenIdxCI !== -1) {
    const afterLastOpen = raw.substring(lastOpenIdxCI + 7);
    const hasClose = /<\/think>/i.test(afterLastOpen);
    if (!hasClose) {
      reasoning += afterLastOpen.trim();
      const contentBefore = raw.substring(0, lastOpenIdxCI).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
      return { reasoning: reasoning.trim(), content: contentBefore };
    }
  }

  const partialMatch = content.match(/<t(?:h(?:i(?:n(?:k)?)?)?)?$/i);
  if (partialMatch) {
    content = content.substring(0, partialMatch.index).trim();
  }

  return { reasoning: reasoning.trim(), content };
}

function ThinkingBlock({
  reasoning,
  isStreaming,
  duration,
  isDark,
}: {
  reasoning: string;
  isStreaming: boolean;
  duration?: number;
  isDark: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isStreaming) return;
    startTimeRef.current = Date.now();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [isStreaming]);

  const displayDuration = isStreaming ? elapsed : (duration ?? elapsed);

  if (isStreaming) {
    return (
      <Card className="mb-3 border-border bg-muted/40 shadow-none">
        <CardContent className="pt-4 pb-3">
          <motion.div
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-3"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <Brain className="size-4" />
            <span>Thinking{elapsed > 0 ? ` for ${elapsed}s` : "…"}</span>
          </motion.div>
          <div className="pl-3 border-l-2 border-border max-h-72 overflow-y-auto">
            <div className="text-sm leading-relaxed text-muted-foreground">
              <MarkdownRenderer content={reasoning} isDark={isDark} />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mb-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <Brain className="size-4" />
        <span className="font-medium">Thought for {displayDuration}s</span>
        <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="size-4" />
        </motion.span>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <Card className="mt-2 border-border bg-muted/30 shadow-none">
              <CardContent className="pt-4 pb-3">
                <div className="pl-3 border-l-2 border-border max-h-96 overflow-y-auto">
                  <div className="text-sm leading-relaxed text-muted-foreground">
                    <MarkdownRenderer content={reasoning} isDark={isDark} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ChatPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [rateLimitCooldown, setRateLimitCooldown] = useState(0); // seconds remaining
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reasoningStartRef = useRef<number | null>(null);
  const { resolvedTheme } = useTheme();
  const { setIsActiveChat, currentSessionId, setCurrentSessionId } = useChatState();
  const isDark = resolvedTheme === "dark";

  const canUploadImages = modelSupportsVision(selectedModel);

  const fetchSessionMessages = (sessionId: string) => {
    const key = `chat_messages_${sessionId}`;
    const saved = sessionStorage.getItem(key);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        setMessages(data.map((m: any) => ({
          role: m.role as "user" | "assistant",
          content: m.content || "",
          reasoning: m.reasoning || "",
          images: m.images || [],
          model: m.model || "",
        })));
      } catch (e) {
        console.error("Failed to parse messages from sessionStorage", e);
      }
    } else {
      setMessages([]);
    }
  };

  const saveMessageToLocal = (sessionId: string, message: Message) => {
    const key = `chat_messages_${sessionId}`;
    const saved = sessionStorage.getItem(key);
    let msgs: Message[] = [];
    if (saved) {
      try { msgs = JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    msgs.push(message);
    sessionStorage.setItem(key, JSON.stringify(msgs));
  };

  const getGreeting = () => {
    if (!mounted) return "How can I help you today?";
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Good morning!";
    if (hour >= 12 && hour < 17) return "Good afternoon!";
    if (hour >= 17 && hour < 21) return "Good evening!";
    return "Good night!";
  };

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!mounted) return;
    const loadChat = async () => {
      try {
        const response = await fetch("/api/models");
        if (response.ok) {
          const dynamicModels = await response.json();
          setModels(dynamicModels);
          if (dynamicModels.length > 0) {
            const savedModelId = localStorage.getItem("selected_model_id");
            const savedModel = savedModelId ? dynamicModels.find((m: Model) => m.id === savedModelId) : null;
            const defaultModel = dynamicModels.find((m: Model) => m.model_identifier.includes("deepseek") || m.model_identifier.includes("gpt-4o"));
            setSelectedModel(savedModel || defaultModel || dynamicModels[0]);
          }
        } else {
          setModels(SUPPORTED_MODELS);
          if (SUPPORTED_MODELS.length > 0) {
            const savedModelId = localStorage.getItem("selected_model_id");
            const savedModel = savedModelId ? SUPPORTED_MODELS.find((m: Model) => m.id === savedModelId) : null;
            setSelectedModel(savedModel || SUPPORTED_MODELS[0]);
          }
        }
      } catch (e) {
        setModels(SUPPORTED_MODELS);
      }

      let activeSessionId = currentSessionId;
      if (!activeSessionId) {
        const existingDeviceId = localStorage.getItem("device_id");
        if (!existingDeviceId) {
          localStorage.setItem("device_id", uuidv4());
        }
        const storedSessionId = sessionStorage.getItem("last_session_id");
        if (storedSessionId) {
          activeSessionId = storedSessionId;
          setCurrentSessionId(storedSessionId);
          fetchSessionMessages(storedSessionId);
        }
      }
    };
    loadChat();

    // Auto-refresh models every 15 minutes
    const interval = setInterval(() => {
      fetch("/api/models")
        .then(r => r.ok ? r.json() : null)
        .then(data => { if (data) setModels(data); })
        .catch(() => {});
    }, 15 * 60 * 1000);

    return () => clearInterval(interval);
  }, [mounted]);

  useEffect(() => { return () => { setIsActiveChat(false); }; }, [setIsActiveChat]);
  useEffect(() => { setIsActiveChat(messages.length > 0); }, [messages, setIsActiveChat]);
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "auto" });
    } else if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const startCooldown = (seconds: number) => {
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    setRateLimitCooldown(seconds);
    cooldownRef.current = setInterval(() => {
      setRateLimitCooldown(prev => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleClearChat = () => {
    if (currentSessionId) {
      sessionStorage.removeItem(`chat_messages_${currentSessionId}`);
      sessionStorage.removeItem("last_session_id");
      setCurrentSessionId(null);
    }
    setMessages([]);
  };

  const handleCopy = async (content: string, index: number) => {
    await navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleImageFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter(f => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    const base64Images = await Promise.all(imageFiles.map(f => fileToBase64(f)));
    setPendingImages(prev => [...prev, ...base64Images]);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleImageFiles(imageFiles);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer?.files;
    if (files) await handleImageFiles(files);
  };

  const removeImage = (index: number) => {
    setPendingImages(prev => prev.filter((_, i) => i !== index));
  };

  const streamResponse = async (modelId: string, chatMessages: Message[], modelName?: string) => {
    const response = await fetch(`/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model_id: modelId,
        messages: chatMessages.map(m => {
          if (m.images && m.images.length > 0) {
            const contentParts: any[] = [];
            for (const img of m.images) {
              contentParts.push({ type: "image_url", image_url: { url: img } });
            }
            if (m.content) contentParts.push({ type: "text", text: m.content });
            return { role: m.role, content: contentParts };
          }
          return { role: m.role, content: m.content };
        }),
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      throw new Error(errData?.error || `Request failed (${response.status})`);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No reader");

    const decoder = new TextDecoder();
    const assistantMessage: Message = { role: "assistant", content: "", reasoning: "", model: modelName || "" };
    let rawAccumulated = "";
    let hasReasoningContentField = false;
    reasoningStartRef.current = null;
    setMessages(prev => [...prev, assistantMessage]);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const dataStr = line.substring(6).trim();
          if (dataStr === "[DONE]") break;
          try {
            const data = JSON.parse(dataStr);
            const delta = data.choices[0].delta;
            if (delta.reasoning_content) {
              hasReasoningContentField = true;
              if (!reasoningStartRef.current) reasoningStartRef.current = Date.now();
              assistantMessage.reasoning = (assistantMessage.reasoning || "") + delta.reasoning_content;
            }
            if (delta.images && Array.isArray(delta.images)) {
              assistantMessage.images = [...(assistantMessage.images || []), ...delta.images];
            }
            if (delta.image_url && typeof delta.image_url === "string") {
              assistantMessage.images = [...(assistantMessage.images || []), delta.image_url];
            }
            if (delta.content) {
              if (hasReasoningContentField) {
                if (reasoningStartRef.current && !assistantMessage.reasoningDuration) {
                  assistantMessage.reasoningDuration = Math.floor((Date.now() - reasoningStartRef.current) / 1000);
                }
                assistantMessage.content += delta.content;
              } else {
                rawAccumulated += delta.content;
                if (rawAccumulated.includes("<think>") && !reasoningStartRef.current) {
                  reasoningStartRef.current = Date.now();
                }
                const parsed = parseThinkTags(rawAccumulated);
                assistantMessage.reasoning = parsed.reasoning;
                assistantMessage.content = parsed.content;
                if (rawAccumulated.includes("</think>") && reasoningStartRef.current && !assistantMessage.reasoningDuration) {
                  assistantMessage.reasoningDuration = Math.floor((Date.now() - reasoningStartRef.current) / 1000);
                }
              }
            }
            setMessages(prev => {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1] = { ...assistantMessage };
              return newMessages;
            });
          } catch (e) { /* ignore partial JSON */ }
        }
      }
    }

    if (reasoningStartRef.current && !assistantMessage.reasoningDuration) {
      assistantMessage.reasoningDuration = Math.floor((Date.now() - reasoningStartRef.current) / 1000);
      setMessages(prev => {
        const newMessages = [...prev];
        newMessages[newMessages.length - 1] = { ...assistantMessage };
        return newMessages;
      });
    }

    if (currentSessionId) saveMessageToLocal(currentSessionId, assistantMessage);
  };

  const handleRegenerate = async (index: number) => {
    if (isLoading) return;
    const userMsgIndex = index - 1;
    if (userMsgIndex < 0 || messages[userMsgIndex].role !== "user") return;
    const updatedMessages = messages.slice(0, userMsgIndex + 1);
    setMessages(updatedMessages);
    setIsLoading(true);
    const availableModels = models.filter(m => m.status === "available");
    const differentModels = availableModels.filter(m => m.id !== selectedModel?.id);
    let nextModel = selectedModel;
    if (differentModels.length > 0) {
      nextModel = differentModels[Math.floor(Math.random() * differentModels.length)];
      setSelectedModel(nextModel);
      if (nextModel) localStorage.setItem("selected_model_id", nextModel.id);
    }
    try {
      await streamResponse(nextModel?.id || "", updatedMessages, nextModel?.name);
    } catch (error: any) {
      const msg = error.message || "";
      if (msg.includes("1分钟") || msg.includes("请求数限制") || msg.includes("rate limit") || msg.includes("429")) startCooldown(60);
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${msg}`, model: nextModel?.name }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasContent = input.trim() || pendingImages.length > 0;
    if (!hasContent || !selectedModel || isLoading || rateLimitCooldown > 0) return;

    const newMessage: Message = {
      role: "user",
      content: input,
      ...(pendingImages.length > 0 ? { images: [...pendingImages] } : {}),
    };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    setInput("");
    setPendingImages([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setIsLoading(true);

    try {
      let activeSessionId: string = currentSessionId ?? uuidv4();
      if (!currentSessionId) {
        setCurrentSessionId(activeSessionId);
        sessionStorage.setItem("last_session_id", activeSessionId);
      }
      saveMessageToLocal(activeSessionId, newMessage);
      await streamResponse(selectedModel.id, updatedMessages, selectedModel.name);
    } catch (error: any) {
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${error.message}`, model: selectedModel?.name }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const hasContent = input.trim() || pendingImages.length > 0;
      if (hasContent && !isLoading) handleSendMessage(e as any);
    }
  };

  const isLastAssistantStreaming = (index: number) => isLoading && index === messages.length - 1;
  const isReasoningStreaming = (m: Message, index: number) =>
    isLastAssistantStreaming(index) && !!m.reasoning && !m.content;

  return (
    <TooltipProvider>
      <div className="flex flex-col h-svh bg-background text-foreground overflow-hidden">
        {/* Header */}
        <header className="sticky top-0 z-50 shrink-0 h-14 border-b border-border bg-background flex items-center px-4">
          {/* Left: Sidebar trigger (desktop only) */}
          <div className="hidden md:flex items-center gap-2 w-10">
            <SidebarTrigger />
          </div>
          <div className="flex md:hidden w-10" />

          {/* Center: Model selector */}
          <div className="flex-1 flex items-center justify-center">
            {mounted ? (
              <>
                {/* Mobile: Sheet bottom drawer */}
                <div className="md:hidden">
                  <Sheet>
                    <SheetTrigger className="inline-flex items-center gap-1.5 text-base font-semibold h-9 px-3 rounded-md hover:bg-accent transition-colors">
                      {selectedModel?.name || "Select model"}
                      <ChevronDown className="size-4 text-muted-foreground" />
                    </SheetTrigger>
                    <SheetContent side="bottom" className="rounded-t-2xl pb-10 max-h-[80vh]">
                      <SheetHeader className="pb-4 pt-2">
                        <SheetTitle className="text-center">Select a model</SheetTitle>
                      </SheetHeader>
                      <div className="flex flex-col gap-1.5 overflow-y-auto">
                        {[...models]
                          .sort((a, b) => (a.status === "available" ? -1 : 1) - (b.status === "available" ? -1 : 1))
                          .map(m => (
                            <SheetClose key={m.id} render={
                              <button
                                onClick={() => {
                                  setSelectedModel(m);
                                  localStorage.setItem("selected_model_id", m.id);
                                }}
                                className={cn(
                                  "flex items-center justify-between w-full px-4 py-3 rounded-xl transition-colors text-left",
                                  selectedModel?.id === m.id
                                    ? "bg-accent text-accent-foreground"
                                    : "hover:bg-muted"
                                )}
                              />
                            }>
                              <div className="flex items-center gap-3">
                                <span className={cn(
                                  "size-2 rounded-full shrink-0",
                                  m.status === "available" ? "bg-green-500" :
                                    m.status === "unavailable" ? "bg-destructive" : "bg-yellow-500"
                                )} />
                                <span className={cn(
                                  "text-base font-medium",
                                  m.status !== "available" && "text-muted-foreground"
                                )}>{m.name}</span>
                                {VISION_MODEL_REGEX.test(m.model_identifier) && (
                                  <Badge variant="secondary" className="text-[10px] h-4 px-1.5">Vision</Badge>
                                )}
                              </div>
                              {selectedModel?.id === m.id && <Check className="size-4" />}
                            </SheetClose>
                          ))}
                      </div>
                    </SheetContent>
                  </Sheet>
                </div>

                {/* Desktop: Select */}
                <div className="hidden md:flex items-center">
                  <Select
                    value={selectedModel?.id ?? ""}
                    onValueChange={(id) => {
                      const model = models.find(m => m.id === id) || null;
                      setSelectedModel(model);
                      if (model) localStorage.setItem("selected_model_id", model.id);
                    }}
                  >
                    <SelectTrigger className="w-auto max-w-xs border-none shadow-none bg-transparent text-base font-semibold focus:ring-0 gap-2">
                      <SelectValue placeholder="Select model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {models.map(m => (
                          <SelectItem key={m.id} value={m.id}>
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "size-2 rounded-full shrink-0",
                                m.status === "available" ? "bg-green-500" :
                                  m.status === "unavailable" ? "bg-destructive" : "bg-yellow-500"
                              )} />
                              <span>{m.name}</span>
                              {VISION_MODEL_REGEX.test(m.model_identifier) && (
                                <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-1">Vision</Badge>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <span className="text-base font-semibold text-muted-foreground">Krutim</span>
            )}
          </div>

          {/* Right: Clear chat */}
          <div className="w-10 flex justify-end">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClearChat}
              className={cn(
                "size-9 rounded-lg transition-opacity",
                messages.length === 0 ? "opacity-0 pointer-events-none" : "opacity-100"
              )}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </header>

        {/* Chat Area */}
        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="mb-6">
                  <KrutimLogo size={64} />
                </div>
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
                  {getGreeting()}
                </h1>
                <p className="text-muted-foreground max-w-sm text-base">
                  How can I assist you today? Choose a model above to get started.
                </p>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto py-6 px-4 flex flex-col gap-6 pb-32">
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex flex-col gap-2",
                      m.role === "user" ? "items-end" : "items-start"
                    )}
                  >
                    {m.role === "user" ? (
                      <div className="max-w-[85%] md:max-w-[75%]">
                        {m.images && m.images.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-2 justify-end">
                            {m.images.map((img, idx) => (
                              <img
                                key={idx}
                                src={img}
                                alt={`Image ${idx + 1}`}
                                className="size-20 rounded-lg object-cover border border-border"
                              />
                            ))}
                          </div>
                        )}
                        <div className="px-4 py-2.5 rounded-2xl bg-primary text-primary-foreground text-sm leading-relaxed font-medium whitespace-pre-wrap">
                          {m.content}
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3 w-full max-w-[95%] md:max-w-[90%]">
                        <Avatar className="size-8 shrink-0 mt-0.5 border border-border">
                          <AvatarFallback className="bg-secondary text-secondary-foreground">
                            <Bot className="size-4" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0 flex flex-col gap-2">
                          {m.reasoning && (
                            <ThinkingBlock
                              reasoning={m.reasoning}
                              isStreaming={isReasoningStreaming(m, i)}
                              duration={m.reasoningDuration}
                              isDark={isDark}
                            />
                          )}
                          <div className="text-sm leading-relaxed text-foreground">
                            <MarkdownRenderer content={m.content} isDark={isDark} />
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {m.model && (
                              <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">
                                {m.model}
                              </span>
                            )}
                            <div className="flex items-center gap-0.5 ml-auto">
                              <Tooltip>
                                <TooltipTrigger render={
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleRegenerate(i)}
                                    className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                  />
                                }>
                                  <RefreshCw className="size-3.5" />
                                </TooltipTrigger>
                                <TooltipContent>Regenerate</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger render={
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleCopy(m.content, i)}
                                    className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                  />
                                }>
                                  {copiedIndex === i ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />}
                                </TooltipTrigger>
                                <TooltipContent>Copy</TooltipContent>
                              </Tooltip>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <div className="shrink-0 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-border bg-background">
            <div className="max-w-3xl mx-auto">
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleImageFiles(e.target.files);
                  e.target.value = "";
                }}
              />

              <form
                onSubmit={handleSendMessage}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0 transition-shadow"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
              >
                {/* Image previews */}
                {pendingImages.length > 0 && (
                  <div className="flex flex-wrap gap-2 px-1">
                    {pendingImages.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <img
                          src={img}
                          alt={`Preview ${idx + 1}`}
                          className="size-16 rounded-lg object-cover border border-border"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-foreground text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
                  }}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  placeholder={isLoading ? "Generating…" : "Ask anything…"}
                  disabled={isLoading}
                  className="w-full bg-transparent resize-none outline-none max-h-[200px] px-1 py-0.5 text-sm leading-relaxed placeholder:text-muted-foreground disabled:opacity-50"
                  rows={1}
                />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {canUploadImages ? (
                      <Tooltip>
                        <TooltipTrigger render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                            onClick={() => fileInputRef.current?.click()}
                          />
                        }>
                          <ImageIcon className="size-4" />
                        </TooltipTrigger>
                        <TooltipContent>Upload image</TooltipContent>
                      </Tooltip>
                    ) : (
                      <Tooltip>
                        <TooltipTrigger render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-lg text-muted-foreground/30 cursor-not-allowed"
                            disabled
                          />
                        }>
                          <ImageIcon className="size-4" />
                        </TooltipTrigger>
                        <TooltipContent>Select a vision model to upload images</TooltipContent>
                      </Tooltip>
                    )}
                  </div>

                  {rateLimitCooldown > 0 ? (
                    <span className="text-xs text-muted-foreground tabular-nums px-2">
                      {rateLimitCooldown}s
                    </span>
                  ) : (
                    <Button
                      type="submit"
                      size="icon"
                      disabled={(!input.trim() && pendingImages.length === 0) || isLoading}
                      className="size-8 rounded-lg shrink-0"
                    >
                      {isLoading ? <StopCircle className="size-4" /> : <Send className="size-4" />}
                    </Button>
                  )}
                </div>
              </form>

              <p className="text-[11px] text-center mt-2 text-muted-foreground">
                AI can make mistakes. Verify important information.
              </p>
            </div>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
