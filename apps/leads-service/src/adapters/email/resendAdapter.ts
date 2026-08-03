import { createLogger } from "@centinela/config";
import { env } from "../../env.js";
import type { EmailAdapter } from "./types.js";

const logger = createLogger("leads-service:email-resend");

export const resendEmailAdapter: EmailAdapter = {
  async send(input) {
    if (!env.EMAIL_API_KEY || !env.EMAIL_FROM_ADDRESS) {
      throw new Error(
        "EMAIL_PROVIDER=resend requiere EMAIL_API_KEY y EMAIL_FROM_ADDRESS configurados en .env",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.EMAIL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM_ADDRESS,
        to: input.to,
        subject: input.subject,
        html: input.html,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error({ leadId: input.leadId, status: response.status }, "Resend request failed");
      throw new Error(`Resend respondió ${response.status}: ${body}`);
    }

    const json = (await response.json()) as { id: string };
    logger.info({ leadId: input.leadId, providerMessageId: json.id }, "Email enviado vía Resend");
    return { providerMessageId: json.id };
  },
};
