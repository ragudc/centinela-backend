export interface EmailAdapter {
  send(input: { to: string; subject: string; html: string; leadId: string }): Promise<{
    providerMessageId: string;
  }>;
}
