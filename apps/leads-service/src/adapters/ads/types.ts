export interface AudienceSyncAdapter {
  /** Sincroniza un segmento de leads (ya filtrado por consentimiento) como audiencia
   * personalizada en la plataforma de ads. Deliberadamente NO expone un método
   * launchCampaign — publicar una campaña real que gasta presupuesto está fuera del
   * scope de esta skill; requiere aprobación humana explícita como acción aparte. */
  syncAudience(input: {
    audienceName: string;
    leads: Array<{ email: string | null }>;
  }): Promise<{ externalAudienceId: string }>;
}
