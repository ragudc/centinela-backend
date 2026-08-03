import { createLogger } from "@centinela/config";
import { env } from "../../env.js";
import type { MessagingAdapter } from "./types.js";

const logger = createLogger("leads-service:messaging-twilio");

export const twilioAdapter: MessagingAdapter = {
  async send(input) {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_WHATSAPP_FROM) {
      throw new Error(
        "MESSAGING_PROVIDER=twilio requiere TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y TWILIO_WHATSAPP_FROM en .env",
      );
    }

    // Un mismo número de Twilio habilitado para WhatsApp normalmente también puede enviar
    // SMS — por eso se reutiliza TWILIO_WHATSAPP_FROM como remitente para ambos canales,
    // agregando el prefijo whatsapp: solo cuando corresponde.
    const from = input.channel === "whatsapp" ? `whatsapp:${env.TWILIO_WHATSAPP_FROM}` : env.TWILIO_WHATSAPP_FROM;
    const to = input.channel === "whatsapp" ? `whatsapp:${input.to}` : input.to;
    const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, From: from, Body: input.body }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      logger.error({ leadId: input.leadId, status: response.status }, "Twilio request failed");
      throw new Error(`Twilio respondió ${response.status}: ${body}`);
    }

    const json = (await response.json()) as { sid: string };
    logger.info({ leadId: input.leadId, providerMessageId: json.sid }, "Mensaje enviado vía Twilio");
    return { providerMessageId: json.sid };
  },
};
