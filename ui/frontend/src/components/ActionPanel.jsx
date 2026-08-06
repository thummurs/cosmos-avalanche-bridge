import React, { useState } from "react";

export default function ActionPanel({
  title,
  description,
  color,
  amountLabel,
  amountUnit,
  extraFields,
  actionLabel,
  onSubmit,
  disabled,
}) {
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);
  const [txResult, setTxResult] = useState(null);

  const borderColor =
    color === "purple" ? "border-purple-800" : "border-red-800";
  const bgColor = color === "purple" ? "bg-purple-950/20" : "bg-red-950/20";
  const accentColor = color === "purple" ? "text-purple-300" : "text-red-300";
  const buttonColor =
    color === "purple"
      ? "bg-purple-700 hover:bg-purple-600 disabled:bg-purple-950 disabled:text-purple-800"
      : "bg-red-700 hover:bg-red-600 disabled:bg-red-950 disabled:text-red-800";

  const handleSubmit = async () => {
    if (!amount || amount === "0") {
      setStatus({ type: "error", message: "Enter a positive amount" });
      return;
    }
    setSubmitting(true);
    setStatus({ type: "pending", message: "Submitting transaction..." });
    setTxResult(null);
    try {
      const rawAmount = (BigInt(amount) * 1_000_000n).toString();
      const result = await onSubmit(rawAmount);
      setTxResult(result);
      setStatus({
        type: "success",
        message: "Transaction submitted successfully",
      });
      setAmount("");
    } catch (err) {
      setStatus({ type: "error", message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`p-6 rounded-xl border ${borderColor} ${bgColor}`}>
      <div className="mb-4">
        <h3 className={`text-lg font-bold ${accentColor}`}>{title}</h3>
        <p className="text-sm text-slate-400 mt-1">{description}</p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs uppercase tracking-wide text-slate-500 mb-1">
            {amountLabel}
          </label>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10"
              disabled={submitting || disabled}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 font-mono focus:outline-none focus:border-slate-500 disabled:opacity-50"
            />
            <span className="text-sm text-slate-500 w-20">{amountUnit}</span>
          </div>
        </div>

        {extraFields}

        <button
          onClick={handleSubmit}
          disabled={submitting || disabled}
          className={`w-full px-4 py-2 rounded font-medium transition-colors ${buttonColor} disabled:cursor-not-allowed`}
        >
          {submitting ? "Submitting..." : actionLabel}
        </button>

        {status && (
          <div
            className={`text-sm p-3 rounded ${
              status.type === "success"
                ? "bg-green-950/40 border border-green-800 text-green-300"
                : status.type === "error"
                  ? "bg-red-950/40 border border-red-800 text-red-300"
                  : "bg-slate-900 border border-slate-700 text-slate-300"
            }`}
          >
            <div>{status.message}</div>
            {txResult?.txHash && (
              <div className="mt-2 font-mono text-xs break-all">
                <span className="text-slate-500">Tx: </span>
                {txResult.snowtraceUrl ? (
                  <a
                    href={txResult.snowtraceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-blue-300"
                  >
                    {txResult.txHash}
                  </a>
                ) : (
                  txResult.txHash
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
