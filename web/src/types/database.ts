export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type RegionType = 'county' | 'region' | 'district';
export type HubTab = 'jason_lucia' | 'mapa' | 'registro' | 'progresso' | 'ajuda';
export type CategoryGroupSlug =
  | 'story_tasks'
  | 'exploration_activities'
  | 'discovery'
  | 'encyclopedia_only';
export type ProtagonistReq = 'any' | 'jason' | 'lucia' | 'both';
export type EntityConfidence =
  | 'editorial'
  | 'official_dump'
  | 'corroborated'
  | 'community';
export type ExternalSourceName =
  | 'dump_rage9'
  | 'gtadb'
  | 'gtavimap'
  | 'gta6help'
  | 'open_gta6_map'
  | 'editorial';
export type SyncRunStatus = 'running' | 'no_change' | 'succeeded' | 'failed';
export type SnapshotArtifactName =
  | 'core-catalog.json'
  | 'map-pins.json'
  | 'pt-br-strings.json';

export type ConsolePlatform = 'ps5' | 'xbox';
export type PreferredMapMode = 'full' | 'progress';
export type CharacterSlug = 'jason' | 'lucia';
export type CriminalProfile =
  | 'professional'
  | 'hardened'
  | 'brutal'
  | 'violent'
  | 'psycho'
  | 'irredeemable';
export type ProgressStatus =
  | 'discovered'
  | 'in_progress'
  | 'completed'
  | 'skipped';
export type SyncSource =
  | 'manual'
  | 'vlm_ocr'
  | 'natural_input'
  | 'psn_api'
  | 'ps5_save';

