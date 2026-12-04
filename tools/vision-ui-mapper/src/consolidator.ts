import fs from 'node:fs/promises';
import path from 'node:path';
import type { DiscoveredCapture } from './preprocess.js';
import {
  SCREEN_FAMILIES,
  type ScreenFamily,
  type UiElement,
  type VisionExtraction,
} from './schema.js';

export interface CaptureRecord {
  sha256: string;
  source_relative_path: string;
  target_relative_path: string;
  model_used: string;
  processed_at: string;
  extraction: VisionExtraction;
}

export interface VisionCacheFile {
  version: number;
  entries: Record<string, CaptureRecord>;
}

const EXPECTED_PROGRESS_CARDS = [
  { index: 1, pt: 'Estatísticas', family: 'progress_stats_general' },
  { index: 2, pt: 'Veículos', family: 'progress_vehicles' },
  { index: 3, pt: 'Armas', family: 'progress_weapons' },
  { index: 4, pt: 'Animais', family: 'progress_animals' },
  { index: 5, pt: 'Equipamento', family: 'progress_gear' },
  { index: 6, pt: 'Coleções', family: 'progress_collectibles' },
  { index: 7, pt: 'Atividades', family: 'progress_activities' },
  { index: 8, pt: 'Contatos', family: 'progress_contacts' },
  { index: 9, pt: 'Gangues', family: 'progress_gangs' },
  { index: 10, pt: 'Roubos', family: 'progress_robberies' },
  { index: 11, pt: 'Desafios', family: 'progress_challenges' },
  { index: 12, pt: 'Resumo da História', family: 'progress_story_summary' },
] as const;

export function sanitizeSlug(raw: string): string {
  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (ascii || 'captura').slice(0, 64);
}

export async function loadVisionCache(cachePath: string): Promise<VisionCacheFile> {
  try {
    const raw = await fs.readFile(cachePath, 'utf8');
    const parsed = JSON.parse(raw) as VisionCacheFile;
    if (parsed && typeof parsed.entries === 'object') {
      return parsed;
    }
  } catch {
    // Missing or unreadable cache starts fresh
  }
  return { version: 1, entries: {} };
}

export async function saveVisionCache(
  cachePath: string,
  cache: VisionCacheFile,
): Promise<void> {
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(cache, null, 2), 'utf8');
}

export function assignDeterministicTargetPaths(
  items: Array<{ capture: DiscoveredCapture; record: CaptureRecord }>,
): Array<{ capture: DiscoveredCapture; record: CaptureRecord; targetRelPath: string }> {
  const familyCounters = new Map<ScreenFamily, number>();
  const usedPaths = new Set<string>();

  const sorted = [...items].sort((a, b) =>
    a.capture.relativePath.localeCompare(b.capture.relativePath),
  );

  return sorted.map(({ capture, record }) => {
    const family = record.extraction.screen_family;
    const nextNum = (familyCounters.get(family) ?? 0) + 1;
    familyCounters.set(family, nextNum);

    const padded = String(nextNum).padStart(2, '0');
    const slug = sanitizeSlug(record.extraction.suggested_slug);
    let candidate = path.posix.join(
      family,
      `${padded}_${family}__${slug}${capture.ext}`,
    );

    let disambiguator = 2;
    while (usedPaths.has(candidate)) {
      candidate = path.posix.join(
        family,
        `${padded}_${family}__${slug}_${disambiguator}${capture.ext}`,
      );
      disambiguator += 1;
    }
    usedPaths.add(candidate);
    record.target_relative_path = candidate;
    return { capture, record, targetRelPath: candidate };
  });
}

export async function materializeOrganizedFiles(
  planned: Array<{ capture: DiscoveredCapture; targetRelPath: string }>,
  organizedDir: string,
  mode: 'dry-run' | 'copy' | 'move',
): Promise<void> {
  if (mode === 'dry-run') {
    return;
  }

  for (const item of planned) {
    const destPath = path.join(organizedDir, item.targetRelPath);
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    if (mode === 'move') {
      try {
        await fs.rename(item.capture.absolutePath, destPath);
      } catch {
        await fs.copyFile(item.capture.absolutePath, destPath);
        await fs.unlink(item.capture.absolutePath);
      }
    } else {
      await fs.copyFile(item.capture.absolutePath, destPath);
    }
  }
}

function dedupeUiElements(elements: UiElement[]): UiElement[] {
  const seen = new Map<string, UiElement>();
  for (const el of elements) {
    const key = `${el.ui_component_type}::${el.label_pt_br.trim().toLowerCase()}`;
    const existing = seen.get(key);
    if (!existing || (existing.value_raw === '' && el.value_raw !== '')) {
      seen.set(key, el);
    }
  }
  return [...seen.values()];
}

