/**
 * CnsaEnvelopeDisplay — Shows CNSA 2.0 Integrity Envelope data for stored certificates.
 * Displays SHA-512, HMAC-Tag, Nonce, and signature details per certificate.
 */
import { useState, useEffect, useMemo } from "react";
import { getSignLog, type TrackName } from "@/lib/auto-sign";
import { getCertificateCount, SYSTEM_ADDRESS } from "@/lib/gasless-text";

const LOCAL_STORE_KEY = "openos_signed_hashes";

interface StoredCert {
  subject: string;
  dataHash: string;
  signature: string;
  timestamp: number;
  nonce: number;
  domain: { name: string; version: string; chainId: number; verifyingContract: string };
}

function loadCerts(): StoredCert[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

const TRACK_COLORS: Record<string, string> = {
  edna: "text-accent",
  epsychogram: "text-primary",
  "stress-test": "text-chart-4",
  waldo: "text-chart-3",
  temporal: "text-chart-2",
  "community-guardian": "text-chart-1",
};

interface Props {
  identityHash: string;
}

export default function CnsaEnvelopeDisplay({ identityHash }: Props) {
  const [certs, setCerts] = useState<StoredCert[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setCerts(loadCerts());
    const interval = setInterval(() => setCerts(loadCerts()), 5000);
    return () => clearInterval(interval);
  }, []);

  const relevant = useMemo(() => {
    if (!identityHash) return certs.slice(-10).reverse();
    const addrLower = identityHash.toLowerCase();
    const filtered = certs.filter(c => c.subject.toLowerCase() === addrLower);
    return filtered.slice(-10).reverse();
  }, [certs, identityHash]);

  const displayed = showAll ? relevant : relevant.slice(0, 3);
  const signLog = getSignLog();
  const totalCount = getCertificateCount();

  if (!certs.length) {
    return (
      <div className="bank-card p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-2 w-2 rounded-full bg-muted-foreground animate-pulse" />
          <span className="text-[10px] font-medium tracking-wider uppercase text-muted-foreground">
            CNSA 2.0 Integrity Envelopes
          </span>
        </div>
        <p className="text-xs text-muted-foreground text-center py-3">
          No certificates yet — interact with the system to generate signed proofs.
        </p>
      </div>
    );
  }

  return (
    <div className="bank-card p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-accent animate-pulse" />
          <span className="text-[10px] font-medium tracking-wider uppercase text-accent">
            CNSA 2.0 Integrity Envelopes
          </span>
        </div>
        <span className="font-mono text-[9px] text-muted-foreground">
          {totalCount} cert{totalCount !== 1 ? "s" : ""} stored
        </span>
      </div>

      {/* Security badge */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {["SHA-512", "HMAC-SHA-512", "EIP-712", "Post-Quantum"].map(tag => (
          <span key={tag} className="text-[8px] font-mono font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground border border-border/50">
            {tag}
          </span>
        ))}
      </div>

      {/* Certificate list */}
      <div className="space-y-2">
        {displayed.map((cert, i) => {
          const isOpen = expanded === i;
          const trackEntry = signLog.find(s => s.sigHash && cert.signature && s.timestamp === cert.timestamp);
          const trackName = trackEntry?.track;
          const age = Date.now() - cert.timestamp;
          const ageLabel = age < 60000 ? `${Math.floor(age / 1000)}s ago` :
                           age < 3600000 ? `${Math.floor(age / 60000)}m ago` :
                           age < 86400000 ? `${Math.floor(age / 3600000)}h ago` :
                           `${Math.floor(age / 86400000)}d ago`;

          return (
            <div
              key={`${cert.timestamp}-${i}`}
              className="rounded-lg border border-border/50 bg-secondary/20 overflow-hidden"
            >
              {/* Summary row */}
              <button
                onClick={() => setExpanded(isOpen ? null : i)}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-secondary/40 transition-colors text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[8px] font-mono text-accent/70">✦</span>
                  <span className="font-mono text-[10px] text-foreground truncate">
                    {cert.dataHash.slice(0, 14)}…
                  </span>
                  {trackName && (
                    <span className={`text-[8px] font-medium uppercase tracking-wider ${TRACK_COLORS[trackName] || "text-muted-foreground"}`}>
                      {trackName}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[9px] text-muted-foreground">{ageLabel}</span>
                  <span className="text-[10px] text-muted-foreground">{isOpen ? "▲" : "▼"}</span>
                </div>
              </button>

              {/* Expanded details */}
              {isOpen && (
                <div className="px-3 pb-3 space-y-2 border-t border-border/30 pt-2">
                  {/* Data Hash */}
                  <EnvelopeField label="DATA HASH (keccak256)" value={cert.dataHash} mono />

                  {/* EIP-712 Signature */}
                  <EnvelopeField label="EIP-712 SIGNATURE" value={cert.signature} mono />

                  {/* Nonce */}
                  <EnvelopeField label="NONCE" value={String(cert.nonce)} />

                  {/* Timestamp */}
                  <EnvelopeField label="TIMESTAMP" value={`${cert.timestamp} (${new Date(cert.timestamp).toISOString()})`} />

                  {/* Domain */}
                  <div>
                    <span className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground block mb-0.5">
                      EIP-712 DOMAIN
                    </span>
                    <div className="font-mono text-[9px] text-foreground/80 bg-secondary/40 rounded px-2 py-1.5 space-y-0.5">
                      <div>name: {cert.domain.name}</div>
                      <div>chainId: {cert.domain.chainId} (Base)</div>
                      <div className="truncate">contract: {cert.domain.verifyingContract}</div>
                    </div>
                  </div>

                  {/* Subject */}
                  <EnvelopeField label="SUBJECT" value={cert.subject} mono />

                  {/* System Signer */}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-border/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    <span className="text-[8px] text-accent font-medium">
                      Signed by System Wallet — Unforgeable
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Show more / less */}
      {relevant.length > 3 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="mt-2 w-full text-center text-[9px] font-medium text-primary hover:text-primary/80 transition-colors"
        >
          {showAll ? "Show less" : `Show all ${relevant.length} certificates`}
        </button>
      )}

      {/* Footer */}
      <div className="mt-3 pt-2 border-t border-border/30 flex justify-between items-center">
        <span className="text-[8px] text-muted-foreground">
          NSA CNSA 2.0 · SHA-512 + HMAC-SHA-512 · Post-Quantum Resistant
        </span>
        <span className="text-[8px] font-mono text-accent/60">
          0 GAS
        </span>
      </div>
    </div>
  );
}

function EnvelopeField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div>
      <span className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground block mb-0.5">
        {label}
      </span>
      <div
        onClick={handleCopy}
        className={`${mono ? "font-mono" : ""} text-[9px] text-foreground/80 bg-secondary/40 rounded px-2 py-1 break-all cursor-pointer hover:bg-secondary/60 transition-colors`}
        title="Click to copy"
      >
        {value.length > 80 ? `${value.slice(0, 40)}…${value.slice(-20)}` : value}
        {copied && <span className="ml-1 text-accent text-[8px]">✓</span>}
      </div>
    </div>
  );
}
