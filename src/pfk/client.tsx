import React, { useState } from "react";
import { useDesk, api } from "./transport";
export function Login() {
  const { login, notice, readOnly } = useDesk();
  const [sent, set] = useState(false),
    [email, emailSet] = useState(""),
    [code, codeSet] = useState(""),
    [busy, wait] = useState(false);
  if (readOnly)
    return <p>Verification is unavailable in this read-only preview.</p>;
  return (
    <section className="panel stack">
      <h2>Verify your email</h2>
      <p>Use a test inbox for this fictional staging edition.</p>
      <label>
        Email address
        <input
          type="email"
          disabled={sent}
          value={email}
          onChange={(e) => emailSet(e.target.value)}
        />
      </label>
      {sent && (
        <label>
          Email code
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => codeSet(e.target.value)}
          />
        </label>
      )}
      <button
        className="gold"
        type="button"
        disabled={busy}
        onClick={async () => {
          wait(true);
          try {
            if (sent) await login((await api("verify", { email, code })).token);
            else {
              await api("code", { email });
              set(true);
            }
          } catch (e) {
            notice(e.message);
          } finally {
            wait(false);
          }
        }}
      >
        {sent ? "Verify code" : "Send code"}
      </button>
      {sent && (
        <button type="button" onClick={() => set(false)}>
          Change email or resend
        </button>
      )}
    </section>
  );
}
export function Command({
  label,
  run,
  disabled = false,
  primary = false,
}: {
  label: string;
  run: () => Promise<unknown>;
  disabled?: boolean;
  primary?: boolean;
}) {
  const { notice } = useDesk(),
    [busy, set] = useState(false);
  return (
    <button
      type="button"
      className={primary ? "gold" : ""}
      disabled={busy || disabled}
      onClick={async () => {
        set(true);
        try {
          await run();
        } catch (e) {
          notice(e.message);
        } finally {
          set(false);
        }
      }}
    >
      {busy ? "Working…" : label}
    </button>
  );
}
