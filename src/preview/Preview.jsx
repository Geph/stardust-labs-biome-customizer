import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box, Map, RotateCcw, RotateCw, Maximize2, Info, X, Layers, Shuffle, MountainSnow } from 'lucide-react'
import { generateMap } from '../../map'
import { Picture, Modal } from '../ui'
import { buildLandscape } from './terrain'
import { paint, surface } from './raster'

function Diorama({ list, seed, expanded }) {
  const canvas = useRef()
  const drag = useRef()
  const [angle, setAngle] = useState(Math.PI / 4)
  const cells = useMemo(() => surface(buildLandscape(list, seed)), [list, seed])
  useLayoutEffect(() => {
    const el = canvas.current
    let frame
    function render() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        el.width = Math.min(1800, Math.round(el.clientWidth * 2))
        el.height = Math.min(1450, Math.round(el.clientHeight * 2))
        if (el.width && el.height) paint(el, cells, angle)
      })
    }
    const observer = new ResizeObserver(render)
    observer.observe(el)
    render()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [cells, angle])
  const rotate = (direction) => setAngle(angle + (direction * Math.PI) / 4)
  return (
    <>
      <div className="sky" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} />
        ))}
      </div>
      <canvas
        className="diorama"
        tabIndex="0"
        ref={canvas}
        aria-label="Illustrative terrain. Drag or use left and right arrow keys to rotate."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, angle }
        }}
        onPointerMove={(e) => {
          if (drag.current) setAngle(drag.current.angle + (e.clientX - drag.current.x) * 0.013)
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') rotate(-1)
          if (e.key === 'ArrowRight') rotate(1)
        }}
      />
      <div className="rotate">
        <button className="glass" aria-label="Rotate left" onClick={() => rotate(-1)}>
          <RotateCcw />
        </button>
        <button className="glass" aria-label="Rotate right" onClick={() => rotate(1)}>
          <RotateCw />
        </button>
      </div>
      {expanded && <span className="drag-label">Drag to rotate</span>}
    </>
  )
}

