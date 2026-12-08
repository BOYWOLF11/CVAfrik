import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CVBuilderForm } from '@/components/cv-builder/cv-builder-form'
import { createClient } from '@/lib/supabase/server'
import { checkAndGetProfile } from '@/lib/supabase/profile'
import { PLANS } from '@/lib/types'
import { getEffectivePlan } from '@/lib/subscription'
import { templateCatalog } from '@/components/cv-builder/templates/cv-preview-collection'
import { canCreateCvWithPlan, canUseCvEditorFeature, CV_EDITOR_PLAN_LIMITS_ENABLED } from '@/lib/cv-editor-access'

export const metadata: Metadata = {
  title: 'Creer mon CV',
  description: 'Creez votre CV professionnel en quelques minutes avec notre editeur intuitif.',
}

interface PageProps {
  searchParams: Promise<{ template?: string; edit?: string }>
}

export default async function CVBuilderPage({ searchParams }: PageProps) {
  const params = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/connexion?redirect=/cv-builder')
  }

  if (params.edit) redirect(`/cv-editor?edit=${encodeURIComponent(params.edit)}`)

  // Get user profile
  const profile = await checkAndGetProfile(supabase, user.id)

  if (!profile) {
    redirect('/profil/modifier')
  }

  // Get the effective subscription before granting access to paid templates.
  const subscription = await getEffectivePlan(supabase, user.id)
  const plan = PLANS.find(p => p.id === subscription.planId) || PLANS[0]

  const requestedTemplateRaw = params.template || 'moderne'
  const templateExists = templateCatalog.some((item) => item.id === requestedTemplateRaw)
  const requestedTemplate = templateExists ? requestedTemplateRaw : 'moderne'
  const templateAllowed = templateExists && canUseCvEditorFeature(plan, ['pro', 'premium']) && (
    plan.limites.templates.includes('all') || plan.limites.templates.includes(requestedTemplate)
  ) || (templateExists && !CV_EDITOR_PLAN_LIMITS_ENABLED)

  if (CV_EDITOR_PLAN_LIMITS_ENABLED && !templateAllowed) {
    redirect('/tarifs?locked=template')
  }

  // Check if editing existing CV
  const canCreate = canCreateCvWithPlan(plan, profile.cvs_generes_ce_mois)

  if (!canCreate) {
    redirect('/tarifs?locked=cv')
  }

  return (
    <CVBuilderForm 
      profile={profile}
      plan={plan}
      existingCV={null}
      canCreate={canCreate}
      selectedTemplate={requestedTemplate}
    />
  )
}
