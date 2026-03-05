"use client";

import { useState } from "react";

type Viewer = { id: string; email: string };

type AuthScreenProps = {
  onAuthenticated: (viewer: Viewer) => void;
};

export const AuthScreen = ({ onAuthenticated }: AuthScreenProps) => {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        user?: Viewer;
      };
      if (!response.ok || !data.ok || !data.user) {
        throw new Error(data.error ?? "Authentication failed.");
      }
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="ui-card w-full max-w-md rounded-md p-6">
        <h1 className="text-2xl font-semibold text-foreground">OpenClaw Studio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "login" ? "Sign in to your account." : "Create your account."}
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className={`ui-btn-secondary h-9 flex-1 text-xs font-semibold ${mode === "login" ? "ring-1 ring-[color:var(--accent)]" : ""}`}
            onClick={() => setMode("login")}
          >
            Log In
          </button>
          <button
            type="button"
            className={`ui-btn-secondary h-9 flex-1 text-xs font-semibold ${mode === "signup" ? "ring-1 ring-[color:var(--accent)]" : ""}`}
            onClick={() => setMode("signup")}
          >
            Sign Up
          </button>
        </div>

        <label className="mt-4 block text-xs font-medium text-muted-foreground">
          Email
          <input
            className="ui-input mt-1 h-10 w-full rounded-md px-3 text-sm"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="mt-3 block text-xs font-medium text-muted-foreground">
          Password
          <input
            className="ui-input mt-1 h-10 w-full rounded-md px-3 text-sm"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error ? <p className="ui-text-danger mt-3 text-xs">{error}</p> : null}

        <button
          type="button"
          className="ui-btn-primary mt-4 h-10 w-full text-xs font-semibold tracking-[0.04em]"
          disabled={busy || !email.trim() || !password.trim()}
          onClick={() => void submit()}
        >
          {busy ? "Please wait..." : mode === "login" ? "Log In" : "Create Account"}
        </button>
      </div>
    </div>
  );
};
