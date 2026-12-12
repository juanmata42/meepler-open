// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Lo invertido en la ludoteca: el total, en qué se ha ido y cuánto sale cada partida.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useStore } from '../../lib/store';
import { Button, Card, EmptyState, PageHeader } from '../../ui';
import { euros, moneyStats } from './money';
import { t, tn } from '../../i18n';

const GROUP_LABEL = { games: t('Juegos'), expansions: t('Expansiones'), books: t('Libros') };

function Row({ label, value, share, color = 'var(--grape)' }: { label: ReactNode; value: string; share: number; color?: string }) {
  return (
    <div className="library-money-bar">
      <span className="library-money-label">{label}</span>
      <span className="library-money-track"><i style={{ width: `${Math.max(share, 0.01) * 100}%`, background: color }} /></span>
      <strong>{value}</strong>
    </div>
  );
}

export function MoneyPage() {
  const { data } = useStore();
  const stats = moneyStats(data.games);
  const missing = stats.missing.length;
  const [allMissing, setAllMissing] = useState(false);

  return (
    <>
      <PageHeader title={t('Lo invertido')} subtitle={t('Mejor sentaos')} back="/ludoteca" />
      {stats.priced === 0 ? (
        <EmptyState
          title={t('Todavía ningún precio')}
          text={t('Apuntad el precio en la ficha de cada juego (o importadlo) y aquí veréis cuánto os ha costado la ludoteca.')}
        />
      ) : (
        <div className="journal-columns">
          <Card className="library-money-hero">
            <span>{t('Entre todo, la ludoteca ha costado')}</span>
            <strong>{euros(stats.total, 0)}</strong>
            <span className="muted">
              {tn(stats.priced, 'Con {n} precio apuntado', 'Con {n} precios apuntados')}
              {missing > 0 && ` · ${tn(missing, 'falta {n}', 'faltan {n}')}`}
            </span>
          </Card>

          <div className="journal-tiles">
            <div className="journal-tile">
              <strong>{euros(stats.unplayed, 0)}</strong>
              <span>{t('en juegos sin estrenar')}</span>
            </div>
            <div className="journal-tile">
              <strong>{euros(stats.estimated, 0)}</strong>
              <span>{t('del total es a ojo')}</span>
            </div>
          </div>

          <Card className="stack">
            <h2>{t('En qué se ha ido')}</h2>
            {stats.groups.map((g) => (
              <Row
                key={g.key}
                label={<>{GROUP_LABEL[g.key]} <span className="muted">({g.count})</span></>}
                value={euros(g.total, 0)}
                share={stats.total ? g.total / stats.total : 0}
              />
            ))}
          </Card>

          <Card className="stack">
            <h2>{t('Los más caros')}</h2>
            {stats.priciest.map((g) => (
              <Row key={g.id} label={<Link to={`/ludoteca/${g.id}`}>{g.name}</Link>} value={euros(g.priceEur!)} share={g.priceEur! / stats.priciest[0]!.priceEur!} color="var(--tomato)" />
            ))}
          </Card>

          {stats.perPlay.length > 0 && (
            <Card className="stack">
              <h2>{t('Lo que sale cada partida')}</h2>
              <p className="muted">{t('Los más jugados: su precio (con expansiones) entre las partidas apuntadas.')}</p>
              {stats.perPlay.map(({ game, perPlay }) => (
                <Row
                  key={game.id}
                  label={<><Link to={`/ludoteca/${game.id}`}>{game.name}</Link> <span className="muted">({game.playCount})</span></>}
                  value={euros(perPlay, 2)}
                  share={perPlay / Math.max(...stats.perPlay.map((p) => p.perPlay))}
                  color="var(--felt)"
                />
              ))}
            </Card>
          )}

          {missing > 0 && (
            <Card className="stack">
              <h2>{t('Sin precio ({n})', { n: missing })}</h2>
              <ul className="library-money-missing">
                {(allMissing ? stats.missing : stats.missing.slice(0, 12)).map((g) => (
                  <li key={g.id}><Link to={`/ludoteca/${g.id}`}>{g.name}</Link></li>
                ))}
              </ul>
              {missing > 12 && !allMissing && (
                <Button variant="line" size="sm" onClick={() => setAllMissing(true)}>{t('Ver {n} más', { n: missing - 12 })}</Button>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
