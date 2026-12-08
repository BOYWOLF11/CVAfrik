'use client'

import { useEffect, useRef, useState } from 'react'
import { Circle, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva'
import type { CvEditorElement, CvEditorPage } from '@/lib/cv-editor-document'
import { CV_PAGE_HEIGHT, CV_PAGE_WIDTH } from '@/lib/cv-editor-document'

interface CvEditorCanvasProps {
  page: CvEditorPage
  zoom: number
  selectedId: string | null
  grid: boolean
  exportMode?: boolean
  onSelect: (id: string | null) => void
  onMove: (id: string, x: number, y: number) => void
  onResize: (id: string, x: number, y: number, width: number, height: number) => void
  onTextChange: (id: string, text: string) => void
}

function CanvasImage({ element, selected, onSelect, onMove, onResize, registerNode }: {
  element: CvEditorElement
  selected: boolean
  onSelect: () => void
  onMove: (x: number, y: number) => void
  onResize: (x: number, y: number, width: number, height: number) => void
  registerNode: (node: any) => void
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const nodeRef = useRef<any>(null)
  useEffect(() => {
    if (!element.src) return
    const nextImage = new window.Image()
    nextImage.crossOrigin = 'anonymous'
    nextImage.onload = () => setImage(nextImage)
    nextImage.src = element.src
    return () => { nextImage.onload = null }
  }, [element.src])
  return <>
    {image && <KonvaImage
      ref={(node) => { nodeRef.current = node; registerNode(node) }}
      image={image}
      x={element.x} y={element.y} width={element.width} height={element.height}
      draggable={!element.locked}
      onClick={onSelect} onTap={onSelect}
      onDragEnd={(event) => onMove(event.target.x(), event.target.y())}
      onTransformEnd={(event) => {
        const node = event.target
        onResize(node.x(), node.y(), Math.max(32, node.width() * node.scaleX()), Math.max(32, node.height() * node.scaleY()))
        node.scaleX(1); node.scaleY(1)
      }}
      stroke={selected ? '#f97316' : undefined} strokeWidth={selected ? 2 : 0}
    />}
  </>
}

export function CvEditorCanvas({ page, zoom, selectedId, grid, exportMode = false, onSelect, onMove, onResize, onTextChange }: CvEditorCanvasProps) {
  const stageRef = useRef<any>(null)
  const transformerRef = useRef<any>(null)
  const nodeRefs = useRef(new Map<string, any>())
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    const transformer = transformerRef.current
    const node = selectedId ? nodeRefs.current.get(selectedId) : null
    transformer?.nodes(node ? [node] : [])
    transformer?.getLayer()?.batchDraw()
  }, [selectedId, page.elements])

  useEffect(() => {
    if (!editingId) return
    const element = page.elements.find((item) => item.id === editingId)
    if (!element) setEditingId(null)
  }, [editingId, page.elements])

  const startTextEdit = (element: CvEditorElement) => {
    if (element.type === 'text' && !element.locked) {
      onSelect(element.id)
      setEditingId(element.id)
    }
  }

  const selectedElement = exportMode ? null : page.elements.find((element) => element.id === selectedId)
  const editingElement = page.elements.find((element) => element.id === editingId)
  const onDragEnd = (element: CvEditorElement, x: number, y: number) => {
    const snap = grid ? 8 : 1
    const snappedX = Math.max(0, Math.min(CV_PAGE_WIDTH - element.width, Math.round(x / snap) * snap))
    const snappedY = Math.max(0, Math.min(CV_PAGE_HEIGHT - element.height, Math.round(y / snap) * snap))
    onMove(element.id, snappedX, snappedY)
  }

  return <div className="relative bg-white shadow-[0_24px_80px_rgba(18,30,48,.22)] ring-1 ring-black/10" style={{ width: CV_PAGE_WIDTH * zoom, height: CV_PAGE_HEIGHT * zoom }}>
    <Stage ref={stageRef} width={CV_PAGE_WIDTH} height={CV_PAGE_HEIGHT} style={{ position: 'absolute', left: 0, top: 0, transform: `scale(${zoom})`, transformOrigin: 'top left' }} onMouseDown={(event) => { if (event.target === event.target.getStage()) onSelect(null) }} onTouchStart={(event) => { if (event.target === event.target.getStage()) onSelect(null) }}>
      <Layer>
        <Rect x={0} y={0} width={CV_PAGE_WIDTH} height={CV_PAGE_HEIGHT} fill={page.background || '#ffffff'} listening={false} />
        {!exportMode && grid && Array.from({ length: Math.floor(CV_PAGE_WIDTH / 24) + 1 }, (_, index) => <Line key={`grid-x-${index}`} points={[index * 24, 0, index * 24, CV_PAGE_HEIGHT]} stroke="#dce3eb" strokeWidth={0.5} opacity={0.42} listening={false} />)}
        {!exportMode && grid && Array.from({ length: Math.floor(CV_PAGE_HEIGHT / 24) + 1 }, (_, index) => <Line key={`grid-y-${index}`} points={[0, index * 24, CV_PAGE_WIDTH, index * 24]} stroke="#dce3eb" strokeWidth={0.5} opacity={0.42} listening={false} />)}
        {page.elements.filter((element) => element.visible !== false).map((element) => {
          const selected = !exportMode && element.id === selectedId
          const common = {
            x: element.x, y: element.y, width: element.width, height: element.height,
            draggable: !exportMode && !element.locked,
            onClick: () => { if (!exportMode) onSelect(element.id) }, onTap: () => { if (!exportMode) onSelect(element.id) },
            onDragEnd: (event: any) => onDragEnd(element, event.target.x(), event.target.y()),
            onTransformEnd: (event: any) => {
              const node = event.target
              onResize(element.id, node.x(), node.y(), Math.max(24, node.width() * node.scaleX()), Math.max(24, node.height() * node.scaleY()))
              node.scaleX(1); node.scaleY(1)
            },
            ref: (node: any) => { if (node) nodeRefs.current.set(element.id, node); else nodeRefs.current.delete(element.id) },
          }
          if (element.type === 'text') return <Text
            key={element.id} {...common}
            text={element.text || ''} fontSize={element.fontSize || 16} fontFamily={element.fontFamily || 'Arial'}
            fill={element.color || '#202837'} fontStyle={element.bold ? (element.italic ? 'bold italic' : 'bold') : (element.italic ? 'italic' : 'normal')}
            textDecoration={element.underline ? 'underline' : ''} align={element.align || 'left'}
            lineHeight={element.lineHeight || 1.35} letterSpacing={element.letterSpacing || 0}
            wrap="word" ellipsis={false} padding={2} stroke={selected ? '#f97316' : undefined} strokeWidth={selected ? 0.5 : 0}
            onDblClick={() => { if (!exportMode) startTextEdit(element) }} onDblTap={() => { if (!exportMode) startTextEdit(element) }}
          />
          if (element.type === 'rect') return <Rect key={element.id} {...common} fill={element.fill || '#f1f5f9'} stroke={selected ? '#f97316' : element.stroke} strokeWidth={selected ? 2 : element.strokeWidth || 0} cornerRadius={4} />
          if (element.type === 'circle') return <Circle key={element.id} x={element.x + element.width / 2} y={element.y + element.height / 2} width={element.width} height={element.height} radius={Math.min(element.width, element.height) / 2} fill={element.fill || '#f1f5f9'} stroke={selected ? '#f97316' : element.stroke} strokeWidth={selected ? 2 : element.strokeWidth || 0} draggable={!exportMode && !element.locked} onClick={() => { if (!exportMode) onSelect(element.id) }} onTap={() => { if (!exportMode) onSelect(element.id) }} onDragEnd={(event) => onDragEnd(element, event.target.x() - element.width / 2, event.target.y() - element.height / 2)} onTransformEnd={(event) => { const node = event.target; const width = Math.max(24, node.width() * node.scaleX()); const height = Math.max(24, node.height() * node.scaleY()); onResize(element.id, node.x() - width / 2, node.y() - height / 2, width, height); node.scaleX(1); node.scaleY(1) }} ref={(node) => { if (node) nodeRefs.current.set(element.id, node); else nodeRefs.current.delete(element.id) }} />
          if (element.type === 'line') return <Line key={element.id} {...common} points={[0, 0, element.width, element.height]} stroke={selected ? '#f97316' : element.stroke || '#94a3b8'} strokeWidth={element.strokeWidth || 2} />
          if (element.type === 'image') return <CanvasImage key={element.id} element={element} selected={selected} onSelect={() => onSelect(element.id)} onMove={(x, y) => onDragEnd(element, x, y)} onResize={(x, y, width, height) => onResize(element.id, x, y, width, height)} registerNode={(node) => { if (node) { nodeRefs.current.set(element.id, node); if (selectedId === element.id) { transformerRef.current?.nodes([node]); transformerRef.current?.getLayer()?.batchDraw() } } else nodeRefs.current.delete(element.id) }} />
          return null
        })}
        {selectedElement && <Transformer ref={transformerRef} rotateEnabled={false} keepRatio={selectedElement.type === 'circle' || selectedElement.type === 'image'} boundBoxFunc={(oldBox, newBox) => newBox.width < 24 || newBox.height < 18 ? oldBox : newBox} />}
        {selectedElement && Math.abs(selectedElement.x + selectedElement.width / 2 - CV_PAGE_WIDTH / 2) < 4 && <Line points={[CV_PAGE_WIDTH / 2, 0, CV_PAGE_WIDTH / 2, CV_PAGE_HEIGHT]} stroke="#f97316" strokeWidth={1} dash={[6, 5]} listening={false} />}
        {selectedElement && Math.abs(selectedElement.y + selectedElement.height / 2 - CV_PAGE_HEIGHT / 2) < 4 && <Line points={[0, CV_PAGE_HEIGHT / 2, CV_PAGE_WIDTH, CV_PAGE_HEIGHT / 2]} stroke="#f97316" strokeWidth={1} dash={[6, 5]} listening={false} />}
      </Layer>
    </Stage>
    {!exportMode && editingElement?.type === 'text' && <textarea
      autoFocus
      className="absolute z-10 resize-none border border-orange-500 bg-white/95 p-1 text-slate-900 outline-none shadow-lg"
      style={{ left: editingElement.x * zoom, top: editingElement.y * zoom, width: editingElement.width * zoom, height: editingElement.height * zoom, fontSize: (editingElement.fontSize || 16) * zoom, fontFamily: editingElement.fontFamily || 'Arial', fontWeight: editingElement.bold ? 700 : 400, fontStyle: editingElement.italic ? 'italic' : 'normal', lineHeight: editingElement.lineHeight || 1.35, color: editingElement.color || '#202837', textAlign: editingElement.align || 'left' }}
      value={editingElement.text || ''}
      onChange={(event) => onTextChange(editingElement.id, event.target.value)}
      onBlur={() => setEditingId(null)}
      onKeyDown={(event) => { if (event.key === 'Escape') setEditingId(null); if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); setEditingId(null) } }}
    />}
  </div>
}

