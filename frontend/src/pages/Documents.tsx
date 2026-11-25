import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import { useParams } from 'react-router-dom'
import { api, authHeaders, getToken } from '../api/client'
import type { DocFolder, Document, DocumentAttachment } from '../api/types'
import { ProjectTopbar } from '../components/ProjectTopbar'
import { useDebouncedEffect } from '../hooks/useDebouncedEffect'

export function DocumentsPage() {
  const { id = '' } = useParams()
  const [folders, setFolders] = useState<DocFolder[]>([])
  const [docs, setDocs] = useState<Document[]>([])
  const [folderId, setFolderId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Document | null>(null)
  const [content, setContent] = useState('')
  const [title, setTitle] = useState('')
  const [editing, setEditing] = useState(false)
  const [previewMode, setPreviewMode] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const [newName, setNewName] = useState('')
  const [newFolder, setNewFolder] = useState('')
  const [createMode, setCreateMode] = useState<null | 'folder' | 'doc'>(null)
  const [menu, setMenu] = useState<null | 'view' | 'more'>(null)
  const [attachments, setAttachments] = useState<DocumentAttachment[]>([])
  const [uploadingAtt, setUploadingAtt] = useState(false)
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const skipAutosave = useRef(true)
  const actionsRef = useRef<HTMLDivElement | null>(null)
  const editorRef = useRef<HTMLTextAreaElement | null>(null)
  const folderClickTimer = useRef<number | null>(null)
  const renameInputRef = useRef<HTMLInputElement | null>(null)
  const selectedId = selected?.id

  const childFolders = useMemo(
    () => folders.filter((f) => f.parent_id === folderId),
    [folders, folderId],
  )

  const breadcrumb = useMemo(() => {
    const trail: DocFolder[] = []
    let cur = folderId
    while (cur) {
      const f = folders.find((x) => x.id === cur)
      if (!f) break
      trail.unshift(f)
      cur = f.parent_id
    }
    return trail
  }, [folders, folderId])

  async function loadFolders() {
    const list = await api<DocFolder[]>(`/api/projects/${id}/folders`)
    setFolders(list)
    return list
  }

  async function loadDocs(currentFolder: string | null = folderId) {
    const qs =
      currentFolder == null
        ? ''
        : `?folder_id=${encodeURIComponent(currentFolder)}`
    const list = await api<Document[]>(`/api/projects/${id}/documents${qs}`)
    setDocs(list)
    return list
  }

  async function refresh() {
    await Promise.all([loadFolders(), loadDocs(folderId)])
  }

  useEffect(() => {
    refresh().catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    loadDocs(folderId).catch((e) => setError(e.message))
    setSelected(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folderId])

  async function loadAttachments(docId: string) {
    const list = await api<DocumentAttachment[]>(
      `/api/projects/${id}/documents/${docId}/attachments`,
    )
    setAttachments(list)
    return list
  }

  useEffect(() => {
    if (!selected) {
      setContent('')
      setTitle('')
      setEditing(false)
      setAttachments([])
      return
    }
    skipAutosave.current = true
    setTitle(selected.name)
    loadAttachments(selected.id).catch(() => setAttachments([]))
    const editable =
      selected.kind === 'md' ||
      selected.kind === 'readme' ||
      selected.mime.startsWith('text/')
    if (!editable) {
      setContent('')
      setEditing(false)
      setPreviewMode(true)
      return
    }
    setPreviewMode(true)
    const token = getToken()
    const url = `/api/projects/${id}/documents/${selected.id}/raw?token=${encodeURIComponent(token || '')}`
    fetch(url)
      .then((r) => r.text())
      .then((text) => {
        setContent(text)
        setEditing(true)
        window.setTimeout(() => {
          skipAutosave.current = false
        }, 50)
      })
      .catch(() => {
        setContent('')
        skipAutosave.current = false
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, id])

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent) => {
      if (!actionsRef.current?.contains(e.target as Node)) setMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  async function createDoc(e: FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setError('')
    try {
      const doc = await api<Document>(`/api/projects/${id}/documents/text`, {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          content: `# ${newName.trim()}\n\n`,
          folder_id: folderId,
        }),
      })
      setNewName('')
      setCreateMode(null)
      await loadDocs(folderId)
      setSelected(doc)
      setPreviewMode(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed')
    }
  }

  async function createFolder(e: FormEvent) {
    e.preventDefault()
    if (!newFolder.trim()) return
    setError('')
    try {
      await api<DocFolder>(`/api/projects/${id}/folders`, {
        method: 'POST',
        body: JSON.stringify({
          name: newFolder.trim(),
          parent_id: folderId,
        }),
      })
      setNewFolder('')
      setCreateMode(null)
      await loadFolders()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Folder create failed')
    }
  }

  function startFolderRename(folder: DocFolder) {
    if (folderClickTimer.current != null) {
      window.clearTimeout(folderClickTimer.current)
      folderClickTimer.current = null
    }
    setRenamingFolderId(folder.id)
    setRenameDraft(folder.name)
    requestAnimationFrame(() => {
      renameInputRef.current?.focus()
      renameInputRef.current?.select()
    })
  }

  async function commitFolderRename(folder: DocFolder) {
    if (renamingFolderId !== folder.id) return
    const trimmed = renameDraft.trim()
    setRenamingFolderId(null)
    setError('')

    if (!trimmed) {
      try {
        await api(`/api/projects/${id}/folders/${folder.id}`, { method: 'DELETE' })
        setFolders((prev) => prev.filter((f) => f.id !== folder.id))
        if (folderId === folder.id) {
          setFolderId(folder.parent_id)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Folder delete failed')
        await loadFolders()
      }
      return
    }

    if (trimmed === folder.name) return

    try {
      const updated = await api<DocFolder>(`/api/projects/${id}/folders/${folder.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed }),
      })
      setFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Folder rename failed')
      await loadFolders()
    }
  }

  function onFolderClick(folder: DocFolder) {
    if (renamingFolderId === folder.id) return
    if (folderClickTimer.current != null) {
      window.clearTimeout(folderClickTimer.current)
    }
    folderClickTimer.current = window.setTimeout(() => {
      folderClickTimer.current = null
      setFolderId(folder.id)
    }, 250)
  }

  async function persist() {
    if (!selected || !editing || previewMode || skipAutosave.current) return
    setSaveStatus('saving')
    setError('')
    try {
      const doc = await api<Document>(`/api/projects/${id}/documents/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: title, content }),
      })
      skipAutosave.current = true
      setSelected(doc)
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? doc : d)))
      setSaveStatus('saved')
      window.setTimeout(() => {
        skipAutosave.current = false
        setSaveStatus((s) => (s === 'saved' ? 'idle' : s))
      }, 800)
    } catch (err) {
      setSaveStatus('error')
      setError(err instanceof Error ? err.message : 'Save failed')
    }
  }

  useDebouncedEffect(persist, [title, content, selectedId, editing, previewMode], 500)

  async function downloadAllZip() {
    setExporting(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${id}/documents/export`, {
        headers: authHeaders(),
      })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'documents.zip'
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  async function upload(file: File) {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('name', file.name)
    if (folderId) fd.append('folder_id', folderId)
    const res = await fetch(`/api/projects/${id}/documents`, {
      method: 'POST',
      headers: authHeaders(),
      body: fd,
    })
    if (!res.ok) throw new Error('Upload failed')
    await loadDocs(folderId)
  }

  function attachmentRawPath(att: DocumentAttachment) {
    return `/api/projects/${id}/documents/${att.document_id}/attachments/${att.id}/raw`
  }

  function attachmentUrl(att: DocumentAttachment) {
    return `${attachmentRawPath(att)}?token=${encodeURIComponent(getToken() || '')}`
  }

  function insertAtCursor(snippet: string) {
    const el = editorRef.current
    if (!el) {
      setContent((c) => `${c}${c.endsWith('\n') || !c ? '' : '\n'}${snippet}\n`)
      return
    }
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = `${content.slice(0, start)}${snippet}${content.slice(end)}`
    setContent(next)
    window.requestAnimationFrame(() => {
      el.focus()
      const pos = start + snippet.length
      el.setSelectionRange(pos, pos)
    })
  }

  async function uploadAttachment(file: File, insert = true) {
    if (!selected) return
    setUploadingAtt(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('name', file.name)
      const res = await fetch(
        `/api/projects/${id}/documents/${selected.id}/attachments`,
        { method: 'POST', headers: authHeaders(), body: fd },
      )
      if (!res.ok) throw new Error('Attachment upload failed')
      const att = (await res.json()) as DocumentAttachment
      setAttachments((prev) => [...prev, att])
      if (insert && editing) {
        const path = attachmentRawPath(att)
        if (att.mime.startsWith('image/')) {
          insertAtCursor(`![${att.name}](${path})`)
        } else {
          insertAtCursor(`[${att.name}](${path})`)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploadingAtt(false)
    }
  }

  async function removeAttachment(att: DocumentAttachment) {
    if (!selected) return
    await api(
      `/api/projects/${id}/documents/${selected.id}/attachments/${att.id}`,
      { method: 'DELETE' },
    )
    setAttachments((prev) => prev.filter((a) => a.id !== att.id))
    const path = attachmentRawPath(att)
    setContent((c) =>
      c
        .replace(new RegExp(`!\\[[^\\]]*\\]\\(${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'g'), '')
        .replace(new RegExp(`\\[[^\\]]*\\]\\(${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'g'), ''),
    )
  }

  async function moveDoc(nextFolder: string | null) {
    if (!selected) return
    const doc = await api<Document>(`/api/projects/${id}/documents/${selected.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ folder_id: nextFolder }),
    })
    setSelected(doc)
    await loadDocs(folderId)
    if (doc.folder_id !== folderId) {
      setSelected(null)
    }
  }

  const rawUrl = (doc: Document) =>
    `/api/projects/${id}/documents/${doc.id}/raw?token=${encodeURIComponent(getToken() || '')}`

  return (
    <div className={`shell ${fullscreen ? 'docs-fs-shell' : ''}`}>
      {!fullscreen && <ProjectTopbar projectId={id} title="Documents" />}
      <main className={`page docs-page docs-layout ${fullscreen ? 'is-fullscreen' : ''}`}>
        {!fullscreen && (
          <aside className="docs-list">
            <div className="row-between">
              <h2>Library</h2>
            </div>

            <nav className="docs-crumbs">
              <button
                type="button"
                className={`crumb-btn ${folderId == null ? 'active' : ''}`}
                onClick={() => setFolderId(null)}
              >
                /
              </button>
              {breadcrumb.map((f) => (
                <span key={f.id} className="crumb-piece">
                  <span className="crumb">/</span>
                  <button
                    type="button"
                    className={`crumb-btn ${folderId === f.id ? 'active' : ''}`}
                    onClick={() => setFolderId(f.id)}
                  >
                    {f.name}
                  </button>
                </span>
              ))}
            </nav>

            <div className="docs-create-bar">
              <button
                type="button"
                className={`ghost ${createMode === 'folder' ? 'open' : ''}`}
                onClick={() =>
                  setCreateMode((m) => (m === 'folder' ? null : 'folder'))
                }
              >
                Folder
              </button>
              <button
                type="button"
                className={`ghost ${createMode === 'doc' ? 'open' : ''}`}
                onClick={() => setCreateMode((m) => (m === 'doc' ? null : 'doc'))}
              >
                Doc
              </button>
              <button
                type="button"
                className="ghost"
                disabled={exporting}
                onClick={() => downloadAllZip()}
              >
                {exporting ? 'Exporting…' : 'Download'}
              </button>
              <label className="file-btn">
                Upload
                <input
                  type="file"
                  hidden
                  accept=".pdf,.md,.markdown,.txt,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) upload(f).catch((err) => setError(err.message))
                  }}
                />
              </label>
            </div>

            {createMode === 'folder' && (
              <form className="stack tight create-panel" onSubmit={createFolder}>
                <input
                  placeholder="Folder name…"
                  value={newFolder}
                  onChange={(e) => setNewFolder(e.target.value)}
                  autoFocus
                />
                <div className="inline-form">
                  <button type="submit">Create</button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => {
                      setCreateMode(null)
                      setNewFolder('')
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
            {createMode === 'doc' && (
              <form className="stack tight create-panel" onSubmit={createDoc}>
                <input
                  placeholder="Doc title…"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                />
                <div className="inline-form">
                  <button type="submit">Create</button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => {
                      setCreateMode(null)
                      setNewName('')
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
            {error && <p className="error">{error}</p>}

            <ul>
              {childFolders.map((f) => (
                <li key={f.id}>
                  {renamingFolderId === f.id ? (
                    <div className="doc-item folder-item folder-rename">
                      <span className="folder-tag">DIR</span>
                      <input
                        ref={renameInputRef}
                        className="folder-rename-input"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => void commitFolderRename(f)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            ;(e.target as HTMLInputElement).blur()
                          } else if (e.key === 'Escape') {
                            e.preventDefault()
                            setRenamingFolderId(null)
                            setRenameDraft(f.name)
                          }
                        }}
                        aria-label="Rename folder"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="doc-item folder-item"
                      onClick={() => onFolderClick(f)}
                      onDoubleClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        startFolderRename(f)
                      }}
                      title="Double-click to rename"
                    >
                      <span className="doc-item-name">
                        <span className="folder-tag">DIR</span> {f.name}
                      </span>
                      <small className="muted">folder</small>
                    </button>
                  )}
                </li>
              ))}
              {docs.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    className={`doc-item ${selected?.id === d.id ? 'active' : ''}`}
                    onClick={() => {
                      setSelected(d)
                      setPreviewMode(true)
                    }}
                  >
                    <span className="doc-item-name">
                      {d.pinned ? '[pinned] ' : ''}
                      {d.name}
                    </span>
                    <small className="muted">{d.kind}</small>
                  </button>
                </li>
              ))}
              {childFolders.length === 0 && docs.length === 0 && (
                <li className="muted empty-folder">Empty folder</li>
              )}
            </ul>
          </aside>
        )}

        <section className={`docs-preview ${fullscreen ? 'is-fullscreen' : ''}`}>
          {!selected ? (
            <p className="empty">Create a doc to write, or upload a PDF / file.</p>
          ) : (
            <>
              <div className="docs-toolbar">
                <div className="docs-title">
                  {editing && !previewMode ? (
                    <input
                      className="title-input"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  ) : (
                    <h2>{selected.name}</h2>
                  )}
                  {editing && !previewMode && (
                    <span className={`save-hint ${saveStatus}`}>
                      {saveStatus === 'saving' && 'Saving…'}
                      {saveStatus === 'saved' && 'Saved'}
                      {saveStatus === 'error' && 'Error'}
                    </span>
                  )}
                </div>
                <div className="docs-actions" ref={actionsRef}>
                  {(!editing || !previewMode) && (
                    <>
                      <label className="file-btn ghost">
                        {uploadingAtt ? 'Uploading…' : 'Photo'}
                        <input
                          type="file"
                          hidden
                          accept="image/*"
                          disabled={uploadingAtt}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            if (f) uploadAttachment(f, editing && !previewMode)
                          }}
                        />
                      </label>
                      <label className="file-btn ghost">
                        Attach
                        <input
                          type="file"
                          hidden
                          disabled={uploadingAtt}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            if (f) uploadAttachment(f, editing && !previewMode)
                          }}
                        />
                      </label>
                    </>
                  )}
                  <div className="menu-wrap">
                    <button
                      type="button"
                      className={`ghost ${menu === 'view' ? 'open' : ''}`}
                      onClick={() => setMenu((m) => (m === 'view' ? null : 'view'))}
                    >
                      View
                    </button>
                    {menu === 'view' && (
                      <div className="menu-panel">
                        <button
                          type="button"
                          onClick={() => {
                            setFullscreen((v) => !v)
                            setMenu(null)
                          }}
                        >
                          {fullscreen ? 'Exit full screen' : 'Full screen'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="menu-wrap">
                    <button
                      type="button"
                      className={`ghost ${menu === 'more' ? 'open' : ''}`}
                      onClick={() => setMenu((m) => (m === 'more' ? null : 'more'))}
                    >
                      More
                    </button>
                    {menu === 'more' && (
                      <div className="menu-panel">
                        <label className="menu-field">
                          Move to
                          <select
                            value={selected.folder_id ?? ''}
                            onChange={(e) => {
                              moveDoc(e.target.value || null)
                              setMenu(null)
                            }}
                          >
                            <option value="">/</option>
                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        {editing && (
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewMode((v) => !v)
                              setMenu(null)
                            }}
                          >
                            {previewMode ? 'Edit' : 'Done editing'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const doc = await api<Document>(
                              `/api/projects/${id}/documents/${selected.id}/pin`,
                              { method: 'PATCH' },
                            )
                            setSelected(doc)
                            await loadDocs(folderId)
                            setMenu(null)
                          }}
                        >
                          {selected.pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          className="menu-danger"
                          onClick={async () => {
                            await api(`/api/projects/${id}/documents/${selected.id}`, {
                              method: 'DELETE',
                            })
                            setSelected(null)
                            setFullscreen(false)
                            setMenu(null)
                            await loadDocs(folderId)
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {attachments.length > 0 && (
                <div className="doc-attachments">
                  {attachments.map((att) => {
                    const isImage = att.mime.startsWith('image/')
                    return (
                      <div key={att.id} className="doc-att-card">
                        {isImage ? (
                          <button
                            type="button"
                            className="doc-att-thumb"
                            title="Insert into doc"
                            onClick={() => {
                              if (editing && !previewMode) {
                                insertAtCursor(`![${att.name}](${attachmentRawPath(att)})`)
                              }
                            }}
                          >
                            <img src={attachmentUrl(att)} alt={att.name} />
                          </button>
                        ) : (
                          <a
                            className="doc-att-file"
                            href={attachmentUrl(att)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {att.name}
                          </a>
                        )}
                        <div className="doc-att-meta">
                          <span className="muted">{att.name}</span>
                          {editing && (
                            <button
                              type="button"
                              className="ghost"
                              onClick={() =>
                                removeAttachment(att).catch((err) =>
                                  setError(err instanceof Error ? err.message : 'Delete failed'),
                                )
                              }
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {editing && !previewMode && (
                <textarea
                  ref={editorRef}
                  className="doc-editor"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  spellCheck
                  onPaste={(e) => {
                    const items = Array.from(e.clipboardData?.items || [])
                    const image = items.find((i) => i.type.startsWith('image/'))
                    if (!image) return
                    const file = image.getAsFile()
                    if (!file) return
                    e.preventDefault()
                    uploadAttachment(file)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const file = e.dataTransfer.files?.[0]
                    if (file) uploadAttachment(file)
                  }}
                  onDragOver={(e) => e.preventDefault()}
                />
              )}
              {editing && previewMode && (
                <div className="md-preview">
                  <ReactMarkdown
                    components={{
                      img: ({ src = '', alt = '' }) => {
                        const withTok = src.includes('token=')
                          ? src
                          : `${src}${src.includes('?') ? '&' : '?'}token=${encodeURIComponent(getToken() || '')}`
                        return <img src={withTok} alt={alt} className="doc-inline-img" />
                      },
                      a: ({ href = '', children }) => {
                        const withTok =
                          href.startsWith('/api/') && !href.includes('token=')
                            ? `${href}${href.includes('?') ? '&' : '?'}token=${encodeURIComponent(getToken() || '')}`
                            : href
                        return (
                          <a href={withTok} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        )
                      },
                    }}
                  >
                    {content}
                  </ReactMarkdown>
                </div>
              )}
              {!editing && selected.kind === 'pdf' && (
                <iframe title={selected.name} src={rawUrl(selected)} className="pdf-frame" />
              )}
              {!editing && selected.mime.startsWith('image/') && (
                <img src={rawUrl(selected)} alt={selected.name} className="mockup-img" />
              )}
              {!editing &&
                selected.kind === 'other' &&
                !selected.mime.startsWith('image/') && (
                  <a href={rawUrl(selected)} target="_blank" rel="noreferrer">
                    Download / open
                  </a>
                )}
            </>
          )}
        </section>
      </main>
    </div>
  )
}
