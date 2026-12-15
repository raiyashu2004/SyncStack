"use client";
import { clientRequest } from "@/lib/client-request";

import {
  Search,
  BriefcaseBusiness,
  FolderOpen,
  Sparkles,
  UserRoundPlus,
  UserRound,
} from "./Symbols";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ChevronDown, X } from "lucide-react";
import type { UserProfile } from "@/lib/types";

const navigation = [
  ["/", "Openings", BriefcaseBusiness],
  ["/projects", "Projects", FolderOpen],
  ["/recommendations", "Matches", Sparkles],
  ["/team-builder", "Team Builder", UserRoundPlus],
  ["/profile", "Profile", UserRound],
] as const;
const main = Object.fromEntries(navigation.map(([url, label]) => [url, label]));
const tools = {
  "/openings": "All openings & posting",
  "/projects?create=1": "Post project",
  "/evaluate": "Evaluate matches",
  "/sus": "Feedback",
  "/admin": "Admin",
};

export function Navbar() {
  const pathname = usePathname();
  const q = useSearchParams().get("q") ?? "";
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPanel("");
        document.getElementById("global-search")?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [demoUsers, setDemoUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (pathname === "/auth" || pathname.startsWith("/auth/")) return;
    let active = true;
    clientRequest("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        if (!active || d.error) return;
        setCurrentUser(d.currentUser || d.demoUsers?.[0] || null);
        setDemoUsers(d.demoUsers || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleSwitchUser(userId: string) {
    setAccountError("");
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_demo", userId }),
    });
    if (res.ok) {
      const data = await res.json();
      setCurrentUser(data.user);
      if (pathname === "/admin" && data.user.role !== "admin")
        window.location.assign("/");
      else window.location.reload();
    } else setAccountError("Could not switch accounts. Try again.");
  }

  const [accountError, setAccountError] = useState("");
  const [panel, setPanel] = useState("");
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!(e.target as HTMLElement).closest(".pop, .account-button, .hamb"))
        setPanel("");
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setPanel("");
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const maya = currentUser?.id === "demo-maya";
  const toggle = (key: string) => setPanel(panel === key ? "" : key);
  const links = (items: Record<string, string>) =>
    Object.entries(items)
      .filter(([url]) => url !== "/admin" || currentUser?.role === "admin")
      .map(([url, label]) => (
        <Link
          key={url}
          href={url}
          aria-current={
            pathname === url || pathname.startsWith(url + "/")
              ? "page"
              : undefined
          }
        >
          {label}
        </Link>
      ));
  if (pathname === "/auth" || pathname.startsWith("/auth/")) return null;
  return (
    <header
      className="mast"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) setPanel("");
      }}
    >
      <div>
        <Link href="/" className="brand">
          <span aria-hidden="true" />
          SyncStack
        </Link>
        <form
          onSubmit={(e) => {
            if (pathname === "/") e.preventDefault();
          }}
          key={pathname}
          role="search"
          action="/"
          className="global-search"
        >
          <Search size={18} />
          <input
            type="search"
            name="q"
            id="global-search"
            aria-label="Search openings, skills, or PIs"
            placeholder="Search openings, skills, or PIs..."
            defaultValue={q}
            onChange={(e) => {
              if (pathname !== "/") return;
              const url = new URL(location.href);
              if (e.target.value) url.searchParams.set("q", e.target.value);
              else url.searchParams.delete("q");
              window.history.replaceState(null, "", url);
              window.scrollTo(0, 0);
            }}
          />
          <kbd>⌘K</kbd>
        </form>
        <nav aria-label="Primary navigation">
          {navigation.map(([url, label, Icon]) => (
            <Link
              key={url}
              href={url}
              aria-current={
                pathname === url ||
                (url !== "/" && pathname.startsWith(url + "/")) ||
                (url === "/" && pathname.startsWith("/openings"))
                  ? "page"
                  : undefined
              }
            >
              <Icon size={20} />
              {url === "/recommendations" && maya && (
                <b className="match-count">4</b>
              )}
              {label}
            </Link>
          ))}
        </nav>
        <button
          id="account-trigger"
          className="account-button"
          aria-label={currentUser ? "Account menu" : "Sign in"}
          aria-expanded={panel === "account"}
          onClick={() =>
            currentUser ? toggle("account") : window.location.assign("/auth")
          }
        >
          <span>{currentUser ? "Account" : "Sign in"}</span>
          <ChevronDown size={15} />
        </button>
        <button
          className="hamb"
          aria-label="Navigation"
          aria-expanded={panel === "mobile"}
          onClick={() => toggle("mobile")}
        >
          {panel === "mobile" ? <X /> : <Menu />}
        </button>
        {panel === "mobile" && (
          <div className="pop">
            {links(main)}

            {links(tools)}
          </div>
        )}
        {panel === "account" && (
          <div className="pop">
            <strong>{currentUser?.full_name}</strong>
            {accountError && <p role="alert">{accountError}</p>}
            {links({ "/profile": "My profile", "/auth": "Account & sign in" })}
            {links(tools)}
            {!!demoUsers.length && (
              <label>
                Demo account
                <select
                  value={currentUser?.id || ""}
                  onChange={(e) => handleSwitchUser(e.target.value)}
                >
                  {!demoUsers.some((u) => u.id === currentUser?.id) && (
                    <option value={currentUser?.id}>
                      {currentUser?.full_name}
                    </option>
                  )}
                  {demoUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
