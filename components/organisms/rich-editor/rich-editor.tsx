"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { useEffect, useRef, useState } from "react";
import { Bold, BulletList, Italic, LinkIcon, NumberedList, Quote, Redo, Undo } from "../../atoms/icons";
import { safeHref } from "@/lib/markdown";
import "./rich-editor.css";

/**
 * Éditeur visuel d'article. Le texte reste du Markdown, en entrée comme en sortie :
 * le score SEO, les exports, la publication et les images continuent de lire le même texte.
 */
export function RichEditor({ value, onChange, label = "Texte de l’article" }: { value: string; onChange: (markdown: string) => void; label?: string }) {
  // Dernier texte émis : permet de distinguer une frappe d'une modification venue de l'extérieur (image insérée, passage réécrit)
  const emitted = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [linkError, setLinkError] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: false, HTMLAttributes: { rel: "noopener noreferrer" } } }),
      Image,
      Placeholder.configure({ placeholder: "Écrivez ou collez votre texte…" }),
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editorProps: { attributes: { class: "prose rich-editor-content", role: "textbox", "aria-multiline": "true", "aria-label": label } },
    onUpdate: ({ editor: e }) => {
      const md = e.getMarkdown();
      emitted.current = md;
      onChangeRef.current(md);
    },
  });

  useEffect(() => {
    if (!editor || value === emitted.current) return;
    emitted.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => e && ({
      h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"), italic: e.isActive("italic"), link: e.isActive("link"),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), quote: e.isActive("blockquote"),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  });

  if (!editor) return <div className="rich-editor rich-editor-loading" aria-busy="true" />;

  function openLink() {
    setUrl(editor!.getAttributes("link").href ?? "");
    setLinkError("");
    setLinkOpen(true);
  }

  function applyLink(e: React.FormEvent) {
    e.preventDefault();
    const href = url.trim();
    if (!href) { editor!.chain().focus().unsetLink().run(); setLinkOpen(false); return; }
    const safe = safeHref(href);
    if (!safe) { setLinkError("Adresse non acceptée : utilisez http(s)://, mailto: ou tel:."); return; }
    editor!.chain().focus().extendMarkRange("link").setLink({ href: safe }).run();
    setLinkOpen(false);
  }

  const btn = (name: string, icon: React.ReactNode, pressed: boolean, run: () => void, disabled = false) => (
    <button type="button" className="icon-btn rich-editor-btn" aria-label={name} title={name} aria-pressed={pressed} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run}>{icon}</button>
  );
  const chain = () => editor.chain().focus();

  return (
    <div className="rich-editor">
      <div className="row wrap gap-xxs rich-editor-toolbar" role="toolbar" aria-label="Mise en forme">
        <button type="button" className="rich-editor-text-btn" aria-pressed={!state?.h2 && !state?.h3} onMouseDown={(e) => e.preventDefault()} onClick={() => chain().setParagraph().run()}>Texte</button>
        <button type="button" className="rich-editor-text-btn" aria-pressed={!!state?.h2} onMouseDown={(e) => e.preventDefault()} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</button>
        <button type="button" className="rich-editor-text-btn" aria-pressed={!!state?.h3} onMouseDown={(e) => e.preventDefault()} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</button>
        <span className="rich-editor-sep" aria-hidden />
        {btn("Gras", <Bold />, !!state?.bold, () => chain().toggleBold().run())}
        {btn("Italique", <Italic />, !!state?.italic, () => chain().toggleItalic().run())}
        {btn("Lien", <LinkIcon />, !!state?.link, openLink)}
        <span className="rich-editor-sep" aria-hidden />
        {btn("Liste à puces", <BulletList />, !!state?.bullet, () => chain().toggleBulletList().run())}
        {btn("Liste numérotée", <NumberedList />, !!state?.ordered, () => chain().toggleOrderedList().run())}
        {btn("Citation", <Quote />, !!state?.quote, () => chain().toggleBlockquote().run())}
        <span className="rich-editor-sep" aria-hidden />
        {btn("Annuler", <Undo />, false, () => chain().undo().run(), !state?.canUndo)}
        {btn("Rétablir", <Redo />, false, () => chain().redo().run(), !state?.canRedo)}
      </div>
      {linkOpen && (
        <form className="row wrap gap-xs rich-editor-link" onSubmit={applyLink}>
          <label className="sr-only" htmlFor="re-link">Adresse du lien</label>
          <input id="re-link" className="input grow rich-editor-link-input" type="text" inputMode="url" placeholder="https://… (vide pour retirer le lien)" value={url} onChange={(e) => setUrl(e.target.value)} autoFocus />
          <button type="submit" className="btn btn-primary btn-sm">Appliquer</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLinkOpen(false)}>Annuler</button>
          {linkError && <p className="alert alert-error grow" role="alert">{linkError}</p>}
        </form>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
