import { createLogger } from "@centinela/config";
import type { EmailAdapter } from "./types.js";

const logger = createLogger("leads-service:email-noop");

export const noopEmailAdapter: EmailAdapter = {
  async send(input) {
    logger.info(
      { leadId: input.leadId, to: input.to, subject: input.subject },
      "EMAIL_PROVIDER=none — no se envió ningún correo (noop adapter)",
    );
    return { providerMessageId: `noop-${Date.now()}` };
  },
};
