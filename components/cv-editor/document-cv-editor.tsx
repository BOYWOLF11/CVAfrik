The following error occurred while loading the extended type data file: Error in TypeData "Microsoft.PowerShell.DeserializingTypeConverter": Cannot create an instance of the type converter for type Microsoft.PowerShell.DeserializingTypeConverter due to exception: The type initializer for 'Microsoft.PowerShell.DeserializingTypeConverter' threw an exception..
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { jsPDF } from 'jspdf'
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowUp, Bold, Check,
  Circle, Copy, Download, Eye, FilePlus2, Grid2X2, ImagePlus, Italic, Layers3, LayoutTemplate,
  Loader2, LockKeyhole, Minus, Move, Plus, Redo2, Save, Shapes, Sparkles, Square,
  Trash2, Type, Underline, Undo2, ZoomIn, ZoomOut,
} from 'lucide-react'
import { toPng } from 'html-to-image'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { CV, CVDonnees } from '@/lib/types'
import {
  cloneEditorPage, createCvEditorDocument, CV_EDITOR_TEMPLATES, CV_PAGE_HEIGHT, CV_PAGE_WIDTH,
  getEditorTemplate, writeCvBinding,
  type CvEditorDocument, type CvEditorElement, type CvEditorPage,
} from '@/lib/cv-editor-document'
import { CvEditorCanvas } from './cv-editor-canvas-loader'

interface DocumentCvEditorProps { cv: CV }
type SideTab = 'templates' | 'tools' | 'layers'

