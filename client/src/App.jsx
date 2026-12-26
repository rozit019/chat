import { useEffect, useRef, useState, useCallback, Fragment } from "react";
import { io } from "socket.io-client";
import twemoji from "twemoji";

// Same-origin by default (Express serves the built React app).
// If you host frontend and backend separately (Vercel + Render), set VITE_API_URL=https://your-backend-url
const API = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Free hosts (Render) sleep when idle. The first request can fail/time out while
// the server wakes, so auth calls retry network failures and 502/503/504 a few
// times instead of immediately showing the browser's raw "Failed to fetch".
async function fetchJsonWithRetry(path, options = {}, attempts = 6) {
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(API + path, options);
      const data = await res.json().catch(() => ({}));
      if ([502, 503, 504].includes(res.status) && attempt < attempts - 1) {
        await waitMs(2500 + attempt * 2500);
        continue;
      }
      return { res, data };
    } catch (err) {
      lastError = err;
      if (attempt < attempts - 1) await waitMs(2500 + attempt * 2500);
    }
  }
  throw lastError || new Error("Could not reach the server");
}
function friendlyAuthError(err) {
  const msg = err?.message || "";
  if (
    err?.name === "TypeError" ||
    /failed to fetch|networkerror|load failed/i.test(msg)
  ) {
    return "Could not reach the server. It may be waking up from sleep (free hosting can take up to a minute) — please wait a moment and try again. If you are running this locally, start the backend with npm start in the server folder.";
  }
  return msg || "Something went wrong. Please try again.";
}
const EMOJIS = [
  "😀",
  "😂",
  "😍",
  "😊",
  "👍",
  "🙏",
  "🎉",
  "❤️",
  "🔥",
  "👏",
  "😎",
  "🤔",
  "😴",
  "🥳",
  "💯",
  "✅",
  "👋",
  "🙂",
  "😢",
  "😡",
  "🍕",
  "☕",
  "🚀",
  "⭐",
];

const initials = (name = "?") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("") || "?";
const fmtTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const mediaSrc = (url) =>
  !url ? "" : url.startsWith("http") ? url : API + url;
// Render emojis as colorful Twemoji images (iPhone-style, identical on every device).
// Text is HTML-escaped first so message content can never inject markup.
const renderRichText = (text = "") => {
  const escaped = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const html = twemoji.parse(escaped, {
    base: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/",
    folder: "svg",
    ext: ".svg",
    className: "emoji-img",
  });
  return { __html: html };
};
const AVATAR_COLORS = [
  "linear-gradient(135deg,#7c3aed,#2563eb)",
  "linear-gradient(135deg,#059669,#0ea5e9)",
  "linear-gradient(135deg,#db2777,#f59e0b)",
  "linear-gradient(135deg,#ea580c,#dc2626)",
  "linear-gradient(135deg,#0891b2,#7c3aed)",
  "linear-gradient(135deg,#65a30d,#059669)",
];
const avatarColor = (key = "") => {
  let h = 0;
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};
const REACTION_EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🙏"];
const fmtDate = (ts) => {
  const d = new Date(ts);
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, new Date())) return "Today";
  if (same(d, new Date(Date.now() - 864e5))) return "Yesterday";
  return d.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Proper icons (instead of emoji/symbol glyphs that render inconsistently)
const IconDownload = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M4 21h16" />
  </svg>
);
const IconMoon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </svg>
);
const IconSun = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4-1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const IconPaperclip = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m21 12.4-8.5 8.3a5.2 5.2 0 0 1-7.4-7.2l9.7-9.5a3.4 3.4 0 0 1 4.8 4.8l-9.7 9.5a1.7 1.7 0 0 1-2.4-2.4l8.4-8.2" />
  </svg>
);
const IconSmile = () => (
  <svg
    viewBox="0 0 24 24"
    width="21"
    height="21"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14.5s1.2 2 3.5 2 3.5-2 3.5-2" />
    <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.8" />
  </svg>
);
const IconSend = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M3.4 20.4 21.8 12 3.4 3.6l2.6 6.9L14 12 6 13.5l-2.6 6.9Z" />
  </svg>
);
const IconEye = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const IconEyeOff = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9.9 4.9A9.6 9.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.9 3.7M6.6 6.6C3.8 8.7 2 12 2 12s3.5 7 10 7c1.5 0 2.9-.4 4.1-1" />
    <path d="m3 3 18 18" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </svg>
);
const IconLogout = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

