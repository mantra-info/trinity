import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { PROJECTS, isProjectId, type EnquiryProject, type ProjectId } from '@/content/projects';
import { serverConfig } from '@/config/server';

export interface BrochureOffer {
  project: ProjectId;
  projectName: string;
  /** true: approved PDF can be downloaded now. false: offer "Request brochure". */
  available: boolean;
  label: string;
}

export function brochurePath(project: ProjectId): string | null {
  const b = PROJECTS[project].brochure;
  if (!b) return null;
  const file = path.resolve(serverConfig.brochureDir, path.basename(b.file));
  return fs.existsSync(file) ? file : null;
}

export function brochureOffers(project: EnquiryProject): BrochureOffer[] {
  const ids: ProjectId[] = isProjectId(project) ? [project] : ['nova', 'lakeview'];
  return ids.map((id) => {
    const available = brochurePath(id) !== null;
    return {
      project: id,
      projectName: PROJECTS[id].name,
      available,
      label: available ? PROJECTS[id].brochure!.label : `${PROJECTS[id].name} brochure`,
    };
  });
}
