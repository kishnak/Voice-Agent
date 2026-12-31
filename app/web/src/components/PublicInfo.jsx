import { Link } from 'react-router-dom';
import { Logo } from './ui.jsx';

export default function PublicInfo({ title, intro, sections, children }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <nav className="mx-auto max-w-5xl flex flex-wrap items-center gap-4 px-5 py-4 text-sm font-medium">
          <Link className="mr-auto" to="/">
            <Logo size={28} />
          </Link>
          <Link to="/features">Features</Link>
          <Link to="/how-it-works">Setup</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/compare">Compare</Link>
          <Link to="/login" className="rounded-xl bg-blue-700 px-4 py-2 text-white">
            Sign in
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-12">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        <p className="my-5 max-w-2xl text-lg leading-relaxed text-slate-600">{intro}</p>
        {children}
        <article className="my-8 overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y">
          {sections.map(([heading, body], i) => (
            <section key={heading} className="p-5 sm:p-8 sm:grid sm:grid-cols-[14rem_1fr] gap-5">
              <h2 className="font-bold text-lg mb-2">
                <span className="block text-sm text-blue-700">{String(i + 1).padStart(2, '0')}</span>
                {heading}
              </h2>
              <p className="text-slate-700 leading-7">{body}</p>
            </section>
          ))}
        </article>
        <footer className="flex gap-5 flex-wrap text-sm text-blue-800 font-semibold">
          <Link to="/privacy">Privacy &amp; requests</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/compliance">Deployment checks</Link>
          <a href="mailto:privacy@kishnaxai.in">privacy@kishnaxai.in</a>
        </footer>
      </main>
    </div>
  );
}
