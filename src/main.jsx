import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Flame,
  Orbit,
  Gem,
  MountainSnow,
  Shell,
  Wind,
  Check,
  ChevronDown,
  Cloud,
  Dices,
  Download,
  Flower2,
  Layers,
  LayoutGrid,
  List,
  Mountain,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Sun,
  TreePalm,
  Trees,
  Undo2,
  Waves,
  X,
  Box,
  Maximize2,
  Sprout,
  ListChecks,
  PackageOpen,
} from 'lucide-react'
import '@fontsource/jersey-10/latin.css'
import './styles.css'
import { categories } from '../catalog'
import { World } from './preview/Preview'
import { Modal, Picture, Popover } from './ui'
import { Guide, Presets, Export, Details } from './dialogs'
import {
  versions,
  loadArchive,
  featured,
  projects,
  initialIds,
  catalogFor,
  keyFor,
  releaseFor,
  read,
  write,
  randomIds,
  slug,
} from './library'

const symbols = {
  Forests: Trees,
  Wastes: Wind,
  Crags: Gem,
  Islands: Orbit,
  Highlands: MountainSnow,
  Barrens: Shell,
  Mountains: Mountain,
  Plains: Sprout,
  Snowy: Snowflake,
  Deserts: Sun,
  Water: Waves,
  Caves: PackageOpen,
  Skylands: Cloud,
  Jungles: TreePalm,
}
const primary = ['All biomes', 'Forests', 'Mountains', 'Plains', 'Deserts']

const realmIcons = { terralith: Trees, incendium: Flame, nullscape: Orbit }
function Dimensions({ project, switchTo, version, sets }) {
  return (
    <nav className="wrap realms" aria-label="Dimensions">
      {Object.entries(projects).map(([id, { name, world }]) => {
        const Icon = realmIcons[id]
        const n = sets[id].length
        return (
          <button
            key={id}
            className={id}
            aria-label={name}
            aria-pressed={id === project}
            onClick={() => switchTo(id)}
          >
            <span className="realm-icon">
              <Icon />
            </span>
            <span>
              {name}
              <small>
                {world}
                <span> · {releaseFor(version, id).version}</span>
              </small>
            </span>
            <b title={n + ' selected'}>{n}</b>
          </button>
        )
      })}
    </nav>
  )
}

