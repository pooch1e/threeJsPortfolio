/**
 * PageError — shown when a page or scene fails to load. Offers a full reload
 * because the usual cause is a tab left open across a deploy, asking for files
 * that no longer exist.
 */
const actionClass =
  "px-4 py-2 rounded-md border border-[var(--text-color-dark)] font-offbit uppercase tracking-widest " +
  "text-[var(--text-color-dark)] hover:bg-[var(--text-secondary)] transition-colors";

export default function PageError() {
  return (
    <main
      role="alert"
      className="min-h-screen flex flex-col items-center justify-center gap-6 p-6 text-center bg-[var(--color-bg)] text-[var(--text-color-dark)]"
    >
      <h1 className="font-dirtyline text-4xl">This page didn’t load</h1>
      <p className="font-karrik max-w-md">
        The site may have been updated since you opened it. If reloading doesn’t help, your browser
        may not support this scene.
      </p>
      <div className="flex gap-4">
        <button type="button" onClick={() => window.location.reload()} className={actionClass}>
          Reload
        </button>
        <a href="/homepage" className={actionClass}>
          All experiments
        </a>
      </div>
    </main>
  );
}
