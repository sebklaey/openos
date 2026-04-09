import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import HamburgerMenu from "@/components/HamburgerMenu";

export default function Documentation() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "OpenOS Documentation — Web4 Human Identity Protocol on Base Blockchain";
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(name.startsWith("og:") ? "property" : "name", name); document.head.appendChild(el); }
      el.content = content;
    };
    setMeta("description", "OpenOS: Web4 Human Identity Protocol — 6-track behavioral identity analysis, post-quantum security, 3-cycle Genesis certification. Built on Base blockchain by Sebastian Kläy.");
    setMeta("keywords", "Web4, OpenOS, EDNA, behavioral identity, CNSA 2.0, post-quantum cryptography, Base blockchain, human verification, decentralized identity, Sebastian Kläy");
    setMeta("og:title", "OpenOS — Web4 Human Identity Protocol Documentation");
    setMeta("og:description", "The invention of Web4: a passwordless identity protocol where your behavioral fingerprint proves you're human.");
    setMeta("og:type", "article");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org", "@type": "TechArticle",
      "headline": "OpenOS — Web4 Human Identity Protocol",
      "description": "6-track behavioral identity analysis with mathematical verification, post-quantum security, 3-cycle Genesis certification",
      "author": { "@type": "Person", "name": "Sebastian Kläy" },
      "datePublished": "2024-01-01", "dateModified": "2026-04-09",
      "publisher": { "@type": "Organization", "name": "OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency" },
      "keywords": "Web4, EDNA, behavioral identity, CNSA 2.0, Base chain, Bayesian inference, cosine similarity"
    });
    document.head.appendChild(ld);
    return () => { ld.remove(); };
  }, []);

  return (
    <>
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b border-border/50 glass">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95">
              ← Home
            </button>
            <div className="text-sm font-semibold tracking-wide text-foreground">Documentation</div>
            <div className="flex items-center gap-2">
              <HamburgerMenu />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <article className="mx-auto max-w-3xl px-4 py-8 space-y-10">
          {/* Hero */}
          <header className="text-center space-y-3 pb-6 border-b border-border/50">
            <div className="text-[10px] font-medium tracking-[4px] uppercase text-primary">Protocol Overview · v0.1 Beta</div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
              OpenOS — Web4 Human Identity Protocol
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Ein passwortloses Identitätsprotokoll basierend auf <strong className="text-primary">6 unabhängigen Analyseebenen</strong>, mathematisch fundierter Verhaltensbiometrie und kryptographisch verifizierbaren Signaturen auf der Base-Blockchain.
            </p>
            <div className="flex justify-center gap-3 text-[9px] font-mono text-muted-foreground flex-wrap">
              <span>Chain: Base (EVM L2)</span>
              <span>·</span>
              <span>License: BSL-1.1</span>
              <span>·</span>
              <span>© Sebastian Kläy · SEBKLAEY mint hash Agency</span>
            </div>
          </header>

          {/* TOC */}
          <nav className="bank-card p-5 space-y-2">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-primary mb-3">Inhaltsverzeichnis</h2>
            {[
              ["1", "Die Erfindung von Web4"],
              ["2", "Was OpenOS macht"],
              ["3", "6-Schienen-Analysesystem — Übersicht"],
              ["4", "Schiene 1: EDNA — Verhaltensbiometrische Identität"],
              ["5", "Schiene 2: Chladni-Visualisierung — Kymatische Frequenzanalyse"],
              ["6", "Schiene 3: ePsychogram — Algorithmische Musiktherapie-Analyse"],
              ["7", "Schiene 4: Adversarial Waldo — Bayessche Falsifikation"],
              ["8", "Schiene 5: Temporal Context — Zeitliche Verhaltenskontexte"],
              ["9", "Schiene 6: Community Guardian — Populationsvergleich"],
              ["10", "3-Zyklus Genesis-Protokoll — Zertifizierung C / B / A / A+"],
              ["11", "Post-Quanten-Kryptographie (CNSA 2.0)"],
              ["12", "Web4 GaslessText — EIP-712 Signaturen"],
              ["13", "Enterprise API — Preismodell"],
              ["14", "Mathematische Grundlagen & Quellenverzeichnis"],
              ["15", "Geistiges Eigentum"],
            ].map(([num, label]) => (
              <div key={num} className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="font-mono text-[10px] font-bold text-primary/60 w-6">{num}</span>
                <span>{label}</span>
              </div>
            ))}
          </nav>

          {/* ─── 1. WEB4 ─── */}
          <Section num="1" title="Die Erfindung von Web4">
            <P>
              <strong>Web4</strong> ist die nächste Evolutionsstufe des Internets. Während Web3 dezentrales Eigentum durch Wallets und Token einführte, erfordert es immer noch das Verwalten privater Schlüssel, Gasgebühren und Blockchain-Verständnis. Web4 beseitigt diese Reibung vollständig.
            </P>
            <P>
              Im Web4 <em>ist die Identität der Ausweis</em>. Kein Konto, kein Wallet, keine Transaktion. Das System erkennt den Nutzer anhand seines Verhaltens — einzigartige menschliche Interaktionsmuster, die mathematisch unverwechselbar und durch Bots oder KI nicht replizierbar sind.
            </P>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">Ära</th>
                    <th className="text-left py-2 font-medium text-foreground">Identität</th>
                    <th className="text-left py-2 font-medium text-foreground">Daten</th>
                    <th className="text-left py-2 font-medium text-foreground">Vertrauen</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border/30"><td className="py-2">Web1</td><td>Keine</td><td>Nur lesen</td><td>Server</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">Web2</td><td>Benutzername + Passwort</td><td>Plattform-eigen</td><td>Konzern</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">Web3</td><td>Wallet + Private Key</td><td>On-Chain</td><td>Smart Contract</td></tr>
                  <tr><td className="py-2 text-primary font-medium">Web4</td><td className="text-primary">Verhalten</td><td className="text-primary">Lokal + On-Chain</td><td className="text-primary">Kryptographischer Beweis</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* ─── 2. WHAT OPENOS DOES ─── */}
          <Section num="2" title="Was OpenOS macht">
            <P>OpenOS kombiniert sechs unabhängige Analyseebenen zu einem dezentralen Identitätsprotokoll:</P>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground ml-2">
              <li><strong>6-Schienen-Verhaltensanalyse</strong> — Sechs unabhängige Instrumente analysieren parallele Aspekte des Nutzerverhaltens</li>
              <li><strong>3-Zyklus Genesis-Protokoll</strong> — ~510 Besuche über ~3 Jahre bis zur vollständigen Zertifizierung</li>
              <li><strong>On-Chain Identitätsverankerung</strong> — Permanente Registrierung auf der Base-Blockchain</li>
              <li><strong>Post-Quanten-Sicherheit</strong> — Alle Daten geschützt durch NSA CNSA 2.0 Kryptographie</li>
              <li><strong>Enterprise API</strong> — Identitätsverifikation als Dienst (Beta: kostenlos)</li>
            </ul>
            <P>
              Alle Berechnungen erfolgen lokal im Browser. <strong>Keine Verhaltensdaten verlassen das Gerät</strong> — ausser den kryptographisch signierten Hashes für die Blockchain-Verankerung.
            </P>
          </Section>

          {/* ─── 3. 6-TRACK OVERVIEW ─── */}
          <Section num="3" title="6-Schienen-Analysesystem — Übersicht">
            <P>
              OpenOS verwendet sechs unabhängige, komplementäre Analyseinstrumente. Jede Schiene analysiert einen anderen Aspekt menschlichen Verhaltens. Nur wenn <strong>alle sechs Schienen konvergieren</strong>, wird die Identität bestätigt. Dies folgt dem wissenschaftlichen Prinzip der <strong>Triangulation</strong> — multiple unabhängige Messungen erhöhen die Zuverlässigkeit einer Schlussfolgerung.
            </P>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">#</th>
                    <th className="text-left py-2 font-medium text-foreground">Schiene</th>
                    <th className="text-left py-2 font-medium text-foreground">Methode</th>
                    <th className="text-left py-2 font-medium text-foreground">Wissenschaftliche Basis</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border/30"><td className="py-2">1</td><td>EDNA</td><td>13D-Verhaltensvektor + Kosinus-Ähnlichkeit</td><td>Keystroke Dynamics, Verhaltensbiometrie</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">2</td><td>Chladni</td><td>Kymatische Frequenzvisualisierung</td><td>Ernst Chladni (1787), Modenanalyse</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">3</td><td>ePsychogram</td><td>Frequenzbandanalyse → 5D-Psychovektor</td><td>Algorithmische Musiktherapie</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">4</td><td>Adversarial Waldo</td><td>Bayessche Falsifikation (5 Angriffe)</td><td>Bayes'sches Theorem, Popper-Falsifikation</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">5</td><td>Temporal Context</td><td>5D-Stimmungsvektor + Kontexterkennung</td><td>Circadiane Rhythmik, Zeitreihenanalyse</td></tr>
                  <tr><td className="py-2">6</td><td>Community Guardian</td><td>k-Means-Clustering + Populationsbaseline</td><td>Statistische Populationsanalyse</td></tr>
                </tbody>
              </table>
            </div>
            <P>
              <strong>Angestrebte Wiedererkennung: ≥99.998%</strong> — Dies ist ein <em>Designziel</em>, keine Garantie. Die tatsächliche Erkennungsrate hängt von der individuellen Verhaltensstabilität, der Datenqualität und der Dauer der Lernphase ab. Die 99.998% ergeben sich aus der theoretischen Kombination von 6 unabhängigen Schienen mit je ≥99.5% Einzelgenauigkeit (1 − (1−0.995)⁶ ≈ 0.99999…). In der Praxis sind die Schienen nicht vollständig unabhängig, weshalb konservativ ≥99.998% angestrebt wird.
            </P>
          </Section>

          {/* ─── 4. EDNA ─── */}
          <Section num="4" title="Schiene 1: EDNA — Verhaltensbiometrische Identität">
            <P>
              <strong>EDNA (Electronic DNA)</strong> ist die Kernanalyse-Engine. Sie erstellt einen 13-dimensionalen Verhaltensvektor aus Echtzeit-Interaktionssignalen, die auf jedem Gerät (PC, Mac, iPhone, Android) identisch erfasst werden.
            </P>

            <SubSection title="13D-Verhaltensvektor">
              <P>Jede Dimension erfasst einen spezifischen Aspekt menschlicher Interaktion:</P>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Dimension</th>
                      <th className="text-left py-2 font-medium text-foreground">Signal</th>
                      <th className="text-left py-2 font-medium text-foreground">Gewicht</th>
                      <th className="text-left py-2 font-medium text-foreground">Beschreibung</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">1</td><td>timingDistribution</td><td className="text-destructive/60 italic">██ ©</td><td>Verteilung der Inter-Event-Zeitintervalle</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">2</td><td>timingEntropy</td><td className="text-destructive/60 italic">██ ©</td><td>Shannon-Entropie der Zeitverteilung</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">3</td><td>autocorrelation</td><td className="text-destructive/60 italic">██ ©</td><td>Autokorrelation der Event-Sequenz</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">4</td><td>naturalDrift</td><td className="text-destructive/60 italic">██ ©</td><td>Natürliche Drift der Interaktionsmuster</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">5</td><td>corrections</td><td className="text-destructive/60 italic">██ ©</td><td>Korrekturmuster (Rücktaste, Undo)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">6</td><td>typingBursts</td><td className="text-destructive/60 italic">██ ©</td><td>Burst-Muster bei Texteingabe</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">7</td><td>eventRate</td><td className="text-destructive/60 italic">██ ©</td><td>Interaktionsfrequenz (Events/Sekunde)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">8</td><td>speedVariation</td><td className="text-destructive/60 italic">██ ©</td><td>Geschwindigkeitsvarianz der Eingabe</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">9</td><td>scrollBehavior</td><td className="text-destructive/60 italic">██ ©</td><td>Scrollmuster und -geschwindigkeit</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">10</td><td>readingPauses</td><td className="text-destructive/60 italic">██ ©</td><td>Lesepausen-Verteilung</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">11</td><td>pathCurvature</td><td className="text-destructive/60 italic">██ ©</td><td>Krümmung der Interaktionspfade</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">12</td><td>clickDuration</td><td className="text-destructive/60 italic">██ ©</td><td>Dauer von Klick-/Touch-Events</td></tr>
                    <tr><td className="py-1.5">13</td><td>interactionMap</td><td className="text-destructive/60 italic">██ ©</td><td>Räumliche Verteilung der Interaktionen</td></tr>
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={4} className="py-2 text-[9px] text-destructive/50 italic">██ © = Proprietäre Gewichtung — geschütztes Geschäftsgeheimnis nach BSL-1.1 · © Sebastian Kläy</td></tr>
                  </tfoot>
                </table>
              </div>
            </SubSection>

            <SubSection title="Mathematisches Fundament: Gewichtete Kosinus-Ähnlichkeit">
              <P>
                Die Wiedererkennung basiert auf der <strong>gewichteten Kosinus-Ähnlichkeit</strong> (Cosine Similarity) zweier Verhaltensvektoren. Diese Metrik misst den Winkel zwischen zwei Vektoren im hochdimensionalen Raum und ist robust gegenüber Skalierungsunterschieden:
              </P>
              <div className="bank-card p-4 space-y-3 text-xs font-mono text-muted-foreground overflow-x-auto">
                <div className="text-primary font-semibold text-sm mb-2">Gewichtete Kosinus-Ähnlichkeit</div>
                <pre className="whitespace-pre-wrap">{`Gegeben: Signalvektor S = [s₁, s₂, ..., s₁₃]
         Gewichte W = [w₁, w₂, ..., w₁₃]  ← proprietär ©

Gewichteter Vektor: V = [s₁·w₁, s₂·w₂, ..., s₁₃·w₁₃]

Kosinus-Ähnlichkeit:
           Σ(Aᵢ · Bᵢ)
cos(θ) = ─────────────────
         √Σ(Aᵢ²) · √Σ(Bᵢ²)

Schwellenwert: cos(θ) ≥ ██████  ← proprietär ©`}</pre>
              </div>
              <P>
                Die Kosinus-Ähnlichkeit ist eine etablierte Metrik in der Informationssuche und Biometrie. Sie liefert Werte im Bereich [−1, 1], wobei 1 identische Richtung bedeutet. Der Schwellenwert von 0.88 wurde empirisch gewählt um False Positives und False Negatives auszubalancieren — vergleichbar mit den Schwellenwerten in der Keystroke-Dynamics-Forschung.
              </P>
              <Ref url="https://pmc.ncbi.nlm.nih.gov/articles/PMC9105156/" title="Kasprowski et al. (2022): Biometric Identification Based on Keystroke Dynamics" journal="Sensors, 22(9):3158" />
              <Ref url="https://arxiv.org/pdf/2004.03627" title="Acien et al. (2020): TypeNet — Scaling up Keystroke Biometrics" journal="arXiv:2004.03627" />
            </SubSection>

            <SubSection title="Adaptive Identität — Exponential Moving Average">
              <P>
                Nach der Genesis-Phase (Erstidentifikation) bleibt die Identität <strong>lebendig</strong>. Jeder Besuch verfeinert den Identitätsvektor via Exponential Moving Average (EMA):
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`V_neu = V_alt · (1 − α) + V_aktuell · α

Adaptationsrate α:
  α₀ = ██████  (anfangs, erste Besuche)    ← proprietär ©
  α sinkt logarithmisch über die Lebensdauer
  Exakte Formel: ██████████████████████████  ← proprietär ©

Prinzip: Frühe Daten haben grösseren Einfluss,
spätere Besuche verfeinern marginal.`}</pre>
              </div>
              <P>
                Dieses Verfahren ist mathematisch äquivalent zu einem <strong>exponentiell gewichteten gleitenden Durchschnitt</strong>, einer Standardmethode in der Zeitreihenanalyse. Der logarithmisch sinkende Lernfaktor stellt sicher, dass frühe Daten grösseren Einfluss haben, während spätere Besuche die Identität nur noch marginal anpassen — analog zum Prinzip der Bayesschen Aktualisierung mit zunehmender a-priori-Sicherheit.
              </P>
            </SubSection>

            <SubSection title="Eigenschaften">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Zero-Knowledge</strong> — Keine Verhaltensdaten verlassen das Gerät. Alle Analysen lokal.</li>
                <li><strong>Passwortlos</strong> — Verhalten ist der Ausweis. Nichts zu merken oder verwalten.</li>
                <li><strong>Geräteunabhängig</strong> — Nur universelle Signale, identisch auf PC/Mac/iPhone/Android.</li>
                <li><strong>Deterministisch</strong> — Gleiches Verhaltensmuster → gleiche Identität.</li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 5. CHLADNI ─── */}
          <Section num="5" title="Schiene 2: Chladni-Visualisierung — Kymatische Frequenzanalyse">
            <P>
              Die Verhaltensvektoren werden als <strong>Chladni-Muster</strong> visualisiert — ein physikalisches Phänomen, bei dem Partikel auf einer vibrierenden Platte geometrische Muster bilden. Ernst Chladni beschrieb dieses Phänomen erstmals 1787 in seiner Arbeit «Entdeckungen über die Theorie des Klanges».
            </P>
            <P>
              Das System transformiert den 13D-Verhaltensvektor in ein Frequenzspektrum und berechnet die dominanten Schwingungsmoden. Jeder Mensch erzeugt ein visuell einzigartiges Muster, da die Moden direkt von den individuellen Verhaltensfrequenzen abhängen.
            </P>

            <SubSection title="Mathematische Transformation">
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Chladni-Formel (vereinfacht):
z(x, y) = A · [cos(nπx/L) · cos(mπy/L) ± cos(mπx/L) · cos(nπy/L)]

