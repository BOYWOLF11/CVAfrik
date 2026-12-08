'use client'

import dynamic from 'next/dynamic'

export const CvEditorCanvas = dynamic(
  () => import('./cv-editor-canvas').then((module) => module.CvEditorCanvas),
  { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-white" aria-label="Chargement du canevas" /> },
)

