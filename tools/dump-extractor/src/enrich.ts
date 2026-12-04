import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

interface GxtEntry {
  hash_hex: string;
  hash_u32: number;
  key_name: string | null;
  text: string;
}

interface GxtDumpFile {
  entries?: GxtEntry[];
}

interface OfficialGxtMatch {
  ptBr: string;
  en: string;
  hashU32: number;
  hashHex: string;
  keyName: string | null;
}

const VEHICLE_MANUFACTURERS = [
  'Albany', 'Annis', 'Benefactor', 'BF', 'Bollokan', 'Bravado', 'Brute', 'Buckingham',
  'Canis', 'Chariot', 'Cheval', 'Classique', 'Coil', 'Declasse', 'Dewbauchee', 'Dinka',
  'Dundreary', 'Emperor', 'Enus', 'Fathom', 'Gallivanter', 'Grotti', 'Hijak', 'HVY',
  'Imponte', 'Invetero', 'Jobuilt', 'Karin', 'Lampadati', 'LCC', 'Maibatsu', 'Mammoth',
  'Maxwell', 'MTL', 'Nagasaki', 'Obey', 'Ocelot', 'Overflod', 'Pegassi', 'Penaud',
  'Pfister', 'Principe', 'Progen', 'Rune', 'Schyster', 'Shitzu', 'Speedophile', 'Stanley',
  'Toundra', 'Truffade', 'Ubermacht', 'Vapid', 'Vulcar', 'Vysser', 'Weeny', 'Western',
  'Willard', 'Zirconium',
];

const MANUFACTURER_RE = new RegExp(`^(${VEHICLE_MANUFACTURERS.join('|')})\\s+(.+)$`, 'i');

const EXACT_GAMEPLAY_PT_MAP: Record<string, string> = {
  'cocaine flamingo': 'Flamingo de Cocaína',
  'meteorite fragment': 'Fragmento de Meteorito',
  'scoop crate': 'Caixa SCOOP',
  'scoop containers': 'Contêineres SCOOP',
  'scoop container': 'Contêiner SCOOP',
  'yellow loot box': 'Caixa de Saque Amarela',
  'clothes shop': 'Loja de Roupas',
  'supermarket': 'Supermercado',
  'fighter jets': 'Caças Militares',
  'gun nut house': 'Casa do Colecionador de Armas',
  'store hostage rescue': 'Resgate de Refém em Loja',
  'informal target practice': 'Treino de Tiro Informal',
  'haunted road': 'Estrada Assombrada',
  'swamp monster': 'Monstro do Pântano',
  'redneck shooting party': 'Clube de Tiro Caipira',
  'bud the alien hunter': 'Bud, o Caçador de Alienígenas',
  'safe': 'Cofre',
  'large safe': 'Cofre Grande',
  'weapon pickup': 'Arma Coletável',
  'vehicle spawn': 'Ponto de Veículo',
  'stunt jump': 'Salto Acrobático',
  'base jump': 'Salto BASE',
  'knife flight': 'Voo de Faca',
  'drone race': 'Corrida de Drone',
  'shooting range': 'Estande de Tiro',
  'basketball hoop': 'Cesta de Basquete',
  'meditation spot': 'Ponto de Meditação',
  'towable atm': 'Caixa Eletrônico Rebocável',
  'message in a bottle': 'Mensagem na Garrafa',
  'book swap': 'Troca de Livros',
  'unique playlist': 'Playlist Única',
  'car meet': 'Encontro de Carros',
};

const PREFIX_PT_TRANSFORMS: Array<{ re: RegExp; ptPrefix: string }> = [
  { re: /^Under the Bridge:\s*(.+)$/i, ptPrefix: 'Sob a Ponte: ' },
  { re: /^Curiosities:\s*(.+)$/i, ptPrefix: 'Curiosidade WAINK: ' },
  { re: /^Ahol Street Art:\s*(.+)$/i, ptPrefix: 'Arte Urbana Ahol: ' },
  { re: /^Easter Egg:\s*(.+)$/i, ptPrefix: 'Easter Egg: ' },
  { re: /^Hoop\s+(\d+)\s*[-–—]\s*(.+)$/i, ptPrefix: 'Cesta de Basquete ' },
  { re: /^Jewellery Lockbox\s*(\(.+\))?$/i, ptPrefix: 'Caixa de Joias' },
  { re: /^Two Bags of Cocaine\s*(\(.+\))?$/i, ptPrefix: 'Dois Sacos de Cocaína' },
  { re: /^SCOOP Container\s*(\(.+\))?$/i, ptPrefix: 'Contêiner SCOOP' },
];

