import { useEffect, useRef, useState } from 'react';

export function Dropdown({ trigger, items = [], align = 'right', header }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <div onClick={() => setOpen((prev) => !prev)}>{trigger}</div>

      {open ? (
        <div
          role="menu"
          className={`absolute z-40 mt-2 w-52 rounded-xl border py-1.5 shadow-xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
          style={{
            backgroundColor: 'var(--mm-card)',
            borderColor: 'var(--mm-border-strong)',
            boxShadow: 'var(--mm-shadow-lg)',
          }}
        >
          {header ? (
            <div className="border-b px-3.5 py-2" style={{ borderColor: 'var(--mm-border)' }}>
              {header}
            </div>
          ) : null}

          {items.map((item, idx) => {
            if (item.divider) {
              return (
                <div
                  key={`div-${idx}`}
                  className="my-1 border-t"
                  style={{ borderColor: 'var(--mm-border)' }}
                />
              );
            }
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer hover:bg-[var(--mm-elevated)] disabled:opacity-50"
                style={{
                  color: item.danger ? 'var(--mm-danger)' : 'var(--mm-text-secondary)',
                }}
              >
                {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
