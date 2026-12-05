import type { Client, ClientReport } from "./api/contracts";

/** Live handoff is opt-in until backend authorization, provenance and verified report templates are integrated. */
export function sharingEnabled(report: ClientReport, client: Client, mode: string | undefined, enabled: string | undefined, demo: boolean): boolean {
  return enabled === "true" && mode === "live" && !demo && report.is_demo === false
    && !!report.client_id && report.client_id === client.id;
}

export function reportDestinations(client: Client, report: ClientReport) {
  if (!report.client_id || report.client_id !== client.id || !report.body.trim()) return { whatsapp: null, email: null };
  const phone = client.contact_whatsapp?.trim().replace(/[ ()-]/g, "") ?? "";
  const address = client.contact_email?.trim() ?? "";
  const whatsapp = /^\+[1-9]\d{6,14}$/.test(phone)
    ? "https://wa.me/" + phone.slice(1) + "?text=" + encodeURIComponent(report.body) : null;
  const email = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(address)
    ? "mailto:" + address + "?subject=" + encodeURIComponent("Saqr client report") + "&body=" + encodeURIComponent(report.body) : null;
  return { whatsapp, email };
}