export async function writeConsolidatedOutputs(
  records: CaptureRecord[],
  outputDir: string,
  mode: 'dry-run' | 'copy' | 'move',
): Promise<{ structurePath: string; auditPath: string }> {
  await fs.mkdir(outputDir, { recursive: true });

  const byFamily: Record<string, CaptureRecord[]> = {};
  for (const family of SCREEN_FAMILIES) {
    byFamily[family] = [];
  }
  for (const r of records) {
    byFamily[r.extraction.screen_family]?.push(r);
  }

  const tabsObserved = [
    ...new Set(
      records
        .map((r) => r.extraction.active_tab_pt_br.trim())
        .filter((t) => t.length > 0),
    ),
  ];

  const progressCards = EXPECTED_PROGRESS_CARDS.map((card) => {
    const matching = records.filter(
      (r) =>
        r.extraction.progress_card_index === card.index ||
        r.extraction.screen_family === card.family,
    );
    const elements = dedupeUiElements(
      matching.flatMap((m) => m.extraction.ui_elements),
    );
    return {
      card_index: card.index,
      expected_name_pt_br: card.pt,
      screen_family: card.family,
      capture_count: matching.length,
      captures: matching.map((m) => m.target_relative_path || m.source_relative_path),
      ui_elements: elements,
    };
  });

  const jasonLuciaElements = dedupeUiElements(
    (byFamily.hub_jason_lucia ?? []).flatMap((r) => r.extraction.ui_elements),
  );
  const statsGeneralElements = dedupeUiElements(
    (byFamily.progress_stats_general ?? []).flatMap((r) => r.extraction.ui_elements),
  );
  const statsJasonElements = dedupeUiElements(
    (byFamily.progress_stats_jason ?? []).flatMap((r) => r.extraction.ui_elements),
  );
  const statsLuciaElements = dedupeUiElements(
    (byFamily.progress_stats_lucia ?? []).flatMap((r) => r.extraction.ui_elements),
  );

  const structure = {
    generated_at: new Date().toISOString(),
    execution_mode: mode,
    total_captures_analyzed: records.length,
    tabs_observed_pt_br: tabsObserved,
    progress_cards_12: progressCards,
    grouped_sections: {
      jason_e_lucia: jasonLuciaElements,
      estatisticas_geral: statsGeneralElements,
      estatisticas_jason: statsJasonElements,
      estatisticas_lucia: statsLuciaElements,
    },
    counts_by_family: Object.fromEntries(
      Object.entries(byFamily).map(([k, v]) => [k, v.length]),
    ),
    captures: records.map((r) => ({
      source: r.source_relative_path,
      organized_path: r.target_relative_path,
      sha256: r.sha256,
      model_used: r.model_used,
      ...r.extraction,
    })),
  };

  const structurePath = path.join(outputDir, 'game_ui_structure.json');
  await fs.writeFile(structurePath, JSON.stringify(structure, null, 2), 'utf8');

  const mappedFamilies = Object.entries(byFamily)
    .filter(([, list]) => list.length > 0)
    .map(([family, list]) => `- \`${family}\`: ${list.length} captura(s)`);

  const missingFamilies = SCREEN_FAMILIES.filter(
    (family) => family !== 'other_unknown' && (byFamily[family]?.length ?? 0) === 0,
  );

  const manualReview = records.filter(
    (r) => r.extraction.needs_manual_review || r.extraction.confidence < 0.7,
  );

  const auditLines = [
    '# Kalaga — Relatório de Auditoria Visual (PS5 Captures)',
    '',
    `- **Gerado em:** ${structure.generated_at}`,
    `- **Modo de execução:** \`${mode}\``,
    `- **Total de capturas analisadas:** ${records.length}`,
    '',
    '## 1. Telas Mapeadas',
    ...(mappedFamilies.length > 0 ? mappedFamilies : ['- Nenhuma tela mapeada ainda.']),
    '',
    '## 2. Gaps — Telas Faltantes (Necessitam Foto do PS5)',
    ...(missingFamilies.length > 0
      ? missingFamilies.map((f) => `- \`${f}\``)
      : ['- Todas as famílias esperadas possuem ao menos uma captura!']),
    '',
    '## 3. Cartões de PROGRESSO (1 a 12)',
    ...progressCards.map(
      (c) =>
        `- **${c.card_index}. ${c.expected_name_pt_br}** (\`${c.screen_family}\`): ${c.capture_count} captura(s), ${c.ui_elements.length} elemento(s) extraído(s)`,
    ),
    '',
    '## 4. Imagens Marcadas para Revisão Manual',
    ...(manualReview.length > 0
      ? manualReview.map(
          (r) =>
            `- \`${r.target_relative_path || r.source_relative_path}\` (confiança: ${r.extraction.confidence.toFixed(2)}) — ${r.extraction.review_reason ?? 'Baixa confiança'}`,
        )
      : ['- Nenhuma imagem precisou de revisão manual.']),
    '',
  ];

  const auditPath = path.join(outputDir, 'audit_report.md');
  await fs.writeFile(auditPath, auditLines.join('\n'), 'utf8');

  return { structurePath, auditPath };
}
