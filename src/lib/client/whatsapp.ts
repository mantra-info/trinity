import { PROJECTS, findPlan, type Bhk, type ProjectId } from '@/content/projects';

export interface WhatsAppSelection {
  project: ProjectId | null;
  bhk: Bhk | null;
  planId: string | null;
}

/** Builds the prefilled message from the buyer's actual selection. */
export function whatsappMessage(sel: WhatsAppSelection): string {
  const ask = 'Could you share the current price and available floors?';
  if (!sel.project) {
    return 'Hi Trinity, I’m comparing Trinity Nova in Kakkanad and Trinity Lakeview in Kundannoor. Could you help me choose and share current prices?';
  }
  const p = PROJECTS[sel.project];
  const plan = findPlan(sel.planId);
  if (plan && plan.project === sel.project) {
    return `Hi Trinity, I’m interested in ${plan.name} (${plan.bhk} BHK${plan.floorLabel ? `, ${plan.floorLabel.toLowerCase()}` : ''}) at ${p.shortName} in ${p.locality}. ${ask}`;
  }
  if (sel.bhk) return `Hi Trinity, I’m interested in the ${sel.bhk} BHK at ${p.shortName} in ${p.locality}. ${ask}`;
  return `Hi Trinity, I’m interested in ${p.name} in ${p.locality}. ${ask}`;
}

/** wa.me only pre-fills the text; the buyer must press send in WhatsApp. */
export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
