import { useEffect, useState } from "react";
import sdk from "@farcaster/frame-sdk";
import { setHardwareDNAUserSalt } from "@/lib/hardware-dna";

export function useFarcaster() {
  const [isInMiniApp, setIsInMiniApp] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [fid, setFid] = useState<number | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const context = await sdk.context;
        if (context) {
          setIsInMiniApp(true);
          const userFid = (context as any)?.user?.fid;
          if (userFid) {
            setFid(userFid);
            // Each Farcaster user gets a unique hardware DNA via their FID
            setHardwareDNAUserSalt(`farcaster-${userFid}`);
            console.log(`[Farcaster] FID ${userFid} → unique hardware DNA salt set`);
          }
        }
      } catch {
        // Not in a Farcaster client
      }
      setIsReady(true);
    };
    init();
  }, []);

  return { isInMiniApp, isReady, fid, sdk };
}
