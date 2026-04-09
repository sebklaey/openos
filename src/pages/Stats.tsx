import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { getActivityLog, getChainHead, getChainLength, isLoggerActive } from "@/lib/activity-logger";
import {
  loadVault, IDENTITY_KEYS, SIGNAL_WEIGHTS, CORE_KEYS,
  MATCH_THRESHOLD, cosSim, StoredIdentity,
  MIN_TIME_SEC, MIN_EVENTS, MIN_ACTIVE_SIGNALS, MIN_CORE_SIGNALS,
  MIN_MEAN_CONFIDENCE, STABILITY_SNAPSHOTS, STABILITY_THRESHOLD,
} from "@/lib/identity";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, ScatterChart, Scatter, Legend,
} from "recharts";
import { ArrowLeft, Users, Shield, Activity, Brain, Fingerprint, TrendingUp, AlertTriangle, Clock, Cpu, Zap, Link2, Wallet } from "lucide-react";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "#FF2E63", "#08D9D6", "#FFD93D", "#6BCB77", "#4D96FF", "#FF6B6B"];

function formatTime(ms: number) {
  const d = new Date(ms);
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function stdDev(arr: number[]) {
  if (arr.length < 2) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.sqrt(arr.reduce((s, v) => s + (v - mean) ** 2, 0) / (arr.length - 1));
}

function entropy(arr: number[]) {
  const sum = arr.reduce((a, b) => a + Math.abs(b), 0);
  if (sum === 0) return 0;
  const probs = arr.map(v => Math.abs(v) / sum);
  return -probs.reduce((e, p) => e + (p > 0 ? p * Math.log2(p) : 0), 0);
}

export default function Stats() {
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const [vault, setVault] = useState<StoredIdentity[]>([]);
  const [activityLog, setActivityLog] = useState(getActivityLog());
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setVault(loadVault());
    setActivityLog(getActivityLog());
    const iv = setInterval(() => {
      setVault(loadVault());
      setActivityLog(getActivityLog());
      setRefreshKey(k => k + 1);
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  // Live data from GlobalVerification context
  const chain = gv?.chain;
  const edna = gv?.edna;

  // ── Derived analytics ──
  const analytics = useMemo(() => {
    const total = vault.length;

    // Recognition analysis: pairwise similarity matrix
    const similarities: number[] = [];
    for (let i = 0; i < vault.length; i++) {
      for (let j = i + 1; j < vault.length; j++) {
        if (vault[i].weightedVector && vault[j].weightedVector) {
          similarities.push(cosSim(vault[i].weightedVector, vault[j].weightedVector));
        }
      }
    }

    // Visit statistics
    const visits = vault.map(v => v.visits || 1);
    const totalVisits = visits.reduce((a, b) => a + b, 0);
    const avgVisits = total > 0 ? totalVisits / total : 0;
    const returningUsers = vault.filter(v => (v.visits || 1) > 1).length;
    const recognitionRate = total > 0 ? (returningUsers / total) * 100 : 0;

    // Device distribution
    const deviceMap: Record<string, number> = {};
    vault.forEach(v => (v.devices || ["unknown"]).forEach(d => { deviceMap[d] = (deviceMap[d] || 0) + 1; }));
    const deviceData = Object.entries(deviceMap).map(([name, value]) => ({ name, value }));

    const multiDeviceUsers = vault.filter(v => (v.devices || []).length > 1).length;

    // Signal weight distribution for radar
    const signalRadar = IDENTITY_KEYS.map(k => ({
      signal: k.replace(/([A-Z])/g, " $1").trim(),
      weight: SIGNAL_WEIGHTS[k] || 0,
      isCore: CORE_KEYS.includes(k as any),
    }));

    // Temporal analysis
    const creationTimes = vault.map(v => v.createdAt).filter(Boolean).sort();
    const hourDistribution = new Array(24).fill(0);
    creationTimes.forEach(t => { hourDistribution[new Date(t).getHours()]++; });
    const hourData = hourDistribution.map((count, hour) => ({ hour: `${hour}:00`, count }));

    // Identity vector analysis
    const vectorLengths = vault.map(v => {
      if (!v.weightedVector) return 0;
      return Math.sqrt(v.weightedVector.reduce((s, x) => s + x * x, 0));
    });
    const avgVectorLength = vectorLengths.length > 0 ? vectorLengths.reduce((a, b) => a + b, 0) / vectorLengths.length : 0;
    const vectorLengthStd = stdDev(vectorLengths);

    // Signal dimension analysis
    const dimensionStats = IDENTITY_KEYS.map((key, idx) => {
      const values = vault.map(v => v.weightedVector?.[idx] || 0);
      const mean = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
      const sd = stdDev(values);
      const min = values.length > 0 ? Math.min(...values) : 0;
      const max = values.length > 0 ? Math.max(...values) : 0;
      return { signal: key, mean, stdDev: sd, min, max, range: max - min, entropy: entropy(values) };
    });

    // Similarity distribution histogram
    const simBuckets = new Array(10).fill(0);
    similarities.forEach(s => { simBuckets[Math.min(9, Math.floor(s * 10))]++; });
    const simHistogram = simBuckets.map((count, i) => ({
      range: `${(i * 10)}–${((i + 1) * 10)}%`,
      count,
    }));

    const now = Date.now();
    const ages = vault.map(v => (now - v.createdAt) / 86400000);
    const avgAge = ages.length > 0 ? ages.reduce((a, b) => a + b, 0) / ages.length : 0;

    const centroid = IDENTITY_KEYS.map((_, idx) => {
      return total > 0 ? vault.reduce((s, v) => s + (v.weightedVector?.[idx] || 0), 0) / total : 0;
    });
    const uniquenessScores = vault.map(v => {
      if (!v.weightedVector) return 0;
      return 1 - cosSim(v.weightedVector, centroid);
    });
    const avgUniqueness = uniquenessScores.length > 0 ? uniquenessScores.reduce((a, b) => a + b, 0) / uniquenessScores.length : 0;

    const collisionPairs = similarities.filter(s => s >= MATCH_THRESHOLD).length;
    const totalPairs = similarities.length;
    const collisionRate = totalPairs > 0 ? (collisionPairs / totalPairs) * 100 : 0;

    const visitScatter = vault.map(v => ({
      visits: v.visits || 1,
      age: Math.max(1, Math.round((now - v.createdAt) / 86400000)),
      devices: (v.devices || []).length,
    }));

    // Activity log stats
    const activityTypes: Record<string, number> = {};
    activityLog.forEach(a => { activityTypes[a.type] = (activityTypes[a.type] || 0) + 1; });
    const activityTypeData = Object.entries(activityTypes)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    return {
      total, totalVisits, avgVisits, returningUsers, recognitionRate,
      deviceData, multiDeviceUsers, signalRadar, hourData,
      avgVectorLength, vectorLengthStd, dimensionStats, simHistogram,
      avgAge, avgUniqueness, collisionPairs, collisionRate, totalPairs,
      similarities, visitScatter, activityTypeData,
    };
  }, [vault, refreshKey, activityLog]);

  // Live signal data from E-DNA
  const liveSignals = edna?.proof?.signals;
  const liveSignalData = useMemo(() => {
    if (!liveSignals) return [];
    return IDENTITY_KEYS.map(k => ({
      signal: k,
      value: typeof liveSignals[k] === "number" ? liveSignals[k]! : 0,
      weight: SIGNAL_WEIGHTS[k] || 0,
      weighted: (typeof liveSignals[k] === "number" ? liveSignals[k]! : 0) * (SIGNAL_WEIGHTS[k] || 1),
      isCore: CORE_KEYS.includes(k as any),
    }));
  }, [liveSignals, refreshKey]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="text-[11px] font-medium tracking-wide text-muted-foreground">OpenOS</div>
              <div className="text-sm font-semibold tracking-wide text-foreground">Identity Analytics</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px] font-mono">
              Live · {vault.length} identities
            </Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">

        {/* ═══ LIVE SESSION STATUS ═══ */}
        <Card className="border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Zap className="w-4 h-4 text-primary" /> Live Session</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {/* Chain phase */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Chain-Phase</div>
                <div className="text-sm font-mono font-medium text-foreground">{chain?.phase || "—"}</div>
              </div>
              {/* E-DNA Phase */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">E-DNA Phase</div>
                <div className="text-sm font-mono font-medium text-foreground">{edna?.phase || "—"}</div>
              </div>
              {/* Verification */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Verifikation</div>
                <div className="text-sm font-mono font-medium text-foreground">
                  {gv?.verified ? "✓ Bestätigt" : gv?.isRunning ? `${gv.matchCount}/${gv.requiredMatches}` : gv?.failed ? "Fehlgeschlagen" : "—"}
                </div>
              </div>
              {/* Session tokens */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Session-Tokens</div>
                <div className="text-sm font-mono font-medium text-foreground">{chain?.sessionTokens?.toFixed(4) || "0"}</div>
              </div>

              {/* Display ID */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Display-ID</div>
                <div className="text-sm font-mono font-medium text-primary">{chain?.displayId || "—"}</div>
              </div>
              {/* Interaction score */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Interaktions-Score</div>
                <div className="text-sm font-mono font-medium text-foreground">{chain?.interactionScore || 0}%</div>
              </div>
              {/* On-chain balance */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">On-Chain Balance</div>
                <div className="text-sm font-mono font-medium text-foreground">{chain?.onChainBalance || "0.0"}</div>
              </div>
              {/* Satoshi Month */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Satoshi Month</div>
                <div className="text-sm font-mono font-medium text-foreground">{chain?.satoshiMonth || "—"}</div>
              </div>

              {/* E-DNA events */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">E-DNA Events</div>
                <div className="text-sm font-mono font-medium text-foreground">{edna?.proof?.events || 0}</div>
              </div>
              {/* E-DNA elapsed */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Elapsed</div>
                <div className="text-sm font-mono font-medium text-foreground">{edna?.proof ? Math.floor(edna.proof.elapsed) + "s" : "—"}</div>
              </div>
              {/* Match score */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Match-Score</div>
                <div className="text-sm font-mono font-medium text-foreground">{edna?.matchScore ? (edna.matchScore * 100).toFixed(1) + "%" : "—"}</div>
              </div>
              {/* Classification */}
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Klassifikation</div>
                <div className="text-sm font-mono font-medium text-foreground">{edna?.proof?.classification || "—"}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ═══ LIVE E-DNA SIGNAL VALUES ═══ */}
        {liveSignalData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><Brain className="w-4 h-4" /> Live E-DNA Signale (13 Dimensionen)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-1.5">
                {liveSignalData.map(s => (
                  <div key={s.signal} className="flex items-center gap-2">
                    <span className="font-mono text-[9px] w-28 text-muted-foreground truncate">{s.signal}</span>
                    <Badge variant={s.isCore ? "default" : "secondary"} className="text-[7px] w-8 justify-center">{s.isCore ? "C" : "A"}</Badge>
                    <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.min(100, s.value * 100)}%`,
                          backgroundColor: s.value > 0.6 ? "hsl(160, 80%, 50%)" : s.value > 0.3 ? "hsl(45, 80%, 50%)" : "hsl(0, 70%, 50%)",
                        }}
                      />
                    </div>
                    <span className="font-mono text-[9px] w-10 text-right text-muted-foreground">{s.value.toFixed(2)}</span>
                    <span className="font-mono text-[9px] w-10 text-right text-foreground">{s.weighted.toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-4 mt-2 text-[8px] text-muted-foreground">
                <span>Roh ↑ | Gewichtet ↑↑</span>
                <span>C = Core | A = Auxiliary</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ═══ CRYSTALLIZATION REQUIREMENTS ═══ */}
        {edna && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><Shield className="w-4 h-4" /> Kristallisations-Anforderungen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                <ReqItem label={`Zeit ≥ ${MIN_TIME_SEC}s`} current={`${edna.requirements.timeSec}s`} met={edna.requirements.time} />
                <ReqItem label={`Events ≥ ${MIN_EVENTS}`} current={`${edna.requirements.eventCount}`} met={edna.requirements.events} />
                <ReqItem label={`Aktive Signale ≥ ${MIN_ACTIVE_SIGNALS}`} current={`${edna.requirements.activeCount}`} met={edna.requirements.activeSignals} />
                <ReqItem label={`Core-Signale ≥ ${MIN_CORE_SIGNALS}`} current={`${edna.requirements.coreCount}`} met={edna.requirements.coreSignals} />
                <ReqItem label={`Konfidenz ≥ ${MIN_MEAN_CONFIDENCE * 100}%`} current={`${edna.requirements.meanConfValue}%`} met={edna.requirements.meanConf} />
                <ReqItem label={`Stabilität ≥ ${STABILITY_SNAPSHOTS}`} current={`${edna.stableCount}`} met={edna.requirements.stable} />
              </div>
            </CardContent>
          </Card>
        )}

        {/* ═══ BLOCKCHAIN / WALLET ═══ */}
        {chain && chain.userWalletAddress && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><Wallet className="w-4 h-4" /> Blockchain & Wallet</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                <div className="bg-muted/30 rounded-md p-2">
                  <div className="text-[9px] text-muted-foreground uppercase">Wallet-Adresse</div>
                  <div className="text-[10px] font-mono text-foreground break-all">{chain.userWalletAddress}</div>
                </div>
                <div className="bg-muted/30 rounded-md p-2">
                  <div className="text-[9px] text-muted-foreground uppercase">Identity-Hash</div>
                  <div className="text-[10px] font-mono text-foreground break-all">{chain.identityHash}</div>
                </div>
                <div className="bg-muted/30 rounded-md p-2">
                  <div className="text-[9px] text-muted-foreground uppercase">Human-ID</div>
                  <div className="text-[10px] font-mono text-foreground break-all">{chain.humanId}</div>
                </div>
                <div className="bg-muted/30 rounded-md p-2">
                  <div className="text-[9px] text-muted-foreground uppercase">TX-Hash</div>
                  <div className="text-[10px] font-mono text-foreground break-all">{chain.txHash || "—"}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ═══ ACTIVITY LOG ═══ */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Link2 className="w-4 h-4" /> Activity Chain</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Chain-Länge</div>
                <div className="text-sm font-mono font-medium text-foreground">{getChainLength()}</div>
              </div>
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Chain-Head</div>
                <div className="text-[10px] font-mono text-foreground truncate">{getChainHead().slice(0, 18)}…</div>
              </div>
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Logger aktiv</div>
                <div className="text-sm font-mono font-medium text-foreground">{isLoggerActive() ? "✓ Ja" : "✗ Nein"}</div>
              </div>
              <div className="bg-muted/30 rounded-md p-2">
                <div className="text-[9px] text-muted-foreground uppercase">Log-Einträge</div>
                <div className="text-sm font-mono font-medium text-foreground">{activityLog.length}</div>
              </div>
            </div>

            {/* Activity type breakdown */}
            {analytics.activityTypeData.length > 0 && (
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.activityTypeData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 9 }} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 8 }} width={100} />
                    <Tooltip />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 2, 2, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Recent activity entries */}
            {activityLog.length > 0 && (
              <div className="mt-3 max-h-48 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-[10px]">#</TableHead>
                      <TableHead className="text-[10px]">Typ</TableHead>
                      <TableHead className="text-[10px]">Zeit</TableHead>
                      <TableHead className="text-[10px]">Hash</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activityLog.slice(-20).reverse().map((entry, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-[10px] font-mono">{entry.chainIndex}</TableCell>
                        <TableCell className="text-[10px]">
                          <Badge variant="secondary" className="text-[8px]">{entry.type}</Badge>
                        </TableCell>
                        <TableCell className="text-[10px] font-mono">{new Date(entry.timestamp).toLocaleTimeString("de-DE")}</TableCell>
                        <TableCell className="text-[10px] font-mono text-muted-foreground">{entry.hash.slice(0, 14)}…</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ═══ KPI OVERVIEW ═══ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KPICard icon={<Users className="w-4 h-4" />} label="Identitäten" value={analytics.total} sub="Einzigartige Profile" />
          <KPICard icon={<Shield className="w-4 h-4" />} label="Wiedererkennungsrate" value={`${analytics.recognitionRate.toFixed(1)}%`} sub={`${analytics.returningUsers} wiederkehrend`} />
          <KPICard icon={<Activity className="w-4 h-4" />} label="Gesamt-Besuche" value={analytics.totalVisits} sub={`Ø ${analytics.avgVisits.toFixed(1)} pro Identität`} />
          <KPICard icon={<Fingerprint className="w-4 h-4" />} label="Kollisionsrate" value={`${analytics.collisionRate.toFixed(2)}%`} sub={`${analytics.collisionPairs} / ${analytics.totalPairs} Paare`} color={analytics.collisionRate > 1 ? "text-destructive" : "text-primary"} />
        </div>

        {/* System Parameters */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Cpu className="w-4 h-4" /> Systemparameter</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <ParamItem label="Min. Zeit" value={`${MIN_TIME_SEC}s`} />
              <ParamItem label="Min. Events" value={`${MIN_EVENTS}`} />
              <ParamItem label="Min. Signale" value={`${MIN_ACTIVE_SIGNALS} / ${IDENTITY_KEYS.length}`} />
              <ParamItem label="Min. Core-Signale" value={`${MIN_CORE_SIGNALS} / ${CORE_KEYS.length}`} />
              <ParamItem label="Min. Konfidenz" value={`${MIN_MEAN_CONFIDENCE * 100}%`} />
              <ParamItem label="Stabilitäts-Snapshots" value={`${STABILITY_SNAPSHOTS}`} />
              <ParamItem label="Stabilitäts-Schwelle" value={`${STABILITY_THRESHOLD * 100}%`} />
              <ParamItem label="Match-Schwelle" value={`${MATCH_THRESHOLD * 100}%`} />
            </div>
          </CardContent>
        </Card>

        {analytics.total > 0 && (
          <>
            {/* Charts Row 1: Device + Hour Distribution */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Geräteverteilung</CardTitle>
                </CardHeader>
                <CardContent className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={analytics.deviceData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                        {analytics.deviceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2"><Clock className="w-4 h-4" /> Erstellungszeit (24h)</CardTitle>
                </CardHeader>
                <CardContent className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.hourData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="hour" tick={{ fontSize: 9 }} interval={3} />
                      <YAxis tick={{ fontSize: 9 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Charts Row 2: Signal Radar + Similarity Distribution */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2"><Brain className="w-4 h-4" /> Signalgewichtung (Radar)</CardTitle>
                </CardHeader>
                <CardContent className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={analytics.signalRadar}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="signal" tick={{ fontSize: 7 }} />
                      <PolarRadiusAxis tick={{ fontSize: 8 }} />
                      <Radar name="Gewicht" dataKey="weight" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Ähnlichkeitsverteilung</CardTitle>
                </CardHeader>
                <CardContent className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.simHistogram}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="range" tick={{ fontSize: 8 }} />
                      <YAxis tick={{ fontSize: 9 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#08D9D6" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Visit Frequency Scatter */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Besuchshäufigkeit vs. Alter (Tage)</CardTitle>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="age" name="Alter (Tage)" tick={{ fontSize: 9 }} />
                    <YAxis dataKey="visits" name="Besuche" tick={{ fontSize: 9 }} />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                    <Legend />
                    <Scatter name="Identitäten" data={analytics.visitScatter} fill="#FF2E63" />
                  </ScatterChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Vector Statistics */}
            <div className="grid md:grid-cols-3 gap-3">
              <StatCard label="Ø Vektorlänge" value={analytics.avgVectorLength.toFixed(3)} sub={`σ = ${analytics.vectorLengthStd.toFixed(3)}`} />
              <StatCard label="Ø Uniqueness" value={(analytics.avgUniqueness * 100).toFixed(1) + "%"} sub="Abstand vom Zentroid" />
              <StatCard label="Ø Alter" value={analytics.avgAge.toFixed(1) + " Tage"} sub={`Multi-Device: ${analytics.multiDeviceUsers}`} />
            </div>

            {/* Signal Dimension Table */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><Activity className="w-4 h-4" /> Signaldimensionsanalyse</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Signal</TableHead>
                      <TableHead className="text-xs">Typ</TableHead>
                      <TableHead className="text-xs">Gewicht</TableHead>
                      <TableHead className="text-xs">Ø Wert</TableHead>
                      <TableHead className="text-xs">σ</TableHead>
                      <TableHead className="text-xs">Min</TableHead>
                      <TableHead className="text-xs">Max</TableHead>
                      <TableHead className="text-xs">Entropie</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.dimensionStats.map(d => (
                      <TableRow key={d.signal}>
                        <TableCell className="text-xs font-mono">{d.signal}</TableCell>
                        <TableCell>
                          <Badge variant={CORE_KEYS.includes(d.signal as any) ? "default" : "secondary"} className="text-[9px]">
                            {CORE_KEYS.includes(d.signal as any) ? "Core" : "Aux"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">{SIGNAL_WEIGHTS[d.signal]?.toFixed(1)}</TableCell>
                        <TableCell className="text-xs font-mono">{d.mean.toFixed(4)}</TableCell>
                        <TableCell className="text-xs font-mono">{d.stdDev.toFixed(4)}</TableCell>
                        <TableCell className="text-xs font-mono">{d.min.toFixed(4)}</TableCell>
                        <TableCell className="text-xs font-mono">{d.max.toFixed(4)}</TableCell>
                        <TableCell className="text-xs font-mono">{d.entropy.toFixed(3)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Identity Vault Table */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><Users className="w-4 h-4" /> Identitäts-Vault ({vault.length})</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">Erstellt</TableHead>
                      <TableHead className="text-xs">Zuletzt</TableHead>
                      <TableHead className="text-xs">Besuche</TableHead>
                      <TableHead className="text-xs">Geräte</TableHead>
                      <TableHead className="text-xs">Vektor ‖v‖</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vault.map((id, i) => {
                      const vLen = id.weightedVector ? Math.sqrt(id.weightedVector.reduce((s, x) => s + x * x, 0)) : 0;
                      return (
                        <TableRow key={i}>
                          <TableCell className="text-xs font-mono text-primary">{id.name}</TableCell>
                          <TableCell className="text-xs">{formatTime(id.createdAt)}</TableCell>
                          <TableCell className="text-xs">{formatTime(id.lastSeen)}</TableCell>
                          <TableCell className="text-xs">{id.visits || 1}</TableCell>
                          <TableCell className="text-xs">{(id.devices || []).join(", ") || "—"}</TableCell>
                          <TableCell className="text-xs font-mono">{vLen.toFixed(3)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}

        {/* Methodology */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Methodologie & Limitierungen</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-2">
            <p><strong>Identitätsvektor:</strong> 13-dimensionaler verhaltensbiometrischer Fingerabdruck, gewichtet nach zeitlicher Stabilität. Kosinus-Ähnlichkeit mit Schwelle {MATCH_THRESHOLD * 100}% für Wiedererkennung.</p>
            <p><strong>Signalquellen:</strong> Rein universelle Verhaltenssignale (Tastatur-Timing, Mausbewegung, Scroll-Verhalten, Korrekturmuster). Keine geräteabhängigen Sensoren.</p>
            <p><strong>24x Verifikation:</strong> 24 Messrunden mit Schwelle 20/24 Matches. Läuft automatisch im Hintergrund auf allen Seiten.</p>
            <p><strong>Activity Chain:</strong> Jede Aktion wird keccak256 + SHA-512 (CNSA 2.0) gehasht, post-quanten-signiert, und gasless on-chain geankert.</p>
            <p><strong>Limitierungen:</strong> Lokaler Speicher (localStorage), keine server-seitige Verifikation. Kurze Sessions ({"<"}{MIN_TIME_SEC}s) können zu instabilen Vektoren führen.</p>
          </CardContent>
        </Card>
      </main>
      <AppFooter />
    </div>
  );
}

function KPICard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string | number; sub: string; color?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground mb-1">{icon}<span className="text-[10px] uppercase tracking-wider">{label}</span></div>
        <div className={`text-xl font-bold font-mono ${color || "text-foreground"}`}>{value}</div>
        <div className="text-[10px] text-muted-foreground mt-0.5">{sub}</div>
      </CardContent>
    </Card>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{label}</div>
        <div className="text-lg font-bold font-mono text-foreground">{value}</div>
        <div className="text-[10px] text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  );
}

function ParamItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-muted/30 rounded-md p-2">
      <div className="text-[9px] text-muted-foreground uppercase">{label}</div>
      <div className="text-sm font-mono font-medium">{value}</div>
    </div>
  );
}

function ReqItem({ label, current, met }: { label: string; current: string; met: boolean }) {
  return (
    <div className={`rounded-md p-2 border ${met ? "border-primary/30 bg-primary/5" : "border-border bg-muted/30"}`}>
      <div className="text-[9px] text-muted-foreground uppercase">{label}</div>
      <div className="flex items-center gap-1.5">
        <span className={`text-sm font-mono font-medium ${met ? "text-primary" : "text-foreground"}`}>{current}</span>
        <span className="text-[10px]">{met ? "✓" : "…"}</span>
      </div>
    </div>
  );
}
