import { useState } from "react";
import { ExternalLink, Heart, MessageCircle, X } from "lucide-react";
import type { OnChainPost } from "@/lib/social-contract";
import { publishPost, addOptimisticPost } from "@/lib/social-contract";
import { timeAgo } from "@/lib/social-contract";

interface Props {
  post: OnChainPost;
  getClassColor: (c: string) => string;
  userAddress?: string;
  onReplyPosted?: (post: OnChainPost) => void;
}

export default function PostCard({ post, getClassColor, userAddress, onReplyPosted }: Props) {
  const classification = post.humanScore >= 0.8 ? "likely_human" :
    post.humanScore >= 0.5 ? "uncertain" : "likely_bot";
  const color = getClassColor(classification);

  const [showReplyPopup, setShowReplyPopup] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [liked, setLiked] = useState(false);

  const handleLikeClick = () => {
    if (!userAddress) return;
    setLiked(prev => !prev);
  };

  const handleReplyClick = () => {
    if (!userAddress) return;
    setResult(null);
    setReplyText("");
    setShowReplyPopup(true);
  };

  const confirmReply = async () => {
    if (!userAddress || !replyText.trim()) return;
    setProcessing(true);
    setResult(null);
    try {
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
        setResult({ success: true, message: "✓ Antwort gepostet" });
        setTimeout(() => setShowReplyPopup(false), 1500);
      } else {
        setResult({ success: false, message: res.error || "Post fehlgeschlagen" });
      }
    } catch (err: any) {
      setResult({ success: false, message: err.message || "Fehler" });
    }
    setProcessing(false);
  };

  return (
    <article className="border-b border-border px-4 py-4 transition-colors hover:bg-secondary/20 relative">
      <div className="flex gap-3">
        <div
          className="h-10 w-10 shrink-0 rounded-full border border-border flex items-center justify-center font-mono text-sm font-bold"
          style={{ borderColor: color, color }}
        >
          {post.author?.[2]?.toUpperCase() || "H"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-foreground">Human {post.author}</span>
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

      {/* Reply Popup */}
      {showReplyPopup && (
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
                💬 Antwort
              </span>
              <button onClick={() => setShowReplyPopup(false)} className="text-muted-foreground hover:text-foreground">
                <X size={14} />
              </button>
            </div>

            <textarea
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Deine Antwort…"
              maxLength={280}
              className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs text-foreground resize-none focus:outline-none focus:border-[hsl(var(--bloom-cyan))]"
              rows={3}
              disabled={processing}
            />

            {result && (
              <div className={`font-mono text-[10px] text-center p-2 rounded-lg border ${
                result.success ? "border-[hsl(var(--bloom-cyan)/0.3)] text-[hsl(var(--bloom-cyan))]" : "border-destructive/30 text-destructive"
              }`}>
                {result.message}
              </div>
            )}

            {!result?.success && (
              <button
                onClick={confirmReply}
                disabled={processing || !replyText.trim()}
                className="w-full font-mono text-xs font-bold py-2 rounded-lg border transition-all active:scale-95 disabled:opacity-50"
                style={{
                  borderColor: "hsl(var(--bloom-cyan) / 0.5)",
                  background: "hsl(var(--bloom-cyan) / 0.15)",
                  color: "hsl(var(--bloom-cyan))",
                }}
              >
                {processing ? "⏳ Wird gepostet…" : "✓ Antwort posten"}
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}