import { findPlan, isProjectId, type Bhk, type ProjectId } from '@/content/projects';

export interface Selection {
  /** Active project view. null = general (both projects, nothing preselected). */
  view: ProjectId | null;
  bhk: Bhk;
  /** true once the buyer (or the URL) expressed a bedroom preference. */
  bhkChosen: boolean;
  /** Explicitly selected plan; always belongs to `view` or is null. */
  planId: string | null;
}

/** Reads ?project, ?bhk and ?plan. Unknown values fall back to the general view. */
export function parseSelection(params: URLSearchParams | Record<string, string | string[] | undefined>): Selection {
  const get = (k: string) => {
    if (params instanceof URLSearchParams) return params.get(k);
    const v = params[k];
    return Array.isArray(v) ? v[0] : v ?? null;
  };
  const project = get('project');
  const view = isProjectId(project) ? project : null;
  const bhkRaw = get('bhk');
  const bhk: Bhk = bhkRaw === '4' ? 4 : 3;
  const plan = findPlan(get('plan'));
  const planId = plan && view && plan.project === view ? plan.id : null;
  return { view, bhk: plan && planId ? plan.bhk : bhk, bhkChosen: bhkRaw === '3' || bhkRaw === '4' || !!planId, planId };
}