function Header({ version, change, dialog, empty }) {
  const [open, setOpen] = useState(false)
  return (
    <header>
      <div className="wrap nav">
        <div className="brand">
          <img src="./block.svg" alt="" />
          <h1>
            Biome <span>Customizer</span>
          </h1>
        </div>
        <div className="relative version">
          <button className="version-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span>Minecraft </span>
            {versions[version].game} <ChevronDown />
          </button>
          {open && (
            <Popover close={() => setOpen(false)}>
              {Object.entries(versions).map(([v, { game }]) => (
                <button
                  key={v}
                  onClick={() => {
                    change(v)
                    setOpen(false)
                  }}
                >
                  <span>
                    Java {game}
                    <small>Pack format {game === '26.4' ? 129 : 121}</small>
                  </span>
                  {version === v && <Check />}
                </button>
              ))}
            </Popover>
          )}
        </div>
        <div className="nav-right">
          <button className="help" aria-label="How to use" onClick={() => dialog('guide')}>
            <BookOpen />
            <span>How to use</span>
          </button>
          <button
            className="export btn"
            aria-label="Export datapack"
            onClick={() => dialog('export')}
            disabled={empty}
          >
            <Download />
            <span>
              Export<span className="long"> datapack</span>
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}

function Picker({ all, ids, setIds, open, detail, project }) {
  const mainCategories = project === 'terralith' ? primary : ['All biomes', ...new Set(all.map((b) => b.category))]
  const extras = project === 'terralith' ? categories.filter((c) => !primary.includes(c)) : []
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All biomes')
  const [source, setSource] = useState('Both')
  const [order, setOrder] = useState('Featured')
  const [show, setShow] = useState('All')
  const [view, setView] = useState('grid')
  const [menu, setMenu] = useState('')
  const search = useRef()
  const top = useRef()
  useEffect(() => {
    // Keep the first match in view when filtering from far down the gallery.
    if (top.current.getBoundingClientRect().top < 0) window.scrollTo(0, 0)
  }, [query, category, source, show, order, view])
  const selected = new Set(ids)
  const words = query.toLowerCase().trim().split(/\s+/)
  const results = all.filter((b) => {
    const index = [
      b.id,
      b.name,
      b.category,
      b.source,
      b.source === 'Minecraft' ? 'vanilla' : '',
      b.description,
      ...(b.tags || []),
    ]
      .join(' ')
      .toLowerCase()
    return (
      words.every((w) => index.includes(w)) &&
      (category === 'All biomes' || category === b.category) &&
      (source === 'Both' || source === b.source) &&
      (show === 'All' || selected.has(b.id) === (show === 'Selected'))
    )
  })
  const priority = (b) =>
    project === 'terralith'
      ? featured.includes(slug(b))
        ? featured.indexOf(slug(b))
        : Infinity
      : Number(b.source === 'Minecraft')
  if (order === 'Featured') {
    const nameMatch = (b) => words.every((word) => b.name.toLowerCase().includes(word))
    results.sort((a, b) => Number(nameMatch(b)) - Number(nameMatch(a)) || priority(a) - priority(b))
  }
  if (order === 'Z–A') results.reverse()
  const allIncluded = results.every((b) => selected.has(b.id))
  const filterCount = Number(source !== 'Both') + Number(show !== 'All') + Number(order !== 'Featured')
  const filtering = category !== 'All biomes' || query || source !== 'Both' || show !== 'All'
  const reset = () => {
    setQuery('')
    setSource('Both')
    setShow('All')
    setCategory('All biomes')
    setOrder('Featured')
  }
  const toggle = (id) => setIds(selected.has(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const toggleAll = () => {
    const matches = new Set(results.map((b) => b.id))
    setIds(allIncluded ? ids.filter((id) => !matches.has(id)) : [...new Set([...ids, ...matches])])
    setMenu('')
  }
  const close = () => setMenu('')
  const bulk = (
    <button className="link" disabled={!results.length} onClick={toggleAll}>
      <ListChecks />
      {allIncluded && results.length ? 'Deselect' : 'Select'} all {results.length}
    </button>
  )
  useEffect(() => {
    const shortcut = (e) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !document.querySelector('dialog[open]') &&
        e.target !== search.current
      ) {
        e.preventDefault()
        search.current.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <main ref={top} className="library">
      <div className="line lib-title">
        <div className="cluster">
          <h2>Biome library</h2>
          <span className="count">{results.length}</span>
        </div>
        <div className="cluster actions">
          <button className="btn" onClick={() => open('presets')}>
            <Layers />
            Presets
          </button>
          <button
            className="btn"
            title="Pick up to five matching biomes"
            disabled={!results.length}
            onClick={() => setIds(randomIds(results))}
          >
            <Dices />
            Randomize
          </button>
        </div>
      </div>
      <div className="tools">
        <div className="toolbar">
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Search biomes…"
              aria-label="Search biomes"
              value={query}
              ref={search}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button className="icon" aria-label="Clear search" onClick={() => setQuery('')}>
                <X />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          <div className="relative">
            <button
              className={'btn filters ' + (filterCount ? 'active' : '')}
              aria-label="Filters"
              aria-expanded={menu === 'filters'}
              onClick={() => setMenu(menu === 'filters' ? '' : 'filters')}
            >
              <SlidersHorizontal />
              <span>Filters</span>
              {filterCount > 0 && <b>{filterCount}</b>}
            </button>
            {menu === 'filters' && (
              <Popover className="filter-panel" close={close}>
                <div className="line">
                  <h3>Filters</h3>
                  <button className="link" onClick={reset}>
                    Reset
                  </button>
                </div>
                {[
                  ['Source', source, setSource, ['Both', projects[project].name, 'Minecraft']],
                  ['Show', show, setShow, ['All', 'Selected', 'Unselected']],
                  ['Sort by', order, setOrder, ['Featured', 'A–Z', 'Z–A']],
                ].map(([title, current, choose, options]) => (
                  <div key={title}>
                    <strong>{title}</strong>
                    <div className="segments">
                      {options.map((opt) => (
                        <button key={opt} aria-pressed={current === opt} onClick={() => choose(opt)}>
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="line">
                  {bulk}
                  <button className="btn primary" onClick={close}>
                    Done
                  </button>
                </div>
              </Popover>
            )}
          </div>
          <div className="segments views">
            <button
              aria-label="Grid view"
              title="Grid view"
              onClick={() => setView('grid')}
              aria-pressed={view === 'grid'}
            >
              <LayoutGrid />
            </button>
            <button
              aria-label="List view"
              title="List view"
              onClick={() => setView('list')}
              aria-pressed={view === 'list'}
            >
              <List />
            </button>
          </div>
        </div>
        <div className="categories">
          {mainCategories.map((c) => {
            const Icon = symbols[c]
            return (
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {Icon && <Icon />}
                {c}
              </button>
            )
          })}
          {extras.length > 0 && (
            <div className="relative more">
              <button
                aria-pressed={extras.includes(category)}
                aria-expanded={menu === 'more'}
                onClick={() => setMenu(menu === 'more' ? '' : 'more')}
              >
                {extras.includes(category) ? category : 'More'}
                <ChevronDown />
              </button>
              {menu === 'more' && (
                <Popover close={close}>
                  {extras.map((c) => {
                    const Icon = symbols[c]
                    return (
                      <button
                        key={c}
                        aria-pressed={category === c}
                        onClick={() => {
                          setCategory(c)
                          close()
                        }}
                      >
                        <Icon />
                        {c}
                        {category === c && <Check />}
                      </button>
                    )
                  })}
                </Popover>
              )}
            </div>
          )}
        </div>
        {filtering && (
          <div className="line filter-state">
            <button className="link" onClick={reset}>
              <X />
              Reset filters
            </button>
            {results.length > 0 && bulk}
          </div>
        )}
      </div>
      {!results.length && (
        <div className="no-results">
          <Search />
          <h3>No matching biomes</h3>
          <button className="link" onClick={reset}>
            Show all biomes
          </button>
        </div>
      )}
      <div className={'cards ' + view}>
        {results.map((b) => {
          const checked = selected.has(b.id)
          const Icon = symbols[b.category] || Flower2
          return (
            <article key={b.id} className={'card ' + (checked ? 'checked' : '')}>
              <button aria-label={b.name} aria-pressed={checked} className="choose" onClick={() => toggle(b.id)}>
                <Picture biome={b} />
                <span className="card-copy">
                  <strong>{b.name}</strong>
                  <small>
                    <Icon />
                    {b.category}
                    <i />
                    {b.source}
                  </small>
                  {view === 'list' && <span className="description">{b.description}</span>}
                </span>
                <span className="status">{checked ? <Check /> : <Plus />}</span>
              </button>
              <button
                className="zoom"
                title={'Preview ' + b.name}
                aria-label={'Preview ' + b.name}
                onClick={() => detail(b)}
              >
                <Maximize2 />
              </button>
            </article>
          )
        })}
      </div>
    </main>
  )
}

function Workspace({ version, change }) {
  const [project, setProject] = useState(() =>
    Object.hasOwn(projects, read('project')) ? read('project') : 'terralith',
  )
  const [sets, update] = useState(() =>
    Object.fromEntries(Object.keys(projects).map((key) => [key, initialIds(version, key)])),
  )
  const ids = sets[project]
  const key = keyFor(version, project)
  const all = catalogFor(version, project)
  const byId = useMemo(() => new Map(all.map((b) => [b.id, b])), [all])
  const list = useMemo(() => ids.map((id) => byId.get(id)), [ids, byId])
  const [undo, setUndo] = useState()
  const [dialog, setDialog] = useState('')
  const [sources, setSources] = useState({})
  const pack = sources[key] ?? null
  function setPack(value) {
    setSources((old) => ({ ...old, [key]: old[key] || value }))
  }
  function switchTo(next) {
    if (next === project) return
    write('project', next)
    setProject(next)
    setUndo(null)
    window.scrollTo(0, 0)
  }
  function save(next) {
    update((old) => ({ ...old, [project]: next }))
    write(key, next)
  }
  const [mobile, setMobile] = useState(false)
  const close = () => setDialog('')
  const setIds = (next) => {
    if (ids.join() === next.join()) return
    setUndo({ ids })
    save(next)
  }
  const remove = (id) => setIds(ids.filter((key) => key !== id))
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 5000)
    return () => clearTimeout(timer)
  }, [undo])
  useEffect(() => {
    let active = true
    loadArchive(version, project)
      .then((p) => {
        if (active) setPack(p)
      })
      .catch(() => {
        if (active) setPack(false)
      })
    return () => {
      active = false
    }
  }, [version, project])
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 941px)')
    function changed() {
      if (mq.matches) setMobile(false)
    }
    mq.addEventListener('change', changed)
    return () => mq.removeEventListener('change', changed)
  }, [])
  const world = (
    <World
      key={project}
      project={project}
      name={projects[project].name}
      list={list}
      remove={remove}
      clear={() => setIds([])}
      pack={pack}
      attach={() => setDialog('attach')}
      detail={setDialog}
    />
  )
  return (
    <>
      <Header version={version} change={change} dialog={setDialog} empty={!ids.length} />
      <Dimensions {...{ project, version, switchTo, sets }} />
      <div className="wrap layout">
        <Picker
          key={project}
          project={project}
          all={all}
          ids={ids}
          setIds={setIds}
          open={setDialog}
          detail={setDialog}
        />
        {!mobile && <aside>{world}</aside>}
      </div>
      {mobile && (
        <Modal title="Your world" onClose={() => setMobile(false)} className="mobile-world">
          {world}
        </Modal>
      )}
      <button className="floating btn primary" onClick={() => setMobile(true)}>
        <Box />
        World preview<span>{ids.length}</span>
      </button>
      {undo && !dialog && !mobile && (
        <div role="status" className="undo">
          {list.length} selected
          <button
            onClick={() => {
              save(undo.ids)
              setUndo(null)
            }}
          >
            <Undo2 />
            Undo
          </button>
        </div>
      )}
      {dialog === 'presets' && <Presets {...{ version, project, all, ids, close }} choose={setIds} />}
      {dialog === 'guide' && <Guide {...{ version, project, close }} />}
      {(dialog === 'export' || dialog === 'attach') && (
        <Export {...{ version, project, sets, sources, setSources, close }} attachOnly={dialog === 'attach'} />
      )}
      {dialog?.id && (
        <Details
          biome={dialog}
          included={ids.includes(dialog.id)}
          toggle={(id) => (ids.includes(id) ? remove(id) : setIds([...ids, id]))}
          close={close}
        />
      )}
    </>
  )
}

function App() {
  const [version, setVersion] = useState(() =>
    Object.hasOwn(versions, read('version')) ? read('version') : '3.0.0',
  )
  const change = (v) => {
    write('version', v)
    setVersion(v)
    window.scrollTo(0, 0)
  }
  return <Workspace key={version} version={version} change={change} />
}

createRoot(document.getElementById('root')).render(<App />)
