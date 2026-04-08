import { useState } from "react";
import { ExternalLink, Send, Heart, MessageCircle, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { OnChainPost } from "@/lib/social-contract";
import { publishPost, addOptimisticPost } from "@/lib/social-contract";
import { timeAgo } from "@/lib/social-contract";
import { learnUsername } from "@/lib/username-registry";
import { getOnChainBalance } from "@/lib/mining-contract";
import { transferTokens } from "@/lib/wallet-actions";

interface Props {
  post: OnChainPost;
  getClassColor: (c: string) => string;
  currentUsername?: string;
  userAddress?: string;
  onReplyPosted?: (post: OnChainPost) => void;
}

export default function PostCard({ post, getClassColor, currentUsername, userAddress, onReplyPosted }: Props) {
  const navigate = useNavigate();
  const classification = post.humanScore >= 0.8 ? "likely_human" :
    post.humanScore >= 0.5 ? "uncertain" : "likely_bot";
  const color = getClassColor(classification);

  const [showLikePopup, setShowLikePopup] = useState(false);
  const [showReplyPopup, setShowReplyPopup] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [costPreview, setCostPreview] = useState<string | null>(null);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [liked, setLiked] = useState(false);

  const displayName = currentUsername && post.author === (localStorage.getItem("openos-display-id") || "")
    ? currentUsername
    : null;

  const calculate7Percent = async () => {
    if (!userAddress) return "0";
    try {
      const balance = await getOnChainBalance(userAddress);
      const amount = parseFloat(balance) * 0.07;
      return amount.toFixed(4);
    } catch {
      return "0";
    }
  };

  const handleLikeClick = async () => {
    if (!userAddress) {
      setResult({ success: false, message: "Nicht verifiziert" });
      return;
    }
    const cost = await calculate7Percent();
    setCostPreview(cost);
    setResult(null);
    setShowLikePopup(true);
  };

  const handleReplyClick = async () => {
    if (!userAddress) {
      setResult({ success: false, message: "Nicht verifiziert" });
      return;
    }
    const cost = await calculate7Percent();
    setCostPreview(cost);
    setResult(null);
    setReplyText("");
    setShowReplyPopup(true);
  };

  const confirmLike = async () => {
    if (!userAddress || !costPreview) return;
    setProcessing(true);
    setResult(null);
    try {
      const res = await transferTokens(userAddress, post.authorAddress, costPreview);
      if (res.success) {
        setLiked(true);
        setResult({ success: true, message: `❤️ ${costPreview} HASH gesendet` });
        setTimeout(() => setShowLikePopup(false), 1500);
      } else {
        setResult({ success: false, message: res.error || "Zahlung fehlgeschlagen" });
      }
    } catch (err: any) {
      const msg = err.message || "Fehler";
      setResult({ success: false, message: msg.includes("insufficient funds") ? "System-Wallet braucht Gas-ETH — bitte Support kontaktieren" : msg });
    }
    setProcessing(false);
  };

  const confirmReply = async () => {
    if (!userAddress || !costPreview || !replyText.trim()) return;
    setProcessing(true);
    setResult(null);
    try {
      // 1. Pay 7%
      const payRes = await transferTokens(userAddress, post.authorAddress, costPreview);
      if (!payRes.success) {
        setResult({ success: false, message: payRes.error || "Zahlung fehlgeschlagen" });
        setProcessing(false);
        return;
      }
      // 2. Post reply on-chain
      const replyContent = `↩ @${post.author?.slice(0, 8)} ${replyText.trim()}`;
      const displayId = localStorage.getItem("openos-display-id") || userAddress.slice(0, 10);
      const res = await publishPost(displayId, userAddress, replyContent, 0.9);
      if (res.success && res.txHash) {
        const optimistic: OnChainPost = {
          id: res.txHash,
          author: displayId,
          authorAddress: userAddress,
          handle: `@${displayId.slice(2, 8).toLowerCase()}`,
          content: replyContent,
          timestamp: Date.now(),
          humanScore: 0.9,
          txHash: res.txHash,
          blockNumber: 0,
          contentHash: "",
        };
        addOptimisticPost(optimistic);
        onReplyPosted?.(optimistic);
        setResult({ success: true, message: `✓ Antwort gepostet + ${costPreview} HASH bezahlt` });
        setTimeout(() => setShowReplyPopup(false), 1500);
      } else {
        setResult({ success: false, message: res.error || "Post fehlgeschlagen" });
      }
    } catch (err: any) {
      const msg = err.message || "Fehler";
      setResult({ success: false, message: msg.includes("insufficient funds") ? "System-Wallet braucht Gas-ETH — bitte Support kontaktieren" : msg });
    }
    setProcessing(false);
  };

  return (
    <article className="border-b border-border px-4 py-4 transition-colors hover:bg-secondary/20 relative">
      <div className="flex gap-3">
        <button
          onClick={() => navigate(`/wallet?to=${post.authorAddress}`)}
          className="h-10 w-10 shrink-0 rounded-full border border-border flex items-center justify-center font-mono text-sm font-bold cursor-pointer transition-transform hover:scale-110 active:scale-95"
          style={{ borderColor: color, color }}
          title={`Send tokens to ${post.handle}`}
        >
          {displayName ? displayName[0].toUpperCase() : (post.author?.[2]?.toUpperCase() || "H")}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {displayName ? (
              <>
                <span className="font-semibold text-sm" style={{ color: "hsl(var(--bloom-pink))" }}>@{displayName}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{post.author}</span>
              </>
            ) : (
              <span className="font-semibold text-sm text-foreground">Human {post.author}</span>
            )}
            <span className="font-mono text-xs text-muted-foreground">{post.handle}</span>
            <span className="text-muted-foreground text-xs">·</span>
            <span className="text-xs text-muted-foreground">{timeAgo(post.timestamp)}</span>
            <div className="ml-auto flex items-center gap-2">
              <div className="flex items-center gap-1 font-mono text-[10px]">
                <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 4px ${color}` }} />
                <span style={{ color }}>{Math.round(post.humanScore * 100)}%</span>
              </div>
              <a
                href={`https://basescan.org/tx/${post.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="View on BaseScan"
              >
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
          <p className="mt-1.5 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{post.content}</p>
          <div className="mt-2 flex items-center gap-1.5">
            {/* Like Button */}
            <button
              onClick={handleLikeClick}
              className="flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded border transition-all hover:opacity-80 active:scale-95 cursor-pointer"
              style={{
                borderColor: liked ? "hsl(var(--bloom-pink) / 0.5)" : "hsl(var(--bloom-pink) / 0.2)",
                background: liked ? "hsl(var(--bloom-pink) / 0.15)" : "hsl(var(--bloom-pink) / 0.05)",
                color: "hsl(var(--bloom-pink))",
              }}
            >
              <Heart size={9} fill={liked ? "currentColor" : "none"} />
              {liked ? "LIKED" : "LIKE"}
            </button>

            {/* Reply Button */}
            <button
              onClick={handleReplyClick}
              className="flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded border transition-all hover:opacity-80 active:scale-95 cursor-pointer"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                background: "hsl(var(--bloom-cyan) / 0.05)",
                color: "hsl(var(--bloom-cyan))",
              }}
            >
              <MessageCircle size={9} />
              REPLY
            </button>

            {/* Klaey Pay */}
            <button
              onClick={() => {
                const params = new URLSearchParams();
                params.set("to", post.authorAddress);
                if (displayName) {
                  params.set("username", displayName);
                  learnUsername(displayName, post.authorAddress, post.author);
                }
                navigate(`/wallet?${params.toString()}`);
              }}
              className="flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded border transition-all hover:opacity-80 active:scale-95 cursor-pointer"
              style={{
                borderColor: "hsl(var(--bloom-pink) / 0.25)",
                background: "hsl(var(--bloom-pink) / 0.08)",
                color: "hsl(var(--bloom-pink))",
              }}
            >
              <Send size={9} />
              KLAEY PAY
            </button>

            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.15)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
              color: "hsl(var(--bloom-cyan) / 0.6)",
            }}>
              ON-CHAIN
            </span>
            <span className="font-mono text-[9px] text-muted-foreground">
              Block #{post.blockNumber}
            </span>
          </div>
        </div>
      </div>

      {/* Like Confirmation Popup */}
      {showLikePopup && (
        <PaymentPopup
          title="❤️ Like — HASH Zahlung"
          cost={costPreview || "0"}
          processing={processing}
          result={result}
          onConfirm={confirmLike}
          onClose={() => setShowLikePopup(false)}
        />
      )}

      {/* Reply Popup */}
      {showReplyPopup && (
        <PaymentPopup
          title="💬 Antwort — HASH Zahlung"
          cost={costPreview || "0"}
          processing={processing}
          result={result}
          onConfirm={confirmReply}
          onClose={() => setShowReplyPopup(false)}
        >
          <textarea
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="Deine Antwort…"
            maxLength={280}
            className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs text-foreground resize-none focus:outline-none focus:border-[hsl(var(--bloom-cyan))]"
            rows={3}
            disabled={processing}
          />
        </PaymentPopup>
      )}
    </article>
  );
}

