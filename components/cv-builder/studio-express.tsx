The following error occurred while loading the extended type data file: Error in TypeData "Microsoft.PowerShell.DeserializingTypeConverter": Cannot create an instance of the type converter for type Microsoft.PowerShell.DeserializingTypeConverter due to exception: The type initializer for 'Microsoft.PowerShell.DeserializingTypeConverter' threw an exception..
'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, FileArchive, FileText, Lock, PencilLine, Sparkles, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { CVDonnees, PlanConfig } from '@/lib/types'
import { renderCvTemplate, templateCatalog } from './templates/cv-preview-collection'
import { canUseCvEditorFeature, CV_EDITOR_PLAN_LIMITS_ENABLED } from '@/lib/cv-editor-access'

interface StudioExpressProps {
  data: CVDonnees
  template: string
  plan: PlanConfig
  onTemplateChange: (template: string) => void
  onUseProfile: () => void
  onImport: (mode: 'pdf' | 'linkedin') => void
  onManualStart: () => void
}

const A4_WIDTH = 794
const A4_HEIGHT = 1123
const featuredTemplateIds = ['classique', 'moderne', 'tech']

const previewData: CVDonnees = {
  informations_personnelles: {
    prenom: 'Aïcha', nom: 'Kouassi', email: 'aicha.kouassi@email.com', telephone: '+229 01 00 00 00', adresse: 'Cotonou, Bénin', linkedin: 'linkedin.com/in/aicha-kouassi',
  },
  titre_professionnel: 'Chargée de projet digital',
  resume: 'Professionnelle organisée, orientée résultats et passionnée par la création de solutions utiles.',
  experiences: [{ id: 'studio-exp', poste: 'Chargée de projet', entreprise: 'Horizon Group', ville: 'Cotonou', pays: 'Bénin', date_debut: '2022-01', date_fin: '', en_cours: true, description: 'Coordination de projets digitaux, suivi des équipes et amélioration des processus.', realisations: ['Coordination de projets', 'Suivi des résultats'] }],
  formations: [{ id: 'studio-edu', diplome: 'Master en management', etablissement: 'Université Exemple', ville: 'Cotonou', pays: 'Bénin', date_debut: '2018-01', date_fin: '2021-01', en_cours: false }],
  competences: [{ id: 'studio-skill-a', nom: 'Gestion de projet', niveau: 'avance', categorie: 'technique' }, { id: 'studio-skill-b', nom: 'Communication', niveau: 'avance', categorie: 'soft_skill' }],
  langues: [{ id: 'studio-lang-a', nom: 'Français', niveau: 'natif' }, { id: 'studio-lang-b', nom: 'Anglais', niveau: 'courant' }],
  certifications: [],
  centres_interet: [],
}

function dataForPreview(data: CVDonnees): CVDonnees {
  return {
    ...previewData,
    ...data,
    informations_personnelles: { ...previewData.informations_personnelles, ...data.informations_personnelles },
    titre_professionnel: data.titre_professionnel || previewData.titre_professionnel,
    resume: data.resume || previewData.resume,
    experiences: data.experiences.length ? data.experiences : previewData.experiences,
    formations: data.formations.length ? data.formations : previewData.formations,
    competences: data.competences.length ? data.competences : previewData.competences,
    langues: data.langues.length ? data.langues : previewData.langues,
  }
}

