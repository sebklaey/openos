import { useEffect, useState } from "react";
import sdk from "@farcaster/frame-sdk";

export function useFarcaster() {
  const [isInMiniApp, setIsInMiniApp] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const context = await sdk.context;
        if (context) {
          setIsInMiniApp(true);
          // sdk.actions.ready() is called by FarcasterSplash component
        }
      } catch {
        // Not in a Farcaster client
      }
      setIsReady(true);
    };
    init();
  }, []);

  return { isInMiniApp, isReady, sdk };
}