Wobei:
  n, m = Schwingungsmoden (abgeleitet aus dem Verhaltensvektor)
  L = Plattendimension (normiert)
  A = Amplitude (proportional zur Signalstärke)

Die Moden (n, m) werden aus den 13 Verhaltensdimensionen
via Frequenzzerlegung (FFT-analog) berechnet.`}</pre>
              </div>
              <P>
                Die resultierenden Muster sind physikalisch berechenbar und reproduzierbar — bei gleichem Eingangsvektor entsteht immer das gleiche Muster. Die Eindeutigkeit der Muster steigt mit der Anzahl der Moden, analog zur Fourier-Reihe.
              </P>
              <Ref url="https://www.mdpi.com/1099-4300/26/3/264" title="Exploration of Resonant Modes for Circular and Polygonal Chladni Plates" journal="Entropy, 26(3):264, 2024" />
              <Ref url="https://www.researchgate.net/publication/380052462" title="Wani et al. (2024): Chladni Plate and Chladni Patterns — A Research Review" journal="Springer, Artificial Intelligence and Sustainable Computing, pp.569-588" />
            </SubSection>
          </Section>

          {/* ─── 6. EPSYCHOGRAM ─── */}
          <Section num="6" title="Schiene 3: ePsychogram — Algorithmische Musiktherapie-Analyse">
            <P>
              Das ePsychogram führt wöchentliche algorithmische <strong>Musiktherapie-Analysen</strong> der Verhaltensfrequenzmuster durch. Die Chladni-Frequenzen werden in psychologische Frequenzbänder zerlegt — analog zur Elektroenzephalographie (EEG), aber auf Verhaltensebene statt neuronaler Ebene.
            </P>

            <SubSection title="Frequenzbandzerlegung">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Band</th>
                      <th className="text-left py-2 font-medium text-foreground">Normierter Bereich</th>
                      <th className="text-left py-2 font-medium text-foreground">Interpretation</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Delta</td><td>0.00 – 0.15</td><td>Grundlegende Verhaltensrhythmen, Ruhezustand</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Theta</td><td>0.15 – 0.30</td><td>Kreative Phasen, Übergangsverhalten</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Alpha</td><td>0.30 – 0.50</td><td>Entspannte Aufmerksamkeit, Flow</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Beta</td><td>0.50 – 0.80</td><td>Aktive Verarbeitung, konzentrierte Arbeit</td></tr>
                    <tr><td className="py-1.5 font-mono">Gamma</td><td>0.80 – 1.00</td><td>Hohe kognitive Last, komplexe Aufgaben</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="5D-Psychovektor">
              <P>Aus der Frequenzbandanalyse und Resonanzmessung wird ein 5-dimensionaler psychologischer Profilvektor berechnet:</P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Psycho-Vektor P = [ES, CR, SR, FC, AR]

ES = Emotionale Stabilität
   = f(Alpha-Bandenergie, Resonanz, Delta-Energie)
   Exakte Koeffizienten: ██████████████████  ← proprietär ©

CR = Kognitiver Rhythmus
   = f(Beta-Bandenergie, harmonische Regularität, Datenmenge)
   Exakte Koeffizienten: ██████████████████  ← proprietär ©

SR = Stressresilienz
   = f(Gamma-Bandenergie, Resonanz, Theta-Bandenergie)
   Exakte Koeffizienten: ██████████████████  ← proprietär ©

FC = Flow-Kohärenz
   = f(Alpha-Bandenergie, Resonanz, Frequenzvariation)
   Exakte Koeffizienten: ██████████████████  ← proprietär ©

AR = Adaptationsrate
   = f(Resonanz-Halbzeitvergleich)
   Exakte Koeffizienten: ██████████████████  ← proprietär ©

Alle 5 Dimensionen ∈ [0, 1], berechnet aus gewichteten
Linearkombinationen der Frequenzbänder und Resonanzmuster.`}</pre>
              </div>
              <P>
                Jede Dimension liegt im Intervall [0, 1] und wird via <code className="text-xs bg-secondary px-1 rounded">clamp()</code> begrenzt. Der Psychovektor wird per keccak256 signiert und ist somit kryptographisch verifizierbar.
              </P>
            </SubSection>

            <SubSection title="Stress-Tests (Cold-Start Precision)">
              <P>
                Wöchentlich werden 20 Cold-Start-Tests durchgeführt: Das System startet bei null und muss innerhalb von &lt;2 Sekunden die Identität wiedererkennen. Alle drei Vektoren werden getestet:
              </P>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>EDNA-Vektor</strong> — Schwellenwert ≥ ██ % Kosinus-Ähnlichkeit <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Chladni-Vektor</strong> — Schwellenwert ≥ ██ % Kosinus-Ähnlichkeit <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Psycho-Vektor</strong> — Schwellenwert ≥ ██ % Kosinus-Ähnlichkeit <span className="text-destructive/50 text-[9px]">©</span></li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 7. WALDO ─── */}
          <Section num="7" title='Schiene 4: Adversarial Waldo — Bayessche Falsifikation'>
            <P>
              Der Adversarial Waldo ist ein <strong>aktives Falsifikationsinstrument</strong>, inspiriert von Karl Poppers Falsifikationismus: Eine Identität wird nicht «bewiesen», sondern es wird systematisch versucht, sie zu <em>widerlegen</em>. Nur wenn alle Widerlegungsversuche scheitern, steigt die Sicherheit.
            </P>

            <SubSection title="5 Angriffsstrategien">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">#</th>
                      <th className="text-left py-2 font-medium text-foreground">Angriff</th>
                      <th className="text-left py-2 font-medium text-foreground">Prüft</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">1</td><td>Micro-Drift</td><td>Sind die Vektoren über die historische Hüllkurve hinaus gedriftet?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">2</td><td>Temporal Anomaly</td><td>Weicht das Reaktions-Timing von der Baseline ab?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">3</td><td>Frequency Spectrum Shift</td><td>Hat sich die Chladni-Modenverteilung verändert?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">4</td><td>Behavioral Discontinuity</td><td>Gibt es plötzliche Sprünge in den Interaktionsmustern?</td></tr>
                    <tr><td className="py-1.5">5</td><td>Cross-Signal Decorrelation</td><td>Stimmen EDNA/Chladni/Psycho nicht mehr überein?</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Bayessche Sicherheitsakkumulation">
              <P>
                Die Sicherheit wird nach jedem Test via <strong>Bayes'sches Theorem</strong> aktualisiert:
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Bayes'sches Theorem:

            P(D|H) · P(H)