// ── Payment Popup ──

function PaymentPopup({ title, cost, processing, result, onConfirm, onClose, children }: {
  title: string;
  cost: string;
  processing: boolean;
  result: { success: boolean; message: string } | null;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-lg">
      <div
        className="w-[90%] max-w-xs rounded-xl border p-4 space-y-3"
        style={{
          borderColor: "hsl(var(--bloom-cyan) / 0.3)",
          background: "hsl(var(--card))",
          boxShadow: "0 8px 32px hsl(var(--background) / 0.6)",
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
            {title}
          </span>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={14} />
          </button>
        </div>

        {children}

        <div className="rounded-lg border border-border p-3 text-center">
          <div className="font-mono text-[9px] text-muted-foreground mb-1">KOSTEN (7% deines Guthabens)</div>
          <div className="font-mono text-lg font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
            {cost} HASH
          </div>
          <div className="font-mono text-[8px] text-muted-foreground mt-1">
            → wird an den Autor gesendet
          </div>
        </div>

        {result && (
          <div className={`font-mono text-[10px] text-center p-2 rounded-lg border ${
            result.success ? "border-[hsl(var(--bloom-cyan)/0.3)] text-[hsl(var(--bloom-cyan))]" : "border-destructive/30 text-destructive"
          }`}>
            {result.message}
          </div>
        )}

        {!result?.success && (
          <button
            onClick={onConfirm}
            disabled={processing}
            className="w-full font-mono text-xs font-bold py-2 rounded-lg border transition-all active:scale-95 disabled:opacity-50"
            style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.5)",
              background: "hsl(var(--bloom-cyan) / 0.15)",
              color: "hsl(var(--bloom-cyan))",
            }}
          >
            {processing ? "⏳ Wird verarbeitet…" : `✓ Bestätigen — ${cost} HASH zahlen`}
          </button>
        )}
      </div>
    </div>
  );
}
