// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { t } from '../../i18n';

// Librería de objetos para estanterías, cajones y cajas. Dibujos de OpenMoji (ver CREDITS.md).
export { ITEM_CATEGORIES, ITEMS } from './catalog';
export { ItemIcon } from './ItemIcon';
export { ItemPicker } from './ItemPicker';

/** Atribución obligatoria de los dibujos: mostrarla en Ajustes. */
export const ITEM_CREDITS = {
  text: t('Dibujos de objetos de OpenMoji, el proyecto libre de emojis e iconos. Licencia CC BY-SA 4.0.'),
  source: 'OpenMoji',
  sourceUrl: 'https://openmoji.org/',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
};