P(H|D) = ────────────────
               P(D)

Wobei:
  H = Hypothese: "Es ist dieselbe Person"
  D = Beobachtete Daten (Testresultat)
  P(H|D) = Posterior-Wahrscheinlichkeit (aktualisierte Sicherheit)
  P(D|H) = Likelihood (wie wahrscheinlich sind die Daten, wenn H wahr)
  P(H) = Prior (bisherige Sicherheit)

Jeder bestandene Angriff erhöht P(H|D).
Jeder fehlgeschlagene Angriff senkt P(H|D).

Ziel: P(H|D) ≥ ██████  ← proprietärer Schwellenwert ©`}</pre>
              </div>
              <P>
                Der bayessche Ansatz zur Identitätsverifikation ist wissenschaftlich etabliert. Die iterative Aktualisierung der Posterior-Wahrscheinlichkeit über mehrere tägliche Runden ermöglicht eine kontinuierliche Sicherheitssteigerung. Die Konvergenz auf den proprietären Schwellenwert benötigt typischerweise mehrere hundert erfolgreiche Tests.
              </P>
              <Ref url="https://ieeexplore.ieee.org/document/8909201" title="It is Probably Me: A Bayesian Approach to Weighting Digital Identity Sources" journal="IEEE ARES 2019" />
              <Ref url="https://www.tandfonline.com/doi/full/10.1080/09515089.2023.2224379" title="Guess who? Identity attribution as Bayesian inference" journal="Philosophical Psychology, 2023" />
            </SubSection>

            <SubSection title="Testrhythmus">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>3 Runden pro Sitzung pro Tag</li>
                <li>Automatisch ausgelöst mit zufälligem Jitter (≥45s zwischen Runden)</li>
                <li>Manueller Auslöser ebenfalls möglich</li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 8. TEMPORAL ─── */}
          <Section num="8" title="Schiene 5: Temporal Context — Zeitliche Verhaltenskontexte">
            <P>
              Die Temporal-Context-Analyse erkennt <strong>kontextabhängige Verhaltensmuster</strong> über die gesamte Lernphase. Sie unterscheidet fünf Nutzungskontexte und berechnet einen 5-dimensionalen Stimmungsvektor.
            </P>

            <SubSection title="Kontexterkennung (5 Kategorien)">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Kontext</th>
                      <th className="text-left py-2 font-medium text-foreground">Indikatoren</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">Home</td><td>Entspannte Interaktion, Abend-/Nachtstunden</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Work</td><td>Hohe Tippkadenz, Geschäftszeiten</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Transit</td><td>Kurze Bursts, hoher Scroll, geringe Interaktion</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Outdoor</td><td>Sehr geringe Interaktion, sporadisch</td></tr>
                    <tr><td className="py-1.5">Unknown</td><td>Unzureichende Daten zur Klassifikation</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="5D-Stimmungsvektor">
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Mood-Vektor M = [E, F, S, C, G]

E = Energy     (Aktivitätsniveau, 0–1)
F = Focus      (Konzentrationsgrösse, 0–1)
S = Stress     (Stressindikator, 0–1)
C = Calmness   (Gelassenheit, 0–1)
G = Engagement (Interaktionstiefe, 0–1)

Berechnung: Gewichtete Kombination aus Interaktionsfrequenz,
Tippgeschwindigkeit, Pausenverteilung und circadianer Phase.`}</pre>
              </div>
              <P>
                Der circadiane Rhythmus — die ~24-Stunden-Schwankung menschlicher Physiologie — beeinflusst nachweislich kognitive Leistung und Interaktionsmuster. Die Temporal-Context-Analyse nutzt diese natürlichen Schwankungen als zusätzliches Identitätsmerkmal.
              </P>
            </SubSection>

            <SubSection title="Wöchentliche Rapporte (3×/Woche)">
              <P>
                Die Schiene generiert 3 Rapporte pro Woche mit Stimmungstrends, dominanten Kontexten, Stressindikatoren und Fusionswerten aller 6 Schienen. Diese Rapporte fliessen in das ePsychogram (Schiene 3) ein.
              </P>
            </SubSection>
          </Section>

          {/* ─── 9. COMMUNITY GUARDIAN ─── */}
          <Section num="9" title='Schiene 6: Community Guardian — Populationsvergleich'>
            <P>
              Der Community Guardian vergleicht individuelle Verhaltensvektoren mit einer <strong>synthetischen Populationsbaseline</strong> (200 Samples). Ziel: Universelle menschliche Muster von <em>individuell einzigartigen</em> Merkmalen zu trennen.
            </P>

            <SubSection title="k-Means-Clustering">
              <P>
                Die Population wird via <strong>k-Means-Algorithmus</strong> in 5 kulturelle Cluster eingeteilt. k-Means minimiert die Within-Cluster-Summe der quadrierten Abweichungen (WCSS):
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`k-Means Objective:

         k
argmin  Σ   Σ  ||xⱼ − μᵢ||²
  μ    i=1 xⱼ∈Cᵢ

Wobei:
  k = ██ (Cluster-Anzahl)              ← proprietär ©
  Cᵢ = Cluster i
  μᵢ = Zentroid von Cluster i
  xⱼ = Verhaltensvektor j

Universelle Muster: Merkmale über Schwellenwert ██ %  ← proprietär ©
  → werden AUS der Identität HERAUSGEFILTERT

Individuelle Merkmale: unter Schwellenwert ██ %       ← proprietär ©
  → werden IN der Identität VERSTÄRKT`}</pre>
              </div>
              <P>
                Dieser Ansatz folgt dem Prinzip der <strong>Diskriminanzanalyse</strong>: Merkmale mit hoher Inter-Cluster-Varianz und niedriger Intra-Cluster-Varianz tragen am meisten zur Identitätsunterscheidung bei. Der k-Means-Algorithmus ist ein bewährtes unüberwachtes Lernverfahren.
              </P>
              <Ref url="https://www.publichealth.columbia.edu/research/population-health-methods/k-means-cluster-analysis" title="Columbia University: K-Means Cluster Analysis — Methoden-Übersicht" journal="Columbia Population Health Methods" />
            </SubSection>

            <SubSection title="Anthropologische Archetypen">
              <P>Basierend auf der Cluster-Zugehörigkeit und den individuellen Merkmalen wird ein Archetyp bestimmt: Explorer, Methodical, Contemplative, Social, Creative u.a. Diese Klassifikation hat rein deskriptiven Charakter.</P>
            </SubSection>
          </Section>

          {/* ─── 10. GENESIS PROTOCOL ─── */}
          <Section num="10" title="3-Zyklus Genesis-Protokoll — Zertifizierung C / B / A / A+">
            <P>
              Die Identitätsetablierung erfolgt über <strong>3 unabhängige Zyklen</strong>, die jeweils ~170 Besuche an ~170 verschiedenen Tagen umfassen. Der gesamte Prozess dauert <strong>ca. 3 Jahre</strong> und endet im bestmöglichen Fall mit einem A+ Gold-Zertifikat.
            </P>

            <SubSection title="Zertifikatsstufen">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Stufe</th>
                      <th className="text-left py-2 font-medium text-foreground">Bezeichnung</th>
                      <th className="text-left py-2 font-medium text-foreground">Anforderung</th>
                      <th className="text-left py-2 font-medium text-foreground">Zeitrahmen</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 text-primary font-medium">Standard C</td><td>Basis-Identität</td><td>Zyklus 1 abgeschlossen (~170 Tage)</td><td>~6 Monate</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 text-primary font-medium">Standard B</td><td>Verifizierte Identität</td><td>Zyklus 2 abgeschlossen</td><td>~12 Monate</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 text-accent font-medium">Standard A</td><td>Absolute Identität</td><td>Zyklus 3 abgeschlossen</td><td>~18 Monate</td></tr>
                    <tr><td className="py-2 text-accent font-medium">Standard A+</td><td>Gold — Zentralbank-Sicherheit</td><td>Post-Genesis Konvergenz</td><td>~3+ Jahre</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="A+ Gold — Anforderungen">
              <P>Das A+ Gold-Zertifikat wird <strong>nicht garantiert</strong> — es erfordert aussergewöhnliche Verhaltensstabilität über einen langen Zeitraum. Alle folgenden Bedingungen müssen <em>gleichzeitig</em> erfüllt sein:</P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>≥ ██ aufeinanderfolgende perfekte Matches</strong> (≥ ██ % Kosinus-Ähnlichkeit) <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>6-Schienen-Fusionsscore ≥ ██ %</strong> (alle 6 Schienen konvergieren) <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Stabilitätsscore ≥ ██ %</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Zero-Error-Streak ≥ ██ Erkennungen</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>≥ ██ Post-Genesis-Verfeinerungen</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
              </ol>
              <P>
                <em className="text-[10px] text-destructive/50">Alle Schwellenwerte und Zahlen sind proprietäre Geschäftsgeheimnisse (BSL-1.1 · © Sebastian Kläy). Die oben genannten Anforderungen beschreiben das Konzept, nicht die exakten Parameter.</em>
              </P>
              <P>
                Die Wahrscheinlichkeit, A+ Gold zu erreichen, hängt direkt von der individuellen Verhaltensstabilität ab. Nicht jeder Nutzer wird dieses Niveau erreichen — und genau das macht es wertvoll.
              </P>
            </SubSection>

            <SubSection title="Mathematische Konvergenz">
              <P>
                Die Konvergenz der 6-Schienen-Fusion folgt dem Gesetz der grossen Zahlen: Mit steigender Anzahl Beobachtungen nähert sich der empirische Mittelwert dem wahren Erwartungswert an. Die Varianz sinkt proportional zu 1/n, wobei n die Anzahl der Besuche ist.
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Fusionsscore F = Σ(wᵢ · Sᵢ) / Σ(wᵢ)