const FONT_FAMILIES = ['Arial', 'Georgia', 'Trebuchet MS', 'Verdana', 'Tahoma', 'Courier New']
const COLOR_SWATCHES = ['#1f2937', '#475569', '#0f766e', '#1d4ed8', '#7c3aed', '#be123c', '#c2410c', '#d97706', '#ffffff']
const makeId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`

function normalizeCvData(source: CVDonnees): CVDonnees {
  return {
    ...source,
    informations_personnelles: {
      nom: source?.informations_personnelles?.nom || '', prenom: source?.informations_personnelles?.prenom || '',
      email: source?.informations_personnelles?.email || '', telephone: source?.informations_personnelles?.telephone || '',
      adresse: source?.informations_personnelles?.adresse || '', linkedin: source?.informations_personnelles?.linkedin || '',
      photo: source?.informations_personnelles?.photo || '',
    },
    titre_professionnel: source?.titre_professionnel || '', resume: source?.resume || '',
    experiences: Array.isArray(source?.experiences) ? source.experiences : [],
    formations: Array.isArray(source?.formations) ? source.formations : [],
    competences: Array.isArray(source?.competences) ? source.competences : [],
    langues: Array.isArray(source?.langues) ? source.langues : [],
    certifications: Array.isArray(source?.certifications) ? source.certifications : [],
    centres_interet: Array.isArray(source?.centres_interet) ? source.centres_interet : [],
    editor_sections: Array.isArray(source?.editor_sections) ? source.editor_sections : [],
  }
}
function readEditorDocument(data: CVDonnees, template: string): CvEditorDocument {
  const candidate = data.editor_document
  if (candidate?.version === 1 && Array.isArray(candidate.pages) && candidate.pages.length > 0) return structuredClone(candidate)
  return createCvEditorDocument(data, template)
}

function ToolButton({ label, icon: Icon, onClick, active = false }: { label: string; icon: typeof Type; onClick: () => void; active?: boolean }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-transparent px-2 text-[11px] font-semibold text-slate-600 transition hover:border-slate-200 hover:bg-white hover:text-slate-950', active && 'border-orange-200 bg-orange-50 text-orange-700')}><Icon className="h-5 w-5" />{label}</button>
}

function PropertyLabel({ children }: { children: React.ReactNode }) {
  return <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[.08em] text-slate-500">{children}</label>
}

export function DocumentCvEditor({ cv }: DocumentCvEditorProps) {
  const router = useRouter()
  const [data, setData] = useState<CVDonnees>(() => normalizeCvData(cv.donnees))
  const [documentState, setDocumentState] = useState<CvEditorDocument>(() => readEditorDocument(normalizeCvData(cv.donnees), cv.template))
  const [title, setTitle] = useState(cv.titre || 'Mon CV professionnel')
  const [template, setTemplate] = useState(cv.template || 'moderne')
  const [selectedPageId, setSelectedPageId] = useState(() => documentState.pages[0]?.id)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sideTab, setSideTab] = useState<SideTab>('templates')
  const [zoom, setZoom] = useState(0.56)
  const [isDirty, setIsDirty] = useState(false)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved')
  const [isExporting, setIsExporting] = useState(false)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [mobilePanel, setMobilePanel] = useState<'left' | 'right' | null>(null)
  const pageRefs = useRef(new Map<string, HTMLDivElement>())
  const documentRef = useRef(documentState)
  const dataRef = useRef(data)
  const titleRef = useRef(title)
  const templateRef = useRef(template)
  const selectedPageIdRef = useRef(selectedPageId)
  const dirtyRef = useRef(false)
  const saveBusyRef = useRef(false)
  const revisionRef = useRef(0)
  const historyRef = useRef<{ past: CvEditorDocument[]; future: CvEditorDocument[] }>({ past: [], future: [] })
  const clipboardRef = useRef<CvEditorElement | null>(null)

  documentRef.current = documentState
  dataRef.current = data
  titleRef.current = title
  templateRef.current = template
  selectedPageIdRef.current = selectedPageId
  dirtyRef.current = isDirty

  const selectedPage = useMemo(() => documentState.pages.find((page) => page.id === selectedPageId) || documentState.pages[0], [documentState.pages, selectedPageId])
  const selectedElement = selectedPage?.elements.find((element) => element.id === selectedId) || null
  const currentTemplate = getEditorTemplate(template)

  const markDirty = () => {
    revisionRef.current += 1
    setIsDirty(true)
  }

  const replaceDocument = (next: CvEditorDocument, pushHistory = true) => {
    if (pushHistory) {
      historyRef.current.past = [...historyRef.current.past.slice(-49), structuredClone(documentRef.current)]
      historyRef.current.future = []
    }
    documentRef.current = next
    setDocumentState(next)
    markDirty()
  }

  const replaceData = (next: CVDonnees) => {
    dataRef.current = next
    setData(next)
    markDirty()
  }

  const saveDocument = useCallback(async (force = false) => {
    if (saveBusyRef.current || (!force && !dirtyRef.current)) return !dirtyRef.current
    saveBusyRef.current = true
    setSaveState('saving')
    const revision = revisionRef.current
    const nextData = { ...dataRef.current, editor_document: documentRef.current }
    let saved = false
    try {
      const response = await fetch('/api/cv/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cvId: cv.id, titre: titleRef.current.trim() || 'Mon CV professionnel', template: templateRef.current, donnees: nextData }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'La sauvegarde a échoué.')
      saved = true
      if (revision === revisionRef.current) {
        dirtyRef.current = false
        setIsDirty(false)
        setSaveState('saved')
      }
      return true
    } catch (error) {
      setSaveState('error')
      if (force) toast.error(error instanceof Error ? error.message : 'La sauvegarde a échoué.')
      return false
    } finally {
      saveBusyRef.current = false
      // A debounced save can fire while a previous request is still running.
      // If edits arrived during that request, queue another save after it completes.
      if (saved && dirtyRef.current) window.setTimeout(() => { void saveDocument() }, 250)
    }
  }, [cv.id])

  useEffect(() => {
    if (!isDirty) return
    const timer = window.setTimeout(() => { void saveDocument() }, 950)
    return () => window.clearTimeout(timer)
  }, [isDirty, documentState, data, title, template, saveDocument])

  useEffect(() => {
    const resize = () => setZoom(Math.min(0.82, Math.max(0.34, (window.innerWidth - 610) / (CV_PAGE_WIDTH + 80))))
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const updateElement = (elementId: string, patch: Partial<CvEditorElement>, keepHistory = true) => {
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    if (!page) return
    const element = page.elements.find((item) => item.id === elementId)
    if (!element) return
    Object.assign(element, patch)
    if (patch.text !== undefined && element.binding) replaceData(writeCvBinding(dataRef.current, element.binding, patch.text))
    replaceDocument(next, keepHistory)
  }

  const addElement = (element: Omit<CvEditorElement, 'id'>) => {
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current) || next.pages[0]
    const newElement: CvEditorElement = { ...element, id: makeId('el'), custom: true }
    page.elements.push(newElement)
    replaceDocument(next)
    setSelectedId(newElement.id)
  }

  const addText = (text = 'Votre texte ici', size = 22, width = 320, height = 70) => addElement({ type: 'text', x: 225, y: 300, width, height, text, fontSize: size, fontFamily: currentTemplate.font, color: '#263243', lineHeight: 1.25 })
  const addShape = (type: 'rect' | 'circle' | 'line') => addElement({ type, x: 280, y: 420, width: type === 'line' ? 220 : 120, height: type === 'line' ? 0 : 90, fill: type === 'circle' ? '#e9eff8' : '#f1f5f9', stroke: currentTemplate.accent, strokeWidth: 2 })

  const addCustomSection = () => {
    const sections = dataRef.current.editor_sections || []
    const index = sections.length
    const id = makeId('section')
    replaceData({ ...dataRef.current, editor_sections: [...sections, { id, title: 'Nouvelle section', body: 'Ajoutez ici vos projets, références ou réalisations.' }] })
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current) || next.pages[0]
    const maxBottom = Math.max(200, ...page.elements.map((item) => item.y + item.height))
    const top = Math.min(maxBottom + 24, CV_PAGE_HEIGHT - 190)
    const heading: CvEditorElement = { id: makeId('el'), type: 'text', x: 56, y: top, width: 680, height: 26, text: 'Nouvelle section', binding: `editor_sections.${index}.title`, editorSectionId: id, fontSize: 14, bold: true, color: currentTemplate.accent }
    const body: CvEditorElement = { id: makeId('el'), type: 'text', x: 56, y: top + 34, width: 680, height: 72, text: 'Ajoutez ici vos projets, références ou réalisations.', binding: `editor_sections.${index}.body`, editorSectionId: id, fontSize: 12, color: '#445064' }
    page.elements.push(heading, body)
    replaceDocument(next)
    setSelectedId(heading.id)
  }

  const setPageField = (patch: Partial<CvEditorPage>) => {
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    if (!page) return
    Object.assign(page, patch)
    replaceDocument(next)
  }

  const removeSelected = () => {
    if (!selectedId) return
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    if (!page) return
    const selected = page.elements.find((item) => item.id === selectedId)
    if (selected?.editorSectionId && dataRef.current.editor_sections?.some((section) => section.id === selected.editorSectionId)) {
      const sectionId = selected.editorSectionId
      next.pages.forEach((item) => { item.elements = item.elements.filter((element) => element.editorSectionId !== sectionId) })
      replaceData({ ...dataRef.current, editor_sections: dataRef.current.editor_sections.filter((section) => section.id !== sectionId) })
    } else {
      page.elements = page.elements.filter((item) => item.id !== selectedId)
    }
    replaceDocument(next)
    setSelectedId(null)
  }

  const duplicateSelected = () => {
    if (!selectedElement) return
    const copy = { ...structuredClone(selectedElement), id: makeId('el'), x: selectedElement.x + 20, y: selectedElement.y + 20, binding: undefined, custom: true }
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    if (!page) return
    page.elements.push(copy)
    replaceDocument(next)
    setSelectedId(copy.id)
  }

  const moveLayer = (direction: -1 | 1) => {
    if (!selectedId) return
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    const index = page?.elements.findIndex((item) => item.id === selectedId) ?? -1
    const target = index + direction
    if (!page || index < 0 || target < 0 || target >= page.elements.length) return
    ;[page.elements[index], page.elements[target]] = [page.elements[target], page.elements[index]]
    replaceDocument(next)
  }

  const undo = () => {
    const previous = historyRef.current.past.pop()
    if (!previous) return
    historyRef.current.future = [...historyRef.current.future, structuredClone(documentRef.current)]
    documentRef.current = previous
    setDocumentState(previous)
    setSelectedId(null)
    markDirty()
  }
  const redo = () => {
    const nextDoc = historyRef.current.future.pop()
    if (!nextDoc) return
    historyRef.current.past = [...historyRef.current.past, structuredClone(documentRef.current)]
    documentRef.current = nextDoc
    setDocumentState(nextDoc)
    setSelectedId(null)
    markDirty()
  }

  const addPage = () => {
    const next = structuredClone(documentRef.current)
    const page: CvEditorPage = { id: makeId('page'), name: `Page ${next.pages.length + 1}`, background: '#ffffff', elements: [] }
    next.pages.push(page)
    replaceDocument(next)
    setSelectedPageId(page.id)
    setSelectedId(null)
  }
  const duplicatePage = () => {
    const next = structuredClone(documentRef.current)
    const index = next.pages.findIndex((page) => page.id === selectedPageIdRef.current)
    if (index < 0) return
    const page = cloneEditorPage(next.pages[index], index + 2)
    next.pages.splice(index + 1, 0, page)
    next.pages.forEach((item, pageIndex) => { item.name = `Page ${pageIndex + 1}` })
    replaceDocument(next)
    setSelectedPageId(page.id)
    setSelectedId(null)
  }
  const deletePage = () => {
    if (documentRef.current.pages.length <= 1) { toast.error('Le CV doit conserver au moins une page.'); return }
    const next = structuredClone(documentRef.current)
    const index = next.pages.findIndex((page) => page.id === selectedPageIdRef.current)
    next.pages.splice(index, 1)
    next.pages.forEach((page, pageIndex) => { page.name = `Page ${pageIndex + 1}` })
    const replacement = next.pages[Math.max(0, index - 1)]
    replaceDocument(next)
    setSelectedPageId(replacement.id)
    setSelectedId(null)
  }
  const reorderPage = (direction: -1 | 1) => {
    const next = structuredClone(documentRef.current)
    const index = next.pages.findIndex((page) => page.id === selectedPageIdRef.current)
    const target = index + direction
    if (target < 0 || target >= next.pages.length) return
    ;[next.pages[index], next.pages[target]] = [next.pages[target], next.pages[index]]
    next.pages.forEach((page, pageIndex) => { page.name = `Page ${pageIndex + 1}` })
    replaceDocument(next)
  }
  const moveSelectedToPage = (targetId: string) => {
    if (!selectedId || targetId === selectedPageIdRef.current) return
    const next = structuredClone(documentRef.current)
    const source = next.pages.find((page) => page.id === selectedPageIdRef.current)
    const target = next.pages.find((page) => page.id === targetId)
    const index = source?.elements.findIndex((item) => item.id === selectedId) ?? -1
    if (!source || !target || index < 0) return
    const [element] = source.elements.splice(index, 1)
    element.x = Math.min(element.x, CV_PAGE_WIDTH - element.width)
    element.y = Math.min(element.y, CV_PAGE_HEIGHT - element.height)
    target.elements.push(element)
    replaceDocument(next)
    setSelectedPageId(targetId)
  }

  const switchTemplate = (templateId: string) => {
    if (templateId === template) return
    const generated = createCvEditorDocument(dataRef.current, templateId)
    const customElements = documentRef.current.pages.flatMap((page) => page.elements.filter((item) => item.custom).map((item) => structuredClone(item)))
    generated.pages[0].elements.push(...customElements)
    setTemplate(templateId)
    templateRef.current = templateId
    replaceDocument(generated)
    setSelectedPageId(generated.pages[0].id)
    setSelectedId(null)
    toast.success('Modèle appliqué. Vos informations sont conservées.')
  }

  const copySelected = () => { if (selectedElement) clipboardRef.current = structuredClone(selectedElement) }
  const pasteCopied = () => {
    const source = clipboardRef.current
    if (!source) return
    const copy = { ...structuredClone(source), id: makeId('el'), x: source.x + 22, y: source.y + 22, binding: undefined, custom: true }
    const next = structuredClone(documentRef.current)
    const page = next.pages.find((item) => item.id === selectedPageIdRef.current)
    if (!page) return
    page.elements.push(copy)
    replaceDocument(next)
    setSelectedId(copy.id)
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const command = event.ctrlKey || event.metaKey
      const target = event.target as HTMLElement | null
      const textFocus = target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')
      if (command && event.key.toLowerCase() === 's') { event.preventDefault(); void saveDocument(true); return }
      if (command && event.key.toLowerCase() === 'z' && !textFocus) { event.preventDefault(); event.shiftKey ? redo() : undo(); return }
      if (command && event.key.toLowerCase() === 'y' && !textFocus) { event.preventDefault(); redo(); return }
      if (command && event.key.toLowerCase() === 'c' && !textFocus) { event.preventDefault(); copySelected(); return }
      if (command && event.key.toLowerCase() === 'v' && !textFocus) { event.preventDefault(); pasteCopied(); return }
      if (!textFocus && (event.key === 'Delete' || event.key === 'Backspace')) { event.preventDefault(); removeSelected(); return }
      if (!textFocus && event.key === 'Escape') { setSelectedId(null); setMobilePanel(null) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const uploadImage = async (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Choisissez une image au format JPG, PNG ou WebP.'); return }
    if (file.size > 1_500_000) { toast.error('L’image doit peser moins de 1,5 Mo pour garder le document rapide à enregistrer.'); return }
    const src = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('La lecture de l’image a échoué.'))
      reader.readAsDataURL(file)
    }).catch((error) => { toast.error(error instanceof Error ? error.message : 'Image illisible.'); return '' })
    if (!src) return
    addElement({ type: 'image', x: 280, y: 250, width: 150, height: 170, src })
  }

  const exportPdf = async () => {
    setIsExporting(true)
    try {
      if (isDirty) {
        const saved = await saveDocument(true)
        if (!saved) throw new Error('Enregistrez le document avant de le télécharger.')
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
      for (const [index, page] of documentRef.current.pages.entries()) {
        const node = pageRefs.current.get(page.id)
        if (!node?.querySelector('canvas')) throw new Error(`La page ${index + 1} se prépare encore. Réessayez dans un instant.`)
        const png = await toPng(node, { pixelRatio: 3, cacheBust: true, backgroundColor: '#ffffff', width: CV_PAGE_WIDTH, height: CV_PAGE_HEIGHT, filter: (item) => !(item instanceof HTMLElement && item.classList.contains('cv-editor-only')) })
        if (index > 0) pdf.addPage('a4', 'portrait')
        pdf.addImage(png, 'PNG', 0, 0, 210, 297, undefined, 'FAST')
      }
      const safeName = titleRef.current.trim().replace(/[^a-zA-Z0-9À-ÿ _-]/g, '').replace(/\s+/g, '_').slice(0, 80) || 'CV_CVAfrik'
      pdf.save(`${safeName}.pdf`)
      toast.success('Votre PDF A4 est prêt.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'L’export PDF a échoué.')
    } finally {
      setIsExporting(false)
    }
  }

  const duplicateDocument = async () => {
    setIsDuplicating(true)
    try {
      const saved = await saveDocument(true)
      if (!saved) throw new Error('Enregistrez le document avant de le dupliquer.')
      const response = await fetch('/api/cv/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'duplicate', cvId: cv.id }) })
      const payload = await response.json()
      if (!response.ok || !payload.id) throw new Error(payload.error || 'La copie n’a pas pu être créée.')
      toast.success('Copie créée.')
      router.push(`/cv-editor?edit=${payload.id}`)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'La copie n’a pas pu être créée.') }
    finally { setIsDuplicating(false) }
  }

  const moveSelected = (x: number, y: number) => {
    if (!selectedId) return
    const step = documentState.grid ? 8 : 1
    updateElement(selectedId, { x: Math.max(0, Math.min(CV_PAGE_WIDTH - (selectedElement?.width || 1), Math.round(x / step) * step)), y: Math.max(0, Math.min(CV_PAGE_HEIGHT - (selectedElement?.height || 1), Math.round(y / step) * step)) })
  }

  const addSectionTools = [
    ['Profil professionnel', 'Décrivez votre parcours et votre objectif.'],
    ['Expérience', 'Poste, organisation et résultats obtenus.'],
    ['Formation', 'Diplôme, établissement et dates.'],
    ['Compétences', 'Compétences techniques et comportementales.'],
    ['Projets', 'Présentez un projet et son impact.'],
    ['Références', 'Ajoutez une personne référente et ses coordonnées.'],
  ] as const

  return <main className="flex h-screen min-h-[680px] flex-col overflow-hidden bg-[#f1f2f6] text-slate-900">
    <header className="cv-editor-only z-20 flex h-[62px] shrink-0 items-center justify-between bg-gradient-to-r from-cyan-600 via-blue-600 to-violet-700 px-3 text-white shadow-sm sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-xl text-white hover:bg-white/15 hover:text-white" aria-label="Retour à mes CV"><Link href="/dashboard/cv"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <div className="min-w-0">
          <Input value={title} maxLength={120} onChange={(event) => { titleRef.current = event.target.value; setTitle(event.target.value); markDirty() }} aria-label="Nom du document" className="h-7 w-40 border-0 bg-transparent px-1 text-sm font-bold text-white shadow-none focus-visible:ring-1 focus-visible:ring-white/50 sm:w-64" />
          <p className="flex items-center gap-1 px-1 text-[10px] font-medium text-white/80">{saveState === 'saving' ? <><Loader2 className="h-3 w-3 animate-spin" />Enregistrement…</> : saveState === 'error' ? <><LockKeyhole className="h-3 w-3 text-red-200" />Échec de sauvegarde · modifications conservées</> : isDirty ? <><span className="h-1.5 w-1.5 rounded-full bg-amber-300" />Modifications en attente</> : <><Check className="h-3 w-3 text-emerald-200" />Enregistré automatiquement</>}</p>
        </div>
        <span className="hidden h-7 w-px bg-slate-200 sm:block" />
        <Button variant="ghost" size="icon" aria-label="Annuler" title="Annuler (Ctrl+Z)" onClick={undo} className="h-8 w-8 rounded-lg text-white hover:bg-white/15 hover:text-white"><Undo2 className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="Rétablir" title="Rétablir (Ctrl+Y)" onClick={redo} className="h-8 w-8 rounded-lg text-white hover:bg-white/15 hover:text-white"><Redo2 className="h-4 w-4" /></Button>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button variant="outline" size="sm" onClick={() => void duplicateDocument()} disabled={isDuplicating} className="hidden h-9 rounded-xl sm:inline-flex">{isDuplicating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Copy className="mr-2 h-4 w-4" />}Dupliquer</Button>
        <Button variant="outline" size="sm" onClick={() => void saveDocument(true)} disabled={saveState === 'saving'} className="h-9 rounded-xl px-2.5 sm:px-3">{saveState === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}<span className="ml-2 hidden md:inline">Enregistrer</span></Button>
        <Button size="sm" onClick={() => void exportPdf()} disabled={isExporting} className="h-9 rounded-xl bg-slate-900 px-2.5 text-white hover:bg-slate-800 sm:px-3">{isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}<span className="ml-2 hidden sm:inline">Exporter PDF</span></Button>
      </div>
    </header>

    <div className="relative grid min-h-0 flex-1 grid-cols-[1fr] lg:grid-cols-[68px_246px_minmax(0,1fr)]">
      <nav className="cv-editor-only z-10 hidden flex-col items-center gap-1 border-r border-slate-200 bg-white py-3 lg:flex" aria-label="Outils de création">
        {([{ id: 'templates', label: 'Modèles', icon: LayoutTemplate }, { id: 'tools', label: 'Éléments', icon: Shapes }, { id: 'tools', label: 'Texte', icon: Type }, { id: 'tools', label: 'Importer', icon: ImagePlus }, { id: 'layers', label: 'Pages', icon: Layers3 }] as const).map((item, index) => <button key={`${item.label}-${index}`} onClick={() => { setSideTab(item.id); if (item.label === 'Texte') addText(); if (item.label === 'Importer') document.getElementById('cv-editor-image-upload')?.click() }} className={cn('flex w-[60px] flex-col items-center gap-1 rounded-xl py-2.5 text-[10px] font-semibold transition', sideTab === item.id ? 'bg-violet-50 text-violet-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900')}><item.icon className="h-5 w-5" />{item.label}</button>)}
      </nav>
      <aside className={cn('cv-editor-only z-10 min-h-0 flex-col border-r border-slate-200 bg-white lg:flex', mobilePanel === 'left' ? 'absolute inset-y-0 left-0 flex w-[min(86vw,300px)] shadow-2xl' : 'hidden')}>
        <div className="grid grid-cols-3 border-b border-slate-100 p-1.5">
          {([{ id: 'templates', label: 'Modèles', icon: LayoutTemplate }, { id: 'tools', label: 'Outils', icon: Shapes }, { id: 'layers', label: 'Calques', icon: Layers3 }] as const).map((tab) => <button key={tab.id} onClick={() => setSideTab(tab.id)} className={cn('flex h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold', sideTab === tab.id ? 'bg-orange-50 text-orange-700' : 'text-slate-500 hover:bg-slate-50')}><tab.icon className="h-4 w-4" />{tab.label}</button>)}
        </div>

        {sideTab === 'templates' && <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="mb-3"><h2 className="text-sm font-black">Styles de page</h2><p className="mt-0.5 text-[11px] leading-4 text-slate-500">Changez la présentation sans perdre vos informations.</p></div>
          <div className="grid grid-cols-2 gap-2">
            {CV_EDITOR_TEMPLATES.map((item) => <button key={item.id} onClick={() => switchTemplate(item.id)} className={cn('group overflow-hidden rounded-xl border bg-white p-1.5 text-left transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md', template === item.id ? 'border-orange-400 ring-1 ring-orange-300' : 'border-slate-200')}>
              <div className="relative h-[104px] overflow-hidden rounded-lg bg-slate-50 p-2">
                <div className="absolute inset-x-0 top-0 h-8" style={{ backgroundColor: item.accent }} />
                <div className="relative mt-3 space-y-1.5"><div className="h-1.5 w-3/5 rounded bg-white/90" /><div className="h-1 w-2/5 rounded bg-white/60" /><div className="mt-4 h-1 w-1/3 rounded" style={{ backgroundColor: item.accent }} /><div className="h-1 w-full rounded bg-slate-300" /><div className="h-1 w-4/5 rounded bg-slate-200" /><div className="mt-3 h-1 w-1/4 rounded" style={{ backgroundColor: item.accent }} /><div className="h-1 w-full rounded bg-slate-300" /></div>
                {template === item.id && <span className="absolute right-1.5 top-1.5 rounded-full bg-white p-1 text-orange-600 shadow"><Check className="h-3 w-3" /></span>}
              </div>
              <span className="mt-1.5 block truncate text-[10px] font-bold">{item.name}</span>
            </button>)}
          </div>
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] leading-4 text-blue-900"><Sparkles className="mb-1 h-4 w-4 text-blue-600" />Tous les modèles et outils de l’éditeur sont accessibles pendant cette phase.</div>
        </div>}

        {sideTab === 'tools' && <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <h2 className="mb-2 text-sm font-black">Ajouter au CV</h2>
          <div className="grid grid-cols-3 gap-1">
            <ToolButton label="Texte" icon={Type} onClick={() => addText()} />
            <ToolButton label="Rectangle" icon={Square} onClick={() => addShape('rect')} />
            <ToolButton label="Cercle" icon={Circle} onClick={() => addShape('circle')} />
            <ToolButton label="Ligne" icon={Minus} onClick={() => addShape('line')} />
            <ToolButton label="Icône" icon={Sparkles} onClick={() => addText('✦', 44, 80, 72)} />
            <ToolButton label="Image" icon={ImagePlus} onClick={() => document.getElementById('cv-editor-image-upload')?.click()} />
          </div>
          <input id="cv-editor-image-upload" type="file" accept="image/*" className="hidden" onChange={(event) => { void uploadImage(event.target.files?.[0]); event.currentTarget.value = '' }} />
          <div className="my-4 h-px bg-slate-100" />
          <div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-black">Sections de CV</h3><button onClick={addCustomSection} className="rounded-lg p-1 text-orange-700 hover:bg-orange-50" title="Ajouter une section personnalisée"><Plus className="h-4 w-4" /></button></div>
          <div className="space-y-1">
            {addSectionTools.map(([name, description]) => <button key={name} onClick={() => { const index = (dataRef.current.editor_sections || []).length; const id = makeId('section'); replaceData({ ...dataRef.current, editor_sections: [...(dataRef.current.editor_sections || []), { id, title: name, body: description }] }); const page = selectedPage; const top = Math.min(Math.max(190, ...page.elements.map((item) => item.y + item.height)) + 18, CV_PAGE_HEIGHT - 170); const next = structuredClone(documentRef.current); const target = next.pages.find((item) => item.id === selectedPageIdRef.current) || next.pages[0]; target.elements.push({ id: makeId('el'), type: 'text', x: 56, y: top, width: 680, height: 24, text: name, binding: `editor_sections.${index}.title`, editorSectionId: id, fontSize: 14, bold: true, color: currentTemplate.accent }, { id: makeId('el'), type: 'text', x: 56, y: top + 30, width: 680, height: 64, text: description, binding: `editor_sections.${index}.body`, editorSectionId: id, fontSize: 11.5, color: '#475569' }); replaceDocument(next) }} className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"><FilePlus2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span><span className="block text-[11px] font-bold">{name}</span><span className="block text-[10px] leading-4 text-slate-500">{description}</span></span></button>)}
            <button onClick={addCustomSection} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-orange-700 hover:bg-orange-50"><Plus className="h-4 w-4" /><span className="text-[11px] font-bold">Section personnalisée</span></button>
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[10px] leading-4 text-slate-500">Double-cliquez sur un texte pour l’éditer sur la page. Glissez les éléments pour les déplacer.</div>
        </div>}

        {sideTab === 'layers' && <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-black">Pages</h2><p className="text-[10px] text-slate-500">{documentState.pages.length} page{documentState.pages.length > 1 ? 's' : ''} A4</p></div><button onClick={addPage} title="Ajouter une page" className="rounded-lg bg-orange-50 p-2 text-orange-700 hover:bg-orange-100"><Plus className="h-4 w-4" /></button></div>
          <div className="space-y-2">
            {documentState.pages.map((page, index) => <div key={page.id} className={cn('flex gap-2 rounded-xl border p-2', selectedPageId === page.id ? 'border-orange-300 bg-orange-50/60' : 'border-slate-200 bg-white')}>
              <button onClick={() => { setSelectedPageId(page.id); setSelectedId(null) }} className="relative flex h-[104px] w-[74px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm"><div className="absolute inset-x-0 top-0 h-5" style={{ backgroundColor: getEditorTemplate(documentState.templateId).accent }} /><span className="mt-6 text-[8px] text-slate-400">{page.elements.length} objets</span></button>
              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5"><span className="text-[11px] font-bold">{page.name}</span><div className="flex flex-wrap gap-1"><button onClick={() => reorderPage(-1)} disabled={index === 0} title="Déplacer la page avant" className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button><button onClick={() => reorderPage(1)} disabled={index === documentState.pages.length - 1} title="Déplacer la page après" className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button><button onClick={duplicatePage} title="Dupliquer la page" className="rounded p-1 hover:bg-slate-100"><Copy className="h-3.5 w-3.5" /></button><button onClick={deletePage} title="Supprimer la page" className="rounded p-1 text-red-500 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button></div></div>
            </div>)}
          </div>
          <div className="my-4 h-px bg-slate-100" />
          <div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-black">Calques · {selectedPage?.elements.length || 0}</h3><button onClick={() => updateElement(selectedId || '', { visible: selectedElement?.visible === false ? true : false })} disabled={!selectedId} title="Afficher ou masquer" className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><Eye className="h-3.5 w-3.5" /></button></div>
          <div className="space-y-1">
            {[...(selectedPage?.elements || [])].reverse().map((element) => <button key={element.id} onClick={() => setSelectedId(element.id)} className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[10px]', selectedId === element.id ? 'bg-orange-50 text-orange-800' : 'text-slate-600 hover:bg-slate-50')}><span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-100">{element.type === 'text' ? <Type className="h-3.5 w-3.5" /> : element.type === 'image' ? <ImagePlus className="h-3.5 w-3.5" /> : element.type === 'line' ? <Minus className="h-3.5 w-3.5" /> : <Shapes className="h-3.5 w-3.5" />}</span><span className="min-w-0 flex-1 truncate">{element.type === 'text' ? (element.text || 'Texte').split('\n')[0].slice(0, 34) : element.type === 'image' ? 'Image' : element.type === 'line' ? 'Ligne' : element.type === 'circle' ? 'Cercle' : 'Forme'}</span>{element.locked && <LockKeyhole className="h-3 w-3" />}</button>)}
          </div>
        </div>}
      </aside>

      <section className="relative flex min-h-0 min-w-0 flex-col">
        <div className="cv-editor-only flex h-[52px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 shadow-sm sm:px-5">
          <div className="flex items-center gap-1.5"><Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg lg:hidden" onClick={() => setMobilePanel(mobilePanel === 'left' ? null : 'left')} aria-label="Ouvrir les outils"><LayoutTemplate className="h-4 w-4" /></Button><span className="text-xs font-semibold text-slate-600">{selectedElement?.type === 'text' ? 'Texte sélectionné' : selectedElement ? 'Élément sélectionné' : `${currentTemplate.name} · Format A4`}</span>{selectedElement?.type === 'text' && <><select aria-label="Police" value={selectedElement.fontFamily || 'Arial'} onChange={(event) => updateElement(selectedId!, { fontFamily: event.target.value })} className="ml-2 h-8 max-w-32 rounded-md border border-slate-200 bg-white px-2 text-xs">{FONT_FAMILIES.map((font) => <option key={font}>{font}</option>)}</select><Input aria-label="Taille du texte" type="number" min={6} max={100} value={selectedElement.fontSize || 16} onChange={(event) => updateElement(selectedId!, { fontSize: Math.max(6, Math.min(100, Number(event.target.value))) })} className="h-8 w-16 text-xs" /><button onClick={() => updateElement(selectedId!, { bold: !selectedElement.bold })} title="Gras" className={cn('rounded-md p-2', selectedElement.bold ? 'bg-violet-100 text-violet-700' : 'hover:bg-slate-100')}><Bold className="h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { italic: !selectedElement.italic })} title="Italique" className={cn('rounded-md p-2', selectedElement.italic ? 'bg-violet-100 text-violet-700' : 'hover:bg-slate-100')}><Italic className="h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { underline: !selectedElement.underline })} title="Souligné" className={cn('rounded-md p-2', selectedElement.underline ? 'bg-violet-100 text-violet-700' : 'hover:bg-slate-100')}><Underline className="h-4 w-4" /></button></>}</div>
          <div className="flex items-center gap-2"><button onClick={() => setZoom((value) => Math.max(.3, Number((value - .08).toFixed(2))))} title="Zoom arrière" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><ZoomOut className="h-4 w-4" /></button><span className="w-11 text-center text-[11px] font-bold tabular-nums">{Math.round(zoom * 100)}%</span><button onClick={() => setZoom((value) => Math.min(1, Number((value + .08).toFixed(2))))} title="Zoom avant" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><ZoomIn className="h-4 w-4" /></button><button onClick={() => setZoom(.68)} title="Réinitialiser le zoom" className="hidden rounded-lg px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-100 sm:block">Ajuster</button><Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={() => setMobilePanel(mobilePanel === 'right' ? null : 'right')} aria-label="Ouvrir les propriétés" title="Propriétés"><Move className="h-4 w-4" /></Button></div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-4 py-8 sm:px-8">
          <div className="mx-auto flex w-fit flex-col items-center gap-5">
            {documentState.pages.map((page) => <div key={page.id} className={cn('relative shrink-0', selectedPageId === page.id ? 'block' : 'absolute -left-[10000px] top-0')}>
              <div ref={(node) => { if (node) pageRefs.current.set(page.id, node); else pageRefs.current.delete(page.id) }} style={{ background: page.background || '#fff' }}>
              <CvEditorCanvas page={page} zoom={isExporting ? 1 : zoom} selectedId={selectedId} grid={documentState.grid} exportMode={isExporting} onSelect={setSelectedId} onMove={(id, x, y) => updateElement(id, { x, y })} onResize={(id, x, y, width, height) => updateElement(id, { x, y, width, height })} onTextChange={(id, text) => updateElement(id, { text }, false)} />
              </div>
              <div className="cv-editor-only absolute -bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-2 text-[10px] font-bold text-slate-500"><span className="rounded-full bg-white/90 px-2.5 py-1 shadow">{page.name} · 210 × 297 mm</span></div>
            </div>)}
          </div>
        </div>
        <footer className="cv-editor-only flex h-[48px] shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 sm:px-5"><div className="flex items-center gap-1.5"><button onClick={addPage} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100"><Plus className="h-3.5 w-3.5" />Page</button><button onClick={duplicatePage} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100"><Copy className="h-3.5 w-3.5" />Dupliquer</button><button onClick={deletePage} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" />Supprimer</button></div><div className="flex items-center gap-2"><span className="hidden text-[10px] font-medium text-slate-400 md:inline">{documentState.pages.findIndex((page) => page.id === selectedPageId) + 1}/{documentState.pages.length} pages</span><span className="text-[10px] font-bold text-slate-600">{Math.round(zoom * 100)}%</span><input aria-label="Zoom" type="range" min="30" max="100" value={Math.round(zoom * 100)} onChange={(event) => setZoom(Number(event.target.value) / 100)} className="w-24 accent-violet-600" /></div></footer>
      </section>

      <aside className={cn('cv-editor-only z-30 min-h-0 flex-col border-l border-slate-200 bg-white', mobilePanel === 'right' ? 'absolute inset-y-0 right-0 flex w-[min(86vw,320px)] shadow-2xl' : 'hidden')}>
        <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-slate-100 px-4"><div><h2 className="text-sm font-black">Propriétés</h2><p className="text-[10px] text-slate-500">{selectedElement ? 'Élément sélectionné' : 'Page sélectionnée'}</p></div>{selectedElement && <button onClick={removeSelected} className="rounded-lg p-2 text-red-500 hover:bg-red-50" title="Supprimer l’élément"><Trash2 className="h-4 w-4" /></button>}</div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {selectedElement ? <>
            <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 p-1"><button onClick={() => moveLayer(1)} title="Monter le calque" className="flex-1 rounded-lg p-2 hover:bg-white"><ArrowUp className="mx-auto h-4 w-4" /></button><button onClick={() => moveLayer(-1)} title="Descendre le calque" className="flex-1 rounded-lg p-2 hover:bg-white"><ArrowDown className="mx-auto h-4 w-4" /></button><button onClick={duplicateSelected} title="Dupliquer l’élément" className="flex-1 rounded-lg p-2 hover:bg-white"><Copy className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { locked: !selectedElement.locked })} title={selectedElement.locked ? 'Déverrouiller' : 'Verrouiller'} className="flex-1 rounded-lg p-2 hover:bg-white"><LockKeyhole className="mx-auto h-4 w-4" /></button></div>
            <div className="grid grid-cols-2 gap-2"><div><PropertyLabel>Position X</PropertyLabel><Input type="number" min={0} max={CV_PAGE_WIDTH} value={Math.round(selectedElement.x)} onChange={(event) => moveSelected(Number(event.target.value), selectedElement.y)} className="h-9 text-xs" /></div><div><PropertyLabel>Position Y</PropertyLabel><Input type="number" min={0} max={CV_PAGE_HEIGHT} value={Math.round(selectedElement.y)} onChange={(event) => moveSelected(selectedElement.x, Number(event.target.value))} className="h-9 text-xs" /></div><div><PropertyLabel>Largeur</PropertyLabel><Input type="number" min={24} max={CV_PAGE_WIDTH} value={Math.round(selectedElement.width)} onChange={(event) => updateElement(selectedId!, { width: Math.max(24, Number(event.target.value)) })} className="h-9 text-xs" /></div><div><PropertyLabel>Hauteur</PropertyLabel><Input type="number" min={18} max={CV_PAGE_HEIGHT} value={Math.round(selectedElement.height)} onChange={(event) => updateElement(selectedId!, { height: Math.max(18, Number(event.target.value)) })} className="h-9 text-xs" /></div></div>
            <div><PropertyLabel>Page de destination</PropertyLabel><select value={selectedPageId} onChange={(event) => moveSelectedToPage(event.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs">{documentState.pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select></div>
            {selectedElement.type === 'text' && <>
              <div><PropertyLabel>Texte</PropertyLabel><textarea value={selectedElement.text || ''} onChange={(event) => updateElement(selectedId!, { text: event.target.value }, false)} className="min-h-20 w-full resize-y rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100" /></div>
              <div className="grid grid-cols-[1fr_82px] gap-2"><div><PropertyLabel>Police</PropertyLabel><select value={selectedElement.fontFamily || 'Arial'} onChange={(event) => updateElement(selectedId!, { fontFamily: event.target.value })} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs">{FONT_FAMILIES.map((font) => <option key={font}>{font}</option>)}</select></div><div><PropertyLabel>Taille</PropertyLabel><Input type="number" min={6} max={100} value={selectedElement.fontSize || 16} onChange={(event) => updateElement(selectedId!, { fontSize: Math.max(6, Math.min(100, Number(event.target.value))) })} className="h-9 text-xs" /></div></div>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-50 p-1"><button onClick={() => updateElement(selectedId!, { bold: !selectedElement.bold })} className={cn('rounded-lg p-2 hover:bg-white', selectedElement.bold && 'bg-white text-orange-700 shadow-sm')} title="Gras"><Bold className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { italic: !selectedElement.italic })} className={cn('rounded-lg p-2 hover:bg-white', selectedElement.italic && 'bg-white text-orange-700 shadow-sm')} title="Italique"><Italic className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { underline: !selectedElement.underline })} className={cn('rounded-lg p-2 hover:bg-white', selectedElement.underline && 'bg-white text-orange-700 shadow-sm')} title="Souligné"><Underline className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { align: selectedElement.align === 'left' ? 'center' : selectedElement.align === 'center' ? 'right' : 'left' })} className="rounded-lg p-2 hover:bg-white" title="Aligner"><AlignLeft className="mx-auto h-4 w-4" /></button></div>
              <div className="flex gap-1 rounded-xl bg-slate-50 p-1"><button onClick={() => updateElement(selectedId!, { align: 'left' })} className={cn('flex-1 rounded-lg p-2 hover:bg-white', selectedElement.align === 'left' && 'bg-white shadow-sm')} title="Aligner à gauche"><AlignLeft className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { align: 'center' })} className={cn('flex-1 rounded-lg p-2 hover:bg-white', selectedElement.align === 'center' && 'bg-white shadow-sm')} title="Centrer"><AlignCenter className="mx-auto h-4 w-4" /></button><button onClick={() => updateElement(selectedId!, { align: 'right' })} className={cn('flex-1 rounded-lg p-2 hover:bg-white', selectedElement.align === 'right' && 'bg-white shadow-sm')} title="Aligner à droite"><AlignRight className="mx-auto h-4 w-4" /></button></div>
              <div className="grid grid-cols-2 gap-2"><div><PropertyLabel>Interligne</PropertyLabel><Input type="number" min={0.8} max={3} step={0.1} value={selectedElement.lineHeight || 1.35} onChange={(event) => updateElement(selectedId!, { lineHeight: Number(event.target.value) })} className="h-9 text-xs" /></div><div><PropertyLabel>Espacement lettres</PropertyLabel><Input type="number" min={-2} max={16} step={0.5} value={selectedElement.letterSpacing || 0} onChange={(event) => updateElement(selectedId!, { letterSpacing: Number(event.target.value) })} className="h-9 text-xs" /></div></div>
            </>}
            {(selectedElement.type === 'rect' || selectedElement.type === 'circle') && <div><PropertyLabel>Remplissage</PropertyLabel><div className="grid grid-cols-5 gap-2">{COLOR_SWATCHES.map((color) => <button key={color} onClick={() => updateElement(selectedId!, { fill: color })} className="h-7 rounded-md border border-slate-200" style={{ background: color }} title={color} />)}</div><Input type="color" value={selectedElement.fill || '#f1f5f9'} onChange={(event) => updateElement(selectedId!, { fill: event.target.value })} className="mt-2 h-9 w-full p-1" /></div>}
            {(selectedElement.type === 'line' || selectedElement.type === 'rect' || selectedElement.type === 'circle') && <div><PropertyLabel>Couleur du trait</PropertyLabel><Input type="color" value={selectedElement.stroke || currentTemplate.accent} onChange={(event) => updateElement(selectedId!, { stroke: event.target.value })} className="h-9 w-full p-1" /></div>}
            {selectedElement.type === 'text' && <div><PropertyLabel>Couleur du texte</PropertyLabel><div className="grid grid-cols-5 gap-2">{COLOR_SWATCHES.map((color) => <button key={color} onClick={() => updateElement(selectedId!, { color })} className="h-7 rounded-md border border-slate-200" style={{ background: color }} title={color} />)}</div><Input type="color" value={selectedElement.color || '#202837'} onChange={(event) => updateElement(selectedId!, { color: event.target.value })} className="mt-2 h-9 w-full p-1" /></div>}
          </> : <>
            <div><PropertyLabel>Arrière-plan de la page</PropertyLabel><Input type="color" value={selectedPage?.background || '#ffffff'} onChange={(event) => setPageField({ background: event.target.value })} className="h-10 w-full p-1" /></div>
            <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">Sélectionnez un objet sur la page pour modifier sa position, sa taille, sa typographie ou ses couleurs. Les textes peuvent aussi être déplacés et redimensionnés.</div>
            <div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => addText()} className="h-10 rounded-xl text-xs"><Type className="mr-2 h-4 w-4" />Ajouter un texte</Button><Button variant="outline" onClick={() => addShape('rect')} className="h-10 rounded-xl text-xs"><Square className="mr-2 h-4 w-4" />Ajouter une forme</Button></div>
          </>}
          <div className="border-t border-slate-100 pt-3"><PropertyLabel>Grille & alignement</PropertyLabel><button onClick={() => { const next = structuredClone(documentRef.current); next.grid = !next.grid; replaceDocument(next) }} className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold"><span className="flex items-center gap-2"><Grid2X2 className="h-4 w-4" />Grille aimantée</span><span className={cn('h-5 w-9 rounded-full p-0.5 transition', documentState.grid ? 'bg-orange-500' : 'bg-slate-300')}><span className={cn('block h-4 w-4 rounded-full bg-white transition', documentState.grid && 'translate-x-4')} /></span></button></div>
        </div>
      </aside>
    </div>
  </main>
}

