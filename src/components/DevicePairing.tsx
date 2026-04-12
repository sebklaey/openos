/**
 * DevicePairing — Cross-Device QR Pairing for shared identity
 * 
 * Shows QR code on primary device. Second device scans to pair.
 * Both devices collect biometric data for the same identity.
 * One genesis per device per cycle (C/B/A).
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { getStableHardwareDNA, detectDeviceType } from "@/lib/hardware-dna";
import { Smartphone, Monitor, QrCode, Camera, Check, Link2, Shield, Loader2, X } from "lucide-react";

interface DevicePairingProps {
  identityHash: string;
}

type PairingState = "idle" | "generating" | "showing_qr" | "scanning" | "polling" | "paired" | "error";

interface PairedDevice {
  device_hash: string;
  device_name: string;
  is_primary: boolean;
  current_cycle: number;
  certificates_earned: any[];
  last_seen: string;
}

export default function DevicePairing({ identityHash }: DevicePairingProps) {
  const [state, setState] = useState<PairingState>("idle");
  const [pairingCode, setPairingCode] = useState("");
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [error, setError] = useState("");
  const [scannerActive, setScannerActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load paired devices
  const loadDevices = useCallback(async () => {
    if (!identityHash) return;
    try {
      const { data } = await supabase.functions.invoke("device-pairing", {
        body: { action: "list_devices", identity_hash: identityHash },
      });
      if (data?.devices) setDevices(data.devices);
    } catch {}
  }, [identityHash]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  // Generate QR pairing code
  const generatePairing = async () => {
    setState("generating");
    setError("");
    try {
      const deviceHash = await getStableHardwareDNA();
      const deviceType = detectDeviceType();
      const { data, error: err } = await supabase.functions.invoke("device-pairing", {
        body: {
          action: "create_pairing",
          identity_hash: identityHash,
          device_hash: deviceHash,
          device_name: `${deviceType === "mobile" ? "📱" : "💻"} ${deviceType} (${navigator.platform?.slice(0, 10)})`,
        },
      });
      if (err || !data?.pairing_code) {
        setState("error");
        setError("Pairing code could not be created");
        return;
      }
      setPairingCode(data.pairing_code);
      setState("showing_qr");
      startPolling(data.pairing_code);
    } catch {
      setState("error");
      setError("Verbindungsfehler");
    }
  };

  // Poll for pairing acceptance
  const startPolling = (code: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await supabase.functions.invoke("device-pairing", {
          body: { action: "check_pairing", pairing_code: code },
        });
        if (data?.accepted) {
          setState("paired");
          if (pollRef.current) clearInterval(pollRef.current);
          loadDevices();
        }
      } catch {}
    }, 3000);
  };

  // Start camera for QR scanning
  const startScanner = async () => {
    setState("scanning");
    setError("");
    setScannerActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      // Use BarcodeDetector if available, else manual input fallback
      if ("BarcodeDetector" in window) {
        const detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
        scanIntervalRef.current = setInterval(async () => {
          if (!videoRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            for (const barcode of barcodes) {
              const code = extractPairingCode(barcode.rawValue);
              if (code) {
                stopScanner();
                await acceptPairing(code);
                return;
              }
            }
          } catch {}
        }, 500);
      }
    } catch {
      setState("error");
      setError("Kamera-Zugriff verweigert");
      setScannerActive(false);
    }
  };

  const extractPairingCode = (value: string): string | null => {
    if (!value) return null;
    // QR contains: openos-pair:XXXXXXXX
    const match = value.match(/openos-pair:([A-Z0-9]{8})/);
    return match ? match[1] : null;
  };

  const stopScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
    setScannerActive(false);
  };

  // Accept pairing from scanned code — propagates canonical identity to this device
  const acceptPairing = async (code: string) => {
    setState("polling");
    try {
      const deviceHash = await getStableHardwareDNA();
      const deviceType = detectDeviceType();
      const { data, error: err } = await supabase.functions.invoke("device-pairing", {
        body: {
          action: "accept_pairing",
          pairing_code: code,
          device_hash: deviceHash,
          device_name: `${deviceType === "mobile" ? "📱" : "💻"} ${deviceType} (${navigator.platform?.slice(0, 10)})`,
        },
      });
      if (err || data?.error) {
        setState("error");
        setError(data?.error || "Pairing fehlgeschlagen");
        return;
      }

      // ── CRITICAL: Adopt the primary device's canonical identity_hash ──
      // This ensures both devices use the EXACT same identity for wallet, tokens, staking, etc.
      if (data?.canonical_identity_hash) {
        const { scopedGet, scopedSet } = await import("@/lib/scoped-storage");
        const currentHash = scopedGet("openos_identity_hash");
        if (currentHash !== data.canonical_identity_hash) {
          console.log(`[DevicePairing] Adopting canonical identity: ${data.canonical_identity_hash.slice(0, 16)}… (was: ${currentHash?.slice(0, 16)}…)`);
          scopedSet("openos_identity_hash", data.canonical_identity_hash);
          // Update Genesis Lock to match the primary device's EDNA name
          if (data.primary_edna_name) {
            const { getDeviceGenesisLock, setDeviceGenesisLock } = await import("@/lib/hardware-dna");
            const lock = getDeviceGenesisLock();
            if (lock) {
              setDeviceGenesisLock(
                lock.humanId,
                lock.deviceHash,
                lock.canonicalHash || "",
                [...new Set([...(lock.legacyHashes || []), currentHash || ""])],
                data.primary_edna_name,
              );
              console.log(`[DevicePairing] Genesis lock updated to primary EDNA: "${data.primary_edna_name}"`);
            }
          }
        }
      }

      setState("paired");
      loadDevices();
    } catch {
      setState("error");
      setError("Verbindungsfehler");
    }
  };

  // Manual code entry fallback
  const [manualCode, setManualCode] = useState("");
  const handleManualPair = async () => {
    if (manualCode.length >= 8) {
      stopScanner();
      await acceptPairing(manualCode.toUpperCase());
    }
  };

  // Cleanup
  useEffect(() => {
    return () => {
      stopScanner();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  if (!identityHash) return null;

  const qrValue = `openos-pair:${pairingCode}`;

  return (
    <div className="bank-card p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Link2 className="h-4 w-4 text-accent" />
        <span className="text-[11px] font-semibold tracking-wider uppercase text-foreground">
          Connect Devices
        </span>
        <span className="ml-auto text-[9px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
          {devices.length} Device{devices.length !== 1 ? "s" : ""}
        </span>
      </div>

      <p className="text-[10px] text-muted-foreground leading-relaxed">
        Connect multiple devices to collect biometric data from the same person.
        Each device goes through its own genesis moment per cycle (C/B/A).
      </p>

      {/* Paired Devices List */}
      {devices.length > 0 && (
        <div className="space-y-1.5">
          {devices.map((d, i) => (
            <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/50 border border-border/30">
              {d.device_name.includes("mobile") ? (
                <Smartphone className="h-3.5 w-3.5 text-accent" />
              ) : (
                <Monitor className="h-3.5 w-3.5 text-accent" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-medium text-foreground truncate">{d.device_name}</div>
                <div className="text-[8px] font-mono text-muted-foreground">
                  Zyklus {d.current_cycle}/3 · {d.is_primary ? "Primär" : "Gekoppelt"}
                </div>
              </div>
              {d.is_primary && (
                <Shield className="h-3 w-3 text-accent/60" />
              )}
              <div className="flex gap-0.5">
                {["C", "B", "A"].map((cert, ci) => (
                  <span
                    key={cert}
                    className={`text-[7px] font-bold w-4 h-4 rounded flex items-center justify-center ${
                      (d.certificates_earned as any[])?.length > ci
                        ? "bg-accent text-accent-foreground"
                        : "bg-muted text-muted-foreground/40"
                    }`}
                  >
                    {cert}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      {state === "idle" && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={generatePairing}
            className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-border/50 bg-secondary/30 hover:bg-secondary/60 transition-all"
          >
            <QrCode className="h-5 w-5 text-accent" />
            <span className="text-[9px] font-semibold tracking-wider uppercase text-foreground">
              QR anzeigen
            </span>
            <span className="text-[8px] text-muted-foreground">
              This Device
            </span>
          </button>
          <button
            onClick={startScanner}
            className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-border/50 bg-secondary/30 hover:bg-secondary/60 transition-all"
          >
            <Camera className="h-5 w-5 text-accent" />
            <span className="text-[9px] font-semibold tracking-wider uppercase text-foreground">
              QR scannen
            </span>
            <span className="text-[8px] text-muted-foreground">
              Pair New Device
            </span>
          </button>
        </div>
      )}

      {/* QR Code Display */}
      {state === "showing_qr" && (
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="p-3 rounded-xl bg-white">
            <QRCodeSVG value={qrValue} size={180} level="M" />
          </div>
          <div className="text-center">
            <div className="font-mono text-sm font-bold tracking-[0.3em] text-foreground">
              {pairingCode}
            </div>
            <div className="text-[9px] text-muted-foreground mt-1">
              Scan this code with your other device
            </div>
            <div className="flex items-center justify-center gap-1 mt-2">
              <Loader2 className="h-3 w-3 animate-spin text-accent" />
              <span className="text-[8px] text-accent">Warte auf Kopplung…</span>
            </div>
          </div>
          <button
            onClick={() => { setState("idle"); if (pollRef.current) clearInterval(pollRef.current); }}
            className="text-[9px] text-muted-foreground hover:text-foreground transition-colors"
          >
            ✕ Abbrechen
          </button>
        </div>
      )}

      {/* Camera Scanner */}
      {state === "scanning" && (
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-full max-w-[250px] aspect-square rounded-xl overflow-hidden border-2 border-accent/30 bg-black">
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
              muted
            />
            <div className="absolute inset-0 border-[3px] border-accent/40 rounded-xl pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border-2 border-accent rounded-lg pointer-events-none" />
          </div>
          
          {/* Manual code input fallback */}
          <div className="w-full space-y-2">
            <div className="text-[9px] text-center text-muted-foreground">
              Oder Code manuell eingeben:
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={e => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
                placeholder="XXXXXXXX"
                maxLength={8}
                className="flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 font-mono text-xs text-center tracking-[0.2em] text-foreground placeholder:text-muted-foreground/40"
              />
              <button
                onClick={handleManualPair}
                disabled={manualCode.length < 8}
                className="px-3 py-1.5 rounded-lg bg-accent text-accent-foreground text-[10px] font-semibold disabled:opacity-30 transition-all"
              >
                Koppeln
              </button>
            </div>
          </div>

          <button
            onClick={() => { stopScanner(); setState("idle"); }}
            className="text-[9px] text-muted-foreground hover:text-foreground transition-colors"
          >
            ✕ Abbrechen
          </button>
        </div>
      )}

      {/* Polling / Processing */}
      {state === "polling" && (
        <div className="flex flex-col items-center gap-2 py-4">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
          <span className="text-[10px] text-muted-foreground">Processing pairing…</span>
        </div>
      )}

      {/* Success */}
      {state === "paired" && (
        <div className="flex flex-col items-center gap-2 py-3">
          <div className="h-10 w-10 rounded-full bg-accent/20 flex items-center justify-center">
            <Check className="h-5 w-5 text-accent" />
          </div>
          <span className="text-[11px] font-semibold text-accent">Device successfully paired!</span>
          <span className="text-[9px] text-muted-foreground text-center">
            Both devices now collect biometric data for the same identity.
          </span>
          <button
            onClick={() => { setState("idle"); loadDevices(); }}
            className="mt-1 text-[9px] text-accent hover:underline"
          >
            Fertig
          </button>
        </div>
      )}

      {/* Error */}
      {state === "error" && (
        <div className="flex flex-col items-center gap-2 py-3">
          <div className="h-10 w-10 rounded-full bg-destructive/20 flex items-center justify-center">
            <X className="h-5 w-5 text-destructive" />
          </div>
          <span className="text-[10px] text-destructive">{error}</span>
          <button
            onClick={() => setState("idle")}
            className="text-[9px] text-muted-foreground hover:text-foreground"
          >
            Try again
          </button>
        </div>
      )}

      {/* Generating */}
      {state === "generating" && (
        <div className="flex flex-col items-center gap-2 py-4">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
          <span className="text-[10px] text-muted-foreground">Code wird generiert…</span>
        </div>
      )}

      {/* Info */}
      <div className="pt-2 border-t border-border/30">
        <div className="text-[8px] text-muted-foreground/70 leading-relaxed space-y-0.5">
          <p>◈ Jedes Gerät durchläuft eigenständig alle 3 Genesis-Zyklen</p>
          <p>◈ Biometrische Daten werden geräteübergreifend fusioniert</p>
          <p>◈ 1 Genesis-Moment pro Gerät · pro Zyklus · C/B/A Zertifikate</p>
        </div>
      </div>
    </div>
  );
}
