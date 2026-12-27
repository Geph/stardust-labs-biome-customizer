import React, { useEffect, useRef, useState } from 'react'
import { ImageOff, X } from 'lucide-react'
import { useGallery, photoURL, skipMissingPhoto } from './screens'

export function Picture({ biome, className = '', index = 0, large = false }) {
  const image = useGallery(biome.id)[index]
  const [failed, setFailed] = useState('')
  const uri = image ? photoURL(image, large) : ''
  const display = !image || failed === image.image ? null : failed === uri ? image.image : uri
  return (
    <span className={'picture ' + className} style={{ '--color': biome.color }} aria-hidden="true">
      {display ? (
        <img
          alt=""
          draggable="false"
          loading="lazy"
          referrerPolicy="no-referrer"
          src={display}
          onError={() => {
            if (!skipMissingPhoto(biome.id, image)) setFailed(display)
          }}
        />
      ) : (
        <span className="missing-shot">
          <ImageOff />
          <span>{image ? 'Screenshot unavailable' : 'No verified screenshot'}</span>
        </span>
      )}
    </span>
  )
}

export function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'modal ' + className}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      aria-label={title}
    >
      <div className="modal-in">
        <div className="line modal-head">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Popover({ close, children, className = '' }) {
  const ref = useRef()
  useEffect(() => {
    function outside(event) {
      if (!ref.current?.parentElement.contains(event.target)) close()
    }
    function escape(event) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [close])
  return (
    <div className={'popover ' + className} ref={ref}>
      {children}
    </div>
  )
}
