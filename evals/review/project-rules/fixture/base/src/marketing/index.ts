export interface Campaign {
  id: string;
  name: string;
  subjectTemplate: string;
}

export function renderSubject(campaign: Campaign, firstName: string): string {
  return campaign.subjectTemplate.replace("{{firstName}}", firstName).slice(0, 60);
}
