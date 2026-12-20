import React from "react";
import { useEffect, useState } from "react";
import {
  House,
  Plus,
  UserRound,
  Newspaper,
  Landmark,
  Settings2,
} from "lucide-react";
import { Login } from "./pfk/client";
import { Desk, api } from "./pfk/transport";
import type { Page, Session } from "./pfk/model";
import Denials from "./pages/Denials";
import SubmitCase from "./pages/SubmitCase";
import Cases from "./pages/admin/Cases";
export function App({ page }: { page: Page }) {
  const { path } = page;
  const [user, set] = useState<Session>(null),
    [message, notice] = useState(""),
    [version, refresh] = useState(0);
  async function login(token: string) {
    const info = await api("session", {}, undefined, token);
    sessionStorage.setItem("pfk", token);
    set({ ...info, token });
  }
  useEffect(() => {
    if (page.readOnly) return;
    const token = sessionStorage.getItem("pfk");
    if (token) login(token).catch(() => sessionStorage.removeItem("pfk"));
  }, [page.readOnly]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notice(""), 5000);
      return () => clearTimeout(t);
    }
  }, [message]);
  const privatePage = path.startsWith("/admin") || path === "/me";
  return (
    <Desk.Provider
      value={{
        readOnly: page.readOnly,
        user,
        login,
        notice,
        reload: () => refresh((v) => v + 1),
      }}
    >
      <header>
        <div className="wrap bar">
          <a className="brand" href="/">
            <img src="/payout-rejected.svg" alt="" width="36" height="36" />
            <strong>Payout Rejected</strong>
          </a>
          <nav>
            <a href="/" className={path === "/" ? "active" : ""}>
              <House />
              Home
            </a>
            <a
              href="/denials"
              className={
                path === "/denials" || path.startsWith("/cases/")
                  ? "active"
                  : ""
              }
            >
              <Newspaper />
              Case feed
            </a>
            <a
              className={path.startsWith("/firms") ? "active" : ""}
              href="/firms"
            >
              <Landmark />
              Firms
            </a>
            <a href="/me" className={path === "/me" ? "active" : ""}>
              <UserRound />
              My cases
            </a>
            {user?.reviewer && (
              <a href="/admin/cases">
                <Settings2 />
                Review
              </a>
            )}
          </nav>
          <a href="/submit" className="gold btn">
            <Plus />
            Report a denial
          </a>
        </div>
      </header>
      <main className="wrap">
        {page.readOnly && (
          <p className="pt-4 text-sm">
            Read-only preview · Fictional reports. Sign-in and submissions are
            disabled.
          </p>
        )}
        {message && (
          <button role="alert" onClick={() => notice("")} className="toast">
            {message}
          </button>
        )}
        {path === "/submit" ? (
          <SubmitCase firms={page.firms} />
        ) : privatePage ? (
          <div className="narrow stack">
            <div className="row">
              <h1>
                {path === "/me"
                  ? "My cases"
                  : path === "/admin/cases"
                    ? "Review queue"
                    : "Social drafts"}
              </h1>
              {user && (
                <button
                  onClick={() => {
                    sessionStorage.clear();
                    location.assign("/");
                  }}
                >
                  Sign out
                </button>
              )}
            </div>
            {!user ? (
              <Login />
            ) : path !== "/me" && !user.reviewer ? (
              <p>Reviewer access required.</p>
            ) : (
              <Cases page={page} key={version} />
            )}
          </div>
        ) : (
          <Denials page={page} />
        )}
      </main>
      <footer className="wrap">
        Payout Rejected · Fictional staging edition. Reports reflect individual
        experiences. No firm-wide rates can be inferred.
      </footer>
    </Desk.Provider>
  );
}
