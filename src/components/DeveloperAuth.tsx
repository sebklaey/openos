/**
 * DeveloperAuth — Email signup/login for API developer accounts.
 * After auth, redirects to /dashboard.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { setDeveloperSession } from "@/lib/gasless-text";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, ArrowRight, Loader2 } from "lucide-react";

export default function DeveloperAuth() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.user) {
          setDeveloperSession(data.user.id);
          toast({ title: "Account created!", description: "Welcome to OpenOS." });
          navigate("/dashboard", { replace: true });
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) {
          setDeveloperSession(data.user.id);
          toast({ title: "Logged in" });
          navigate("/dashboard", { replace: true });
        }
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border p-6" style={{
      background: "hsl(var(--card))",
      borderColor: "hsl(var(--border))",
    }}>
      <div className="text-center mb-5">
        <h3 className="font-orbitron text-lg font-bold" style={{ color: "hsl(var(--foreground))" }}>
          {mode === "login" ? "Developer Login" : "Create Developer Account"}
        </h3>
        <p className="font-mono text-[11px] text-muted-foreground mt-1">
          {mode === "login" ? "Sign in to manage your API keys & subscription." : "Sign up to get your API key and start building."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary"
            style={{ borderColor: "hsl(var(--border))" }}
          />
        </div>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary"
            style={{ borderColor: "hsl(var(--border))" }}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg font-mono text-sm font-bold transition-all hover:opacity-90 disabled:opacity-50"
          style={{
            background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            color: "hsl(var(--bloom-dark))",
          }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
          {mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>

      <div className="text-center mt-4">
        <button
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
          className="font-mono text-[11px] text-muted-foreground hover:text-foreground transition-colors"
        >
          {mode === "login" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