function Distribution({ list, pack, depth, setDepth, seed, expanded, attach, project, name }) {
  const ref = useRef()
  const [map, setMap] = useState()
  const [hover, setHover] = useState()
  const [failed, setFailed] = useState(false)
  const size = expanded ? 680 : 420
  useEffect(() => {
    setMap(null)
    setFailed(false)
    setHover(null)
    if (!pack) return
    const controller = new AbortController()
    generateMap({ biomes: list, rows: pack.rows, depth, seed, size, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return
        ref.current.getContext('2d').putImageData(new ImageData(result.pixels, size, size), 0, 0)
        setMap(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [list, pack, depth, seed, size])
  if (!pack)
    return (
      <div className="empty-preview">
        {pack === null ? (
          'Loading ' + name + '…'
        ) : (
          <button className="btn" onClick={attach}>
            Choose {name} file
          </button>
        )}
      </div>
    )
  return (
    <div className="map-view">
      <canvas
        ref={ref}
        width={size}
        height={size}
        aria-label="Illustrative biome distribution"
        style={{ opacity: map ? 1 : 0 }}
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          if (!map) return
          const r = e.currentTarget.getBoundingClientRect()
          const at = (v, w) => Math.max(0, Math.min(size - 1, Math.floor((v / w) * size)))
          const side = Math.max(r.width, r.height)
          const x = at(e.clientX - r.left + (side - r.width) / 2, side)
          const y = at(e.clientY - r.top + (side - r.height) / 2, side)
          setHover(list[map.indices[x + y * size]])
        }}
      />
      {!map && <span className="empty-preview">{failed ? 'Unable to draw this map.' : 'Drawing map…'}</span>}
      {project !== 'incendium' && (
        <button className="glass layer" onClick={() => setDepth((depth + 1) % (project === 'nullscape' ? 3 : 2))}>
          <Layers />
          {project === 'nullscape'
            ? ['Outer islands', 'Central island', 'Small islands'][depth]
            : depth
              ? 'Underground'
              : 'Surface'}
        </button>
      )}
      {hover && (
        <span className="hover-name">
          <i style={{ background: hover.color }} />
          {hover.name}
        </span>
      )}
    </div>
  )
}

export function World({ list, remove, clear, pack, attach, detail, project, name }) {
  const [type, setType] = useState('3D view')
  const [expanded, setExpanded] = useState(false)
  const [info, setInfo] = useState(false)
  const [seed, setSeed] = useState(0)
  const [depth, setDepth] = useState(0)
  const preview = useMemo(() => {
    if (list.length <= 10) return list
    return Array.from({ length: 10 }, (_, i) => list[(list.length - 10 + i + seed * 10) % list.length])
  }, [list, seed])
  const modes = (
    <div className="segments modes">
      {['3D view', 'Biome map'].map((mode, i) => (
        <button key={mode} aria-pressed={type === mode} onClick={() => setType(mode)}>
          {i ? <Map /> : <Box />}
          {mode}
        </button>
      ))}
    </div>
  )
  const stage = (large) => (
    <div className={'stage ' + project + ' ' + (large ? 'large ' : '') + (type === 'Biome map' ? 'flat' : '')}>
      {type === '3D view' && list.length > 10 && <span className="sample-label">Showing 10 of {list.length}</span>}
      {!list.length ? (
        <div className="empty-preview">
          <MountainSnow size={40} />
          Choose a biome to start your preview.
        </div>
      ) : type === '3D view' ? (
        <Diorama list={preview} expanded={large} seed={seed} />
      ) : (
        <Distribution {...{ list, pack, depth, setDepth, seed, attach, project, name }} expanded={large} />
      )}
      {list.length > 0 && (
        <button
          className="glass remix"
          title="New sample layout"
          aria-label="New sample layout"
          onClick={() => setSeed((s) => s + 1)}
        >
          <Shuffle />
        </button>
      )}
    </div>
  )
  const note =
    type === '3D view'
      ? 'The model combines up to ten selected biomes in a sample landscape. Drag to rotate or shuffle for another layout.'
      : 'This map matches simulated climates to ' + name + '’s biome ranges. Hover to identify a biome.'
  return (
    <>
      <div className="world">
        <div className="line preview-title">
          <div className="cluster">
            <h2>World preview</h2>
            <button
              className="icon hint-icon"
              aria-label="About the preview"
              aria-expanded={info}
              onClick={() => setInfo(!info)}
            >
              <Info />
            </button>
          </div>
          <button
            className="icon"
            title="Expand preview"
            aria-label="Expand preview"
            onClick={() => setExpanded(true)}
          >
            <Maximize2 />
          </button>
        </div>
        {info && (
          <p className="info" role="status">
            {note} The world you get depends on your Minecraft seed.
          </p>
        )}
        {stage(false)}
        <div className="modebar">{modes}</div>
        <div className="line selected-title">
          <div className="cluster">
            <h3>Selected biomes</h3>
            <span className="count" aria-live="polite">
              {list.length}
            </span>
          </div>
          {list.length > 0 && (
            <button className="link" onClick={clear}>
              Clear all
            </button>
          )}
        </div>
        <div className="selected-list" aria-label="Included biomes">
          {list.map((b) => (
            <div key={b.id} className="selected-row">
              <button className="selected-name" aria-label={'Details for ' + b.name} onClick={() => detail(b)}>
                <Picture biome={b} />
                {b.name}
              </button>
              <button
                className="icon remove"
                aria-label={'Remove ' + b.name}
                title={'Remove ' + b.name}
                onClick={() => remove(b.id)}
              >
                <X />
              </button>
            </div>
          ))}
          {!list.length && <p className="no-selection">Select cards in the biome library or try a preset.</p>}
        </div>
      </div>
      {expanded && (
        <Modal title="World preview" onClose={() => setExpanded(false)} className="expanded">
          {stage(true)}
          {modes}
          <p>{note} Your Minecraft seed determines the actual layout.</p>
          <div className="legend">
            {(type === '3D view' ? preview : list).map((b) => (
              <span key={b.id}>
                <i style={{ background: b.color }} />
                {b.name}
              </span>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}
