// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Piezas compartidas por Ludoteca, Partidas y Ajustes.
import { useState, type ReactNode } from 'react';
import { ApiException } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Chip, Sheet, useToast } from '../../ui';
import { t } from '../../i18n';
import { ts } from '../../i18n/server';

/** Ejecuta un cambio en el servidor, recarga y avisa. Devuelve true si salió bien. */
export function useAction() {
  const { refresh } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, done?: string): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      await refresh();
      if (done) toast(done);
      return true;
    } catch (e) {
      toast(e instanceof ApiException ? ts(e.message) : t('No se pudo'), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy };
}

interface ConfirmProps {
  open: boolean;
  title: string;
  text: ReactNode;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({ open, title, text, confirm, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p>{text}</p>
      <Button variant="tomato" block onClick={onConfirm}>{confirm}</Button>
      <Button variant="line" block onClick={onClose}>{t('Cancelar')}</Button>
    </Sheet>
  );
}

/** Fila de chips de elección única. */
export function Choice<T extends string | number | boolean>({ value, options, onChange, label }: {
  value: T | null;
  options: ReadonlyArray<readonly [T, ReactNode]>;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="row" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <Chip key={String(key)} selected={value === key} onClick={() => onChange(key)}>{text}</Chip>
      ))}
    </div>
  );
}