export interface Database {
  catalog: {
    Tables: {
      regions: {
        Row: {
          id: string;
          slug: string;
          region_type: RegionType;
          parent_id: string | null;
          name_en: string;
          name_pt_br: string;
          bounds_json: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          region_type: RegionType;
          parent_id?: string | null;
          name_en: string;
          name_pt_br: string;
          bounds_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['catalog']['Tables']['regions']['Insert']>;
        Relationships: [];
      };
      ui_sections: {
        Row: {
          id: string;
          slug: string;
          parent_slug: string | null;
          hub_tab: HubTab;
          display_order: number;
          name_pt_br: string;
          name_en: string;
          card_index: number | null;
          icon_key: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          parent_slug?: string | null;
          hub_tab: HubTab;
          display_order?: number;
          name_pt_br: string;
          name_en: string;
          card_index?: number | null;
          icon_key: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['catalog']['Tables']['ui_sections']['Insert']>;
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          slug: string;
          group_slug: CategoryGroupSlug;
          ui_section_id: string | null;
          name_en: string;
          name_pt_br: string;
          counts_for_100: boolean;
          required_for_100: number | null;
          total_in_game: number;
          is_all_or_nothing: boolean;
          icon_key: string;
          color_hex: string;
          default_map_visible: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          group_slug: CategoryGroupSlug;
          ui_section_id?: string | null;
          name_en: string;
          name_pt_br: string;
          counts_for_100?: boolean;
          required_for_100?: number | null;
          total_in_game?: number;
          is_all_or_nothing?: boolean;
          icon_key: string;
          color_hex?: string;
          default_map_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['catalog']['Tables']['categories']['Insert']>;
        Relationships: [];
      };
      entities: {
        Row: {
          id: string;
          canonical_key: string;
          rage_hash_32: number | null;
          rage_hash_64: string | null;
          category_id: string;
          region_id: string | null;
          parent_set_id: string | null;
          name_en: string;
          name_pt_br: string;
          summary_pt_br: string;
          guide_notes_pt_br: string;
          min_chapter: number;
          expires_chapter: number | null;
          is_missable: boolean;
          protagonist_req: ProtagonistReq;
          confidence: EntityConfidence;
          field_locks: Record<string, boolean>;
          attributes: Record<string, Json>;
          media_refs: Record<string, Json>;
          is_active: boolean;
          merged_into_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          canonical_key: string;
          rage_hash_32?: number | null;
          rage_hash_64?: string | null;
          category_id: string;
          region_id?: string | null;
          parent_set_id?: string | null;
          name_en: string;
          name_pt_br: string;
          summary_pt_br?: string;
          guide_notes_pt_br?: string;
          min_chapter?: number;
          expires_chapter?: number | null;
          is_missable?: boolean;
          protagonist_req?: ProtagonistReq;
          confidence?: EntityConfidence;
          field_locks?: Record<string, boolean>;
          attributes?: Record<string, Json>;
          media_refs?: Record<string, Json>;
          is_active?: boolean;
          merged_into_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['catalog']['Tables']['entities']['Insert']>;
        Relationships: [];
      };
      map_pins: {
        Row: {
          id: string;
          entity_id: string;
          x_meters: number;
          y_meters: number;
          z_meters: number | null;
          real_lat: number | null;
          real_lng: number | null;
          pin_note_pt_br: string | null;
          is_primary: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          entity_id: string;
          x_meters: number;
          y_meters: number;
          z_meters?: number | null;
          real_lat?: number | null;
          real_lng?: number | null;
          pin_note_pt_br?: string | null;
          is_primary?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['catalog']['Tables']['map_pins']['Insert']>;
        Relationships: [];
      };
      entity_external_refs: {
        Row: {
          source_name: ExternalSourceName;
          external_key: string;
          entity_id: string;
          license_tag: string;
          source_sha: string | null;
          last_seen_at: string;
        };
        Insert: {
          source_name: ExternalSourceName;
          external_key: string;
          entity_id: string;
          license_tag: string;
          source_sha?: string | null;
          last_seen_at?: string;
        };
        Update: Partial<
          Database['catalog']['Tables']['entity_external_refs']['Insert']
        >;
        Relationships: [];
      };
      sync_runs: {
        Row: {
          id: string;
          source_name: string;
          commit_sha: string | null;
          etag: string | null;
          status: SyncRunStatus;
          inserted_count: number;
          updated_count: number;
          deprecated_count: number;
          error_log: string | null;
          started_at: string;
          finished_at: string | null;
        };
        Insert: {
          id?: string;
          source_name: string;
          commit_sha?: string | null;
          etag?: string | null;
          status?: SyncRunStatus;
          inserted_count?: number;
          updated_count?: number;
          deprecated_count?: number;
          error_log?: string | null;
          started_at?: string;
          finished_at?: string | null;
        };
        Update: Partial<Database['catalog']['Tables']['sync_runs']['Insert']>;
        Relationships: [];
      };
      snapshot_releases: {
        Row: {
          id: string;
          version: string;
          bundle_name: SnapshotArtifactName;
          storage_path: string;
          sha256: string;
          byte_size: number;
          is_current: boolean;
          published_at: string;
        };
        Insert: {
          id?: string;
          version: string;
          bundle_name: SnapshotArtifactName;
          storage_path: string;
          sha256: string;
          byte_size?: number;
          is_current?: boolean;
          published_at?: string;
        };
        Update: Partial<
          Database['catalog']['Tables']['snapshot_releases']['Insert']
        >;
        Relationships: [];
      };
    };
    Views: {
      v_active_entities: {
        Row: {
          id: string;
          canonical_key: string;
          rage_hash_32: number | null;
          rage_hash_64: string | null;
          category_id: string;
          category_slug: string;
          region_id: string | null;
          region_slug: string | null;
          parent_set_id: string | null;
          name_en: string;
          name_pt_br: string;
          summary_pt_br: string;
          guide_notes_pt_br: string;
          min_chapter: number;
          expires_chapter: number | null;
          is_missable: boolean;
          protagonist_req: ProtagonistReq;
          confidence: EntityConfidence;
          attributes: Record<string, Json>;
          media_refs: Record<string, Json>;
        };
        Relationships: [];
      };
      v_active_map_pins: {
        Row: {
          pin_id: string;
          entity_id: string;
          canonical_key: string;
          category_id: string;
          category_slug: string;
          icon_key: string;
          color_hex: string;
          counts_for_100: boolean;
          name_pt_br: string;
          name_en: string;
          min_chapter: number;
          expires_chapter: number | null;
          is_missable: boolean;
          protagonist_req: ProtagonistReq;
          x_meters: number;
          y_meters: number;
          z_meters: number | null;
          real_lat: number | null;
          real_lng: number | null;
          pin_note_pt_br: string | null;
          is_primary: boolean;
        };
        Relationships: [];
      };
    };
    Functions: {
      merge_entities: {
        Args: {
          p_source_id: string;
          p_target_id: string;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
  tracker: {
    Tables: {
      user_profiles: {
        Row: {
          user_id: string;
          display_name: string;
          locale: string;
          platform: ConsolePlatform;
          psn_online_id: string | null;
          preferred_map_mode: PreferredMapMode;
          hide_completed_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name?: string;
          locale?: string;
          platform?: ConsolePlatform;
          psn_online_id?: string | null;
          preferred_map_mode?: PreferredMapMode;
          hide_completed_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['user_profiles']['Insert']
        >;
        Relationships: [];
      };
      playthroughs: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          spoiler_chapter_cap: number;
          relationship_tier: number;
          family_savings_usd: number;
          abe_fee_paid: boolean;
          playtime_minutes: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name?: string;
          spoiler_chapter_cap?: number;
          relationship_tier?: number;
          family_savings_usd?: number;
          abe_fee_paid?: boolean;
          playtime_minutes?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['playthroughs']['Insert']
        >;
        Relationships: [];
      };
      protagonist_states: {
        Row: {
          playthrough_id: string;
          character_slug: CharacterSlug;
          user_id: string;
          criminal_profile: CriminalProfile;
          cash_on_hand_usd: number;
          height_cm: number | null;
          weight_kg: number | null;
          sleep_state: string;
          nutrition_state: string;
          calories_state: string;
          physique_state: string;
          musculature_state: string;
          body_fat_state: string;
          strength_level: number;
          cardio_level: number;
          focus_level: number;
          heat_notes: string;
          equipped_loadout: Record<string, Json>;
          perm_boosts_done: Json[];
          favorite_vehicle: string;
          favorite_weapon: string;
          money_spent_usd: number;
          buckme_earned_usd: number;
          cash_earned_usd: number;
          updated_at: string;
        };
        Insert: {
          playthrough_id: string;
          character_slug: CharacterSlug;
          user_id: string;
          criminal_profile?: CriminalProfile;
          cash_on_hand_usd?: number;
          height_cm?: number | null;
          weight_kg?: number | null;
          sleep_state?: string;
          nutrition_state?: string;
          calories_state?: string;
          physique_state?: string;
          musculature_state?: string;
          body_fat_state?: string;
          strength_level?: number;
          cardio_level?: number;
          focus_level?: number;
          heat_notes?: string;
          equipped_loadout?: Record<string, Json>;
          perm_boosts_done?: Json[];
          favorite_vehicle?: string;
          favorite_weapon?: string;
          money_spent_usd?: number;
          buckme_earned_usd?: number;
          cash_earned_usd?: number;
          updated_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['protagonist_states']['Insert']
        >;
        Relationships: [];
      };
      save_slots: {
        Row: {
          id: string;
          playthrough_id: string;
          user_id: string;
          slot_number: number;
          chapter_num: number;
          label: string;
          is_critical_checkpoint: boolean;
          notes: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          playthrough_id: string;
          user_id: string;
          slot_number: number;
          chapter_num?: number;
          label?: string;
          is_critical_checkpoint?: boolean;
          notes?: string;
          updated_at?: string;
        };
        Update: Partial<Database['tracker']['Tables']['save_slots']['Insert']>;
        Relationships: [];
      };
      user_progress: {
        Row: {
          playthrough_id: string;
          entity_id: string;
          user_id: string;
          status: ProgressStatus;
          numeric_value: number | null;
          protagonist_attributed: 'jason' | 'lucia' | 'both' | null;
          sync_source: SyncSource;
          updated_at: string;
        };
        Insert: {
          playthrough_id: string;
          entity_id: string;
          user_id: string;
          status?: ProgressStatus;
          numeric_value?: number | null;
          protagonist_attributed?: 'jason' | 'lucia' | 'both' | null;
          sync_source?: SyncSource;
          updated_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['user_progress']['Insert']
        >;
        Relationships: [];
      };
      stat_snapshots: {
        Row: {
          id: string;
          playthrough_id: string;
          user_id: string;
          scope: 'general' | 'jason' | 'lucia';
          captured_at: string;
          metrics_json: Record<string, Json>;
          source: 'manual' | 'vlm_ocr' | 'ps5_save';
          created_at: string;
        };
        Insert: {
          id?: string;
          playthrough_id: string;
          user_id: string;
          scope: 'general' | 'jason' | 'lucia';
          captured_at?: string;
          metrics_json?: Record<string, Json>;
          source?: 'manual' | 'vlm_ocr' | 'ps5_save';
          created_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['stat_snapshots']['Insert']
        >;
        Relationships: [];
      };
      sync_audit_logs: {
        Row: {
          id: string;
          playthrough_id: string;
          user_id: string;
          sync_source: SyncSource;
          diff_payload: Record<string, Json>;
          rolled_back_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          playthrough_id: string;
          user_id: string;
          sync_source: SyncSource;
          diff_payload?: Record<string, Json>;
          rolled_back_at?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database['tracker']['Tables']['sync_audit_logs']['Insert']
        >;
        Relationships: [];
      };
    };
    Views: {
      v_completion_100_summary: {
        Row: {
          playthrough_id: string;
          user_id: string;
          category_id: string;
          category_slug: string;
          group_slug: CategoryGroupSlug;
          name_pt_br: string;
          name_en: string;
          icon_key: string;
          required_for_100: number;
          total_in_game: number;
          is_all_or_nothing: boolean;
          slack_available: number;
          completed_count: number;
          progress_pct: number;
          is_requirement_met: boolean;
        };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
