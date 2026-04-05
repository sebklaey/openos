import { Heart, MessageCircle, Repeat2, Share } from "lucide-react";
import HumanProofBadge from "./HumanProofBadge";

interface PostData {
  id: number;
  author: string;
  handle: string;
  content: string;
  time: string;
  likes: number;
  replies: number;
  reposts: number;
  humanScore: number;
}

interface Props {
  post: PostData;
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
          {post.author[0]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-foreground">{post.author}</span>
            <span className="font-mono text-xs text-muted-foreground">{post.handle}</span>
            <span className="text-muted-foreground text-xs">·</span>
            <span className="text-xs text-muted-foreground">{post.time}</span>
            <div className="ml-auto">
              <div className="flex items-center gap-1 font-mono text-[10px]">
                <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 4px ${color}` }} />
                <span style={{ color }}>{Math.round(post.humanScore * 100)}%</span>
              </div>
            </div>
          </div>
          <p className="mt-1.5 text-sm text-foreground/90 leading-relaxed">{post.content}</p>
          <div className="mt-3 flex items-center gap-6 text-muted-foreground">
            <button className="flex items-center gap-1.5 text-xs hover:text-primary transition-colors">
              <MessageCircle size={14} /> <span>{post.replies}</span>
            </button>
            <button className="flex items-center gap-1.5 text-xs hover:text-primary transition-colors">
              <Repeat2 size={14} /> <span>{post.reposts}</span>
            </button>
            <button className="flex items-center gap-1.5 text-xs hover:text-destructive transition-colors">
              <Heart size={14} /> <span>{post.likes}</span>
            </button>
            <button className="flex items-center gap-1.5 text-xs hover:text-primary transition-colors">
              <Share size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
