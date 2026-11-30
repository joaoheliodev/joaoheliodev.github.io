import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/**
 * Abas aderentes ao WAI-ARIA Authoring Practices (Tabs, ativação automática):
 * roving tabIndex, setas ←/→, Home e End. A lista (`DossierTabList`) e o painel
 * (`DossierTabPanel`) podem ficar em pontos distintos do layout; `DossierTabs`
 * compõe os dois quando são vizinhos.
 */

export interface DossierTabItem<T extends string = string> {
  id: T;
  label: ReactNode;
}

interface DossierTabListProps<T extends string> {
  idBase: string;
  tabs: readonly DossierTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
  tabClassName?: string;
}

const tabDomId = (idBase: string, id: string) => `${idBase}-tab-${id}`;
const panelDomId = (idBase: string) => `${idBase}-panel`;

export function DossierTabList<T extends string>({
  idBase,
  tabs,
  activeId,
  onChange,
  ariaLabel,
  className = 'dossier-tabs',
  tabClassName = 'dossier-tab-btn',
}: DossierTabListProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = (index: number) => {
    const next = (index + tabs.length) % tabs.length;
    const nextTab = tabs[next];
    if (!nextTab) return;
    onChange(nextTab.id);
    refs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        focusTab(index + 1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        focusTab(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusTab(0);
        break;
      case 'End':
        event.preventDefault();
        focusTab(tabs.length - 1);
        break;
      default:
    }
  };

  return (
    <div className={className} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab, index) => {
        const selected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={tabDomId(idBase, tab.id)}
            aria-selected={selected}
            aria-controls={panelDomId(idBase)}
            tabIndex={selected ? 0 : -1}
            className={`${tabClassName} ${selected ? 'is-active' : ''}`}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

interface DossierTabPanelProps {
  idBase: string;
  activeId: string;
  className?: string | undefined;
  children: ReactNode;
}

export function DossierTabPanel({ idBase, activeId, className, children }: DossierTabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelDomId(idBase)}
      aria-labelledby={tabDomId(idBase, activeId)}
      className={className}
    >
      {children}
    </div>
  );
}

interface DossierTabsProps<T extends string> extends DossierTabListProps<T> {
  panelClassName?: string | undefined;
  children: ReactNode;
}

export function DossierTabs<T extends string>({
  panelClassName,
  children,
  ...listProps
}: DossierTabsProps<T>) {
  return (
    <>
      <DossierTabList {...listProps} />
      <DossierTabPanel
        idBase={listProps.idBase}
        activeId={listProps.activeId}
        className={panelClassName}
      >
        {children}
      </DossierTabPanel>
    </>
  );
}