function normalizeLabel(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`"]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isCleanEntityLabel(text: string): boolean {
  const t = text.trim();
  if (t.length < 3 || t.length > 72) return false;
  if (t.includes('~') || t.includes('<') || t.includes('\n')) return false;
  if (/^[0-9\W]+$/.test(t)) return false;
  return true;
}

function stripDecorators(en: string): string[] {
  const candidates: string[] = [];
  const trimmed = en.trim();
  // Remove surrounding quotes
  const unquoted = trimmed.replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (unquoted && unquoted !== trimmed) candidates.push(unquoted);

  // Remove trailing parenthetical e.g. " ($300)" or " (billboard)"
  const noParen = unquoted.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (noParen && noParen !== unquoted) candidates.push(noParen);

  // Remove trailing rarity/suffix e.g. " - Silver", " - Early game"
  const noDash = noParen.replace(/\s*[-–—]\s*(silver|bronze|gold|pink|early game|late game)$/i, '').trim();
  if (noDash && noDash !== noParen) candidates.push(noDash);

  // Remove known prefixes like "Curiosities: X", "Under the Bridge: X"
  const colonIdx = noParen.indexOf(':');
  if (colonIdx > 0 && colonIdx < 24) {
    const afterColon = noParen.slice(colonIdx + 1).trim();
    if (afterColon.length >= 3) candidates.push(afterColon);
  }

  return candidates;
}

function extractStructuredAttributes(
  nameEn: string,
  summary: string | null,
  guideNotes: string | null,
  existingAttrs: Record<string, unknown>,
): {
  newAttrs: Record<string, unknown>;
  cleanedSummary: string | null;
  changed: boolean;
} {
  const attrs: Record<string, unknown> = { ...existingAttrs };
  let changed = false;
  let cleanedSummary = summary;
  const combinedText = `${summary ?? ''} ${guideNotes ?? ''}`.trim();

  // 1. set_name from "Set: <Name>;"
  const setMatch = /\bSet:\s*([^;.\n]+)/i.exec(combinedText);
  if (setMatch && setMatch[1]) {
    const setName = setMatch[1].trim();
    if (attrs.set_name !== setName) {
      attrs.set_name = setName;
      changed = true;
    }
    if (cleanedSummary && /^Set:\s*[^;]+;\s*/i.test(cleanedSummary)) {
      cleanedSummary = cleanedSummary.replace(/^Set:\s*[^;]+;\s*/i, '').trim();
      changed = true;
    }
  }

  // 2. district_name from attributes.area / attributes.region / summary "in <District>."
  if (!attrs.district_name) {
    const areaVal = typeof attrs.area === 'string' && attrs.area.trim() ? attrs.area.trim() : null;
    const regionVal = typeof attrs.region === 'string' && attrs.region.trim() ? attrs.region.trim() : null;
    const nearVal = typeof attrs.near === 'string' && attrs.near.trim() ? attrs.near.trim() : null;
    const districtFromAttr = areaVal ?? regionVal ?? nearVal;
    if (districtFromAttr) {
      attrs.district_name = districtFromAttr;
      changed = true;
    } else if (combinedText) {
      const inMatch = /\bin\s+([A-Z][A-Za-z0-9'\-\s]{2,32})(?:\.|,|;|$)/.exec(combinedText);
      if (inMatch && inMatch[1] && !/^(a|the|an|some|this|front|middle)\b/i.test(inMatch[1])) {
        attrs.district_name = inMatch[1].trim();
        changed = true;
      }
    }
  }

  // 3. safe_code from combination/code/pin patterns
  if (!attrs.safe_code && combinedText) {
    const codeMatch = /\b(?:code|combination|pin)\s*(?:is|:|#)?\s*([0-9]{3,6}(?:-[0-9]{2,4})*)/i.exec(combinedText);
    if (codeMatch && codeMatch[1]) {
      attrs.safe_code = codeMatch[1].trim();
      changed = true;
    }
  }

  // 4. vehicle_class from manufacturer or known class keywords
  if (!attrs.vehicle_class) {
    const mfg = MANUFACTURER_RE.exec(nameEn);
    if (mfg) {
      attrs.vehicle_manufacturer = mfg[1];
      changed = true;
    }
    const clsMatch = /\b(Street Racer|Off-Road|Super|Sports|Muscle|Sedan|SUV|Coupe|Motorcycle|Boat|Helicopter|Plane|Aircraft|Commercial|Truck|Van|Retro|Topper|Leonida Man)\b/i.exec(
      combinedText,
    );
    if (clsMatch && clsMatch[1]) {
      attrs.vehicle_class = clsMatch[1];
      changed = true;
    }
  }

  // 5. unlock_hint from tool/requirement hints
  if (!attrs.unlock_hint && combinedText) {
    const hints: string[] = [];
    if (/cut-?off tool/i.test(combinedText)) hints.push('Abrir com Ferramenta de Corte (Cut-Off Tool)');
    if (/lockpick/i.test(combinedText)) hints.push('Requer Gazua (Lockpick)');
    if (/hack(?:ing)?/i.test(combinedText)) hints.push('Requer Dispositivo de Hack');
    if (/scuba|underwater|submerged/i.test(combinedText)) hints.push('Acesso Subaquático / Mergulho');
    if (/early game/i.test(nameEn) || /early game/i.test(combinedText)) hints.push('Disponível no início da campanha');
    if (hints.length > 0) {
      attrs.unlock_hint = hints.join(' · ');
      changed = true;
    }
  }

  // 6. weapon_stats stub when weapon damage/caliber/tier keywords appear
  if (!attrs.weapon_stats && /\b(legendary|pistol|shotgun|rifle|sniper|smg|melee)\b/i.test(nameEn)) {
    const tier = /legendary/i.test(nameEn) ? 'Lendária' : 'Padrão';
    attrs.weapon_stats = { tier };
    changed = true;
  }

  return { newAttrs: attrs, cleanedSummary, changed };
}

function applyGameplayPtFallback(nameEn: string): string | null {
  const trimmed = nameEn.trim();
  const norm = normalizeLabel(trimmed);
  if (EXACT_GAMEPLAY_PT_MAP[norm]) {
    return EXACT_GAMEPLAY_PT_MAP[norm];
  }

  // Hoop 98 - Lummox County -> Cesta de Basquete 98 — Lummox County
  const hoopMatch = /^Hoop\s+(\d+)\s*[-–—]\s*(.+)$/i.exec(trimmed);
  if (hoopMatch && hoopMatch[1] && hoopMatch[2]) {
    return `Cesta de Basquete ${hoopMatch[1]} — ${hoopMatch[2].trim()}`;
  }

  for (const { re, ptPrefix } of PREFIX_PT_TRANSFORMS) {
    if (ptPrefix === 'Cesta de Basquete ') continue;
    const m = re.exec(trimmed);
    if (m) {
      const rest = (m[1] ?? '').trim();
      return rest ? `${ptPrefix}${ptPrefix.endsWith(' ') ? '' : ' '}${rest}` : ptPrefix;
    }
  }

  // Card rarity suffix translation (e.g. "MonaLi$a - Silver" -> "MonaLi$a — Prata")
  const cardRarity = /^(.+?)\s*[-–—]\s*(Silver|Bronze|Gold|Pink)$/i.exec(trimmed);
  if (cardRarity && cardRarity[1] && cardRarity[2]) {
    const rMap: Record<string, string> = {
      silver: 'Prata',
      bronze: 'Bronze',
      gold: 'Ouro',
      pink: 'Rosa',
    };
    const ptR = rMap[cardRarity[2].toLowerCase()] ?? cardRarity[2];
    return `${cardRarity[1].trim()} — ${ptR}`;
  }

  return null;
}

export async function runDumpEnrichment(outputDir: string): Promise<{
  gxtPairsLoaded: number;
  gxtKeysLoaded: number;
  entitiesScanned: number;
  enrichedOfficialGxt: number;
  enrichedGameplayPt: number;
  structuredAttrsUpdated: number;
  totalUpdated: number;
  skippedLocked: number;
}> {
  const ptPath = path.join(outputDir, 'gxt_pt_br.json');
  const enPath = path.join(outputDir, 'gxt_en.json');

  const ptRaw = JSON.parse(await fs.readFile(ptPath, 'utf8')) as GxtDumpFile;
  const enRaw = JSON.parse(await fs.readFile(enPath, 'utf8')) as GxtDumpFile;

  const ptByHash = new Map<number, GxtEntry>();
  const ptByKeyName = new Map<string, GxtEntry>();
  for (const e of ptRaw.entries ?? []) {
    if (!isCleanEntityLabel(e.text)) continue;
    if (!ptByHash.has(e.hash_u32) || e.key_name) {
      ptByHash.set(e.hash_u32, e);
    }
    if (e.key_name) {
      ptByKeyName.set(e.key_name.toLowerCase(), e);
    }
  }

  // Build normalized English label -> official PT-BR + RAGE hash lookup
  const enNormToOfficial = new Map<string, OfficialGxtMatch>();

  for (const enEntry of enRaw.entries ?? []) {
    if (!isCleanEntityLabel(enEntry.text)) continue;
    const ptEntry = ptByHash.get(enEntry.hash_u32);
    if (!ptEntry) continue;

    const norm = normalizeLabel(enEntry.text);
    if (norm.length < 3) continue;

    const existing = enNormToOfficial.get(norm);
    const hasUsefulKey = Boolean(ptEntry.key_name || enEntry.key_name);
    if (!existing || (!existing.keyName && hasUsefulKey)) {
      enNormToOfficial.set(norm, {
        ptBr: ptEntry.text.trim(),
        en: enEntry.text.trim(),
        hashU32: enEntry.hash_u32,
        hashHex: enEntry.hash_hex,
        keyName: ptEntry.key_name ?? enEntry.key_name ?? null,
      });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Load existing active entities in pages
  const entities: Array<{
    id: string;
    canonical_key: string;
    category_id: string;
    name_en: string;
    name_pt_br: string;
    summary_pt_br: string | null;
    guide_notes_pt_br: string | null;
    confidence: string;
    field_locks: Record<string, boolean> | null;
    attributes: Record<string, unknown> | null;
    rage_hash_32: number | null;
  }> = [];

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .schema('catalog')
      .from('entities')
      .select(
        'id, canonical_key, category_id, name_en, name_pt_br, summary_pt_br, guide_notes_pt_br, confidence, field_locks, attributes, rage_hash_32',
      )
      .eq('is_active', true)
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    entities.push(...(data as typeof entities));
    if (data.length < 1000) break;
  }

  const updates: Array<Record<string, unknown>> = [];
  let skippedLocked = 0;
  let enrichedOfficialGxt = 0;
  let enrichedGameplayPt = 0;
  let structuredAttrsUpdated = 0;

  for (const ent of entities) {
    if (ent.confidence === 'editorial') {
      skippedLocked += 1;
      continue;
    }

    const locks = ent.field_locks ?? {};
    const existingAttrs = ent.attributes ?? {};

    // Extract structured attributes first
    const { newAttrs, cleanedSummary, changed: attrsChanged } = extractStructuredAttributes(
      ent.name_en,
      ent.summary_pt_br,
      ent.guide_notes_pt_br,
      existingAttrs,
    );

    // Try official GXT PT-BR matching (multi-strategy)
    let officialMatch: OfficialGxtMatch | null = null;
    let matchedPrefix: string | null = null;

    // Strategy A: rage_hash_32 direct lookup
    if (ent.rage_hash_32 != null) {
      const hit = ptByHash.get(ent.rage_hash_32);
      if (hit) {
        officialMatch = {
          ptBr: hit.text.trim(),
          en: ent.name_en,
          hashU32: hit.hash_u32,
          hashHex: hit.hash_hex,
          keyName: hit.key_name,
        };
      }
    }

    // Strategy B: gxt_key_name direct lookup
    if (!officialMatch && typeof existingAttrs.gxt_key_name === 'string') {
      const hit = ptByKeyName.get(existingAttrs.gxt_key_name.toLowerCase());
      if (hit) {
        officialMatch = {
          ptBr: hit.text.trim(),
          en: ent.name_en,
          hashU32: hit.hash_u32,
          hashHex: hit.hash_hex,
          keyName: hit.key_name,
        };
      }
    }

    // Strategy C: normalized exact EN lookup
    if (!officialMatch) {
      const normEn = normalizeLabel(ent.name_en);
      officialMatch = enNormToOfficial.get(normEn) ?? null;
    }

    // Strategy D: stripped quotes / parens / rarity / prefix lookup
    if (!officialMatch) {
      for (const cand of stripDecorators(ent.name_en)) {
        const hit = enNormToOfficial.get(normalizeLabel(cand));
        if (hit) {
          officialMatch = hit;
          break;
        }
      }
    }

    // Strategy E: vehicle manufacturer stripping ("Declasse Vamos" -> lookup "Vamos" -> "Declasse <PT>")
    if (!officialMatch) {
      const mfg = MANUFACTURER_RE.exec(ent.name_en.trim());
      if (mfg && mfg[1] && mfg[2]) {
        const modelHit = enNormToOfficial.get(normalizeLabel(mfg[2]));
        if (modelHit) {
          officialMatch = modelHit;
          matchedPrefix = mfg[1];
        }
      }
    }

    let nextNamePt = ent.name_pt_br;
    let nextConfidence = ent.confidence;
    let nextRageHash32 = ent.rage_hash_32;
    let nextRageHash64: string | undefined;
    let nameChanged = false;

    if (!locks.name_pt_br) {
      if (officialMatch) {
        const candidatePt = matchedPrefix
          ? `${matchedPrefix} ${officialMatch.ptBr}`
          : officialMatch.ptBr;
        if (
          ent.name_pt_br !== candidatePt ||
          ent.rage_hash_32 !== officialMatch.hashU32 ||
          ent.confidence !== 'official_dump'
        ) {
          nextNamePt = candidatePt;
          nextConfidence = 'official_dump';
          nextRageHash32 = officialMatch.hashU32;
          nextRageHash64 = officialMatch.hashHex;
          newAttrs.gxt_key_name = officialMatch.keyName;
          newAttrs.gxt_hash_hex = officialMatch.hashHex;
          nameChanged = true;
          enrichedOfficialGxt += 1;
        }
      } else if (ent.name_pt_br === ent.name_en) {
        // Strategy F: deterministic PT-BR gameplay label fallback (preserving name_en!)
        const fallbackPt = applyGameplayPtFallback(ent.name_en);
        if (fallbackPt && fallbackPt !== ent.name_pt_br) {
          nextNamePt = fallbackPt;
          nameChanged = true;
          enrichedGameplayPt += 1;
        }
      }
    } else if (officialMatch) {
      skippedLocked += 1;
    }

    if (attrsChanged) structuredAttrsUpdated += 1;

    if (!nameChanged && !attrsChanged) continue;

    const patch: Record<string, unknown> = {
      id: ent.id,
      canonical_key: ent.canonical_key,
      category_id: ent.category_id,
      name_en: ent.name_en,
      name_pt_br: nextNamePt,
      summary_pt_br: cleanedSummary,
      confidence: nextConfidence,
      rage_hash_32: nextRageHash32,
      attributes: newAttrs,
    };
    if (nextRageHash64) {
      patch.rage_hash_64 = nextRageHash64;
    }
    updates.push(patch);
  }

  const BATCH = 500;
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH);
    const { error } = await supabase
      .schema('catalog')
      .from('entities')
      .upsert(chunk, { onConflict: 'id' });
    if (error) throw error;
  }

  await supabase.schema('catalog').from('sync_runs').insert({
    source_name: 'dump_rage9_gxt_psin_v2',
    status: 'succeeded',
    inserted_count: 0,
    updated_count: updates.length,
    deprecated_count: 0,
    finished_at: new Date().toISOString(),
  });

  return {
    gxtPairsLoaded: enNormToOfficial.size,
    gxtKeysLoaded: ptByKeyName.size,
    entitiesScanned: entities.length,
    enrichedOfficialGxt,
    enrichedGameplayPt,
    structuredAttrsUpdated,
    totalUpdated: updates.length,
    skippedLocked,
  };
}
