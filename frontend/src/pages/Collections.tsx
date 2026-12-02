import "./library.css";
import { DocumentIcon } from "../icons/DocumentIcon";
import { CopyIcon } from "../icons/CopyIcon";
import { EditIcon } from "../icons/EditIcon";
import { PlusIcon } from "../icons/PlusIcon";
import { QueryIcon } from "../icons/QueryIcon";
import { LinkIcon } from "../icons/LinkIcon";
import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { BACKEND_URL } from "../config";
import { ThemeToggle } from "../components/ThemeToggle";
import { QueryModal } from "../components/QueryModal";
import { useContent, matchesSearch } from "../hooks/useContent";

interface Collection { _id: string; name: string; itemIds: string[]; token?: string }
const endpoint = BACKEND_URL + "/api/v1/collections";
const auth = () => ({ headers: { Authorization: "Bearer " + localStorage.getItem("token") } });
const action = "collection-button";
const typeLabels: Record<string, string> = { youtube: "YouTube", linkedin: "LinkedIn" };
const countLabel = (count: number) => count + (count === 1 ? " item" : " items");

export function Collections() {
  const { content } = useContent();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [scope, setScope] = useState<Collection | null>(null);
  useEffect(() => {
    axios.get<Collection[]>(endpoint, auth()).then(r => setCollections(r.data))
      .catch(() => setMessage("Could not load saved collections."))
      .finally(() => setLoading(false));
  }, []);
  function edit(c?: Collection) {
    setEditing(c?._id ?? "new"); setName(c?.name ?? "");
    setIds(c?.itemIds ?? []); setSearch(""); setMessage("");
  }
  async function update(request: () => Promise<{ data: Collection }>) {
    setBusy(true);
    try {
      const { data } = await request();
      setCollections(previous => [...previous.filter(c => c._id !== data._id), data]);
      setEditing(null); setMessage("Collection updated.");
    } catch (error) {
      setMessage(axios.isAxiosError(error) && error.response?.data?.error || "Could not update the collection.");
    } finally { setBusy(false); }
  }
  function exportFile(c: Collection) {
    const body = ["# " + c.name, ...content.filter(i => c.itemIds.includes(i._id))
      .map(i => ["## " + i.title, i.description, i.link].filter(Boolean).join("\n\n"))].join("\n\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = c.name + ".md"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const selected = content.filter(i => ids.includes(i._id));
  const matches = content.filter(i => matchesSearch(i, search));
  return (
    <main className="library-ui library-workspace min-h-screen">
      <div className="collections-shell">
        <header className="collection-topbar">
          <Link className={action} to="/dashboard">← Library</Link>
          <ThemeToggle />
        </header>
        <div className="collections-heading">
          <h1>Saved collections</h1>
          <button type="button" className={action + " collection-button--primary"} disabled={busy || Boolean(editing)} onClick={() => edit()}>
            <PlusIcon /> Create collection
          </button>
        </div>
        {message && <p className="collection-status" role="status">{message}</p>}

        {editing && (
          <form className="collection-editor" onSubmit={event => {
            event.preventDefault();
            if (busy || !name.trim() || !selected.length) return;
            const data = { name, itemIds: selected.map(i => i._id) };
            void update(() => editing === "new" ? axios.post(endpoint, data, auth()) : axios.put(endpoint + "/" + editing, data, auth()));
          }}>
            <h2>{editing === "new" ? "New collection" : "Edit collection"}</h2>
            <label className="collection-label">Collection name
              <input autoFocus required className="library-field" value={name} maxLength={100} onChange={e => setName(e.target.value)} />
            </label>
            <div className="collection-columns">
              <section className="collection-picker">
                <label className="collection-label">Find items
                  <input type="search" className="library-field" placeholder="Search titles, notes, or domains" value={search} onChange={e => setSearch(e.target.value)} />
                </label>
                <div className="collection-options">
                  {!matches.length && <p className="collection-empty">{search ? "No matching items." : "There are no items to select yet."}</p>}
                  {matches.map(item => (
                    <label key={item._id} className="collection-option">
                      <input type="checkbox" checked={ids.includes(item._id)} onChange={e => {
                        const checked = e.target.checked;
                        setIds(previous => checked ? [...previous, item._id] : previous.filter(id => id !== item._id));
                      }} />
                      <span><span className="collection-option-title">{item.title}</span>
                        <span className="collection-muted capitalize">{typeLabels[item.type] ?? item.type}{item.description?.trim() ? "" : " · No saved note"}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
              <section className="collection-preview" aria-labelledby="recipient-preview">
                <div className="collection-subheading">
                  <h3 id="recipient-preview">Recipient preview</h3>
                  <span className="collection-pill" aria-live="polite">{countLabel(selected.length)}</span>
                </div>
                <div className="collection-preview-list">
                  {!selected.length && <p className="collection-empty">Select items to see what recipients can open.</p>}
                  {selected.map(item => (
                    <article key={item._id} className="collection-preview-item">
                      <span className="collection-pill capitalize">{typeLabels[item.type] ?? item.type}</span>
                      <strong className="collection-option-title mt-1">{item.title}</strong>
                      {item.description && <p className="collection-muted">{item.description}</p>}
                      {item.link && <small>{item.link}</small>}
                    </article>
                  ))}
                </div>
              </section>
            </div>
            <div className="collection-actions">
              <button type="submit" className={action + " collection-button--primary"} disabled={busy || !name.trim() || !selected.length}>Save selection</button>
              <button type="button" className={action} disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        )}

        <div className="collection-list">
          {loading && <p className="collection-muted" role="status">Loading collections…</p>}
          {!loading && !collections.length && !editing && !message && <p className="collection-empty">No saved collections yet.</p>}
          {collections.map(collection => (
            <article key={collection._id} className="collection-card">
              <div className="collection-card-heading">
                <div className="collection-identity">
                  <span className="collection-icon" aria-hidden="true"><DocumentIcon /></span>
                  <div>
                    <h2 className="collection-name">{collection.name}</h2>
                    <p className="collection-muted">{countLabel(content.filter(item => collection.itemIds.includes(item._id)).length)}</p>
                  </div>
                </div>
                <span className={"collection-pill" + (collection.token ? " collection-pill--live" : "")}>{collection.token ? "Link active" : "Private"}</span>
              </div>
              <div className="collection-actions">
                {collection.token && (
                  <button type="button" className={action + " collection-button--primary"} onClick={async () => {
                    const url = location.origin + "/brain/c-" + collection.token;
                    try { await navigator.clipboard.writeText(url); setMessage("Link copied."); } catch { setMessage(url); }
                  }}><CopyIcon /> Copy link</button>
                )}
                <button type="button" className={action + (collection.token ? "" : " collection-button--primary")} disabled={busy || Boolean(editing)} onClick={() =>
                  void update(() => axios.put(endpoint + "/" + collection._id + "/link", { enabled: !collection.token }, auth()))
                }><LinkIcon /> {collection.token ? "Disable link" : "Enable link"}</button>
                <button type="button" className={action} disabled={busy || Boolean(editing)} onClick={() => edit(collection)}><EditIcon /> Edit items</button>
                <button type="button" className={action} onClick={() => setScope(collection)}><QueryIcon /> Ask AI</button>
                <button type="button" className={action} onClick={() => exportFile(collection)}>Export Markdown</button>
              </div>
            </article>
          ))}
        </div>
        {scope && <QueryModal open collectionId={scope._id} collectionName={scope.name} onClose={() => setScope(null)} />}
      </div>
    </main>
  );
}
