import { createLogger } from "@centinela/config";
import { env } from "../../env.js";
import type { MessagingAdapter } from "./types.js";

const logger = createLogger("leads-service:messaging-meta-whatsapp");

export const metaWhatsappCloudAdapter: MessagingAdapter = {
  async send(input) {
    if (input.channel !== "whatsapp") {
      throw new Error("El adaptador de Meta WhatsApp Cloud API solo soporta el canal whatsapp, no sms.");
    }
    if (!env.META_WHATSAPP_PHONE_NUMBER_ID || !env.META_WHATSAPP_ACCESS_TOKEN) {
      throw new Error(
        "MESSAGING_PROVIDER=meta_whatsapp_cloud requiere META_WHATSAPP_PHONE_NUMBER_ID y META_WHATSAPP_ACCESS_TOKEN en .env",
      );
    }

    // Nota: fuera de la ventana de 24h desde el último mensaje del usuario, Meta exige usar
    // una plantilla pre-aprobada ("template") en vez de texto libre ("text") — restricción
    // real de la plataforma. Este adaptador asume texto libre dentro de la ventana de 24h.
    const response = await fetch(
      `https://graph.facebook.com/v20.0/${env.META_WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.META_WHATSAPP_ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: input.to,
          type: "text",
          text: { body: input.body },
        }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      logger.error(
        { leadId: input.leadId, status: response.status },
        "Meta WhatsApp Cloud API request failed",
      );
      throw new Error(`Meta WhatsApp Cloud API respondió ${response.status}: ${body}`);
    }

    const json = (await response.json()) as { messages: Array<{ id: string }> };
    const providerMessageId = json.messages[0]?.id ?? "unknown";
    logger.info({ leadId: input.leadId, providerMessageId }, "Mensaje enviado vía Meta WhatsApp Cloud API");
    return { providerMessageId };
  },
};