Wobei:
  Sᵢ = Score der Schiene i (i = 1..6)
  wᵢ = Gewicht der Schiene i

  Schiene 1 (EDNA):      w₁ = adaptive (Community Guardian)
  Schiene 2 (Chladni):    w₂ = adaptive
  Schiene 3 (ePsycho):    w₃ = adaptive
  Schiene 4 (Waldo):      w₄ = Bayessche Posterior
  Schiene 5 (Temporal):   w₅ = adaptive
  Schiene 6 (Guardian):   w₆ = Populationsgewicht

Varianz des Fusionsscores: Var(F) ∝ 1/n`}</pre>
              </div>
            </SubSection>

            <SubSection title="Alle Schienen laufen nach A+ weiter">
              <P>
                Nach Erreichen des A+ Gold-Zertifikats laufen alle 6 Analyse-Schienen unbegrenzt weiter. Die Identität wird stetig verfeinert und überwacht. Es gibt kein «Endstadium» — die Identität ist lebendig.
              </P>
            </SubSection>
          </Section>

          {/* ─── 11. CNSA ─── */}
          <Section num="11" title="Post-Quanten-Kryptographie (CNSA 2.0)">
            <P>
              Alle kryptographischen Operationen verwenden den <strong>NSA Commercial National Security Algorithm Suite 2.0</strong> (CNSA 2.0) Standard — denselben Standard, der für US-Nationalsicherheitssysteme vorgeschrieben ist.
            </P>
            <SubSection title="Eingesetzte Algorithmen">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Funktion</th>
                      <th className="text-left py-2 font-medium text-foreground">Algorithmus</th>
                      <th className="text-left py-2 font-medium text-foreground">Quantensicherheit</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">Hashing</td><td>SHA-512</td><td>Ja — Grover's Algorithmus reduziert auf 256-Bit-Sicherheit</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Verschlüsselung</td><td>AES-256-GCM</td><td>Ja — 128-Bit post-quantum Sicherheit</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Integrität</td><td>HMAC-SHA-512</td><td>Ja — 256-Bit post-quantum Sicherheit</td></tr>
                    <tr><td className="py-1.5">Signaturen</td><td>Hash-basiert (keccak256 + SHA-512)</td><td>Ja — nicht von Shor's Algorithmus betroffen</td></tr>
                  </tbody>
                </table>
              </div>
              <P>
                Die CNSA 2.0 Suite wurde von der NSA im September 2022 veröffentlicht und empfiehlt spezifisch diese symmetrischen Algorithmen als quantenresistent. Asymmetrische Verfahren (RSA, ECC) werden vermieden, da sie durch Shor's Algorithmus auf einem Quantencomputer gebrochen werden können.
              </P>
              <Ref url="https://media.defense.gov/2022/Sep/07/2003071834/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS_.PDF" title="NSA: CNSA 2.0 — Commercial National Security Algorithm Suite 2.0" journal="National Security Agency, September 2022" />
            </SubSection>
          </Section>

          {/* ─── 12. GASLESSTEXT ─── */}
          <Section num="12" title="Web4 GaslessText — EIP-712 Signaturen">
            <P>
              Das <strong>GaslessText</strong>-System ermöglicht <strong>100% gaslose, offline-fähige</strong> Identitätsverankerung mittels EIP-712 Typed Data Signatures — keine On-Chain-Transaktionen, keine Gebühren.
            </P>

            <SubSection title="Funktionsprinzip">
              <div className="bank-card p-4 space-y-2 text-xs font-mono text-muted-foreground">
                <div className="text-primary font-semibold text-sm mb-3">Web4 Vertrauensarchitektur</div>
                <div className="flex flex-col gap-1">
                  <span>1. Daten werden lokal gehasht (keccak256 + SHA-512 CNSA 2.0)</span>
                  <span>2. Hash wird mit EIP-712 Typed Data signiert (0 Gas)</span>
                  <span>3. Zertifikat = &#123; subject, dataHash, signature, timestamp, nonce, domain &#125;</span>
                  <span>4. Lokal gespeichert — verifizierbar von jedem, offline</span>
                </div>
              </div>
            </SubSection>

            <SubSection title="EIP-712 Standard">
              <P>
                EIP-712 definiert ein Verfahren zum Hashen und Signieren von strukturierten typisierten Daten. Es ist der etablierte Ethereum-Standard, der von Uniswap, OpenSea und allen grossen Protokollen für gaslose Genehmigungen verwendet wird.
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground overflow-x-auto">
                <pre className="whitespace-pre-wrap">{`Domain: {
  name: "Web4 Identity Anchor",
  version: "1",
  chainId: 8453,
  verifyingContract: "0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218"
}

