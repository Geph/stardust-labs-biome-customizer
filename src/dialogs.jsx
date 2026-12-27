import React, { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { combine, selectedDimension } from '../engine/combined'
import {
  projects,
  releaseFor,
  versions,
  useArchive,
  loadArchive,
  starters,
  keyFor,
  catalogFor,
  presetIds,
  read,
  write,
} from './library'
import { Picture, Modal } from './ui'
import { setScreenshot, useGallery } from './screens'

export function Details({ biome, included, toggle, close }) {
  const gallery = useGallery(biome.id)
  const [index, setIndex] = useState(0)
  const [message, setMessage] = useState('')
  const shot = gallery[index]
  async function changeShot(file) {
    try {
      const saved = await setScreenshot(biome.id, file)
      setIndex(0)
      setMessage(saved ? '' : 'Browser storage is unavailable. This change lasts until you reload.')
    } catch (error) {
      setMessage(error.message)
    }
  }
  return (
    <Modal title={biome.name} onClose={close} className="detail">
      <div className="gallery">
        <Picture biome={biome} large index={index} />
        {gallery.length > 1 && (
          <>
            <button
              className="glass before"
              aria-label="Previous screenshot"
              onClick={() => setIndex((index + gallery.length - 1) % gallery.length)}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite" className="counter">
              {index + 1} / {gallery.length}
            </span>
            <button
              className="glass after"
              aria-label="Next screenshot"
              onClick={() => setIndex((index + 1) % gallery.length)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <div className="source-line">
        {shot?.url && (
          <a href={shot.url} target="_blank" rel="noreferrer" title={shot.license}>
            {shot.credit} <ArrowUpRight />
          </a>
        )}
        {shot?.local && <span>Your screenshot</span>}
        {!shot && <span>You can add a screenshot from your world.</span>}
        {shot?.image && (
          <a href={shot.image} target="_blank" rel="noreferrer">
            {shot.field ? 'Open photo' : 'Original'} <ArrowUpRight />
          </a>
        )}
      </div>
      {shot?.note && <p className="muted">{shot.note}</p>}
      <div className="detail-text">
        <strong>
          {biome.source} · {biome.category}
        </strong>
        <p>{biome.description}</p>
        <code>{biome.id}</code>
        <div className="photo-actions">
          <label className="file-button">
            <ImagePlus />
            {gallery[0]?.local ? 'Replace screenshot' : 'Use my screenshot'}
            <input
              type="file"
              aria-label="Choose screenshot"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) changeShot(file)
              }}
            />
          </label>
          {gallery[0]?.local && (
            <button className="link" onClick={() => changeShot(null)}>
              Remove mine
            </button>
          )}
        </div>
        {message && (
          <p className="muted" role="status">
            {message}
          </p>
        )}
        <button
          className="btn primary wide"
          onClick={() => {
            toggle(biome.id)
            close()
          }}
        >
          {included ? (
            <>
              <X />
              Remove from world
            </>
          ) : (
            <>
              <Plus />
              Add to world
            </>
          )}
        </button>
      </div>
    </Modal>
  )
}

export function Presets({ version, project, all, ids, choose, close }) {
  const key = keyFor(version, project) + '-presets'
  const [saved, setSaved] = useState(() => read(key, []))
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const update = (list) => {
    if (!write(key, list)) {
      setError('Saving is unavailable. Check your browser storage settings.')
      return
    }
    setSaved(list)
    setName('')
    setError('')
  }
  const section = (label, items, custom = false) => (
    <>
      <h3>{label}</h3>
      <div className="preset-list">
        {items.map(([title, selection], i) => {
          const active = ids.length === selection.length && selection.every((id) => ids.includes(id))
          return (
            <div key={title} className="line">
              <button
                className="preset"
                onClick={() => {
                  choose(selection)
                  close()
                }}
              >
                <Picture biome={all.find((b) => b.id === selection[0])} />
                <span>
                  {title}
                  <small>
                    {selection.length} biome{selection.length === 1 ? '' : 's'}
                  </small>
                </span>
                {active && <Check />}
              </button>
              {custom && (
                <button
                  className="icon"
                  onClick={() => update(saved.filter((_, j) => i !== j))}
                  aria-label={'Delete ' + title}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
  return (
    <Modal title="World presets" onClose={close} className="presets">
      <p>Save this selection in your browser, or choose a preset to replace it.</p>
      <form
        className="cluster"
        onSubmit={(e) => {
          e.preventDefault()
          if (saved.some(([title]) => title.toLowerCase() === name.trim().toLowerCase()))
            return setError('You already have a preset with this name.')
          update([[name.trim(), ids], ...saved])
        }}
      >
        <input
          placeholder="Name this selection"
          aria-label="Preset name"
          value={name}
          maxLength={45}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn primary" disabled={!ids.length || !name.trim()}>
          <Save />
          Save
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {saved.length > 0 && section('My presets', saved, true)}
      {section(
        'Starter worlds',
        starters[project].map(([title, keys]) => [title, presetIds(all, keys)]),
      )}
    </Modal>
  )
}

function Install({ version, included, skylands }) {
  return (
    <ol className="instructions">
      <li>
        Install{' '}
        {included.map((key, i) => {
          const release = releaseFor(version, key)
          return (
            <React.Fragment key={key}>
              {i > 0 ? ', ' : ''}
              <a href={release.url} download>
                {projects[key].name} {release.version}
              </a>
            </React.Fragment>
          )
        })}{' '}
        for Java {versions[version].game}. Skip any already installed as matching mods.
      </li>
      <li>
        In <strong>Create New World → More → Data Packs</strong>, add the originals and your custom ZIP. Keep them
        zipped.
      </li>
      <li>
        Enable your ZIP <strong>above the originals</strong> and create a new Default world.
      </li>
      {included.includes('incendium') && (
        <li>
          For the Incendium datapack, enable its{' '}
          <a href={releaseFor(version, 'incendium').resourceURL}>
            resource pack <Download />
          </a>{' '}
          under Options → Resource Packs.
        </li>
      )}
      {skylands && <li>Keep Skylands enabled in the Terralith mod settings.</li>}
    </ol>
  )
}

export function Guide({ close, version, project }) {
  return (
    <Modal title="How to use" onClose={close} className="guide">
      <h3>Choose your dimensions</h3>
      <p>
        Terralith changes the Overworld, Incendium changes the Nether and Nullscape changes the End. Switch tabs to
        edit each selection. The header switches between separate libraries saved for each Minecraft version.
      </p>
      <p>
        Click cards to include or remove biomes. Search by name or feature, like “pink” or “lava”. Filters lets you
        select all matches at once. Presets and Randomize replace only the active tab.
      </p>
      <p>
        Export starts with the current dimension. Check other dimensions to combine them in one ZIP. The version in
        the export window applies your current choices to a compatible target without changing saved selections.
      </p>
      <h3>Read the preview</h3>
      <p>
        Expand a card to see its Minecraft screenshot, game version and seed. The arrows show additional views
        where available. Wiki and gallery photos may use other releases or shaders. A screenshot you add stays
        in this browser and never goes in the ZIP.
      </p>
      <p>
        The 3D model samples up to ten choices. The biome map compares simulated climates against the original
        biome ranges. Shuffling only changes the preview. Minecraft chooses the nearest allowed biome, so some may
        be rare.
      </p>
      <h3>Install your export</h3>
      <Install version={version} included={[project]} skylands={project === 'terralith'} />
      <p className="muted">
        Independent tool for personal worlds. The original packs are by{' '}
        <a href="https://www.stardustlabs.net/" target="_blank" rel="noreferrer">
          Stardust Labs <ArrowUpRight />
        </a>
        . See their{' '}
        <a
          href="https://github.com/Stardust-Labs-MC/license/blob/main/license.txt"
          target="_blank"
          rel="noreferrer"
        >
          license
        </a>{' '}
        before sharing. Stardust Labs Wiki uses{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
          CC BY-SA 4.0
        </a>{' '}
        unless otherwise noted. Minecraft screenshots © Mojang Studios.{' '}
        <a href="https://www.minecraft.net/en-us/usage-guidelines" target="_blank" rel="noreferrer">
          Usage guidelines
        </a>
      </p>
    </Modal>
  )
}

function saveFile(name, data, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

function JsonOption({ pack, ids }) {
  const [json, setJson] = useState('')
  const { file, world } = projects[pack.project]
  return (
    <details
      className="json-option"
      onToggle={(e) => {
        if (e.currentTarget.open && !json) setJson(JSON.stringify(selectedDimension(pack, ids), null, 2))
      }}
    >
      <summary>Inspect {file}</summary>
      <textarea aria-label={world + ' JSON'} readOnly value={json} spellCheck={false} />
      <button className="link" onClick={() => saveFile(file, json, 'application/json')}>
        <Download />
        Download JSON
      </button>
    </details>
  )
}

function ArchiveInput({ project, version, store, loading }) {
  const [error, setError] = useState('')
  const name = projects[project].name
  return (
    <div className="notice">
      <p>
        {loading
          ? 'Loading ' + name + '…'
          : 'Choose the original ' +
            name +
            ' ZIP, JAR or EXTRACT_ME bundle for Java ' +
            versions[version].game +
            '.'}
      </p>
      <label className="btn file-button">
        <FolderOpen />
        Choose file
        <input
          type="file"
          aria-label={'Choose ' + name + ' file'}
          accept=".jar,.zip"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            try {
              store(await useArchive(file, version, project))
            } catch (err) {
              setError(err.message)
            }
          }}
        />
      </label>
      <a href={releaseFor(version, project).url}>
        Get {name} <ArrowUpRight />
      </a>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

export function Export({ version, project, sets, sources, setSources, close, attachOnly }) {
  const [target, setTarget] = useState(version)
  const [included, setIncluded] = useState([project])
  const [title, setTitle] = useState('My world')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const clear = () => {
    setError('')
    setDone(false)
  }
  useEffect(() => {
    let live = true
    for (const p of included) {
      const key = keyFor(target, p)
      if (sources[key] !== undefined) continue
      loadArchive(target, p)
        .catch(() => false)
        .then((value) => {
          if (live) setSources((old) => ({ ...old, [key]: old[key] || value }))
        })
    }
    return () => {
      live = false
    }
  }, [target, included, sources, setSources])
  function input(p) {
    const key = keyFor(target, p)
    return sources[key] ? null : (
      <ArchiveInput
        key={key}
        project={p}
        version={target}
        loading={sources[key] === undefined}
        store={(pack) => {
          setSources((old) => ({ ...old, [key]: pack }))
          if (attachOnly) close()
        }}
      />
    )
  }
  if (attachOnly)
    return (
      <Modal title={'Load ' + projects[project].name} onClose={close}>
        {input(project)}
      </Modal>
    )
  const entries = included.map((p) => ({ pack: sources[keyFor(target, p)], ids: sets[p] }))
  const missing = included.flatMap((p) => {
    const allowed = new Set(catalogFor(target, p).map((b) => b.id))
    return catalogFor(version, p).filter((b) => sets[p].includes(b.id) && !allowed.has(b.id))
  })
  const ready = !!included.length && entries.every((e) => e.pack && e.ids.length) && !missing.length
  function download() {
    try {
      const bytes = combine(entries, title)
      const base =
        title
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'World'
      saveFile(base + '-' + versions[target].game + '.zip', bytes, 'application/zip')
      setDone(true)
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <Modal title="Export datapack" onClose={close}>
      <div className="export-fields">
        <label className="field">
          Datapack name
          <input
            value={title}
            onChange={(e) => {
              clear()
              setTitle(e.target.value)
            }}
            maxLength={64}
          />
        </label>
        <label className="field">
          Minecraft Java
          <select
            value={target}
            onChange={(e) => {
              clear()
              setTarget(e.target.value)
            }}
          >
            {Object.entries(versions).map(([k, v]) => (
              <option key={k} value={k}>
                {v.game}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h3>Dimensions to include</h3>
      <div className="export-projects">
        {Object.entries(projects).map(([id, { name, world }]) => {
          const n = sets[id].length
          return (
            <label key={id}>
              <input
                type="checkbox"
                checked={included.includes(id)}
                disabled={!n}
                aria-label={name}
                onChange={(e) => {
                  clear()
                  setIncluded(e.target.checked ? [...included, id] : included.filter((p) => p !== id))
                }}
              />
              <strong>{name}</strong> {releaseFor(target, id).version}
              <span>
                {world} · {n} {n === 1 ? 'biome' : 'biomes'}
              </span>
            </label>
          )
        })}
      </div>
      {!included.length && <p>Choose at least one dimension to export.</p>}
      {missing.length > 0 && (
        <p className="warning" role="alert">
          Unavailable in Java {versions[target].game} — {missing.map((b) => b.name).join(', ')}. Remove these
          biomes or switch the export version.
        </p>
      )}
      {included.includes('nullscape') && !sets.nullscape.includes('minecraft:the_end') && (
        <p className="warning">
          Without “The End”, the dragon island may lack its obsidian pillars. Include that biome for the usual
          fight.
        </p>
      )}
      {included.map(input)}
      {!!included.length && (
        <>
          <h3>Install in a new world</h3>
          <Install
            version={target}
            included={included}
            skylands={
              included.includes('terralith') && sets.terralith.some((id) => id.startsWith('terralith:skylands'))
            }
          />
        </>
      )}
      <button className="btn primary wide" disabled={!ready || !title.trim()} onClick={download}>
        {done ? (
          <>
            <Check />
            Download again
          </>
        ) : (
          <>
            <Download />
            Download datapack
          </>
        )}
      </button>
      {done && (
        <p role="status" className="success">
          Your ZIP is ready. Keep the originals enabled.
        </p>
      )}
      {ready && entries.map((e) => <JsonOption key={keyFor(target, e.pack.project)} {...e} />)}
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}
