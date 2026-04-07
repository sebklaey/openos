import { Heart, MessageCircle, Repeat2, ExternalLink } from "lucide-react";
import type { OnChainPost } from "@/lib/social-contract";
import { timeAgo } from "@/lib/social-contract";

interface Props {
  post: OnChainPost;
  getClassColor: (c: string) => string;
}

export default function PostCard({ post, getClassColor }: Props) {
  const classification = post.humanScore >= 0.8 ? "likely_human" :
    post.humanScore >= 0.5 ? "uncertain" : "likely_bot";
  const color = getClassColor(classification);

  return (
    <article className="border-b border-border px-4 py-4 transition-colors hover:bg-secondary/20">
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
