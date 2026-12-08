import type { PlanConfig } from '@/lib/types'

/** Kept as a single switch so subscription rules can be restored after the editor phase. */
export const CV_EDITOR_PLAN_LIMITS_ENABLED = false

export function canUseCvEditorFeature(plan: PlanConfig, allowedPlans: string[]) {
  return !CV_EDITOR_PLAN_LIMITS_ENABLED || allowedPlans.includes(plan.id)
}

export function canCreateCvWithPlan(plan: PlanConfig, currentCount: number) {
  return !CV_EDITOR_PLAN_LIMITS_ENABLED || plan.limites.cvs_par_mois === null || currentCount < plan.limites.cvs_par_mois
}

