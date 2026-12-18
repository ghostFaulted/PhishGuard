import { analyzeVisibleMessage } from "./analyze-message.js";

globalThis.PhishGuardEngine = { analyzeVisibleMessage };

declare global {
  // Exposed only inside the isolated content-script world.
  var PhishGuardEngine: {
    analyzeVisibleMessage: typeof analyzeVisibleMessage;
  };
}
