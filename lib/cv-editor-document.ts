import type { CVDonnees } from '@/lib/types'

export const CV_PAGE_WIDTH = 794
export const CV_PAGE_HEIGHT = 1123

export type CvEditorElementType = 'text' | 'rect' | 'circle' | 'line' | 'image'

export interface CvEditorElement {
  id: string
  type: CvEditorElementType
  x: number
  y: number
  width: number
  height: number
  text?: string
  binding?: string
  fontSize?: number
  fontFamily?: string
  color?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  lineHeight?: number
  letterSpacing?: number
  fill?: string
  stroke?: string
  strokeWidth?: number
  src?: string
  visible?: boolean
  locked?: boolean
  custom?: boolean
  editorSectionId?: string
}

export interface CvEditorPage {
  id: string
  name: string
  background: string
  elements: CvEditorElement[]
}

export interface CvEditorDocument {
  version: 1
  templateId: string
  pages: CvEditorPage[]
  grid: boolean
}

export interface CvEditorSection {
  id: string
  title: string
  body: string
}

export const CV_EDITOR_TEMPLATES = [
  { id: 'moderne', name: 'Moderne', accent: '#dc6a37', ink: '#202837', font: 'Arial', style: 'left' },
  { id: 'classique', name: 'Classique', accent: '#1f3b5b', ink: '#243244', font: 'Georgia', style: 'classic' },
  { id: 'minimaliste', name: 'Minimaliste', accent: '#344255', ink: '#27303b', font: 'Arial', style: 'minimal' },
  { id: 'creatif', name: 'Créatif', accent: '#bd4d79', ink: '#30283a', font: 'Trebuchet MS', style: 'creative' },
  { id: 'design', name: 'Design', accent: '#9c4f2b', ink: '#352c27', font: 'Georgia', style: 'editorial' },
  { id: 'tech', name: 'Tech', accent: '#087f8c', ink: '#202d3d', font: 'Arial', style: 'tech' },
  { id: 'executif', name: 'Exécutif', accent: '#34465e', ink: '#1c2938', font: 'Georgia', style: 'executive' },
  { id: 'startup', name: 'Startup', accent: '#e06e29', ink: '#242c35', font: 'Trebuchet MS', style: 'startup' },
  { id: 'luxe', name: 'Luxe', accent: '#a87522', ink: '#382f25', font: 'Georgia', style: 'luxury' },
  { id: 'elite', name: 'Elite', accent: '#0b1e36', ink: '#202b3a', font: 'Georgia', style: 'elite' },
  { id: 'premium_finance', name: 'Finance', accent: '#244889', ink: '#25354d', font: 'Arial', style: 'finance' },
  { id: 'premium_tech', name: 'Premium Tech', accent: '#087e9c', ink: '#1f3140', font: 'Arial', style: 'premium-tech' },
  { id: 'premium_marketing', name: 'Marketing', accent: '#7956a5', ink: '#2c2938', font: 'Trebuchet MS', style: 'marketing' },
  { id: 'premium_student', name: 'Étudiant', accent: '#5d65a3', ink: '#27314a', font: 'Arial', style: 'student' },
  { id: 'premium_executive', name: 'Executive', accent: '#282a2d', ink: '#232629', font: 'Georgia', style: 'executive' },
] as const

export type CvEditorTemplate = (typeof CV_EDITOR_TEMPLATES)[number]