export function StudioExpress({ data, template, plan, onTemplateChange, onUseProfile, onImport, onManualStart }: StudioExpressProps) {
  const [showAllTemplates, setShowAllTemplates] = useState(false)
  const visibleTemplates = useMemo(() => showAllTemplates ? templateCatalog : templateCatalog.filter((item) => featuredTemplateIds.includes(item.id)), [showAllTemplates])
  const preview = useMemo(() => dataForPreview(data), [data])
  const selectedTemplate = templateCatalog.find((item) => item.id === template) || templateCatalog[1]

  const selectTemplate = (templateId: string) => {
    const item = templateCatalog.find((candidate) => candidate.id === templateId)
    if (!item) return
    if (CV_EDITOR_PLAN_LIMITS_ENABLED && !canUseCvEditorFeature(plan, item.plans)) {
      toast.error('Ce modèle est réservé au plan Pro.')
      return
    }
    onTemplateChange(templateId)
  }

  const sourceCards = [
    { id: 'profile', title: 'Utiliser mon profil', description: 'Je pars de mes informations CVAfrik.', icon: UserRound, action: onUseProfile },
    { id: 'pdf', title: 'Importer mon CV PDF', description: 'Nous récupérons les rubriques de votre CV texte.', icon: FileText, action: () => onImport('pdf') },
    { id: 'linkedin', title: 'Archive LinkedIn ZIP', description: 'Importez votre archive personnelle LinkedIn.', icon: FileArchive, action: () => onImport('linkedin') },
  ] as const

  return (
    <main className="min-h-screen bg-[#f4f6f9] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Button variant="ghost" asChild className="rounded-xl px-2 text-slate-500 hover:bg-slate-100 hover:text-slate-950">
            <Link href="/dashboard"><ArrowLeft className="mr-2 h-4 w-4" />Tableau de bord</Link>
          </Button>
          <div className="hidden items-center gap-3 text-sm font-semibold text-slate-400 md:flex" aria-label="Progression de création">
            <ProgressStep index="1" label="Modèle" active />
            <span className="h-px w-10 bg-slate-200" />
            <ProgressStep index="2" label="Informations" />
            <span className="h-px w-10 bg-slate-200" />
            <ProgressStep index="3" label="Finaliser" />
          </div>
          <Badge variant="secondary" className="shrink-0 border border-orange-100 bg-orange-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">Création de CV</Badge>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1360px] gap-7 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)] lg:gap-10 lg:py-8">
        <section className="min-w-0">
          <div className="mb-7 border-b border-slate-200 pb-6">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary"><Sparkles className="h-3.5 w-3.5" />Étape 1 sur 3 · Modèle</div>
            <h1 className="text-3xl font-black tracking-[-0.035em] text-slate-950 sm:text-[38px]">Choisissez un modèle pour votre CV</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">Sélectionnez un style, puis partez de votre profil, d’un CV existant ou saisissez vos informations. Vous pourrez tout modifier ensuite.</p>
          </div>

          <div>
            <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-base font-extrabold">Modèles disponibles</h2><p className="mt-1 text-xs text-slate-500 sm:text-sm">Le même style sera repris dans l’éditeur et le PDF.</p></div><button type="button" onClick={() => setShowAllTemplates((value) => !value)} className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-bold text-primary transition hover:bg-orange-50 sm:text-sm">{showAllTemplates ? 'Réduire' : 'Voir les 15 modèles'}</button></div>
            <div className={cn('grid gap-3 sm:grid-cols-3', showAllTemplates && 'lg:grid-cols-3 xl:grid-cols-4')}>
              {visibleTemplates.map((item) => {
                const isSelected = item.id === selectedTemplate.id
                const isLocked = CV_EDITOR_PLAN_LIMITS_ENABLED && !canUseCvEditorFeature(plan, item.plans)
                return <button key={item.id} type="button" aria-pressed={isSelected} onClick={() => selectTemplate(item.id)} className={cn('group relative overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md active:scale-[0.99]', isSelected ? 'border-primary ring-2 ring-primary/15' : 'border-slate-200', isLocked && 'opacity-60')}>
                  <div className="relative h-44 overflow-hidden bg-slate-100">
                    <div className="absolute left-1/2 top-0 h-[250px] w-[177px] -translate-x-1/2 overflow-hidden bg-white shadow-sm"><div className="pointer-events-none" style={{ width: A4_WIDTH, minHeight: A4_HEIGHT, transform: 'scale(0.223)', transformOrigin: 'top left' }}>{renderCvTemplate(item.id, { data: preview, showWatermark: false })}</div></div>
                    {isSelected && <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground shadow"><CheckCircle2 className="h-4 w-4" /></span>}
                    {isLocked && <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-slate-950/90 px-2 py-1 text-[9px] font-bold uppercase text-white"><Lock className="h-3 w-3" />Pro</span>}
                  </div>
                  <div className="p-3"><p className="text-sm font-black">{item.name}</p><p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{item.description}</p></div>
                </button>
              })}
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-6"><div className="mb-3"><h2 className="text-base font-extrabold">Comment souhaitez-vous commencer ?</h2><p className="mt-1 text-xs text-slate-500 sm:text-sm">Choisissez la méthode la plus rapide pour vous.</p></div>
            <div className="grid gap-3 sm:grid-cols-3">
              {sourceCards.map(({ id, title, description, icon: Icon, action }) => <button key={id} type="button" onClick={action} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md active:scale-[0.99]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-primary"><Icon className="h-5 w-5" /></span><p className="mt-4 text-sm font-black">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></button>)}
            </div>
            <button type="button" onClick={onManualStart} className="mt-3 inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-orange-50 hover:text-primary"><PencilLine className="h-4 w-4" />Je préfère remplir moi-même</button>
          </div>
        </section>

        <aside className="lg:sticky lg:top-[88px]">
          <Card className="overflow-hidden rounded-3xl border-slate-200 bg-white p-4 shadow-[0_16px_48px_rgba(15,23,42,0.09)] sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">Aperçu en direct</p><p className="mt-1 text-base font-black text-slate-900">{selectedTemplate.name}</p></div><Badge variant="secondary" className="border border-slate-200 bg-slate-50 text-[10px] text-slate-600">Format A4</Badge></div>
            <ResponsiveCvPreview templateId={selectedTemplate.id} data={preview} showWatermark={CV_EDITOR_PLAN_LIMITS_ENABLED && plan.limites.filigrane} />
            <p className="pt-3 text-center text-[11px] leading-5 text-slate-500">Votre modèle sera conservé dans l’éditeur et dans le PDF.</p>
          </Card>
        </aside>
      </div>
    </main>
  )
}

function ResponsiveCvPreview({ templateId, data, showWatermark }: { templateId: string; data: CVDonnees; showWatermark: boolean }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.48)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const updateScale = () => setScale(Math.min(0.56, frame.clientWidth / A4_WIDTH))
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  return <div ref={frameRef} className="relative mx-auto w-full max-w-[430px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-inner" style={{ aspectRatio: `${A4_WIDTH} / ${A4_HEIGHT}` }}>
    <div className="absolute left-0 top-0 origin-top-left bg-white shadow-xl" style={{ width: A4_WIDTH, minHeight: A4_HEIGHT, transform: `scale(${scale})` }}>
      {renderCvTemplate(templateId, { data, showWatermark })}
    </div>
  </div>
}

function ProgressStep({ index, label, active = false }: { index: string; label: string; active?: boolean }) {
  return <span className={cn('flex items-center gap-2', active ? 'text-slate-900' : 'text-slate-400')}><span className={cn('grid h-6 w-6 place-items-center rounded-full border text-[11px] font-black', active ? 'border-primary bg-primary text-primary-foreground' : 'border-slate-200 bg-slate-50')}>{index}</span>{label}</span>
}

