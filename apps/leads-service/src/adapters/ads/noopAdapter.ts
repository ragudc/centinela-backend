import { createLogger } from "@centinela/config";
import type { AudienceSyncAdapter } from "./types.js";

const logger = createLogger("leads-service:ads-noop");

export const noopAdsAdapter: AudienceSyncAdapter = {
  async syncAudience(input) {
    logger.info(
      { audienceName: input.audienceName, leadCount: input.leads.length },
      "Ninguna cuenta de ads configurada — no se sincronizó ninguna audiencia (noop adapter)",
    );
    return { externalAudienceId: `noop-${Date.now()}` };
  },
};
