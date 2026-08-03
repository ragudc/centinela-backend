export interface MessagingAdapter {
  send(input: {
    to: string;
    body: string;
    leadId: string;
    channel: "sms" | "whatsapp";
  }): Promise<{ providerMessageId: string }>;
}
