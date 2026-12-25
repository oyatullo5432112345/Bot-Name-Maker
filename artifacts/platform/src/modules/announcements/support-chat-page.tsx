import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { PlatformaJavoblari } from "./platforma-javoblari";
import { ROLE_LABELS, formatTime, tezSavollar } from "./support-umumiy";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/lib/use-auth";
import { Link } from "wouter";
import { Eye, Send, MessageSquare, ArrowLeft, User, Headset, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { sahifasiniOch } from "@/lib/korish";
import { ruscha } from "@/lib/til";
import { cn } from "@/lib/utils";

interface Msg {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  message: string;
  is_from_admin: boolean;
  is_read: boolean;
  /** Platforma o'zi javob bergan savol yoki javob */
  yordamchi: boolean;
  mavzu: string;
  yol?: string;
  created_at: string;
}

interface ChatUser {
  user_id: string;
  user_name: string;
  user_role: string;
  last_message: string;
  last_time: string;
  unread_count: number;
}

const showError = (e: unknown) =>
  toast({ variant: "destructive", title: "Xabar yuborilmadi", description: e instanceof Error && !(e instanceof TypeError) ? e.message : "Internetni tekshirib, qayta urinib ko'ring" });

function MessageBubble({ msg, isMe }: { msg: Msg; isMe: boolean }) {
  return (
    <div className={cn("flex", isMe ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] px-3 py-2 rounded-2xl text-[15px] leading-snug shadow-sm break-words",
          isMe
            ? "bg-primary text-primary-foreground rounded-br-sm"
            : "bg-muted text-foreground rounded-bl-sm"
        )}
      >
        {msg.is_from_admin && (msg.yordamchi || msg.mavzu === "xavfli") && <p className="mb-0.5 text-xs font-semibold text-primary">{isMe ? <span className="text-primary-foreground/80">Platforma javobi</span> : "Ta'lim platformasi"}</p>}
        <p className="whitespace-pre-wrap">{msg.message}</p>
        <p className={cn("text-xs mt-1 text-right", isMe ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {formatTime(msg.created_at)}
          {isMe && !msg.yordamchi && msg.mavzu !== "xavfli" && <span className="ml-1">{msg.is_read ? "✓✓" : "✓"}</span>}
        </p>
      </div>
    </div>
  );
}

// ─── User Chat View ───────────────────────────────────────────────────────────
const LOGO = `${import.meta.env.BASE_URL}imagine/belgi.webp`;

/** Savolga avval platforma javob beradi. "Admin bilan bog'lanish" bosilsa, suhbat adminga o'tadi */
function UserChat({ rol }: { rol: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [admin, setAdmin] = useState(false);
  const [tayyor, setTayyor] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    // Internet uzilsa, ekrandagi suhbat o'chib ketmaydi
    const data = await api<{ xabarlar: Msg[]; admin: boolean }>("/support/messages?v=2").catch(() => null);
    if (data) { setMessages(data.xabarlar); setAdmin(data.admin); setTayyor(true); }
  }, []);

  useEffect(() => {
    fetchMessages();
    const t = setInterval(fetchMessages, 5000);
    return () => clearInterval(t);
  }, [fetchMessages]);

  useEffect(() => {
    // Faqat xabarlar oynasi siljisin, butun sahifa emas
    const oyna = bottomRef.current?.parentElement;
    oyna?.scrollTo({ top: oyna.scrollHeight, behavior: "smooth" });
  }, [messages.length, admin]);

  const bajar = async (yol: string, body: object, keyin?: () => void) => {
    if (sending) return;
    setSending(true);
    try {
      await api(yol, { method: "POST", body: JSON.stringify(body) });
      keyin?.();
      await fetchMessages();
    } catch (e) {
      showError(e);
    } finally {
      setSending(false);
    }
  };
  const send = (matn = text) => { if (matn.trim()) void bajar("/support/messages", { message: matn.trim(), til: ruscha() ? "ru" : "uz" }, () => setText("")); };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };
  const oxirgi = messages[messages.length - 1];
  const tugmalar = !admin && oxirgi?.yordamchi && oxirgi.is_from_admin && !["salom", "rahmat"].includes(oxirgi.mavzu);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <img src={LOGO} alt="" className="h-10 w-10 shrink-0 rounded-xl object-contain" />
        <div className="min-w-0">
          <p className="font-semibold leading-tight">{admin ? "Admin bilan suhbat" : "Ta'lim platformasi"}</p>
          <p className="text-sm text-muted-foreground">{!admin ? "Savolga darrov javob beradi" : oxirgi?.is_from_admin && !oxirgi.mavzu ? "Admin javob berdi" : "Admin javobi shu yerga keladi"}</p>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {!tayyor ? <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin text-muted-foreground" /> : messages.length === 0 ? (
          <div>
            <p className="font-medium">Savolingizni yozing yoki tayyorini tanlang:</p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {tezSavollar(rol).map((s) => <Button key={s} variant="outline" className="h-auto min-h-11 whitespace-normal text-left" disabled={sending} onClick={() => send(s)}>{s}</Button>)}
            </div>
          </div>
        ) : (
          messages.map(msg => msg.mavzu === "adminga"
            ? <p key={msg.id} className="py-1 text-center text-sm text-muted-foreground">Savolingiz adminga yuborildi</p>
            : <MessageBubble key={msg.id} msg={msg} isMe={!msg.is_from_admin} />)
        )}
        {tugmalar && (
          <div className="flex flex-wrap gap-2 pt-1">
            {oxirgi.yol && <Button asChild className="h-11"><Link href={oxirgi.yol}>Bo'limni ochish</Link></Button>}
            <Button variant="outline" className="h-11" disabled={sending} onClick={() => void bajar("/support/admin", {})}><Headset className="h-4 w-4" /> Admin bilan bog'lanish</Button>
          </div>
        )}
        {admin && <button type="button" disabled={sending || !text.trim()} hidden={!text.trim()} onClick={() => void bajar("/support/messages", { message: text.trim(), kimga: "platforma", til: ruscha() ? "ru" : "uz" }, () => setText(""))} className="min-h-11 text-sm font-medium text-primary underline">Buni admindan emas, platformadan so'rash</button>}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-end gap-2 border-t px-3 py-3">
        <Textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKey}
          placeholder={admin ? "Adminga yozing..." : "Savolingizni yozing..."}
          aria-label="Xabar"
          rows={1}
          maxLength={2000}
          className="max-h-[120px] min-h-[44px] resize-none text-base"
        />
        <Button size="icon" aria-label="Yuborish" onClick={() => send()} disabled={!text.trim() || sending} className="h-11 w-11 shrink-0">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}

