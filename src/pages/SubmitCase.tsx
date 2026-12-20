import React from "react";
import { useState } from "react";
import { Login, Command } from "../pfk/client";
import { api, useDesk } from "../pfk/transport";
import { markets, currencies, type Firm } from "../pfk/model";
const STEPS = ["Payout details", "Evidence", "Public preview"];
export function Consent({
  posting,
  social,
  change,
}: {
  posting: boolean;
  social: boolean;
  change: (a: boolean, b: boolean) => void;
}) {
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={posting}
          onChange={(e) => change(e.target.checked, social)}
        />{" "}
        I consent to public posting after review.
      </label>
      <label>
        <input
          type="checkbox"
          checked={social}
          onChange={(e) => change(posting, e.target.checked)}
        />{" "}
        I separately consent to social amplification of a published case.
      </label>
    </>
  );
}
export function Screenshot({ onFile }: { onFile: (f: File) => void }) {
  return (
    <label>
      Screenshot · PNG, JPEG or WebP up to 4 MB
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => onFile(e.target.files[0])}
      />
    </label>
  );
}
export default function SubmitCase({ firms }: { firms: Firm[] }) {
  const [step, setStep] = useState(0),
    [file, upload] = useState<File>(),
    [noReason, toggle] = useState(false);
  const [form, set] = useState({
    firm_id: "",
    market: "Forex/CFD",
    plan: "",
    amount: "",
    currency: "USD",
    date: "",
    claim: "",
    purchase: "",
    alias: "",
    posting: false,
    social: false,
  });
  const { user, notice } = useDesk();
  const field = (key: keyof typeof form) => ({
    value: String(form[key]),
    onChange: (e) => set({ ...form, [key]: e.target.value }),
  });
  const claim = noReason ? "Not provided" : form.claim;
  if (step === 3)
    return (
      <section className="narrow panel stack">
        <h1>Sent for review</h1>
        <p>
          Your report is private.{" "}
          {form.posting
            ? "A moderator will review it before publication."
            : "Only you can give permission to publish it later."}
        </p>
        <a className="btn gold" href="/me">
          My cases
        </a>
      </section>
    );
  return (
    <form
      className="narrow stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 1 && (!file || file.size > 4000000))
          return notice("Choose a screenshot up to 4 MB");
        if (step < 2) setStep(step + 1);
      }}
    >
      <small>Demo · Step {step + 1} of 3</small>
      <h1>Report a denial</h1>
      <p>
        Submitting sends your case for review. It does not publish it. Use
        fictional details and test images only.
      </p>
      <section className="panel stack">
        <h2>{STEPS[step]}</h2>
        {step === 0 && (
          <>
            <label>
              Firm
              <select required {...field("firm_id")}>
                <option value="">Select a firm</option>
                {firms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Market
              <select {...field("market")}>
                {markets.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Plan / account size
              <input
                required
                maxLength={64}
                placeholder="100K · Two-step"
                {...field("plan")}
              />
            </label>
            <div className="pair">
              <label>
                Requested payout
                <input
                  type="number"
                  inputMode="decimal"
                  step=".01"
                  required
                  min=".01"
                  max="10000000000"
                  {...field("amount")}
                />
              </label>
              <label>
                Currency
                <select {...field("currency")}>
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Denial date
              <input
                type="date"
                required
                max={new Date().toISOString().slice(0, 10)}
                {...field("date")}
              />
            </label>
          </>
        )}
        {step === 1 && (
          <>
            <label>
              Reason shown by the firm
              <textarea
                required={!noReason}
                disabled={noReason}
                maxLength={800}
                {...field("claim")}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={noReason}
                onChange={(e) => toggle(e.target.checked)}
              />{" "}
              Not provided
            </label>
            <Screenshot onFile={upload} />
            {file && <small>Screenshot selected</small>}
            <label>
              Purchase source or coupon · optional, private
              <input maxLength={180} {...field("purchase")} />
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <label>
              Public alias · optional
              <input
                placeholder="Anonymous"
                maxLength={32}
                {...field("alias")}
              />
            </label>
            <article className="panel stack">
              <h3>
                {firms.find((f) => f.id === form.firm_id)?.name} · {form.amount}{" "}
                {form.currency}
              </h3>
              <p>
                {form.plan} · {form.market} · {form.date}
              </p>
              <small>Trader claim · {form.alias || "Anonymous"}</small>
              <p>{claim}</p>
            </article>
            <p>
              Only an approved, manually redacted copy of your screenshot may be
              shared. Your purchase details stay private.
            </p>
            <Consent
              {...form}
              change={(posting, social) => set({ ...form, posting, social })}
            />
          </>
        )}
      </section>
      {step === 2 && !user && <Login />}
      <div className="row">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {step === 2 ? (
          <Command
            primary
            disabled={!user}
            label="Submit for review"
            run={async () => {
              await api("submit", { ...form, claim }, file);
              setStep(3);
            }}
          />
        ) : (
          <button className="gold ml-auto" type="submit">
            Continue →
          </button>
        )}
      </div>
    </form>
  );
}
