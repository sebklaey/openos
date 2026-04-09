import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import {
  loadVault, IDENTITY_KEYS, SIGNAL_WEIGHTS, CORE_KEYS,
  MATCH_THRESHOLD, cosSim, StoredIdentity,
  MIN_TIME_SEC, MIN_EVENTS, MIN_ACTIVE_SIGNALS, MIN_CORE_SIGNALS,
  MIN_MEAN_CONFIDENCE, STABILITY_SNAPSHOTS, STABILITY_THRESHOLD,
} from "@/lib/identity";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, ScatterChart, Scatter, Legend,
} from "recharts";
import { ArrowLeft, Users, Shield, Activity, Brain, Fingerprint, TrendingUp, AlertTriangle, Clock, Cpu } from "lucide-react";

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
  const [vault, setVault] = useState<StoredIdentity[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setVault(loadVault());
    const iv = setInterval(() => { setVault(loadVault()); setRefreshKey(k => k + 1); }, 5000);
    return () => clearInterval(iv);
  }, []);

  // ── Derived analytics ──
  const analytics = useMemo(() => {
    const total = vault.length;
    if (total === 0) return null;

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
    const avgVisits = totalVisits / total;
    const returningUsers = vault.filter(v => (v.visits || 1) > 1).length;
    const recognitionRate = total > 0 ? (returningUsers / total) * 100 : 0;

    // Device distribution
    const deviceMap: Record<string, number> = {};
    vault.forEach(v => (v.devices || ["unknown"]).forEach(d => { deviceMap[d] = (deviceMap[d] || 0) + 1; }));
    const deviceData = Object.entries(deviceMap).map(([name, value]) => ({ name, value }));

    // Multi-device users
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
    const avgVectorLength = vectorLengths.reduce((a, b) => a + b, 0) / vectorLengths.length;
    const vectorLengthStd = stdDev(vectorLengths);

    // Signal dimension analysis
    const dimensionStats = IDENTITY_KEYS.map((key, idx) => {
      const values = vault.map(v => v.weightedVector?.[idx] || 0);
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const sd = stdDev(values);
      const min = Math.min(...values);
      const max = Math.max(...values);
      return { signal: key, mean, stdDev: sd, min, max, range: max - min, entropy: entropy(values) };
    });

    // Similarity distribution histogram
    const simBuckets = new Array(10).fill(0);
    similarities.forEach(s => { simBuckets[Math.min(9, Math.floor(s * 10))]++; });
    const simHistogram = simBuckets.map((count, i) => ({
      range: `${(i * 10)}–${((i + 1) * 10)}%`,
      count,
    }));

    // Age distribution
    const now = Date.now();
    const ages = vault.map(v => (now - v.createdAt) / 86400000); // days
    const avgAge = ages.reduce((a, b) => a + b, 0) / ages.length;

    // Vector uniqueness (avg distance from centroid)
    const centroid = IDENTITY_KEYS.map((_, idx) => {
      return vault.reduce((s, v) => s + (v.weightedVector?.[idx] || 0), 0) / total;
    });
    const uniquenessScores = vault.map(v => {
      if (!v.weightedVector) return 0;
      return 1 - cosSim(v.weightedVector, centroid);
    });
    const avgUniqueness = uniquenessScores.reduce((a, b) => a + b, 0) / uniquenessScores.length;

    // Collision risk (how many pairs exceed threshold)
    const collisionPairs = similarities.filter(s => s >= MATCH_THRESHOLD).length;
    const totalPairs = similarities.length;
    const collisionRate = totalPairs > 0 ? (collisionPairs / totalPairs) * 100 : 0;

    // Visit frequency scatter
    const visitScatter = vault.map(v => ({
      visits: v.visits || 1,
      age: Math.max(1, Math.round((now - v.createdAt) / 86400000)),
      devices: (v.devices || []).length,
    }));

    return {
      total, totalVisits, avgVisits, returningUsers, recognitionRate,
      deviceData, multiDeviceUsers, signalRadar, hourData,
      avgVectorLength, vectorLengthStd, dimensionStats, simHistogram,
      avgAge, avgUniqueness, collisionPairs, collisionRate, totalPairs,
      similarities, visitScatter,
    };
  }, [vault, refreshKey]);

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
        {/* KPI Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KPICard icon={<Users className="w-4 h-4" />} label="Identitäten" value={analytics?.total || 0} sub="Einzigartige Profile" />
          <KPICard icon={<Shield className="w-4 h-4" />} label="Wiedererkennungsrate" value={`${(analytics?.recognitionRate || 0).toFixed(1)}%`} sub={`${analytics?.returningUsers || 0} wiederkehrend`} />
          <KPICard icon={<Activity className="w-4 h-4" />} label="Gesamt-Besuche" value={analytics?.totalVisits || 0} sub={`Ø ${(analytics?.avgVisits || 0).toFixed(1)} pro Identität`} />
          <KPICard icon={<Fingerprint className="w-4 h-4" />} label="Kollisionsrate" value={`${(analytics?.collisionRate || 0).toFixed(2)}%`} sub={`${analytics?.collisionPairs || 0} / ${analytics?.totalPairs || 0} Paare`} color={analytics?.collisionRate && analytics.collisionRate > 1 ? "text-destructive" : "text-primary"} />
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

        {analytics && analytics.total > 0 && (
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
                  <CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Ähnlichkeitsverteilung (Paarweise)</CardTitle>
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

            {/* Methodology */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Methodologie & Limitierungen</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-2">
                <p><strong>Identitätsvektor:</strong> 13-dimensionaler verhaltensbiometrischer Fingerabdruck, gewichtet nach zeitlicher Stabilität. Kosinus-Ähnlichkeit mit Schwelle {MATCH_THRESHOLD * 100}% für Wiedererkennung.</p>
                <p><strong>Signalquellen:</strong> Rein universelle Verhaltenssignale (Tastatur-Timing, Mausbewegung, Scroll-Verhalten, Korrekturmuster). Keine geräteabhängigen Sensoren.</p>
                <p><strong>Adaptives Lernen:</strong> Erkannte Identitäten werden mit 85/15 Blend (bestehend/neu) verfeinert. Jede Verfeinerung wird gasless via GaslessText-Contract (Web4) signiert.</p>
                <p><strong>Kollisionsanalyse:</strong> Paarweise Kosinus-Ähnlichkeit aller gespeicherten Vektoren. Hohe Kollisionsraten ({">"}1%) deuten auf unzureichende Signalvarianz hin.</p>
                <p><strong>Limitierungen:</strong> Lokaler Speicher (localStorage), keine server-seitige Verifikation. Kurze Sessions ({"<"}{MIN_TIME_SEC}s) können zu instabilen Vektoren führen.</p>
              </CardContent>
            </Card>
          </>
        )}

        {(!analytics || analytics.total === 0) && (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Fingerprint className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="text-sm">Noch keine Identitäten erfasst.</p>
              <p className="text-xs mt-1">Besuche die <button onClick={() => navigate("/identity")} className="text-primary hover:underline">Identity-Seite</button> um Daten zu generieren.</p>
            </CardContent>
          </Card>
        )}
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