// ─── Admin Chat View ──────────────────────────────────────────────────────────
function AdminChat() {
  const [chatUsers, setChatUsers] = useState<ChatUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatUser | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const openChat = useRef<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const fetchUsers = useCallback(async () => {
    const data = await api<ChatUser[]>("/support/chats").catch(() => null);
    if (data) setChatUsers(data);
  }, []);

  const fetchMessages = useCallback(async (uid: string) => {
    const data = await api<Msg[]>(`/support/chats/${uid}`).catch(() => null);
    if (!data || openChat.current !== uid) return; // javob kelguncha boshqa suhbat ochilgan bo'lishi mumkin
    setMessages(data);
    setChatUsers(prev => prev.map(u => u.user_id === uid ? { ...u, unread_count: 0 } : u));
  }, []);

  useEffect(() => {
    fetchUsers();
    const t = setInterval(fetchUsers, 6000);
    return () => clearInterval(t);
  }, [fetchUsers]);

  useEffect(() => {
    if (!selectedUser) return;
    fetchMessages(selectedUser.user_id);
    const t = setInterval(() => fetchMessages(selectedUser.user_id), 5000);
    return () => clearInterval(t);
  }, [selectedUser, fetchMessages]);

  useEffect(() => {
    // Faqat xabarlar oynasi siljisin, butun sahifa emas
    const oyna = bottomRef.current?.parentElement;
    oyna?.scrollTo({ top: oyna.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const selectUser = (u: ChatUser) => {
    openChat.current = u.user_id;
    setSelectedUser(u);
    setMessages([]);
    setMobileShowChat(true);
  };

  const send = async () => {
    if (!text.trim() || !selectedUser || sending) return;
    setSending(true);
    try {
      await api(`/support/chats/${selectedUser.user_id}/reply`, { method: "POST", body: JSON.stringify({ message: text.trim() }) });
      setText("");
      await fetchMessages(selectedUser.user_id);
    } catch (e) {
      showError(e);
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="flex h-full border rounded-xl overflow-hidden shadow-sm">
      {/* Left: Users list */}
      <div className={cn(
        "w-full md:w-72 lg:w-80 border-r flex flex-col bg-muted/20 shrink-0",
        mobileShowChat ? "hidden md:flex" : "flex"
      )}>
        <div className="px-4 py-3 border-b font-semibold text-sm bg-background">
          💬 Barcha chatlar
          {chatUsers.some(u => u.unread_count > 0) && (
            <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5">
              {chatUsers.reduce((s, u) => s + u.unread_count, 0)}
            </span>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {chatUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2 py-12">
              <User className="w-10 h-10 opacity-20" />
              <p className="text-sm">Hali xabar yo'q</p>
            </div>
          ) : (
            chatUsers.map(u => (
              <button
                key={u.user_id}
                onClick={() => selectUser(u)}
                className={cn(
                  "w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-accent transition-colors border-b border-border/50",
                  selectedUser?.user_id === u.user_id && "bg-accent"
                )}
              >
                <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary shrink-0">
                  {u.user_name[0]?.toUpperCase() ?? "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-medium text-sm truncate">{u.user_name}</p>
                    <span className="text-xs text-muted-foreground shrink-0">{formatTime(u.last_time)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{ROLE_LABELS[u.user_role] ?? u.user_role}</p>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{u.last_message}</p>
                </div>
                {u.unread_count > 0 && (
                  <span className="bg-primary text-primary-foreground text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shrink-0 mt-1">
                    {u.unread_count > 9 ? "9+" : u.unread_count}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right: Chat area */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0",
        !mobileShowChat ? "hidden md:flex" : "flex"
      )}>
        {selectedUser ? (
          <>
            {/* Chat header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/30">
              <button
                className="md:hidden p-1 rounded-lg hover:bg-accent"
                onClick={() => setMobileShowChat(false)}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">
                {selectedUser.user_name[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-sm leading-snug">{selectedUser.user_name}</p>
                <p className="text-xs text-muted-foreground">{ROLE_LABELS[selectedUser.user_role] ?? selectedUser.user_role}</p>
              </div>
              {selectedUser.user_role !== "guest" && <Button variant="outline" className="h-11 shrink-0 px-3" onClick={() => void sahifasiniOch({ id: selectedUser.user_id })}><Eye className="h-4 w-4" /> Sahifasi</Button>}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
              {messages.map(msg => (
                <MessageBubble key={msg.id} msg={msg} isMe={msg.is_from_admin} />
              ))}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="border-t px-3 py-3 flex items-end gap-2 bg-background">
              <Textarea
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={handleKey}
                placeholder={`${selectedUser.user_name}ga javob yozing...`}
                rows={1}
                className="resize-none min-h-[40px] max-h-[120px]"
              />
              <Button size="icon" aria-label="Yuborish" onClick={send} disabled={!text.trim() || sending} className="shrink-0 h-10 w-10">
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
            <MessageSquare className="w-16 h-16 opacity-15" />
            <p className="text-sm">Chap tarafdan foydalanuvchi tanlang</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────
export default function ChatPage() {
  const { user } = useAuth();
  const [bolim, setBolim] = useState<"chat" | "avto">("chat");
  if (!user) return null;

  const isAdmin = user.role === "admin";

  return (
    <div className={cn("flex flex-col", "h-[calc(100dvh-12rem)]", isAdmin ? "lg:h-[calc(100dvh-7rem)]" : "lg:h-[calc(100dvh-8rem)]")}>
      <div className="mb-4"><BolimSarlavha rasm="xabar" nom="Qo'llab-quvvatlash" izoh={isAdmin ? "Murojaatlar va platforma javob bergan savollar" : "Savolingiz bo'lsa, shu yerga yozing"} /></div>

      {isAdmin && <div className="mb-3"><Tanlov nom="Bo'lim" qiymat={bolim} tanla={(v: "chat" | "avto") => setBolim(v)} variantlar={[["chat", "Murojaatlar"], ["avto", "Platforma javoblari"]]} /></div>}
      <div className={cn("flex-1 min-h-0", bolim === "avto" && "overflow-y-auto")}>
        {!isAdmin ? <UserChat rol={user.role} /> : bolim === "avto" ? <PlatformaJavoblari /> : <AdminChat />}
      </div>
    </div>
  );
}
