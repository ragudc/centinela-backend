import { createLogger } from "@centinela/config";
import type { MessagingAdapter } from "./types.js";

const logger = createLogger("leads-service:messaging-noop");

export const noopMessagingAdapter: MessagingAdapter = {
  async send(input) {
    logger.info(
      { leadId: input.leadId, to: input.to, channel: input.channel },
      "MESSAGING_PROVIDER=none — no se envió ningún mensaje (noop adapter)",
    );
    return { providerMessageId: `noop-${Date.now()}` };
  },
};
