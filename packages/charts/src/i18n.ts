import type { GridApi, LocaleText } from '@stramien/core';
import type { ChartLocaleText } from './types.js';

export const DEFAULT_CHART_LOCALE_TEXT: ChartLocaleText = {
  chartSelection: 'Chart selection',
  chartToolbarToggle: 'Chart',
  chartTitleDefault: 'Chart',
  chartTypeColumn: 'Column',
  chartTypeBar: 'Bar',
  chartTypeLine: 'Line',
  chartTypeArea: 'Area',
  chartTypePie: 'Pie',
  chartTypeDonut: 'Donut',
  chartTypeScatter: 'Scatter',
  chartStacked: 'Stacked',
  chartDownloadSvg: 'Download SVG',
  chartDownloadPng: 'Download PNG',
  chartClose: 'Close chart panel',
  chartNoData: 'No numeric data to plot',
  chartOther: 'Other',
  chartTotal: 'Total',
  chartScopeCells: 'Selected cells',
  chartScopeFiltered: 'Filtered rows',
  chartScopeSelected: 'Selected rows',
  chartScopeAll: 'All rows',
  chartScopeDisplayed: 'Displayed rows',
  chartResizePanel: 'Resize chart panel',
};

export const CHART_LOCALE_NL: ChartLocaleText = {
  chartSelection: 'Selectie in grafiek',
  chartToolbarToggle: 'Grafiek',
  chartTitleDefault: 'Grafiek',
  chartTypeColumn: 'Kolom',
  chartTypeBar: 'Staaf',
  chartTypeLine: 'Lijn',
  chartTypeArea: 'Vlak',
  chartTypePie: 'Taart',
  chartTypeDonut: 'Donut',
  chartTypeScatter: 'Spreiding',
  chartStacked: 'Gestapeld',
  chartDownloadSvg: 'Download SVG',
  chartDownloadPng: 'Download PNG',
  chartClose: 'Grafiek sluiten',
  chartNoData: 'Geen numerieke gegevens om te tekenen',
  chartOther: 'Overig',
  chartTotal: 'Totaal',
  chartScopeCells: 'Geselecteerde cellen',
  chartScopeFiltered: 'Gefilterde rijen',
  chartScopeSelected: 'Geselecteerde rijen',
  chartScopeAll: 'Alle rijen',
  chartScopeDisplayed: 'Weergegeven rijen',
  chartResizePanel: 'Formaat grafiekpaneel wijzigen',
};

export const CHART_LOCALE_DE: ChartLocaleText = {
  chartSelection: 'Auswahl als Diagramm',
  chartToolbarToggle: 'Diagramm',
  chartTitleDefault: 'Diagramm',
  chartTypeColumn: 'Säule',
  chartTypeBar: 'Balken',
  chartTypeLine: 'Linie',
  chartTypeArea: 'Fläche',
  chartTypePie: 'Kreis',
  chartTypeDonut: 'Ring',
  chartTypeScatter: 'Punkt',
  chartStacked: 'Gestapelt',
  chartDownloadSvg: 'SVG herunterladen',
  chartDownloadPng: 'PNG herunterladen',
  chartClose: 'Diagrammbereich schließen',
  chartNoData: 'Keine numerischen Daten vorhanden',
  chartOther: 'Sonstige',
  chartTotal: 'Gesamt',
  chartScopeCells: 'Ausgewählte Zellen',
  chartScopeFiltered: 'Gefilterte Zeilen',
  chartScopeSelected: 'Ausgewählte Zeilen',
  chartScopeAll: 'Alle Zeilen',
  chartScopeDisplayed: 'Angezeigte Zeilen',
  chartResizePanel: 'Größe des Diagrammbereichs ändern',
};

export const CHART_LOCALE_FR: ChartLocaleText = {
  chartSelection: 'Tracer la sélection',
  chartToolbarToggle: 'Graphique',
  chartTitleDefault: 'Graphique',
  chartTypeColumn: 'Colonnes',
  chartTypeBar: 'Barres',
  chartTypeLine: 'Ligne',
  chartTypeArea: 'Aire',
  chartTypePie: 'Secteurs',
  chartTypeDonut: 'Anneau',
  chartTypeScatter: 'Nuage',
  chartStacked: 'Empilé',
  chartDownloadSvg: 'Télécharger SVG',
  chartDownloadPng: 'Télécharger PNG',
  chartClose: 'Fermer le panneau graphique',
  chartNoData: 'Aucune donnée numérique à tracer',
  chartOther: 'Autres',
  chartTotal: 'Total',
  chartScopeCells: 'Cellules sélectionnées',
  chartScopeFiltered: 'Lignes filtrées',
  chartScopeSelected: 'Lignes sélectionnées',
  chartScopeAll: 'Toutes les lignes',
  chartScopeDisplayed: 'Lignes affichées',
  chartResizePanel: 'Redimensionner le panneau graphique',
};

export const CHART_LOCALE_ES: ChartLocaleText = {
  chartSelection: 'Graficar selección',
  chartToolbarToggle: 'Gráfico',
  chartTitleDefault: 'Gráfico',
  chartTypeColumn: 'Columnas',
  chartTypeBar: 'Barras',
  chartTypeLine: 'Línea',
  chartTypeArea: 'Área',
  chartTypePie: 'Circular',
  chartTypeDonut: 'Anillo',
  chartTypeScatter: 'Dispersión',
  chartStacked: 'Apilado',
  chartDownloadSvg: 'Descargar SVG',
  chartDownloadPng: 'Descargar PNG',
  chartClose: 'Cerrar panel de gráfico',
  chartNoData: 'No hay datos numéricos para graficar',
  chartOther: 'Otros',
  chartTotal: 'Total',
  chartScopeCells: 'Celdas seleccionadas',
  chartScopeFiltered: 'Filas filtradas',
  chartScopeSelected: 'Filas seleccionadas',
  chartScopeAll: 'Todas las filas',
  chartScopeDisplayed: 'Filas mostradas',
  chartResizePanel: 'Cambiar tamaño del panel de gráfico',
};

function detectCoreLocale(localeText: LocaleText | undefined): ChartLocaleText {
  if (!localeText) return DEFAULT_CHART_LOCALE_TEXT;
  const clear = localeText.clearFilter;
  const cols = localeText.columns;
  if (clear === 'Wissen' || cols === 'Kolommen') return CHART_LOCALE_NL;
  if (clear === 'Zurücksetzen' || cols === 'Spalten') return CHART_LOCALE_DE;
  if (clear === 'Effacer' || cols === 'Colonnes') return CHART_LOCALE_FR;
  if (clear === 'Limpiar' || cols === 'Columnas') return CHART_LOCALE_ES;
  return DEFAULT_CHART_LOCALE_TEXT;
}

export function resolveChartLocale<TData>(
  api: GridApi<TData> | undefined,
  override: Partial<ChartLocaleText> | undefined,
): ChartLocaleText {
  const base = detectCoreLocale(api?.getLocaleText());
  return override ? { ...base, ...override } : base;
}
