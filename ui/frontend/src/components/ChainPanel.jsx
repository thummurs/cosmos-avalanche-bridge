import React from "react";
import {
  formatAmount,
  shortAddress,
  formatNumber,
  formatAvaxGas,
  snowtraceAddressUrl,
  snowtraceTokenUrl,
} from "../format";

export default function ChainPanel({ title, color, chain }) {
  const borderColor =
    color === "purple" ? "border-purple-800" : "border-red-800";
  const bgColor = color === "purple" ? "bg-purple-950/20" : "bg-red-950/20";
  const accentColor = color === "purple" ? "text-purple-300" : "text-red-300";
  const isCosmos = chain.chainId === "mychain";

  return (
    <div className={`p-6 rounded-xl border ${borderColor} ${bgColor}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className={`text-lg font-bold ${accentColor}`}>{title}</h2>
        <div className="text-xs text-slate-400">
          Block <span className="font-mono">{formatNumber(chain.height)}</span>
        </div>
      </div>

      {/* Users */}
      <div className="mb-5">
        <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">
          Users
        </div>
        <div className="space-y-2">
          {isCosmos
            ? Object.values(chain.users).map((user) => (
                <UserRow
                  key={user.name}
                  name={user.name}
                  address={user.address}
                  amount={user.uatom}
                  denom="uatom"
                  isCosmos={true}
                />
              ))
            : Object.values(chain.users).map((user) => (
                <UserRow
                  key={user.name}
                  name={user.name}
                  address={user.address}
                  amount={user.ibcAtom}
                  denom="ibcATOM"
                  gas={user.avaxGas}
                  isCosmos={false}
                />
              ))}
        </div>
      </div>

      {/* Escrow (Cosmos only) */}
      {isCosmos && (
        <div className="mb-5">
          <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">
            Escrow
          </div>
          <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-900/50">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Bridge Escrow</div>
                <div className="text-xs font-mono text-slate-500">
                  {shortAddress(chain.escrow.address)}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-lg">
                  {formatAmount(chain.escrow.uatom)}
                </div>
                <div className="text-xs text-slate-500">uatom locked</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contracts */}
      <div>
        <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">
          Contracts
        </div>
        <div className="space-y-2">
          {isCosmos ? (
            <>
              <ContractRow
                label="Receiver"
                address={chain.receiver.address}
                metric="Delivered"
                value={chain.receiver.deliveredCount ?? "—"}
              />
              <ContractRow
                label="Avalanche LC"
                address={chain.avalancheLc.address}
                metric="Anchored"
                value={formatNumber(chain.avalancheLc.latestHeight)}
                status={chain.avalancheLc.frozen ? "frozen" : "active"}
              />
            </>
          ) : (
            <>
              <ContractRow
                label="IBC Token"
                address={chain.ibcToken.address}
                metric="Supply"
                value={`${formatAmount(chain.ibcToken.totalSupply)} ibcATOM`}
                linkUrl={snowtraceTokenUrl(chain.ibcToken.address)}
              />
              <ContractRow
                label="Bridge"
                address={chain.bridge.address}
                metric="Delivered / Outgoing"
                value={`${chain.bridge.deliveredCount ?? "—"} / ${chain.bridge.outgoingSeq ?? "—"}`}
                linkUrl={snowtraceAddressUrl(chain.bridge.address)}
              />
              <ContractRow
                label="Tendermint LC"
                address={chain.tendermintLc.address}
                metric="Anchored"
                value={formatNumber(chain.tendermintLc.latestHeight)}
                status={chain.tendermintLc.frozen ? "frozen" : "active"}
                linkUrl={snowtraceAddressUrl(chain.tendermintLc.address)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function UserRow({ name, address, amount, denom, gas, isCosmos }) {
  const capitalizedName = name.charAt(0).toUpperCase() + name.slice(1);
  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/50">
      <div>
        <div className="font-medium">{capitalizedName}</div>
        <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
          {isCosmos ? (
            <span>{shortAddress(address)}</span>
          ) : (
            <a
              href={snowtraceAddressUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-blue-300 underline underline-offset-2 decoration-slate-700"
            >
              {shortAddress(address)}
            </a>
          )}
          {!isCosmos && gas && (
            <span className="text-slate-600">· {formatAvaxGas(gas)} AVAX</span>
          )}
        </div>
      </div>
      <div className="text-right">
        <div className="font-mono text-lg">{formatAmount(amount)}</div>
        <div className="text-xs text-slate-500">{denom}</div>
      </div>
    </div>
  );
}

function ContractRow({ label, address, metric, value, status, linkUrl }) {
  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/50">
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-xs font-mono text-slate-500">
          {linkUrl ? (
            <a
              href={linkUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-blue-300 underline underline-offset-2 decoration-slate-700"
            >
              {shortAddress(address)}
            </a>
          ) : (
            shortAddress(address)
          )}
        </div>
      </div>
      <div className="text-right">
        <div className="font-mono text-sm">{value}</div>
        <div className="text-xs text-slate-500">
          {metric}
          {status && (
            <span
              className={`ml-2 ${status === "active" ? "text-green-400" : "text-red-400"}`}
            >
              {status === "active" ? "● Active" : "⚠ Frozen"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
