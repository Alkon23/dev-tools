import { useEffect, useState, type KeyboardEvent } from 'react';
import { Play } from 'lucide-react';
import { buildPreview, createInitialSources, type SandboxSources } from './preview';
import { insertTextareaTab } from '../../components/insertTextareaTab';

const TABS = [
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'js', label: 'JS' },
] as const;
const PREVIEW_DELAY = 350;

export default function WebSandboxTool() {
  const [sources, setSources] = useState(() => {
    const root = document.documentElement;
    if (root.dataset.theme !== 'dark') return createInitialSources();
    const style = getComputedStyle(root);
    return createInitialSources({
      background: style.getPropertyValue('--color-canvas').trim() || '#171c19',
      text: style.getPropertyValue('--color-ink').trim() || '#f0ede6',
    });
  });
  const [activeTab, setActiveTab] = useState<keyof SandboxSources>('html');
  const [preview, setPreview] = useState(() => buildPreview(sources));
  const [run, setRun] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(buildPreview(sources)), PREVIEW_DELAY);
    return () => window.clearTimeout(timer);
  }, [sources]);

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % TABS.length; break;
      case 'ArrowLeft': next = (index + TABS.length - 1) % TABS.length; break;
      case 'Home': next = 0; break;
      case 'End': next = TABS.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActiveTab(TABS[next].id);
    document.getElementById(`sandbox-tab-${TABS[next].id}`)?.focus();
  }

  return (
    <section aria-label="Web sandbox" className="mx-auto grid w-full max-w-[1500px] grid-cols-2 items-stretch gap-[18px] max-[760px]:grid-cols-1">
      <div className="tool-card flex min-w-0 flex-col p-[clamp(18px,2.5vw,30px)]">
        <div className="mb-4">
          <span className="section-index">CODE INPUT</span>
          <h2 className="mt-1 mb-0 text-[18px] font-semibold">Editor</h2>
        </div>
        <p className="sr-only" id="sandbox-keyboard-help">Tab inserts a tab character. Shift+Tab moves focus out of the editor.</p>
        <div aria-label="Code language" className="mb-4 flex gap-2" role="tablist">
          {TABS.map((tab, index) => (
            <button
              aria-controls={`sandbox-panel-${tab.id}`}
              aria-selected={activeTab === tab.id}
              className={`button flex-1 ${activeTab === tab.id ? 'button-primary' : 'button-secondary'}`}
              id={`sandbox-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => navigateTabs(event, index)}
              role="tab"
              tabIndex={activeTab === tab.id ? 0 : -1}
              type="button"
            >{tab.label}</button>
          ))}
        </div>
        {TABS.map((tab) => (
          <div aria-labelledby={`sandbox-tab-${tab.id}`} className={activeTab === tab.id ? 'flex flex-1 flex-col' : 'hidden'} hidden={activeTab !== tab.id} id={`sandbox-panel-${tab.id}`} key={tab.id} role="tabpanel">
            <label className="sr-only" htmlFor={`sandbox-source-${tab.id}`}>{tab.label} code</label>
            <textarea
              aria-describedby="sandbox-keyboard-help"
              autoCapitalize="off"
              autoCorrect="off"
              className="min-h-[max(480px,calc(100dvh-390px))] w-full flex-1 resize-y font-mono text-[13px] leading-[1.65] max-[760px]:min-h-[340px]"
              id={`sandbox-source-${tab.id}`}
              onChange={(event) => setSources((current) => ({ ...current, [tab.id]: event.target.value }))}
              onKeyDown={(event) => insertTextareaTab(event, (text) => setSources((current) => ({ ...current, [tab.id]: text })))}
              placeholder={`Write ${tab.label} here...`}
              spellCheck={false}
              value={sources[tab.id]}
            />
          </div>
        ))}
      </div>
      <div className="tool-card flex min-w-0 flex-col p-[clamp(18px,2.5vw,30px)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><span className="section-index">LIVE PREVIEW</span><h2 className="mt-1 mb-0 text-[18px] font-semibold">Result</h2></div>
          <button className="button button-secondary" onClick={() => { setPreview(buildPreview(sources)); setRun((current) => current + 1); }} type="button"><Play size={16} aria-hidden="true" /> Run</button>
        </div>
        <p className="mb-4 text-xs text-muted">Updates as you type. JavaScript runs only inside the preview.</p>
        <iframe
          className="min-h-[max(480px,calc(100dvh-390px))] w-full flex-1 rounded-[7px] border border-line bg-white max-[760px]:min-h-[340px]"
          key={run}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts"
          srcDoc={preview}
          title="Web sandbox preview"
        />
      </div>
    </section>
  );
}