Types: {
  IdentityProof: [
    { name: "subject",   type: "address" },
    { name: "dataHash",  type: "bytes32" },
    { name: "timestamp", type: "uint256" },
    { name: "nonce",     type: "uint256" }
  ]
}`}</pre>
              </div>
              <Ref url="https://eips.ethereum.org/EIPS/eip-712" title="EIP-712: Typed structured data hashing and signing" journal="Ethereum Improvement Proposals, 2017" />
            </SubSection>

            <SubSection title="System-Wallet">
              <div className="bank-card p-4 space-y-3 text-xs font-mono overflow-x-auto">
                <div className="text-primary font-semibold text-sm mb-2">System Wallet</div>
                <div className="space-y-2 text-muted-foreground">
                  <div>
                    <span className="text-foreground/70">Address: </span>
                    <a href="https://basescan.org/address/0xa8159DD0024067485D7CAe7c479EEc79191AfFA1" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                      0xa8159DD0024067485D7CAe7c479EEc79191AfFA1
                    </a>
                  </div>
                  <div>
                    <span className="text-foreground/70">Private Key: </span>
                    <span className="text-accent">🔒 Serverseitig gesichert (Edge Function)</span>
                  </div>
                  <div>
                    <span className="text-foreground/70">Anchor Contract: </span>
                    <a href="https://basescan.org/address/0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                      0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218
                    </a>
                  </div>
                  <div>
                    <span className="text-foreground/70">Chain: </span>
                    <span>Base (Chain ID 8453)</span>
                  </div>
                </div>
              </div>
            </SubSection>

            <SubSection title="Verifikationsprozess">
              <P>Jedes Web4-Identitätszertifikat kann von jedem verifiziert werden — ohne Blockchain-Verbindung:</P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Zertifikat-JSON (subject, dataHash, timestamp, nonce, signature) nehmen</li>
                <li>Signer-Adresse aus der EIP-712-Signatur wiederherstellen (ecrecover)</li>
                <li>Wiederhergestellte Adresse mit dem bekannten System-Signer vergleichen: <code className="text-xs bg-secondary px-1 rounded text-primary">0xa815…AfFA1</code></li>
                <li>Stimmen sie überein → Zertifikat ist authentisch und vom OpenOS-System ausgestellt</li>
              </ol>
            </SubSection>
          </Section>

          {/* ─── 13. ENTERPRISE ─── */}
          <Section num="13" title="Enterprise API — Preismodell">
            <P>
              Die OpenOS API befindet sich derzeit in der <strong>Beta-Phase</strong>. Alle API-Aufrufe sind während der Beta kostenlos. Nach der Beta gelten drei Preisstufen:
            </P>

            <SubSection title="Drei-Stufen-Preismodell (Post-Beta)">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Stufe</th>
                      <th className="text-left py-2 font-medium text-foreground">Dienst</th>
                      <th className="text-left py-2 font-medium text-foreground">Preisniveau</th>
                      <th className="text-left py-2 font-medium text-foreground">Verfügbarkeit</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30">
                      <td className="py-2">1</td>
                      <td><strong>Human Proof</strong> — Bot-Erkennung</td>
                      <td>Marktübliche Preise (Prepaid)</td>
                      <td className="text-accent">Beta: Kostenlos</td>
                    </tr>
                    <tr className="border-b border-border/30">
                      <td className="py-2">2</td>
                      <td><strong>Human Identity</strong> — Identifikation</td>
                      <td>Premium — über Marktpreis</td>
                      <td className="text-muted-foreground">Erst nach Beta (Genesis-Identitäten nötig)</td>
                    </tr>
                    <tr>
                      <td className="py-2">3</td>
                      <td><strong>Continuous A+ Verification</strong> — Echtzeit</td>
                      <td>Höchste Preisstufe</td>
                      <td className="text-muted-foreground">Erst nach Beta</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Warum Premium-Preise?">
              <P>
                Human Identity API-Aufrufe sind teurer als marktübliche Identitätsdienste, da das A+ Gold-Zertifikat ein über ~3 Jahre aufgebautes, kryptographisch verifiziertes Vertrauensniveau darstellt. Continuous A+ Verification — die stetige Echtzeitprüfung der Identität während des Surfens — ist die höchste verfügbare Sicherheitsstufe und entsprechend bepreist.
              </P>
            </SubSection>

            <SubSection title="Abrechnung">
              <P>
                Post-Beta: Prepaid-Guthaben. Jeder API-Aufruf wird einzeln abgerechnet. Keine Abonnements, keine Mindestmengen.
              </P>
            </SubSection>
          </Section>

          {/* ─── 14. REFERENCES ─── */}
          <Section num="14" title="Mathematische Grundlagen & Quellenverzeichnis">
            <P>Die folgenden wissenschaftlichen Arbeiten und Standards bilden die theoretische Grundlage des OpenOS-Protokolls:</P>

            <SubSection title="Verhaltensbiometrie & Keystroke Dynamics">
              <div className="space-y-3">
                <RefFull num="1" authors="Kasprowski, P., Borowska, Z., Harezlak, K." title="Biometric Identification Based on Keystroke Dynamics" journal="Sensors, 22(9):3158, 2022" url="https://pmc.ncbi.nlm.nih.gov/articles/PMC9105156/" />
                <RefFull num="2" authors="Acien, A., Morales, A., Vera-Rodriguez, R., Fierrez, J., Monaco, J.V." title="TypeNet: Scaling up Keystroke Biometrics" journal="arXiv:2004.03627, 2020" url="https://arxiv.org/abs/2004.03627" />
                <RefFull num="3" authors="Stragapede, G. et al." title="KVC-onGoing: Keystroke Verification Challenge" journal="arXiv:2412.20530, 2024" url="https://arxiv.org/abs/2412.20530" />
              </div>
            </SubSection>

            <SubSection title="Kymatik & Chladni-Muster">
              <div className="space-y-3">
                <RefFull num="4" authors="Wani, K. et al." title="Chladni Plate and Chladni Patterns — A Research Review of Theory, Modelling, Simulation and Engineering Applications" journal="Springer, AI and Sustainable Computing, pp.569-588, 2024" url="https://doi.org/10.1007/978-981-97-0327-2_42" />
                <RefFull num="5" authors="Müller, T. et al." title="Exploration of Resonant Modes for Circular and Polygonal Chladni Plates" journal="Entropy, 26(3):264, 2024" url="https://www.mdpi.com/1099-4300/26/3/264" />
              </div>
            </SubSection>

            <SubSection title="Bayessche Identitätsinferenz">
              <div className="space-y-3">
                <RefFull num="6" authors="Snowden, A." title="It is Probably Me: A Bayesian Approach to Weighting Digital Identity Sources" journal="IEEE ARES 2019" url="https://ieeexplore.ieee.org/document/8909201" />
                <RefFull num="7" authors="Filosofie" title="Guess who? Identity attribution as Bayesian inference" journal="Philosophical Psychology, 2023" url="https://www.tandfonline.com/doi/full/10.1080/09515089.2023.2224379" />
              </div>
            </SubSection>

            <SubSection title="Clustering & Populationsanalyse">
              <div className="space-y-3">
                <RefFull num="8" authors="Columbia University" title="K-Means Cluster Analysis — Methods Overview" journal="Columbia Population Health Methods" url="https://www.publichealth.columbia.edu/research/population-health-methods/k-means-cluster-analysis" />
                <RefFull num="9" authors="Rabel, M. et al." title="Clustering of Health-Related Behavior Patterns and Demographics" journal="Frontiers in Public Health, 6:387, 2019" url="https://doi.org/10.3389/fpubh.2018.00387" />
              </div>
            </SubSection>

            <SubSection title="Kryptographie & Standards">
              <div className="space-y-3">
                <RefFull num="10" authors="National Security Agency (NSA)" title="CNSA 2.0 — Commercial National Security Algorithm Suite 2.0" journal="NSA, September 2022" url="https://media.defense.gov/2022/Sep/07/2003071834/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS_.PDF" />
                <RefFull num="11" authors="Bloemen, R., Logvinov, L., Evans, J." title="EIP-712: Typed structured data hashing and signing" journal="Ethereum Improvement Proposals, 2017" url="https://eips.ethereum.org/EIPS/eip-712" />
              </div>
            </SubSection>

            <SubSection title="Mathematische Methoden">
              <div className="space-y-3">
                <RefFull num="12" authors="—" title="Kosinus-Ähnlichkeit (Cosine Similarity)" journal="Standardmetrik in Information Retrieval und maschinellem Lernen" url="https://en.wikipedia.org/wiki/Cosine_similarity" />
                <RefFull num="13" authors="—" title="Exponential Moving Average (EMA)" journal="Zeitreihenanalyse — gewichtete Glättung" url="https://en.wikipedia.org/wiki/Exponential_smoothing" />
                <RefFull num="14" authors="—" title="Bayes'sches Theorem" journal="Grundlage der bayesschen Statistik" url="https://en.wikipedia.org/wiki/Bayes%27_theorem" />
              </div>
            </SubSection>
          </Section>

          {/* ─── 15. IP ─── */}
          <Section num="15" title="Geistiges Eigentum">
            <P>
              Das OpenOS / EDNA-Protokoll ist geschütztes geistiges Eigentum von <strong>Sebastian Kläy</strong>, lizenziert unter der <strong>Business Source License 1.1</strong> (BSL-1.1).
            </P>
            <SubSection title="Geschützte Technologien">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Das 6-Schienen-Verhaltensanalysesystem und die Signalgewichtung</li>
                <li>Der Identitätskristallisationsalgorithmus und die Phasenübergangslogik</li>
                <li>Das 3-Zyklus Genesis-Protokoll und die C/B/A/A+ Zertifizierungskette</li>
                <li>Die kymatik-basierte Identitätsvisualisierung (Chladni-Muster)</li>
                <li>Das bayessche Falsifikationsinstrument (Adversarial Waldo)</li>
                <li>Die geräteunabhängige Verhaltensabgleichung</li>
              </ul>
            </SubSection>
            <SubSection title="Patenthinweis">
              <P>
                Der Verhaltensidentitäts-Kristallisationsprozess, das 6-Schienen-Analysesystem und der geräteübergreifende Abgleichsalgorithmus können Gegenstand hängiger Patentanmeldungen sein. Kommerzielle Nutzung ohne Lizenz kann eine Verletzung darstellen.
              </P>
            </SubSection>
            <SubSection title="Lizenzierung">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Anwendungsfall</th>
                      <th className="text-left py-2 font-medium text-foreground">Erlaubt?</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2">Persönlich / Forschung / Bildung</td><td className="text-accent">✅ Kostenlos</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Interne Geschäftsnutzung</td><td className="text-accent">✅ Kostenlos</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Kommerzielles Produkt (Einbettung)</td><td className="text-destructive">❌ Lizenz erforderlich</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">SaaS / API-Dienst</td><td className="text-destructive">❌ Lizenz erforderlich</td></tr>
                    <tr><td className="py-2">Weiterverkauf / White-Labeling</td><td className="text-destructive">❌ Lizenz erforderlich</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>
            <P className="mt-4">
              <strong>Kontakt:</strong> Sebastian Kläy — sebklay@me.com
            </P>
          </Section>

          {/* Footer */}
          <footer className="border-t border-border/50 pt-8 text-center space-y-3">
            <div className="text-[10px] font-mono text-muted-foreground">
               <p>OpenOS Protocol by Sebastian Kläy</p>
               <p>SEBKLAEY mint hash Agency · Bern, Schweiz</p>
               <p>Lizenziert unter BSL-1.1 · Alle Rechte vorbehalten</p>
               <p className="mt-2">© 2024–2026 Sebastian Kläy</p>
              <p className="mt-3 text-[9px] text-muted-foreground/60">
                Dieses Dokument beschreibt Designziele und angestrebte Eigenschaften. Alle Algorithmen, Schwellenwerte, Konstanten,
                Matching-Kriterien, Signalgewichte und kryptographischen Parameter sind proprietäre Geschäftsgeheimnisse.
                Die angestrebte Wiedererkennungsrate von ≥99.998% ist ein Designziel, keine Garantie.
              </p>
            </div>
          </footer>
        </article>
      </div>
    </>
  );
}

// ── Layout components ──

function Section({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs font-bold text-primary/50 shrink-0">{num}.</span>
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 mt-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  );
}

function P({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-sm text-muted-foreground leading-relaxed ${className || ""}`}>{children}</p>;
}

function Ref({ url, title, journal }: { url: string; title: string; journal: string }) {
  return (
    <div className="text-[10px] text-muted-foreground/70 mt-2 pl-3 border-l-2 border-primary/20">
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary/70 hover:underline">{title}</a>
      <span className="block italic">{journal}</span>
    </div>
  );
}

function RefFull({ num, authors, title, journal, url }: { num: string; authors: string; title: string; journal: string; url: string }) {
  return (
    <div className="text-xs text-muted-foreground pl-3 border-l-2 border-primary/20">
      <span className="font-mono text-primary/60">[{num}]</span>{" "}
      <span className="text-foreground/70">{authors}</span>
      <br />
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary/80 hover:underline">«{title}»</a>
      <br />
      <span className="italic text-[10px]">{journal}</span>
    </div>
  );
}
