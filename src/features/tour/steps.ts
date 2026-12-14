// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Visita guiada: cada paso va a una pantalla de verdad y resalta un elemento con data-tour="<target>".
// tests/tour.test.ts falla si un paso apunta a una ruta o a un data-tour que ya no existe: al mover,
// renombrar o quitar pantallas y botones, actualizad estos pasos.
import { t } from '../../i18n';

export interface TourStep {
  /** Ruta de src/features/<feature>/routes.tsx, sin parámetros. */
  route: string;
  /** Valor de data-tour del elemento que se resalta. Si no está en pantalla (p. ej. sin juegos), la tarjeta va centrada. */
  target: string;
  title: string;
  text: string;
}

export const TOUR_STEPS: TourStep[] = [
  { route: '/', target: 'nav', title: t('Las secciones'), text: t('Desde aquí vais a cada parte: estanterías, jugar, ludoteca, partidas y ajustes.') },
  { route: '/', target: 'shelves-search', title: t('¿Dónde está?'), text: t('Buscad un juego o un objeto y se encenderá su hueco.') },
  { route: '/', target: 'shelves-stage', title: t('Sacad una caja'), text: t('Acercad la pared con dos dedos, la rueda o los botones, y tocad una caja: saldrá con su ficha.') },
  { route: '/jugar', target: 'play-together', title: t('Decidid juntos'), text: t('Cada uno desliza en su móvil, a ciegas, hasta que coincidís. También pasando uno solo.') },
  { route: '/ludoteca', target: 'library-add', title: t('Vuestra ludoteca'), text: t('Todos vuestros juegos y libros. Desde aquí se añade uno a mano.') },
  { route: '/ludoteca', target: 'library-review', title: t('Revisar catálogo'), text: t('¿Habéis jugado? Juego a juego, como el swipe, para que las ideas acierten.') },
  { route: '/ludoteca', target: 'library-money', title: t('Lo invertido'), text: t('Cuánto os ha costado la colección, con los precios que apuntéis.') },
  { route: '/partidas', target: 'journal-views', title: t('Partidas y estadísticas'), text: t('Apuntad cada partida al recoger: historial, lo que coge polvo y quién gana más.') },
  { route: '/partidas', target: 'journal-first', title: t('¿Quién empieza?'), text: t('Poned cada uno un dedo en la pantalla y se sortea el jugador inicial.') },
  { route: '/propuestas', target: 'proposals', title: t('Propuestas de ordenación'), text: t('Formas de ordenar que prepara Claude. Valoradlas y «Vamos a reordenar» os guía hueco a hueco.') },
  { route: '/ajustes', target: 'settings-invite', title: t('Invitar'), text: t('Un QR o un enlace de 12 horas: vuestros amigos miran y votan desde su móvil, sin cambiar nada.') },
  { route: '/ajustes', target: 'settings-tour', title: t('Ajustes'), text: t('Personas, estanterías, idioma, exportar… y esta visita, por si queréis repetirla.') },
];