export default function App() {
  // auth
  const [token, setToken] = useState(
    () => localStorage.getItem("chat_token") || "",
  );
  // Cache my profile too, so a refresh opens straight into chats with no flash.
  const [me, setMe] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("chat_me") || "null");
    } catch {
      return null;
    }
  });
  // false while the saved login is still being verified — splash shows, login never flashes.
  const [authChecked, setAuthChecked] = useState(
    () => !localStorage.getItem("chat_token"),
  );
  const [mode, setMode] = useState("login"); // login | register
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [authConfirm, setAuthConfirm] = useState("");
  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem("chat_theme") ||
      (window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"),
  );

  // chat
  const [users, setUsers] = useState([]);
  const [online, setOnline] = useState([]);
  const [activeUserId, setActiveUserId] = useState(""); // never auto-open a chat on load
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState({});
  const [lastPreview, setLastPreview] = useState({});
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false); // mobile view toggle
  const [searchResults, setSearchResults] = useState([]); // people found by search (not necessarily added)
  const [menuMsgId, setMenuMsgId] = useState(null); // open action menu for this message
  const [reactMsgId, setReactMsgId] = useState(null); // open reaction picker for this message
  const [upload, setUpload] = useState(null); // {pct, text}

  // ui
  const [toastMsg, setToastMsg] = useState("");
  const [lightbox, setLightbox] = useState(null); // {url, type}
  const [installModal, setInstallModal] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState(null);

  const socketRef = useRef(null);
  const activeRef = useRef(activeUserId);
  const meRef = useRef(null);
  const usersRef = useRef([]);
  const typingTimer = useRef(null);
  const toastTimer = useRef(null);
  const messagesBoxRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const historyPushedRef = useRef(false);

  useEffect(() => {
    activeRef.current = activeUserId;
  }, [activeUserId]);
  useEffect(() => {
    meRef.current = me;
  }, [me]);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);
  useEffect(() => {
    localStorage.setItem("chat_theme", theme);
  }, [theme]);
  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  // Android/browser Back while a chat is open -> back to chat list (not out of the app)
  useEffect(() => {
    const onPop = () => {
      if (chatOpen) {
        setChatOpen(false);
        historyPushedRef.current = false;
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [chatOpen]);

  const toast = useCallback((msg, ms = 2800) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), ms);
  }, []);

  const apiFetch = useCallback(
    async (path, options = {}) => {
      const res = await fetch(API + path, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...(options.headers || {}),
        },
      });
      return res;
    },
    [token],
  );

  // Wake a sleeping free backend as soon as the (possibly cached PWA) login
  // page opens, so the first real login attempt does not hit a cold start.
  useEffect(() => {
    if (token) return undefined;
    let cancelled = false;
    (async () => {
      for (let i = 0; i < 18 && !cancelled; i++) {
        try {
          const res = await fetch(API + "/api/health");
          if (res.ok) break;
        } catch {
          /* server still waking/offline: keep trying quietly */
        }
        await waitMs(4000);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // ---------- PWA install prompt ----------
  useEffect(() => {
    if (window.__deferredInstallPrompt)
      setDeferredInstall(window.__deferredInstallPrompt);
    const handler = (e) => {
      e.preventDefault();
      window.__deferredInstallPrompt = e;
      setDeferredInstall(e);
    };
    const installed = () => {
      window.__deferredInstallPrompt = null;
      setDeferredInstall(null);
      setInstallModal(false);
      toast("✅ ChatApp installed — check your home screen");
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  const installNow = async () => {
    const promptEvent = deferredInstall || window.__deferredInstallPrompt;
    if (!promptEvent) {
      setInstallModal(true);
      return;
    }
    try {
      promptEvent.prompt(); // Android Chrome: shows the native Install dialog directly
      await promptEvent.userChoice;
    } catch {
      /* prompt already shown/used */
    }
    window.__deferredInstallPrompt = null;
    setDeferredInstall(null);
    setInstallModal(false);
  };
  // Install buttons: go straight to Chrome's install prompt when Android has
  // offered it; only fall back to the instructions menu when no prompt exists
  // (e.g. iPhone Safari, or the app is already installed).
  const openInstall = () => {
    if (deferredInstall || window.__deferredInstallPrompt) installNow();
    else setInstallModal(true);
  };

  // ---------- Auth ----------
  const doLogin = async (email, password) => {
    setAuthBusy(true);
    setAuthError("");
    try {
      const { res, data } = await fetchJsonWithRetry(
        "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        },
        7,
      );
      if (!res.ok) throw new Error(data.error || "Login failed");
      localStorage.setItem("chat_token", data.token);
      localStorage.setItem("chat_me", JSON.stringify(data.user));
      setToken(data.token);
      setMe(data.user);
      toast("Welcome back! 👋");
    } catch (e) {
      setAuthError(friendlyAuthError(e));
    } finally {
      setAuthBusy(false);
    }
  };

  const onAuthSubmit = async (e) => {
    e.preventDefault();
    if (mode === "login") {
      doLogin(authEmail.trim(), authPassword);
      return;
    }
    if (authPassword !== authConfirm) {
      setAuthError(
        "Passwords do not match. Type the same password in both boxes.",
      );
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    try {
      const { res, data } = await fetchJsonWithRetry(
        "/api/auth/register",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: authName.trim(),
            email: authEmail.trim(),
            password: authPassword,
          }),
        },
        4,
      );
      if (!res.ok) throw new Error(data.error || "Registration failed");
      localStorage.setItem("chat_token", data.token);
      localStorage.setItem("chat_me", JSON.stringify(data.user));
      setToken(data.token);
      setMe(data.user);
      toast("Account created! 🎉");
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("chat_token");
    localStorage.removeItem("chat_me");
    localStorage.removeItem("chat_active");
    if (socketRef.current) socketRef.current.disconnect();
    window.location.reload();
  };

  // ---------- Load app data + socket when logged in ----------
  useEffect(() => {
    if (!token) {
      setAuthChecked(true);
      return;
    }
    let cancelled = false;
    (async () => {
      // Verify the saved login, retrying while the server wakes up / network
      // hiccups — a refresh must NEVER flash the login page. Only a real 401
      // (invalid token) sends the user back to login.
      let myUser = null;
      while (!cancelled && !myUser) {
        try {
          const meRes = await apiFetch("/api/me");
          if (meRes.status === 401) {
            logout();
            return;
          }
          if (!meRes.ok) throw new Error("Server busy");
          myUser = await meRes.json();
        } catch {
          await new Promise((r) => setTimeout(r, 2000)); // keep splash, try again
        }
      }
      if (cancelled) return;
      localStorage.setItem("chat_me", JSON.stringify(myUser));
      setMe(myUser);
      setAuthChecked(true);
      try {
        const usersRes = await apiFetch("/api/users");
        const userList = usersRes.ok ? await usersRes.json() : []; // my added contacts only
        if (cancelled) return;
        setUsers(userList);
        // Load last-message preview for every contact (shows after refresh/restart too)
        if (userList.length) {
          const previews = {};
          await Promise.all(
            userList.map(async (u) => {
              try {
                const rr = await apiFetch(`/api/chats/${u.id}/messages`);
                const ms = rr.ok ? await rr.json() : [];
                const last = ms[ms.length - 1];
                if (last)
                  previews[u.id] =
                    last.type === "image"
                      ? "📸 Photo"
                      : last.type === "video"
                        ? "🎥 Video"
                        : last.text;
              } catch {
                /* ignore */
              }
            }),
          );
          if (!cancelled && Object.keys(previews).length)
            setLastPreview((pp) => ({ ...previews, ...pp }));
        }
      } catch {
        /* offline */
      }
    })();

    // Re-sync contacts + previews + active chat. Used on (re)connect, when a
    // new contact is added, when an unknown sender messages, and when the app
    // comes back to the foreground — so nothing needs a manual refresh.
    const syncContacts = async () => {
      try {
        const ur = await apiFetch("/api/users");
        if (!ur.ok || cancelled) return;
        const list = await ur.json();
        if (cancelled) return;
        setUsers(list);
        const previews = {};
        await Promise.all(
          list.map(async (u) => {
            try {
              const rr = await apiFetch(`/api/chats/${u.id}/messages`);
              const ms = rr.ok ? await rr.json() : [];
              const last = ms[ms.length - 1];
              if (last)
                previews[u.id] =
                  last.type === "image"
                    ? "📸 Photo"
                    : last.type === "video"
                      ? "🎥 Video"
                      : last.text;
              if (u.id === activeRef.current && ms.length) {
                setMessages((prev) => {
                  const sig = (a) => a.map((m) => m.id).join(",");
                  return sig(prev) === sig(ms) ? prev : ms;
                });
              }
            } catch {
              /* ignore */
            }
          }),
        );
        if (!cancelled && Object.keys(previews).length)
          setLastPreview((pp) => ({ ...pp, ...previews }));
      } catch {
        /* offline — will sync again on reconnect/foreground */
      }
    };

    // Socket.io connection (auto-reconnects forever if the network/server drops)
    const socket = io(API || undefined, {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      socket.emit("join", token);
      syncContacts();
    });
    socket.on("contacts_updated", () => {
      syncContacts();
    });
    socket.on("online_users", (ids) => setOnline(ids));
    socket.on("receive_message", (msg) => {
      const my = meRef.current;
      if (!my) return;
      const otherId = msg.from === my.id ? msg.to : msg.from;
      setLastPreview((p) => ({
        ...p,
        [otherId]:
          msg.type === "image"
            ? "📸 Photo"
            : msg.type === "video"
              ? "🎥 Video"
              : msg.text,
      }));
      // Sender not in my loaded list yet (new contact) -> refresh list LIVE
      if (msg.from !== my.id && !usersRef.current.some((x) => x.id === otherId))
        syncContacts();
      if (msg.from === activeRef.current || msg.from === my.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
        );
      } else if (msg.from !== my.id) {
        setUnread((u) => ({ ...u, [msg.from]: (u[msg.from] || 0) + 1 }));
        const sender = usersRef.current.find((x) => x.id === msg.from);
        toast("💬 New message from " + (sender ? sender.name : "someone"));
      }
    });
    socket.on("typing", ({ from, typing }) => {
      if (from === activeRef.current) setIsTyping(typing);
    });
    socket.on("message_deleted", ({ id }) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
    });
    socket.on("message_reaction", (updated) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === updated.id
            ? { ...m, reactions: updated.reactions || [] }
            : m,
        ),
      );
    });
    // Phone/PWA: when app returns to foreground or network comes back, reconnect + catch up
    const onForeground = () => {
      if (document.visibilityState === "hidden") return;
      if (!socket.connected) socket.connect();
      else syncContacts();
    };
    document.addEventListener("visibilitychange", onForeground);
    window.addEventListener("focus", onForeground);
    window.addEventListener("online", onForeground);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onForeground);
      window.removeEventListener("focus", onForeground);
      window.removeEventListener("online", onForeground);
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // auto-scroll to newest message
  useEffect(() => {
    const box = messagesBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages, activeUserId]);

  // Search people (by name/email). Results show even if not added yet —
  // you tap "+ Add" first, then they appear in the chat list.
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await apiFetch(
          "/api/users/search?q=" + encodeURIComponent(q),
        );
        const data = res.ok ? await res.json() : [];
        if (!cancelled) setSearchResults(data);
      } catch {
        if (!cancelled) setSearchResults([]);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, token]);

  const addContact = async (person) => {
    try {
      const res = await apiFetch(`/api/users/${person.id}/add`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add");
      setUsers((prev) =>
        prev.some((u) => u.id === person.id)
          ? prev
          : [...prev, data.user].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSearchResults((prev) =>
        prev.map((u) => (u.id === person.id ? { ...u, isContact: true } : u)),
      );
      toast(`✅ ${person.name} added — now you can message them`);
    } catch (e) {
      toast("❌ " + e.message);
    }
  };

  // ---------- Chat actions ----------
  const goBackToList = () => {
    setChatOpen(false);
    if (historyPushedRef.current) {
      historyPushedRef.current = false;
      try {
        window.history.back();
      } catch {
        /* ignore */
      }
    }
  };

  const openChat = async (userId, userListOverride) => {
    setActiveUserId(userId);
    localStorage.setItem("chat_active", userId);
    setUnread((u) => ({ ...u, [userId]: 0 }));
    setIsTyping(false);
    if (window.innerWidth <= 760) {
      setChatOpen(true);
      if (!historyPushedRef.current) {
        try {
          window.history.pushState({ chatOpen: true }, "");
          historyPushedRef.current = true;
        } catch {
          /* ignore */
        }
      }
    }
    try {
      const res = await apiFetch(`/api/chats/${userId}/messages`);
      const msgs = res.ok ? await res.json() : [];
      setMessages(msgs);
      if (msgs.length) {
        const last = msgs[msgs.length - 1];
        setLastPreview((p) => ({
          ...p,
          [userId]:
            last.type === "image"
              ? "📸 Photo"
              : last.type === "video"
                ? "🎥 Video"
                : last.text,
        }));
      }
    } catch {
      setMessages([]);
    }
    setTimeout(
      () => inputRef.current && inputRef.current.focus({ preventScroll: true }),
      60,
    );
  };

  const activeUser = users.find((u) => u.id === activeUserId) || null;
  const onlineSet = new Set(online);

  const onDraftChange = (value) => {
    setDraft(value);
    const socket = socketRef.current;
    if (!socket || !activeUserId) return;
    socket.emit("typing", { to: activeUserId, typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(
      () => socket.emit("typing", { to: activeUserId, typing: false }),
      1600,
    );
  };

  const sendText = (e) => {
    e.preventDefault();
    const text = draft.trim();
    const socket = socketRef.current;
    if (!text || !activeUserId || !socket) return;
    setDraft("");
    socket.emit("typing", { to: activeUserId, typing: false });
    socket.emit(
      "send_message",
      { to: activeUserId, type: "text", text },
      (msg) => {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
        );
      },
    );
  };

  const deleteMessage = async (msg) => {
    setMenuMsgId(null);
    setReactMsgId(null);
    setMessages((prev) => prev.filter((m) => m.id !== msg.id)); // optimistic
    try {
      const res = await apiFetch(`/api/messages/${msg.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete");
      toast("🗑 Message deleted");
    } catch (e) {
      toast("❌ " + e.message);
      openChat(activeUserId); // reload to restore
    }
  };

  const reactToMessage = async (msg, emoji) => {
    setReactMsgId(null);
    setMenuMsgId(null);
    try {
      const res = await apiFetch(`/api/messages/${msg.id}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      const upd = await res.json();
      if (!res.ok) throw new Error(upd.error || "Could not react");
      setMessages((prev) =>
        prev.map((m) => (m.id === upd.id ? { ...m, ...upd } : m)),
      );
    } catch (e) {
      toast("❌ " + e.message);
    }
  };

  const onFileChosen = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || !activeUserId || !socketRef.current) return;
    let sent = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        toast("Please select photos or videos only");
        continue;
      }
      if (file.size > 100 * 1024 * 1024) {
        toast("A file is too large (max 100 MB)");
        continue;
      }
      setUpload({
        pct: 0,
        text:
          files.length > 1
            ? `Uploading ${i + 1} of ${files.length}…`
            : "Uploading…",
      });
      try {
        const form = new FormData();
        form.append("file", file);
        const data = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", API + "/api/upload");
          xhr.setRequestHeader("Authorization", "Bearer " + token);
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable)
              setUpload({
                pct: Math.round((ev.loaded / ev.total) * 100),
                text:
                  files.length > 1
                    ? `Uploading ${i + 1} of ${files.length}…`
                    : "Uploading…",
              });
          };
          xhr.onload = () => {
            try {
              const d = JSON.parse(xhr.responseText);
              xhr.status >= 200 && xhr.status < 300
                ? resolve(d)
                : reject(new Error(d.error || "Upload failed"));
            } catch {
              reject(new Error("Upload failed"));
            }
          };
          xhr.onerror = () =>
            reject(new Error("Upload failed. Check your connection."));
          xhr.send(form);
        });
        socketRef.current.emit("send_message", {
          to: activeUserId,
          type: data.type,
          url: data.url,
          text: "",
        });
        sent++;
      } catch (err) {
        toast("❌ " + err.message);
      }
    }
    setUpload({ pct: 100, text: "Uploaded!" });
    setTimeout(() => setUpload(null), 1200);
    if (sent)
      toast(
        files.length > 1
          ? `✅ Sent ${sent} file${sent > 1 ? "s" : ""}`
          : "✅ Sent!",
      );
  };

  // ---------- Render ----------
  if (!authChecked && !me) {
    return (
      <section className={"auth-wrap" + (theme === "dark" ? " dark" : "")}>
        <div className="splash">
          <div className="logo-badge">💬</div>
          <div className="loader" aria-label="Loading"></div>
          <p className="muted">Loading your chats…</p>
        </div>
      </section>
    );
  }
  if (!token || !me) {
    return (
      <section className={"auth-wrap" + (theme === "dark" ? " dark" : "")}>
        <div className="auth-card">
          <button
            type="button"
            className="icon-btn theme-corner"
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <IconSun /> : <IconMoon />}
          </button>
          <div className="logo-badge">💬</div>
          <h1>{mode === "login" ? "Welcome back" : "Create account"}</h1>
          <p className="muted auth-sub">
            {mode === "login"
              ? "Login with your email and password to continue."
              : "Register free — it only takes a few seconds."}
          </p>
          <div className="tabs">
            <button
              type="button"
              className={"tab" + (mode === "login" ? " active" : "")}
              onClick={() => {
                setMode("login");
                setAuthError("");
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={"tab" + (mode === "register" ? " active" : "")}
              onClick={() => {
                setMode("register");
                setAuthError("");
              }}
            >
              Register
            </button>
          </div>
          <form onSubmit={onAuthSubmit} autoComplete="on">
            {mode === "register" && (
              <div className="field">
                <label>Your name</label>
                <input
                  type="text"
                  placeholder="e.g. Sita Sharma"
                  autoComplete="name"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="field">
              <label>Email / your ID</label>
              <input
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Password</label>
              <div className="pw-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pw-toggle"
                  title={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <IconEyeOff /> : <IconEye />}
                </button>
              </div>
              {mode === "register" && (
                <small className="muted pw-hint">
                  At least 6 characters. Use this same password every time you
                  login.
                </small>
              )}
            </div>
            {mode === "register" && (
              <div className="field">
                <label>Confirm password</label>
                <div className="pw-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Type the same password again"
                    autoComplete="new-password"
                    value={authConfirm}
                    onChange={(e) => setAuthConfirm(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    title={showConfirm ? "Hide password" : "Show password"}
                    onClick={() => setShowConfirm((v) => !v)}
                  >
                    {showConfirm ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>
            )}
            {authError && <p className="error">{authError}</p>}
            {mode === "login" && authError.includes("No account") && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setMode("register");
                  setAuthError("");
                }}
              >
                New here? Create an account instead →
              </button>
            )}
            <button className="primary-btn" type="submit" disabled={authBusy}>
              {authBusy
                ? "Please wait…"
                : mode === "login"
                  ? "Login"
                  : "Create Account"}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const searching = search.trim().length > 0;

  return (
    <>
      <section
        className={
          "app" +
          (chatOpen ? " chat-open" : "") +
          (theme === "dark" ? " dark" : "")
        }
      >
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="side-top">
            <div className="me-row">
              <div
                className="avatar"
                style={{ background: avatarColor(me.id) }}
              >
                {me.avatarText || initials(me.name)}
              </div>
              <div className="me-info">
                <strong>{me.name}</strong>
                <small className="muted">{me.email}</small>
              </div>
              <button
                className="icon-btn"
                title="Download / Install app"
                type="button"
                onClick={openInstall}
              >
                <IconDownload />
              </button>
              <button
                className="icon-btn"
                title={theme === "dark" ? "Light mode" : "Dark mode"}
                type="button"
                onClick={toggleTheme}
              >
                {theme === "dark" ? <IconSun /> : <IconMoon />}
              </button>
              <button
                className="icon-btn"
                title="Logout"
                type="button"
                onClick={logout}
              >
                <IconLogout />
              </button>
            </div>
            <input
              className="search"
              type="search"
              placeholder="🔍 Search name or email to add…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="user-list">
            {searching ? (
              <>
                <div className="list-label">
                  Search results — tap + Add to chat
                </div>
                {searchResults.length === 0 && (
                  <p className="muted empty-note">
                    No one found for “{search.trim()}”.
                    <br />
                    Try their full name or email.
                  </p>
                )}
                {searchResults.map((u) => (
                  <div key={u.id} className="user-item">
                    <div
                      className="avatar"
                      style={{ background: avatarColor(u.id) }}
                    >
                      {u.avatarText || initials(u.name)}
                    </div>
                    <span
                      className={"dot" + (onlineSet.has(u.id) ? " online" : "")}
                    ></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="name">{u.name}</div>
                      <div className="preview">{u.email}</div>
                    </div>
                    {u.isContact ? (
                      <button
                        type="button"
                        className="added-btn"
                        onClick={() => {
                          if (!users.some((c) => c.id === u.id))
                            setUsers((prev) => [...prev, u]);
                          openChat(u.id);
                        }}
                      >
                        Message
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="add-btn"
                        onClick={() => addContact(u)}
                      >
                        + Add
                      </button>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className="list-label">My Chats</div>
                {users.length === 0 && (
                  <p className="muted empty-note">
                    No contacts yet.
                    <br />
                    🔍 Search a person's name or email above,
                    <br />
                    then tap <b>+ Add</b> — they will appear here
                    <br />
                    and you can message them.
                  </p>
                )}
                {users.map((u) => (
                  <div
                    key={u.id}
                    className={
                      "user-item" + (u.id === activeUserId ? " active" : "")
                    }
                    onClick={() => openChat(u.id)}
                  >
                    <div
                      className="avatar"
                      style={{ background: avatarColor(u.id) }}
                    >
                      {u.avatarText || initials(u.name)}
                    </div>
                    <span
                      className={"dot" + (onlineSet.has(u.id) ? " online" : "")}
                    ></span>
                    <div style={{ minWidth: 0 }}>
                      <div className="name">{u.name}</div>
                      <div
                        className="preview"
                        dangerouslySetInnerHTML={renderRichText(
                          lastPreview[u.id] ||
                            (onlineSet.has(u.id)
                              ? "🟢 online"
                              : "click to chat"),
                        )}
                      />
                    </div>
                    {!!unread[u.id] && (
                      <span className="unread">{unread[u.id]}</span>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="side-bottom">
            <button className="install-btn" type="button" onClick={openInstall}>
              📱 Install App on Mobile
            </button>
            <small className="muted center">
              Photos &amp; videos go to Cloudinary when configured.
            </small>
          </div>
        </aside>

        {/* Chat pane */}
        <main className="chat-pane">
          {!activeUser && (
            <div className="empty-state">
              <div className="empty-icon">💬</div>
              <h2>Welcome to ChatApp</h2>
              <div className="empty-steps">
                <p>
                  <b>1.</b> Search a person by name or email (top left)
                </p>
                <p>
                  <b>2.</b> Tap <b>+ Add</b> to add them to your chats
                </p>
                <p>
                  <b>3.</b> Tap their name and start messaging!
                </p>
              </div>
              <div className="empty-tips">
                <span
                  dangerouslySetInnerHTML={renderRichText(
                    "📎 Send multiple photos & videos",
                  )}
                />
                <span
                  dangerouslySetInnerHTML={renderRichText(
                    "😊 React to messages",
                  )}
                />
                <span
                  dangerouslySetInnerHTML={renderRichText(
                    "🗑 Delete your messages",
                  )}
                />
              </div>
            </div>
          )}
          {activeUser && (
            <div className="chat-box">
              <header className="chat-header">
                <button
                  className="icon-btn back-btn"
                  type="button"
                  onClick={goBackToList}
                >
                  ←
                </button>
                <div
                  className="avatar sm"
                  style={{ background: avatarColor(activeUser.id) }}
                >
                  {activeUser.avatarText || initials(activeUser.name)}
                </div>
                <div className="me-info">
                  <strong>{activeUser.name}</strong>
                  <small className="muted">
                    {isTyping
                      ? "typing…"
                      : onlineSet.has(activeUser.id)
                        ? "🟢 online"
                        : "offline"}
                  </small>
                </div>
                <button
                  className="icon-btn"
                  title="Download / Install app"
                  type="button"
                  onClick={openInstall}
                >
                  <IconDownload />
                </button>
              </header>

              <div id="messages" className="messages" ref={messagesBoxRef}>
                {messages.map((msg, idx) => {
                  const mine = msg.from === me.id;
                  const showDate =
                    idx === 0 ||
                    new Date(msg.createdAt).toDateString() !==
                      new Date(messages[idx - 1].createdAt).toDateString();
                  const reactionGroups = {};
                  (msg.reactions || []).forEach((r) => {
                    if (!reactionGroups[r.emoji])
                      reactionGroups[r.emoji] = { count: 0, mine: false };
                    reactionGroups[r.emoji].count += 1;
                    if (r.user === me.id) reactionGroups[r.emoji].mine = true;
                  });
                  const menuOpen = menuMsgId === msg.id;
                  const pickerOpen = reactMsgId === msg.id;
                  return (
                    <Fragment key={msg.id}>
                      {showDate && (
                        <div className="date-sep">{fmtDate(msg.createdAt)}</div>
                      )}
                      <div className={"msg-row" + (mine ? " mine" : "")}>
                        <div className="bubble-wrap">
                          <button
                            type="button"
                            className="msg-menu-btn"
                            title="React or delete"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuMsgId(menuOpen ? null : msg.id);
                              setReactMsgId(null);
                            }}
                          >
                            ⌄
                          </button>
                          <div className="bubble">
                            {msg.type === "image" && msg.url && (
                              <img
                                src={mediaSrc(msg.url)}
                                alt="photo"
                                loading="lazy"
                                onClick={() =>
                                  setLightbox({
                                    url: mediaSrc(msg.url),
                                    type: "image",
                                  })
                                }
                              />
                            )}
                            {msg.type === "video" && msg.url && (
                              <video
                                src={mediaSrc(msg.url)}
                                controls
                                preload="metadata"
                                onClick={() =>
                                  setLightbox({
                                    url: mediaSrc(msg.url),
                                    type: "video",
                                  })
                                }
                              />
                            )}
                            {msg.text && (
                              <div
                                className="caption"
                                dangerouslySetInnerHTML={renderRichText(
                                  msg.text,
                                )}
                              />
                            )}
                            <span className="time">
                              {fmtTime(msg.createdAt)} {mine ? "✓✓" : ""}
                            </span>
                          </div>
                          {Object.keys(reactionGroups).length > 0 && (
                            <div className="reactions">
                              {Object.entries(reactionGroups).map(
                                ([emoji, g]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    className={
                                      "reaction-chip" + (g.mine ? " mine" : "")
                                    }
                                    onClick={() => reactToMessage(msg, emoji)}
                                  >
                                    <span
                                      dangerouslySetInnerHTML={renderRichText(
                                        emoji,
                                      )}
                                    />{" "}
                                    {g.count}
                                  </button>
                                ),
                              )}
                            </div>
                          )}
                          {menuOpen && (
                            <div className="msg-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuMsgId(null);
                                  setReactMsgId(msg.id);
                                }}
                              >
                                😊 React
                              </button>
                              {mine && (
                                <button
                                  type="button"
                                  className="danger"
                                  onClick={() => deleteMessage(msg)}
                                >
                                  🗑 Delete
                                </button>
                              )}
                            </div>
                          )}
                          {pickerOpen && (
                            <div className="react-picker">
                              {REACTION_EMOJIS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => reactToMessage(msg, em)}
                                >
                                  <span
                                    dangerouslySetInnerHTML={renderRichText(em)}
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </Fragment>
                  );
                })}
              </div>
              <div className={"typing-bar" + (isTyping ? "" : " hidden")}>
                typing
                <span className="dots">
                  <i>.</i>
                  <i>.</i>
                  <i>.</i>
                </span>
              </div>

              {upload && (
                <div className="upload-progress">
                  <div className="progress-track">
                    <div
                      className="progress-bar"
                      style={{ width: upload.pct + "%" }}
                    ></div>
                  </div>
                  <small>{upload.text}</small>
                </div>
              )}

              <form
                className="composer"
                onSubmit={sendText}
                style={{ position: "relative" }}
              >
                <label className="attach-btn" title="Send photo or video">
                  <IconPaperclip />
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    hidden
                    ref={fileRef}
                    onChange={onFileChosen}
                  />
                </label>
                <input
                  type="text"
                  placeholder="Type a message…"
                  autoComplete="off"
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => onDraftChange(e.target.value)}
                />
                <button
                  className="icon-btn"
                  type="button"
                  title="Emoji"
                  onClick={() => setEmojiOpen((o) => !o)}
                >
                  <IconSmile />
                </button>
                <button className="send-btn" type="submit" title="Send">
                  <IconSend />
                </button>
                {emojiOpen && (
                  <div className="emoji-picker">
                    {EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setDraft((d) => d + em);
                          inputRef.current && inputRef.current.focus();
                        }}
                      >
                        <span dangerouslySetInnerHTML={renderRichText(em)} />
                      </button>
                    ))}
                  </div>
                )}
              </form>
            </div>
          )}
        </main>
      </section>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="lightbox"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
        >
          <button
            className="lightbox-close"
            type="button"
            onClick={() => setLightbox(null)}
          >
            ✕
          </button>
          <div>
            {lightbox.type === "video" ? (
              <video src={lightbox.url} controls autoPlay></video>
            ) : (
              <img src={lightbox.url} alt="photo" />
            )}
          </div>
        </div>
      )}

      {/* Install modal */}
      {installModal && (
        <div
          className="modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInstallModal(false);
          }}
        >
          <div className="modal-card">
            <button
              className="icon-btn modal-x"
              type="button"
              onClick={() => setInstallModal(false)}
            >
              ✕
            </button>
            <h3>📱 Install ChatApp on your mobile</h3>
            <h4>Android (Chrome)</h4>
            <ol>
              <li>Open this app in Chrome</li>
              <li>
                Tap <b>⋮ Menu → Install app / Add to Home screen</b>
              </li>
              <li>
                Tap <b>Install</b> — it will appear like a normal app
              </li>
            </ol>
            <h4>iPhone (Safari)</h4>
            <ol>
              <li>Open this app in Safari</li>
              <li>
                Tap <b>Share ⬆️ → Add to Home Screen</b>
              </li>
              <li>
                Tap <b>Add</b> — done!
              </li>
            </ol>
            <p className="muted">
              This is a PWA app, so it can be installed from the browser — no
              Play Store needed. (An Android APK build via Capacitor is also
              included — see README.)
            </p>
            {deferredInstall && (
              <button
                className="primary-btn"
                type="button"
                onClick={installNow}
              >
                ⬇️ Install Now
              </button>
            )}
          </div>
        </div>
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}
