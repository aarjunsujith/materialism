"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ObjectCanvas } from "./object-canvas";
import { MONTHLY_WANTS_BUDGET_MINOR, OBJECTS, type CanvasObject } from "./object-data";
import { TopNavigation } from "./top-navigation";

const LOCAL_KEY = "materialism.personal-canvas.v1";
type WorkspaceState = {
  budgetMinor: number | null;
  items: CanvasObject[];
  shareEnabled: boolean;
  shareToken: string | null;
};
type AddDraft = { object: CanvasObject; price: string };
type CustomDraft = { name: string; brand: string; price: string; sourceUrl: string; image: string };

const initialState: WorkspaceState = { budgetMinor: null, items: [], shareEnabled: false, shareToken: null };
const calculateDays = (priceMinor: number, budgetMinor: number) => Math.max(1, Math.ceil(priceMinor * 30 / budgetMinor));
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => byte.toString(36).padStart(2, "0")).join("");

async function normalizeImage(file: File) {
  if (!(["image/jpeg", "image/png", "image/webp"].includes(file.type)) || file.size > 8 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG, or WebP image under 8 MB.");
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the image.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", .84);
}

export function CanvasWorkspace({ cloudEnabled, readOnly = false, sharedState }: { cloudEnabled: boolean; readOnly?: boolean; sharedState?: WorkspaceState }) {
  const [workspace, setWorkspace] = useState<WorkspaceState>(sharedState ?? initialState);
  const [ready, setReady] = useState(Boolean(sharedState));
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CanvasObject | null>(null);
  const [addDraft, setAddDraft] = useState<AddDraft | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomDraft>({ name: "", brand: "", price: "", sourceUrl: "", image: "" });
  const [notice, setNotice] = useState("");
  const [loadProgress, setLoadProgress] = useState(0);
  const [viewport, setViewport] = useState({ pan: { x: 0, y: 0 }, zoom: 1 });
  const saveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    if (readOnly) return;
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setAddDraft(null);
        setCustomOpen(false);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [readOnly]);

  useEffect(() => {
    if (sharedState) return;
    const load = async () => {
      if (cloudEnabled) {
        const response = await fetch("/api/canvas", { cache: "no-store" });
        if (response.ok) {
          setWorkspace(await response.json());
          setReady(true);
          return;
        }
      }
      try {
        const saved = localStorage.getItem(LOCAL_KEY);
        if (saved) setWorkspace(JSON.parse(saved));
      } catch { /* start clean */ }
      setReady(true);
    };
    void load();
  }, [cloudEnabled, sharedState]);

  const persist = useCallback(async (next: WorkspaceState, action?: Record<string, unknown>) => {
    setWorkspace(next);
    if (cloudEnabled && action) {
      const response = await fetch("/api/canvas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action) });
      if (!response.ok) setNotice("Could not save that change. Your canvas is still open.");
    } else if (!readOnly) {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch { setNotice("Local storage is full. Remove a large custom image and try again."); }
    }
  }, [cloudEnabled, readOnly]);

  const saveBudget = (rupees: number) => {
    if (!Number.isFinite(rupees) || rupees < 100) return;
    const budgetMinor = Math.round(rupees * 100);
    const next = { ...workspace, budgetMinor, items: workspace.items.map((item) => ({ ...item, days: calculateDays(item.priceMinor ?? 0, budgetMinor) })) };
    void persist(next, { type: "onboard", budgetMinor });
  };

  const filteredCatalog = useMemo(() => {
    const value = query.trim().toLowerCase();
    const used = new Set(workspace.items.map((item) => item.id.split("--")[0]));
    return OBJECTS.filter((object) => !used.has(object.id) && (!value || `${object.name} ${object.brand}`.toLowerCase().includes(value))).slice(0, 6);
  }, [query, workspace.items]);

  const placeObject = (source: CanvasObject, priceRupees: number, image = source.image) => {
    if (!workspace.budgetMinor || priceRupees <= 0) return;
    const priceMinor = Math.round(priceRupees * 100);
    const angle = workspace.items.length * 2.399;
    const radius = 90 + Math.sqrt(workspace.items.length + 1) * 70;
    const object: CanvasObject = {
      ...source,
      id: `${source.id}--${Date.now()}`,
      image,
      priceMinor,
      days: calculateDays(priceMinor, workspace.budgetMinor),
      x: (-viewport.pan.x / viewport.zoom) + Math.cos(angle) * radius,
      y: (-viewport.pan.y / viewport.zoom) + Math.sin(angle) * radius,
      zIndex: workspace.items.length + 1,
    };
    const next = { ...workspace, items: [...workspace.items, object] };
    void persist(next, { type: "add", object });
    setAddDraft(null);
    setCustomOpen(false);
    setSearchOpen(false);
    setSelected(object);
  };

  const updateObject = (object: CanvasObject, immediate = false) => {
    const next = { ...workspace, items: workspace.items.map((item) => item.id === object.id ? object : item) };
    setWorkspace(next);
    if (!cloudEnabled) {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch { /* notice on explicit actions */ }
    }
    if (immediate || cloudEnabled) {
      const previous = saveTimers.current.get(object.id);
      if (previous) clearTimeout(previous);
      saveTimers.current.set(object.id, setTimeout(() => void persist(next, { type: "move", object }), immediate ? 0 : 350));
    }
    setSelected((current) => current?.id === object.id ? object : current);
  };

  const deleteSelected = () => {
    if (!selected) return;
    const next = { ...workspace, items: workspace.items.filter((item) => item.id !== selected.id) };
    void persist(next, { type: "delete", id: selected.id });
    setSelected(null);
  };

  const toggleShare = () => {
    const shareEnabled = !workspace.shareEnabled;
    const shareToken = workspace.shareToken ?? randomToken();
    const next = { ...workspace, shareEnabled, shareToken };
    void persist(next, { type: "share", shareEnabled, shareToken });
    if (shareEnabled) {
      void navigator.clipboard?.writeText(`${location.origin}/c/${shareToken}`);
      setNotice("Private view link copied.");
    } else setNotice("Shared view disabled.");
  };

  if (!ready) return <div className="material-loading"><span className="loading-wordmark">materialism</span><span className="loading-count">Preparing your canvas</span></div>;

  return (
    <div className="workspace-shell">
      <ObjectCanvas
        objects={workspace.items}
        editable={!readOnly}
        storageKey={readOnly ? "materialism.shared.view.v1" : "materialism.personal.view.v1"}
        selectedId={selected?.id}
        onSelect={readOnly ? undefined : setSelected}
        onObjectChange={updateObject}
        onViewportChange={setViewport}
        onLoadProgress={setLoadProgress}
      />
      <TopNavigation canvas />

      {!readOnly ? (
        <div className="canvas-actions">
          <button className="search-trigger" type="button" onClick={() => setSearchOpen(true)} aria-label="Search and add an object"><span>Search objects</span><kbd>⌘ K</kbd></button>
          <button className={`share-button${workspace.shareEnabled ? " is-active" : ""}`} type="button" onClick={toggleShare}>{workspace.shareEnabled ? "Shared · copy link" : "Share canvas"}</button>
        </div>
      ) : <span className="readonly-badge">View only</span>}

      {workspace.items.length === 0 && !readOnly ? (
        <button className="empty-canvas" type="button" onClick={() => setSearchOpen(true)}><span>Your space is empty</span><strong>Add your first object</strong></button>
      ) : null}

      {selected && !readOnly ? (
        <div className="object-toolbar" role="toolbar" aria-label={`Edit ${selected.name}`}>
          <span>{selected.name}</span>
          <button type="button" onClick={() => updateObject({ ...selected, size: Math.max(80, selected.size - 20) }, true)} aria-label="Make smaller">−</button>
          <button type="button" onClick={() => updateObject({ ...selected, size: Math.min(520, selected.size + 20) }, true)} aria-label="Make larger">＋</button>
          <button type="button" onClick={() => updateObject({ ...selected, rotate: selected.rotate - 5 }, true)} aria-label="Rotate left">↶</button>
          <button type="button" onClick={() => updateObject({ ...selected, rotate: selected.rotate + 5 }, true)} aria-label="Rotate right">↷</button>
          <button type="button" onClick={() => updateObject({ ...selected, zIndex: Math.max(...workspace.items.map((item) => item.zIndex ?? 1), 1) + 1 }, true)}>Front</button>
          <button className="danger-action" type="button" onClick={deleteSelected}>Remove</button>
        </div>
      ) : null}

      {loadProgress < 100 && workspace.items.length ? <div className="asset-progress" role="status"><span style={{ width: `${loadProgress}%` }} /><em>{loadProgress}%</em></div> : null}
      {notice ? <button className="toast" type="button" onClick={() => setNotice("")}>{notice}</button> : null}

      {!readOnly && !workspace.budgetMinor ? <BudgetModal onSave={saveBudget} /> : null}

      {searchOpen ? (
        <div className="modal-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
          <section className="search-palette" role="dialog" aria-modal="true" aria-label="Search Materialism objects">
            <div className="search-field"><span>⌕</span><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a name or brand" /><button type="button" onClick={() => setSearchOpen(false)}>Close</button></div>
            <div className="search-results">
              <p>Materialism catalog</p>
              {filteredCatalog.map((object) => (
                <button key={object.id} type="button" onClick={() => setAddDraft({ object, price: String(Math.round((object.priceMinor ?? object.days * MONTHLY_WANTS_BUDGET_MINOR / 30) / 100)) })}>
                  <img src={object.image} alt="" /><span><strong>{object.name}</strong><small>{object.brand}</small></span><b>Add</b>
                </button>
              ))}
              {!filteredCatalog.length ? <div className="no-results"><strong>No matching object yet.</strong><span>Create it from a product link or image.</span></div> : null}
            </div>
            <button className="custom-object-trigger" type="button" onClick={() => { setSearchOpen(false); setCustomOpen(true); }}>＋ Add an object that is not listed</button>
          </section>
        </div>
      ) : null}

      {addDraft ? <PriceModal draft={addDraft} onClose={() => setAddDraft(null)} onAdd={(price) => placeObject(addDraft.object, price)} /> : null}
      {customOpen ? <CustomObjectModal draft={customDraft} setDraft={setCustomDraft} onClose={() => setCustomOpen(false)} onAdd={() => {
        const price = Number(customDraft.price);
        if (!customDraft.name.trim() || !customDraft.brand.trim() || !customDraft.image || price <= 0) return;
        placeObject({ id: `custom-${Date.now()}`, image: customDraft.image, alt: customDraft.name, name: customDraft.name, brand: customDraft.brand, days: 1, x: 0, y: 0, size: 210, rotate: 0 }, price, customDraft.image);
      }} /> : null}
    </div>
  );
}

function BudgetModal({ onSave }: { onSave: (rupees: number) => void }) {
  const [value, setValue] = useState("");
  return <div className="modal-scrim is-onboarding"><form className="budget-modal" onSubmit={(event) => { event.preventDefault(); onSave(Number(value.replace(/,/g, ""))); }}><span className="modal-eyebrow">One private number</span><h1>What can you spend on wants each month?</h1><p>This is not your salary. It is the amount you are comfortable using for non-essential objects. We use it only to calculate time.</p><label><span>Monthly wants budget</span><div><b>₹</b><input autoFocus inputMode="numeric" placeholder="25,000" value={value} onChange={(event) => setValue(event.target.value.replace(/[^0-9,]/g, ""))} /></div></label><button className="modal-primary" type="submit" disabled={Number(value.replace(/,/g, "")) < 100}>Create my canvas</button><small>Your budget and prices stay private.</small></form></div>;
}

function PriceModal({ draft, onClose, onAdd }: { draft: AddDraft; onClose: () => void; onAdd: (price: number) => void }) {
  const [value, setValue] = useState(draft.price);
  return <div className="modal-scrim"><form className="price-modal" onSubmit={(event) => { event.preventDefault(); onAdd(Number(value)); }}><button className="modal-close" type="button" onClick={onClose}>×</button><img src={draft.object.image} alt="" /><span>{draft.object.brand}</span><h2>{draft.object.name}</h2><label>What price are you considering?<div><b>₹</b><input autoFocus inputMode="numeric" value={value} onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))} /></div></label><button className="modal-primary" type="submit">Add to canvas</button><small>The price will never appear publicly.</small></form></div>;
}

