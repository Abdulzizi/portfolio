"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { createMediaAsset, deleteMediaAsset, listMediaAssets, updateMediaAsset } from "@/app/actions/media";

type Asset = { id: string; title: string; altText: string; url: string };
const inputStyle: React.CSSProperties = {
  width: "100%", minWidth: 0, padding: "9px 10px", border: "1px solid var(--line)",
  background: "var(--paper)", color: "var(--ink)", font: "12px var(--font-geist-mono), monospace",
};
const buttonStyle: React.CSSProperties = {
  padding: "8px 10px", border: "1px solid var(--line)", background: "var(--paper)",
  color: "var(--ink)", font: "700 10px var(--font-geist-mono), monospace",
  letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer",
};

export function MediaLibrary({ onInsert }: { onInsert?: (asset: Pick<Asset, "url" | "altText">) => void }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");
  const [editingId, setEditingId] = useState("");
  const [edit, setEdit] = useState({ url: "", title: "", altText: "" });

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      listMediaAssets({ query, page }).then((result) => {
        if (!active) return;
        if ("assets" in result) {
          setAssets(result.assets);
          setPage(result.page);
          setTotalPages(result.totalPages);
        } else setError(result.error);
        setBusy(false);
      }).catch(() => {
        if (active) { setError("Could not load the media library."); setBusy(false); }
      });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, page]);

  async function reload(nextQuery: string, nextPage: number) {
    try {
      const result = await listMediaAssets({ query: nextQuery, page: nextPage });
      if ("assets" in result) {
        setAssets(result.assets);
        setPage(result.page);
        setTotalPages(result.totalPages);
      } else setError(result.error);
    } catch {
      setError("Could not load the media library.");
    }
    setBusy(false);
  }

  async function addAsset() {
    setBusy(true);
    setError("");
    try {
      const result = await createMediaAsset({ url, title, altText });
      if ("asset" in result) {
        setUrl(""); setTitle(""); setAltText(""); setQuery(""); setPage(1);
        await reload("", 1);
      } else { setError(result.error); setBusy(false); }
    } catch {
      setError("Could not save the image."); setBusy(false);
    }
  }

  async function saveEdit() {
    setBusy(true);
    setError("");
    try {
      const result = await updateMediaAsset({ id: editingId, ...edit });
      if ("asset" in result) {
        setAssets((items) => items.map((item) => item.id === result.asset.id ? result.asset : item));
        setEditingId(""); setBusy(false);
      } else { setError(result.error); setBusy(false); }
    } catch {
      setError("Could not update the image."); setBusy(false);
    }
  }

  async function removeAsset(id: string) {
    setBusy(true);
    setError("");
    try {
      const result = await deleteMediaAsset(id);
      if ("error" in result) { setError(result.error); setBusy(false); return; }
      await reload(query, page);
    } catch {
      setError("Could not remove this image."); setBusy(false);
    }
  }

  return (
    <section
      aria-label="Media library"
      onChange={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
      style={{ display: "grid", gap: 14 }}
    >
      <div>
        <p style={{ margin: "0 0 6px", font: "700 11px var(--font-geist-mono), monospace" }}>IMAGE LIBRARY</p>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 12 }}>Save image URLs over HTTPS with reusable alt text. Files remain hosted by their existing provider.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8 }}>
        <input aria-label="HTTPS image URL" type="url" placeholder="https://… image URL" value={url} onChange={(event) => setUrl(event.target.value)} style={inputStyle} />
        <input aria-label="Image title" placeholder="Library title" value={title} onChange={(event) => setTitle(event.target.value)} style={inputStyle} />
        <input aria-label="Alternative text" placeholder="Alternative text" value={altText} onChange={(event) => setAltText(event.target.value)} style={inputStyle} />
        <button type="button" disabled={busy || !url || !title || !altText} onClick={addAsset} style={buttonStyle}>Save image details</button>
      </div>
      <label style={{ display: "grid", gap: 5, maxWidth: 440, font: "700 10px var(--font-geist-mono), monospace", textTransform: "uppercase" }}>
        Search title, alt text, or URL
        <input type="search" value={query} maxLength={100} onChange={(event) => { setQuery(event.target.value); setPage(1); setBusy(true); setError(""); }} style={inputStyle} />
      </label>
      {error && <p role="alert" style={{ margin: 0, color: "#a33" }}>{error}</p>}
      {busy && <p role="status" style={{ margin: 0, color: "var(--muted)" }}>Loading…</p>}
      <div style={{ display: "grid", gap: 8 }}>
        {assets.map((asset) => (
          <div key={asset.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 9, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
            <Image src={asset.url} alt="" width={56} height={44} loading="lazy" unoptimized style={{ objectFit: "cover", background: "var(--line)" }} />
            {editingId === asset.id ? (
              <div style={{ flex: "1 1 360px", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 6 }}>
                <input aria-label="Image URL" value={edit.url} onChange={(event) => setEdit((value) => ({ ...value, url: event.target.value }))} style={inputStyle} />
                <input aria-label="Image title" value={edit.title} onChange={(event) => setEdit((value) => ({ ...value, title: event.target.value }))} style={inputStyle} />
                <input aria-label="Alternative text" value={edit.altText} onChange={(event) => setEdit((value) => ({ ...value, altText: event.target.value }))} style={inputStyle} />
                <button type="button" disabled={busy} onClick={saveEdit} style={buttonStyle}>Save</button>
                <button type="button" disabled={busy} onClick={() => setEditingId("")} style={buttonStyle}>Cancel</button>
              </div>
            ) : (
              <>
                <span style={{ flex: "1 1 180px", minWidth: 0, fontSize: 12, overflowWrap: "anywhere" }}><strong>{asset.title}</strong><br />{asset.altText}</span>
                {onInsert && <button type="button" disabled={busy} onClick={() => onInsert(asset)} style={buttonStyle}>Insert</button>}
                <button type="button" disabled={busy} onClick={() => { setEdit({ url: asset.url, title: asset.title, altText: asset.altText }); setEditingId(asset.id); }} style={buttonStyle}>Edit</button>
                <button type="button" disabled={busy} onClick={() => removeAsset(asset.id)} style={buttonStyle}>Remove</button>
              </>
            )}
          </div>
        ))}
        {!busy && assets.length === 0 && <p style={{ margin: 0, color: "var(--muted)", fontSize: 12 }}>{query ? "No images match this search." : "No saved images yet."}</p>}
      </div>
      {totalPages > 1 && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <button type="button" disabled={busy || page <= 1} onClick={() => { setBusy(true); setPage((current) => Math.max(1, current - 1)); }} style={buttonStyle}>Previous</button>
        <span aria-live="polite" style={{ font: "11px var(--font-geist-mono), monospace" }}>Page {page} of {totalPages}</span>
        <button type="button" disabled={busy || page >= totalPages} onClick={() => { setBusy(true); setPage((current) => Math.min(totalPages, current + 1)); }} style={buttonStyle}>Next</button>
      </div>}
    </section>
  );
}
