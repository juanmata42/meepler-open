// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Invitar: un QR y un enlace de 12 horas para que un amigo, en su móvil, mire la ludoteca y las
// estanterías y vote en "Decidid juntos" sin el código de casa. Lo limita el servidor (server/guest.ts).
import { useMemo, useState } from 'react';
import { encode } from 'uqr';
import { api, ApiException } from '../../lib/api';
import { Button, useToast } from '../../ui';
import { locale, t } from '../../i18n';

function Qr({ text }: { text: string }) {
  const { data, size } = useMemo(() => encode(text, { ecc: 'M', border: 2 }), [text]);
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg className="invite-qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={t('Código QR de la invitación')}>
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#1b1530" />
    </svg>
  );
}

/** El contenido: crear la invitación y enseñarla. Va en una tarjeta de Ajustes y en una hoja de Jugar. */
export function InvitePanel() {
  const toast = useToast();
  const [invite, setInvite] = useState<{ url: string; until: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const res = await api.invite();
      setInvite({
        url: `${location.origin}/invitado#${res.token}`,
        until: new Date(res.expiresAt).toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' }),
      });
    } catch (e) {
      toast(e instanceof ApiException ? e.message : t('No se ha podido crear la invitación'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast(t('Enlace copiado'));
    } catch {
      toast(t('No se ha podido copiar: mantened pulsado el enlace'), 'error');
    }
  }

  return (
    <div className="stack invite">
      <p className="muted">{t('Vuestros amigos lo abren en su móvil, escriben su nombre y pueden mirar la ludoteca y las estanterías y votar en «Decidid juntos». No ven precios ni notas y no pueden cambiar nada.')}</p>
      {invite ? (
        <>
          <Qr text={invite.url} />
          <input className="input invite-link" readOnly value={invite.url} aria-label={t('Enlace de invitación')} onFocus={(e) => e.target.select()} />
          <div className="row">
            <Button variant="line" onClick={() => void copy(invite.url)}>{t('Copiar enlace')}</Button>
            {'share' in navigator && (
              <Button variant="line" onClick={() => void navigator.share({ title: t('Invitación'), url: invite.url }).catch(() => {})}>{t('Compartir')}</Button>
            )}
          </div>
          <p className="muted">{t('Caduca el {when} (12 horas).', { when: invite.until })}</p>
        </>
      ) : (
        <Button variant="grape" disabled={busy} onClick={() => void create()}>{t('Crear invitación')}</Button>
      )}
    </div>
  );
}
