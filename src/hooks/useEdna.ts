import { useEffect, useRef, useState, useCallback } from "react";

export function useEdna() {
  const ednaRef = useRef<EDNAInstance | null>(null);
  const [proof, setProof] = useState<EDNAResult | null>(null);
  const [modes, setModes] = useState<EDNAMode[]>([]);
  const [field, setField] = useState<EDNAForceField | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/edna.js";
    script.onload = () => {
      const instance = new (window as any).EDNA();
      instance.observe(document);
      ednaRef.current = instance;
      setReady(true);
    };
    document.head.appendChild(script);

    return () => {
      ednaRef.current?.destroy();
      script.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const iv = setInterval(() => {
      if (!ednaRef.current) return;
      const p = ednaRef.current.getHumanProof();
      const m = ednaRef.current.getModes();
      const f = ednaRef.current.getForceField();
      setProof(p);
      setModes(m);
      setField(f);
    }, 600);
    return () => clearInterval(iv);
  }, [ready]);

  const getClassColor = useCallback((classification: string) => {
    switch (classification) {
      case "human": return "hsl(160, 100%, 40%)";
      case "likely_human": return "hsl(160, 70%, 50%)";
      case "uncertain": return "hsl(45, 90%, 55%)";
      case "likely_bot": return "hsl(20, 80%, 50%)";
      case "bot": return "hsl(0, 70%, 50%)";
      default: return "hsl(220, 10%, 40%)";
    }
  }, []);

  return { proof, modes, field, ready, getClassColor };
}
