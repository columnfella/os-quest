'use client';
// Text with **bold**, `code` and ``` fenced blocks (exercise prompts, hints and explanations).
export function Prose({ text }: { text: string }) {
  const parts = text.split(/```\w*\n?([\s\S]*?)```/g);
  return (
    <div className="prose">
      {parts.map((p, i) =>
        i % 2 ? <pre key={i} className="prose-code">{p.replace(/\n$/, '')}</pre> : p.split(/\n{2,}/).filter((x) => x.trim()).map((para, j) => <p key={`${i}-${j}`}>{inline(para)}</p>),
      )}
    </div>
  );
}

function inline(s: string) {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((t, i) =>
    t.startsWith('`') && t.endsWith('`') ? <code key={i}>{t.slice(1, -1)}</code> : t.startsWith('**') && t.endsWith('**') ? <b key={i}>{t.slice(2, -2)}</b> : t.split('\n').map((x, k) => (k ? [<br key={`${i}-${k}`} />, x] : x)),
  );
}
