import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";

export default function EasterEggs() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95"
          >
            ← Back
          </button>
          <div className="text-sm font-semibold tracking-wide text-foreground">Easter Eggs</div>
          <ThemeToggle />
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-8 space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="text-5xl">🥚</div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Hidden Easter Eggs
          </h1>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            The HASH mining contract has secrets baked into its code.
            <br />
            Here's what's hiding inside.
          </p>
        </div>

        {/* The 13th Month */}
        <div className="bank-card-elevated overflow-hidden">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-xl">
                🌟
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">The 13th Month — "Satoshi"</h2>
                <p className="text-xs text-muted-foreground">The biggest egg of them all</p>
              </div>
            </div>

            <div className="bank-card p-4 space-y-3">
              <p className="text-sm text-foreground leading-relaxed">
                The contract uses a custom calendar based on the <span className="font-semibold text-primary">Bitcoin Genesis Block</span> (January 3, 2009).
                Each "Satoshi Month" is exactly <span className="font-mono text-accent">28 days</span>.
              </p>
              <p className="text-sm text-foreground leading-relaxed">
                12 months × 28 days = 336 days. But a year has 365 days.
                <br />
                That means there are <span className="font-bold text-primary">29 extra days</span> — and those form the secret <span className="font-bold text-accent">13th month</span>.
              </p>
            </div>

            <div className="bg-accent/10 border border-accent/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-accent text-lg">⚡</span>
                <span className="text-sm font-bold text-accent">7× Reward Multiplier</span>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                During the 13th month, all mining rewards are multiplied by <span className="font-bold text-accent">7</span>.
                <br />
                Same effort, 7 times the $HASH. Every single year.
              </p>
            </div>

            <div className="font-mono text-[11px] text-muted-foreground bg-secondary/50 rounded-lg p-3 space-y-1">
              <p>// From the contract:</p>
              <p>YEAR_DURATION = 31,536,000 seconds (365 days)</p>
              <p>MONTH_DURATION = 2,419,200 seconds (28 days)</p>
              <p>12 months = 29,030,400 → leaves 2,505,600s ≈ 29 days</p>
              <p className="text-accent">// Month index 12 = 13th month → reward × 7</p>
            </div>
          </div>
        </div>

        {/* The 12 Satoshi Months */}
        <div className="bank-card-elevated overflow-hidden">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-xl">
                📅
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">The 12 Satoshi Months</h2>
                <p className="text-xs text-muted-foreground">A calendar for the decentralized age</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { name: "Genesis", emoji: "🌱", desc: "Where it all begins" },
                { name: "Cypherpunk", emoji: "🔐", desc: "Privacy is a right" },
                { name: "Hashrate", emoji: "⛏️", desc: "Proof of work" },
                { name: "Blocktime", emoji: "⏱️", desc: "10 minutes of truth" },
                { name: "Nonce", emoji: "🎲", desc: "The lucky number" },
                { name: "Merkle", emoji: "🌳", desc: "Roots of trust" },
                { name: "Consensus", emoji: "🤝", desc: "Agreement without authority" },
                { name: "Halving", emoji: "✂️", desc: "Scarcity by design" },
                { name: "Difficulty", emoji: "📈", desc: "The challenge adapts" },
                { name: "Mempool", emoji: "🏊", desc: "Waiting to be chosen" },
                { name: "Lightning", emoji: "⚡", desc: "Speed of light" },
                { name: "Satoshi", emoji: "👤", desc: "The anonymous creator" },
              ].map((month, i) => (
                <div key={month.name} className="bank-card p-3 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">{month.emoji}</span>
                    <span className="text-xs font-bold text-foreground">{month.name}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{month.desc}</p>
                  <p className="font-mono text-[9px] text-muted-foreground/60">Month {i + 1}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hidden Eggs Year-Round */}
        <div className="bank-card-elevated overflow-hidden">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-xl">
                🔍
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Hidden Eggs All Year</h2>
                <p className="text-xs text-muted-foreground">Small surprises in the reward math</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="bank-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-primary">🎯</span>
                  <span className="text-sm font-semibold text-foreground">Genesis Epoch Bonus</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  The contract counts time from the <span className="font-mono text-primary">Bitcoin Genesis Block</span> — January 3, 2009.
                  Every calculation is anchored to Satoshi's first block. The longer humanity mines, the more history each hash carries.
                </p>
              </div>

              <div className="bank-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-primary">🧬</span>
                  <span className="text-sm font-semibold text-foreground">E-DNA Binding</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Your mining reward is tied to your unique hardware DNA hash. No two humans produce the same proof.
                  The contract verifies your E-DNA on every mint — you can't fake being someone else.
                </p>
              </div>

              <div className="bank-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-primary">⏳</span>
                  <span className="text-sm font-semibold text-foreground">Duration-Based Rewards</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  You don't mine by clicking buttons. You mine by <span className="italic">existing</span>.
                  The contract rewards your presence — the longer your session, the more $HASH you earn.
                  Just keep the app open. Be human. Get rewarded.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Simple Summary */}
        <div className="bank-card-elevated overflow-hidden bg-gradient-to-br from-primary/5 to-accent/5">
          <div className="p-6 text-center space-y-3">
            <div className="text-3xl">🥚 → 🐣 → 🌟</div>
            <h3 className="text-lg font-bold text-foreground">TL;DR</h3>
            <div className="space-y-2 text-sm text-muted-foreground max-w-sm mx-auto">
              <p>✦ Hidden eggs are scattered across the entire year</p>
              <p>✦ The calendar has a secret <span className="font-bold text-accent">13th month</span></p>
              <p>✦ During the 13th month, rewards are <span className="font-bold text-accent">7× bigger</span></p>
              <p>✦ Just keep the app open — your presence is the proof</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center py-6 space-y-1">
          <p className="font-mono text-[10px] text-muted-foreground">
            Contract: 0xBa19d169…524Bc9A · Base Mainnet
          </p>
          <p className="font-mono text-[10px] text-muted-foreground">
            GENESIS_EPOCH: 1231644420 · Jan 3, 2009
          </p>
        </div>
      </div>
    </div>
  );
}