function CustomObjectModal({ draft, setDraft, onClose, onAdd }: { draft: CustomDraft; setDraft: (draft: CustomDraft) => void; onClose: () => void; onAdd: () => void }) {
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const importLink = async () => {
    if (!draft.sourceUrl) return;
    setImporting(true); setError("");
    try {
      const response = await fetch("/api/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: draft.sourceUrl }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const blob = await (await fetch(result.imageDataUrl)).blob();
      const image = await normalizeImage(new File([blob], "product-image", { type: blob.type }));
      setDraft({ ...draft, name: draft.name || result.title, brand: draft.brand || result.brand, image });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not import this product."); }
    finally { setImporting(false); }
  };
  return <div className="modal-scrim"><form className="custom-modal" onSubmit={(event) => { event.preventDefault(); onAdd(); }}><header><div><span className="modal-eyebrow">New object</span><h2>Prepare a clean product visual</h2></div><button className="modal-close" type="button" onClick={onClose}>×</button></header><div className="custom-grid"><label className="image-drop">{draft.image ? <img src={draft.image} alt="Product preview" /> : <><strong>Drop in the object image</strong><span>JPEG, PNG or WebP · max 8 MB</span></>}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { setError(""); setDraft({ ...draft, image: await normalizeImage(file) }); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare this image."); } }} /></label><div className="custom-fields"><label>Object name<input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="e.g. Leica Q3" /></label><label>Brand<input required value={draft.brand} onChange={(event) => setDraft({ ...draft, brand: event.target.value })} placeholder="e.g. Leica" /></label><label>Product URL <small>optional</small><div className="url-import"><input type="url" value={draft.sourceUrl} onChange={(event) => setDraft({ ...draft, sourceUrl: event.target.value })} placeholder="https://…" /><button type="button" onClick={importLink} disabled={!draft.sourceUrl || importing}>{importing ? "Reading…" : "Import"}</button></div></label><label>Price in INR<div className="money-input"><b>₹</b><input required inputMode="numeric" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value.replace(/\D/g, "") })} /></div></label>{error ? <p className="form-error">{error}</p> : null}</div></div><footer><span>Images are optimized once before storage.</span><button className="modal-primary" type="submit" disabled={!draft.image || !draft.name || !draft.brand || !draft.price}>Add privately</button></footer></form></div>;
}