const makeId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`

function estimateHeight(text: string, width: number, fontSize: number) {
  const charsPerLine = Math.max(12, Math.floor(width / (fontSize * 0.55)))
  const lines = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0)
  return Math.max(fontSize * 1.45, lines * fontSize * 1.45 + 6)
}

export function getEditorTemplate(templateId: string) {
  return CV_EDITOR_TEMPLATES.find((template) => template.id === templateId) || CV_EDITOR_TEMPLATES[0]
}

export function readCvBinding(data: CVDonnees, binding?: string) {
  if (!binding) return ''
  const parts = binding.split('.')
  let value: unknown = data
  for (const part of parts) {
    if (value && typeof value === 'object') value = (value as Record<string, unknown>)[part]
    else return ''
  }
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

export function writeCvBinding(data: CVDonnees, binding: string | undefined, text: string): CVDonnees {
  if (!binding) return data
  if (binding === '__full_name__') {
    const [prenom = '', ...nom] = text.trim().split(/\s+/)
    return { ...data, informations_personnelles: { ...data.informations_personnelles, prenom, nom: nom.join(' ') } }
  }
  if (binding === '__contact__') {
    const [email = '', telephone = '', adresse = '', linkedin = ''] = text.split('·').map((value) => value.trim())
    return { ...data, informations_personnelles: { ...data.informations_personnelles, email, telephone, adresse, linkedin } }
  }
  const [root, ...parts] = binding.split('.')
  if (!parts.length) return data
  const next = structuredClone(data) as CVDonnees & Record<string, unknown>
  let target: Record<string, unknown> = next
  for (const part of parts.slice(0, -1)) {
    const current = target[part]
    if (!current || typeof current !== 'object') return data
    target = current as Record<string, unknown>
  }
  const key = parts[parts.length - 1]
  const prior = target[key]
  if (typeof prior !== 'string') return data
  target[key] = text
  if (root === 'editor_sections') return next
  return next
}

export function createCvEditorDocument(data: CVDonnees, templateId: string): CvEditorDocument {
  const template = getEditorTemplate(templateId)
  const pages: CvEditorPage[] = [{ id: makeId('page'), name: 'Page 1', background: '#ffffff', elements: [] }]
  const pageMargin = template.style === 'minimal' ? 68 : 56
  let pageIndex = 0
  let y = 48
  const contentWidth = CV_PAGE_WIDTH - pageMargin * 2

  const newPage = () => {
    pageIndex += 1
    pages.push({ id: makeId('page'), name: `Page ${pageIndex + 1}`, background: '#ffffff', elements: [] })
    y = 58
  }

  const add = (text: string, options: Partial<CvEditorElement> & { binding?: string; size?: number; color?: string; bold?: boolean; gap?: number } = {}) => {
    if (!text) return
    const size = options.size || 14
    const width = options.width || contentWidth
    const height = options.height || estimateHeight(text, width, size)
    if (y + height > CV_PAGE_HEIGHT - 52) newPage()
    const element: CvEditorElement = {
      id: makeId('el'), type: 'text', x: options.x ?? pageMargin, y, width, height,
      text, binding: options.binding, fontSize: size, fontFamily: template.font,
      color: options.color || template.ink, bold: options.bold || false,
      italic: options.italic, underline: options.underline, letterSpacing: options.letterSpacing,
      editorSectionId: options.editorSectionId,
      align: options.align || 'left', lineHeight: options.lineHeight || 1.35,
    }
    pages[pageIndex].elements.push(element)
    y += height + (options.gap ?? 10)
  }

  // The colored header is built from editable shapes and text.
  const filledHeader = ['left', 'creative', 'tech', 'startup', 'premium-tech', 'marketing'].includes(template.style)
  const headerHeight = template.style === 'creative' || template.style === 'tech' ? 224 : filledHeader ? 190 : 150
  pages[0].elements.push({ id: makeId('el'), type: 'rect', x: 0, y: 0, width: CV_PAGE_WIDTH, height: headerHeight, fill: template.accent })
  if (!filledHeader) {
    pages[0].elements[0] = { ...pages[0].elements[0], width: template.style === 'editorial' || template.style === 'luxury' ? 18 : 9, fill: template.accent }
    if (template.style === 'editorial' || template.style === 'luxury') {
      pages[0].elements.push({ id: makeId('el'), type: 'rect', x: 30, y: 30, width: 82, height: 4, fill: template.accent })
    }
  }
  if (data.informations_personnelles.photo) {
    pages[0].elements.push({ id: makeId('el'), type: 'image', x: CV_PAGE_WIDTH - pageMargin - 96, y: 42, width: 96, height: 112, src: data.informations_personnelles.photo })
  }

  const headerWidth = data.informations_personnelles.photo ? contentWidth - 112 : contentWidth
  const name = `${data.informations_personnelles.prenom} ${data.informations_personnelles.nom}`.trim() || 'Votre nom complet'
  const title = data.titre_professionnel || 'Titre professionnel'
  const contact = [data.informations_personnelles.email, data.informations_personnelles.telephone, data.informations_personnelles.adresse, data.informations_personnelles.linkedin].filter(Boolean).join('  ·  ')
  const headerX = template.style === 'creative' ? pageMargin + 8 : pageMargin
  const headerColor = filledHeader ? '#ffffff' : template.ink
  const secondaryColor = filledHeader ? '#fff7f0' : '#647184'
  const headerAlign = template.style === 'student' ? 'center' : 'left'
  add(name, { binding: '__full_name__', size: template.style === 'minimal' ? 28 : 31, color: headerColor, bold: true, width: headerWidth, x: headerX, height: 46, gap: 4, align: headerAlign })
  add(title, { binding: 'titre_professionnel', size: 18, color: filledHeader ? '#fff7f0' : template.accent, width: headerWidth, x: headerX, height: 32, gap: 8, align: headerAlign })
  add(contact || 'E-mail · Téléphone · Ville · Profil LinkedIn', { binding: contact ? '__contact__' : undefined, size: 10.5, color: secondaryColor, width: headerWidth, x: headerX, height: 36, gap: 28, align: headerAlign })
  // Reset the flow to just below the header before writing the document body.
  y = headerHeight + 30

  const section = (titleText: string, editorSectionId: string) => {
    add(titleText.toUpperCase(), { size: 13, color: template.accent, bold: true, height: 20, gap: 8, editorSectionId })
    pages[pageIndex].elements.push({ id: makeId('el'), type: 'line', x: pageMargin, y: y - 5, width: contentWidth, height: 0, stroke: template.accent, strokeWidth: 2, editorSectionId })
  }

  if (data.resume) {
    section('Profil professionnel', 'profile')
    add(data.resume, { binding: 'resume', size: 12, gap: 24, editorSectionId: 'profile' })
  }
  if (data.experiences?.length) {
    section('Expérience professionnelle', 'experiences')
    data.experiences.forEach((experience, index) => {
      add(experience.poste || 'Poste occupé', { binding: `experiences.${index}.poste`, size: 14, bold: true, gap: 2, editorSectionId: 'experiences' })
      add(experience.entreprise || 'Entreprise', { binding: `experiences.${index}.entreprise`, size: 10, color: '#677386', gap: 2, editorSectionId: 'experiences' })
      const locationAndDates = [experience.ville, experience.pays, [experience.date_debut, experience.en_cours ? 'Aujourd’hui' : experience.date_fin].filter(Boolean).join(' – ')].filter(Boolean).join('  · ')
      if (locationAndDates) add(locationAndDates, { size: 9, color: '#7b8796', gap: 5, editorSectionId: 'experiences' })
      if (experience.description) add(experience.description, { binding: `experiences.${index}.description`, size: 11.5, gap: 4, editorSectionId: 'experiences' })
      for (const [achievementIndex, achievement] of (experience.realisations || []).entries()) add(`•  ${achievement}`, { binding: `experiences.${index}.realisations.${achievementIndex}`, size: 10.5, color: '#4c5666', gap: 2, editorSectionId: 'experiences' })
      y += 9
    })
    y += 8
  }
  if (data.formations?.length) {
    section('Formation', 'education')
    data.formations.forEach((formation, index) => {
      add(formation.diplome || 'Diplôme ou formation', { binding: `formations.${index}.diplome`, size: 13, bold: true, gap: 2, editorSectionId: 'education' })
      add(formation.etablissement || 'Établissement', { binding: `formations.${index}.etablissement`, size: 10.5, color: '#677386', gap: 2, editorSectionId: 'education' })
      const schoolDates = [formation.ville, formation.pays, [formation.date_debut, formation.date_fin].filter(Boolean).join(' – ')].filter(Boolean).join('  · ')
      if (schoolDates) add(schoolDates, { size: 9.5, color: '#7b8796', gap: 8, editorSectionId: 'education' })
    })
    y += 8
  }
  if (data.competences?.length) {
    section('Compétences', 'skills')
    data.competences.forEach((skill, index) => add(skill.nom, { binding: `competences.${index}.nom`, size: 11, gap: 4, editorSectionId: 'skills' }))
    y += 14
  }
  if (data.langues?.length) {
    section('Langues', 'languages')
    data.langues.forEach((language, index) => add(language.nom, { binding: `langues.${index}.nom`, size: 11, gap: 4, editorSectionId: 'languages' }))
    y += 14
  }
  if (data.certifications?.length) {
    section('Certifications', 'certifications')
    data.certifications.forEach((certification, index) => {
      add(certification.nom, { binding: `certifications.${index}.nom`, size: 11, bold: true, gap: 2, editorSectionId: 'certifications' })
      if (certification.organisme) add(certification.organisme, { binding: `certifications.${index}.organisme`, size: 10, color: '#677386', gap: 2, editorSectionId: 'certifications' })
      if (certification.date_obtention) add(certification.date_obtention, { binding: `certifications.${index}.date_obtention`, size: 9.5, color: '#7b8796', gap: 5, editorSectionId: 'certifications' })
    })
    y += 10
  }
  if (data.centres_interet?.length) {
    section('Centres d’intérêt', 'interests')
    data.centres_interet.forEach((interest, index) => add(interest, { binding: `centres_interet.${index}`, size: 11, gap: 4, editorSectionId: 'interests' }))
  }
  for (const [index, custom] of (data.editor_sections || []).entries()) {
    if (!custom.title && !custom.body) continue
    add((custom.title || 'Section personnalisée').toUpperCase(), { binding: `editor_sections.${index}.title`, size: 13, color: template.accent, bold: true, height: 20, gap: 8, editorSectionId: custom.id })
    pages[pageIndex].elements.push({ id: makeId('el'), type: 'line', x: pageMargin, y: y - 5, width: contentWidth, height: 0, stroke: template.accent, strokeWidth: 2, editorSectionId: custom.id })
    add(custom.body || 'Ajoutez votre contenu', { binding: `editor_sections.${index}.body`, size: 11.5, gap: 18, editorSectionId: custom.id })
  }

  return { version: 1, templateId, pages, grid: true }
}

export function cloneEditorPage(page: CvEditorPage, index: number): CvEditorPage {
  return { ...structuredClone(page), id: makeId('page'), name: `Page ${index + 1}`, elements: page.elements.map((element) => ({ ...element, id: makeId('el'), y: Math.min(element.y + 30, CV_PAGE_HEIGHT - element.height - 8) })) }
}

