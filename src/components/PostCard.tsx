import { ExternalLink, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { OnChainPost } from "@/lib/social-contract";
import { timeAgo } from "@/lib/social-contract";
import { learnUsername } from "@/lib/username-registry";

interface Props {
  post: OnChainPost;
  getClassColor: (c: string) => string;
  currentUsername?: string;
}

export default function PostCard({ post, getClassColor, currentUsername }: Props) {
  const navigate = useNavigate();
  const classification = post.humanScore >= 0.8 ? "likely_human" :
    post.humanScore >= 0.5 ? "uncertain" : "likely_bot";
  const color = getClassColor(classification);

  // Show username for current user's posts
  const displayName = currentUsername && post.author === (localStorage.getItem("openos-display-id") || "")
    ? currentUsername
    : null;

  return (
    <article className="border-b border-border px-4 py-4 transition-colors hover:bg-secondary/20">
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
            <button
              onClick={() => {
                // If we know their username, pass it along for auto-fill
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
    </article>
  );
}
