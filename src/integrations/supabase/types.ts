export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          behavioral_vector: Json
          browser_fingerprint: string
          created_at: string
          device_ip: string
          id: string
          identity_hash: string
          last_heartbeat: string
          session_id: string
          user_agent: string | null
        }
        Insert: {
          behavioral_vector?: Json
          browser_fingerprint?: string
          created_at?: string
          device_ip: string
          id?: string
          identity_hash?: string
          last_heartbeat?: string
          session_id: string
          user_agent?: string | null
        }
        Update: {
          behavioral_vector?: Json
          browser_fingerprint?: string
          created_at?: string
          device_ip?: string
          id?: string
          identity_hash?: string
          last_heartbeat?: string
          session_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      chladni_flower_vault: {
        Row: {
          created_at: string
          fingerprint_hash: string
          flower_id: string
          id: string
          identity_hash: string
          session_duration: number
          session_events: number
          signature: string | null
        }
        Insert: {
          created_at?: string
          fingerprint_hash?: string
          flower_id: string
          id?: string
          identity_hash: string
          session_duration?: number
          session_events?: number
          signature?: string | null
        }
        Update: {
          created_at?: string
          fingerprint_hash?: string
          flower_id?: string
          id?: string
          identity_hash?: string
          session_duration?: number
          session_events?: number
          signature?: string | null
        }
        Relationships: []
      }
      credit_balances: {
        Row: {
          balance: number
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          type?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      developers: {
        Row: {
          company: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_pairings: {
        Row: {
          certificates_earned: Json
          created_at: string
          current_cycle: number
          device_hash: string
          device_name: string
          id: string
          identity_hash: string
          is_primary: boolean
          last_seen: string
          paired_at: string
        }
        Insert: {
          certificates_earned?: Json
          created_at?: string
          current_cycle?: number
          device_hash: string
          device_name?: string
          id?: string
          identity_hash: string
          is_primary?: boolean
          last_seen?: string
          paired_at?: string
        }
        Update: {
          certificates_earned?: Json
          created_at?: string
          current_cycle?: number
          device_hash?: string
          device_name?: string
          id?: string
          identity_hash?: string
          is_primary?: boolean
          last_seen?: string
          paired_at?: string
        }
        Relationships: []
      }
      edna_chain_snapshots: {
        Row: {
          account_id: string
          chain_export: Json
          created_at: string
          id: number
          ledger_head: string | null
          session_id: string
        }
        Insert: {
          account_id: string
          chain_export: Json
          created_at?: string
          id?: never
          ledger_head?: string | null
          session_id: string
        }
        Update: {
          account_id?: string
          chain_export?: Json
          created_at?: string
          id?: never
          ledger_head?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edna_chain_snapshots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["account_id"]
          },
        ]
      }
      edna_devices: {
        Row: {
          account_id: string
          created_at: string
          device_label: string
          id: string
          public_fingerprint: string
        }
        Insert: {
          account_id: string
          created_at?: string
          device_label?: string
          id?: string
          public_fingerprint?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          device_label?: string
          id?: string
          public_fingerprint?: string
        }
        Relationships: [
          {
            foreignKeyName: "edna_devices_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["account_id"]
          },
        ]
      }
      edna_events: {
        Row: {
          created_at: string
          edna_hash: string
          id: number
          liveness: number
          platform: string
          session_id: string
        }
        Insert: {
          created_at?: string
          edna_hash: string
          id?: number
          liveness: number
          platform: string
          session_id: string
        }
        Update: {
          created_at?: string
          edna_hash?: string
          id?: number
          liveness?: number
          platform?: string
          session_id?: string
        }
        Relationships: []
      }
      edna_linked_devices: {
        Row: {
          account_id: string
          created_at: string
          device_label: string
          endorsed_at: string
          endorsed_by_x: string
          endorsement_sig: string
          id: string
          key_x: string
          key_y: string
          merged_account_id: string | null
        }
        Insert: {
          account_id: string
          created_at?: string
          device_label: string
          endorsed_at: string
          endorsed_by_x: string
          endorsement_sig: string
          id?: string
          key_x: string
          key_y: string
          merged_account_id?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string
          device_label?: string
          endorsed_at?: string
          endorsed_by_x?: string
          endorsement_sig?: string
          id?: string
          key_x?: string
          key_y?: string
          merged_account_id?: string | null
        }
        Relationships: []
      }
      edna_mcp_accounts: {
        Row: {
          account_id: string
          balance: number
          created_at: string
          handle: string | null
          key_hash: string
          ledger_count: number
          ledger_head: string | null
          ledger_state: Json
          licenses: Json
          locked_until: number
          login_fails: number
          quarantined: boolean
          revision: number
          updated_at: string
          usage_count: number
        }
        Insert: {
          account_id: string
          balance?: number
          created_at?: string
          handle?: string | null
          key_hash: string
          ledger_count?: number
          ledger_head?: string | null
          ledger_state?: Json
          licenses?: Json
          locked_until?: number
          login_fails?: number
          quarantined?: boolean
          revision?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          account_id?: string
          balance?: number
          created_at?: string
          handle?: string | null
          key_hash?: string
          ledger_count?: number
          ledger_head?: string | null
          ledger_state?: Json
          licenses?: Json
          locked_until?: number
          login_fails?: number
          quarantined?: boolean
          revision?: number
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      edna_mcp_ledger_entries: {
        Row: {
          account_id: string
          created_at: string
          entry: Json
          i: number
        }
        Insert: {
          account_id: string
          created_at?: string
          entry: Json
          i: number
        }
        Update: {
          account_id?: string
          created_at?: string
          entry?: Json
          i?: number
        }
        Relationships: [
          {
            foreignKeyName: "edna_mcp_ledger_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "edna_mcp_accounts"
            referencedColumns: ["account_id"]
          },
        ]
      }
      edna_mcp_sessions: {
        Row: {
          session_id: string
          state: Json
          updated_at: string
        }
        Insert: {
          session_id: string
          state?: Json
          updated_at?: string
        }
        Update: {
          session_id?: string
          state?: Json
          updated_at?: string
        }
        Relationships: []
      }
      edna_mcp_signups: {
        Row: {
          day: string
          day_count: number
          first_at: string
          ip: string
          total: number
        }
        Insert: {
          day: string
          day_count?: number
          first_at?: string
          ip: string
          total?: number
        }
        Update: {
          day?: string
          day_count?: number
          first_at?: string
          ip?: string
          total?: number
        }
        Relationships: []
      }
      edna_oauth_links: {
        Row: {
          account_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      edna_operations: {
        Row: {
          checked_at: string
          code: string
          key: string
          status: string
        }
        Insert: {
          checked_at?: string
          code: string
          key: string
          status: string
        }
        Update: {
          checked_at?: string
          code?: string
          key?: string
          status?: string
        }
        Relationships: []
      }
      edna_pair_requests: {
        Row: {
          created_at: string
          pair_key: string
          submitted_by: string[]
        }
        Insert: {
          created_at?: string
          pair_key: string
          submitted_by?: string[]
        }
        Update: {
          created_at?: string
          pair_key?: string
          submitted_by?: string[]
        }
        Relationships: []
      }
      edna_payment_events: {
        Row: {
          account_id: string | null
          attempts: number
          created_at: string
          error_code: string | null
          event_id: string
          event_type: string
          object_id: string
          payload: Json
          status: string
          updated_at: string
        }
        Insert: {
          account_id?: string | null
          attempts?: number
          created_at?: string
          error_code?: string | null
          event_id: string
          event_type: string
          object_id: string
          payload: Json
          status?: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          attempts?: number
          created_at?: string
          error_code?: string | null
          event_id?: string
          event_type?: string
          object_id?: string
          payload?: Json
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      edna_usage_events: {
        Row: {
          account_id: string
          balance_after: number | null
          charged: number
          created_at: string
          id: number
          session_id: string
          tool: string
        }
        Insert: {
          account_id: string
          balance_after?: number | null
          charged?: number
          created_at?: string
          id?: never
          session_id?: string
          tool?: string
        }
        Update: {
          account_id?: string
          balance_after?: number | null
          charged?: number
          created_at?: string
          id?: never
          session_id?: string
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "edna_usage_events_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["account_id"]
          },
        ]
      }
      epsychograms: {
        Row: {
          adaptation_rate: number
          chladni_modes_summary: Json
          cognitive_rhythm: number
          created_at: string
          dominant_frequencies: Json
          emotional_stability: number
          flow_coherence: number
          harmonic_ratios: Json
          id: string
          identity_hash: string
          proof_hash: string | null
          psycho_vector: number[]
          resonance_pattern: Json
          signature: string | null
          signed_at: string | null
          stress_resonance: number
          visit_count_in_week: number
          week_end: string
          week_start: string
        }
        Insert: {
          adaptation_rate?: number
          chladni_modes_summary?: Json
          cognitive_rhythm?: number
          created_at?: string
          dominant_frequencies?: Json
          emotional_stability?: number
          flow_coherence?: number
          harmonic_ratios?: Json
          id?: string
          identity_hash: string
          proof_hash?: string | null
          psycho_vector?: number[]
          resonance_pattern?: Json
          signature?: string | null
          signed_at?: string | null
          stress_resonance?: number
          visit_count_in_week?: number
          week_end: string
          week_start: string
        }
        Update: {
          adaptation_rate?: number
          chladni_modes_summary?: Json
          cognitive_rhythm?: number
          created_at?: string
          dominant_frequencies?: Json
          emotional_stability?: number
          flow_coherence?: number
          harmonic_ratios?: Json
          id?: string
          identity_hash?: string
          proof_hash?: string | null
          psycho_vector?: number[]
          resonance_pattern?: Json
          signature?: string | null
          signed_at?: string | null
          stress_resonance?: number
          visit_count_in_week?: number
          week_end?: string
          week_start?: string
        }
        Relationships: []
      }
      genesis_progress: {
        Row: {
          confidence: number
          created_at: string
          cross_cycle_match: number
          current_cycle: number
          cycle_data: Json
          envelope: Json | null
          id: string
          identity_hash: string
          is_genesis_ready: boolean
          match_rate: number
          phase: string
          total_visits: number
          unique_days: string[]
          updated_at: string
        }
        Insert: {
          confidence?: number
          created_at?: string
          cross_cycle_match?: number
          current_cycle?: number
          cycle_data?: Json
          envelope?: Json | null
          id?: string
          identity_hash: string
          is_genesis_ready?: boolean
          match_rate?: number
          phase?: string
          total_visits?: number
          unique_days?: string[]
          updated_at?: string
        }
        Update: {
          confidence?: number
          created_at?: string
          cross_cycle_match?: number
          current_cycle?: number
          cycle_data?: Json
          envelope?: Json | null
          id?: string
          identity_hash?: string
          is_genesis_ready?: boolean
          match_rate?: number
          phase?: string
          total_visits?: number
          unique_days?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      genesis_visits: {
        Row: {
          api_key_id: string | null
          created_at: string
          cycle_number: number
          day_of_week: number
          hour_of_day: number
          id: string
          identity_hash: string
          match_score: number
          raw_vector: Json
          session_duration: number
          source: string
          vector: Json
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string
          cycle_number?: number
          day_of_week?: number
          hour_of_day?: number
          id?: string
          identity_hash: string
          match_score?: number
          raw_vector?: Json
          session_duration?: number
          source?: string
          vector?: Json
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          cycle_number?: number
          day_of_week?: number
          hour_of_day?: number
          id?: string
          identity_hash?: string
          match_score?: number
          raw_vector?: Json
          session_duration?: number
          source?: string
          vector?: Json
        }
        Relationships: [
          {
            foreignKeyName: "genesis_visits_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      handle_links: {
        Row: {
          created_at: string
          handle: string
          heart_bloom_id: string
          id: string
          platform: string
          proof_signature: string
          proof_url: string | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          handle: string
          heart_bloom_id: string
          id?: string
          platform: string
          proof_signature: string
          proof_url?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          handle?: string
          heart_bloom_id?: string
          id?: string
          platform?: string
          proof_signature?: string
          proof_url?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      license_entitlements: {
        Row: {
          account_id: string
          created_at: string
          id: string
          status: string
          tier: string
          valid_until: string | null
        }
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          status?: string
          tier: string
          valid_until?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          status?: string
          tier?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "license_entitlements_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["account_id"]
          },
        ]
      }
      openos_access_tokens: {
        Row: {
          account_id: string
          client_id: string
          created_at: string
          expires_at: string
          scope: string
          token_hash: string
        }
        Insert: {
          account_id: string
          client_id: string
          created_at?: string
          expires_at?: string
          scope?: string
          token_hash: string
        }
        Update: {
          account_id?: string
          client_id?: string
          created_at?: string
          expires_at?: string
          scope?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "openos_access_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "openos_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      openos_auth_requests: {
        Row: {
          account_id: string | null
          client_id: string
          code: string | null
          code_used: boolean
          created_at: string
          expires_at: string
          handle_norm: string | null
          id: string
          redirect_uri: string
          scope: string
          state: string | null
          verify_attempts: number
          verify_streak: number
        }
        Insert: {
          account_id?: string | null
          client_id: string
          code?: string | null
          code_used?: boolean
          created_at?: string
          expires_at?: string
          handle_norm?: string | null
          id: string
          redirect_uri: string
          scope?: string
          state?: string | null
          verify_attempts?: number
          verify_streak?: number
        }
        Update: {
          account_id?: string | null
          client_id?: string
          code?: string | null
          code_used?: boolean
          created_at?: string
          expires_at?: string
          handle_norm?: string | null
          id?: string
          redirect_uri?: string
          scope?: string
          state?: string | null
          verify_attempts?: number
          verify_streak?: number
        }
        Relationships: [
          {
            foreignKeyName: "openos_auth_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "openos_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      openos_clients: {
        Row: {
          client_id: string
          client_secret_hash: string
          created_at: string
          name: string
          redirect_uris: string[]
        }
        Insert: {
          client_id: string
          client_secret_hash: string
          created_at?: string
          name: string
          redirect_uris: string[]
        }
        Update: {
          client_id?: string
          client_secret_hash?: string
          created_at?: string
          name?: string
          redirect_uris?: string[]
        }
        Relationships: []
      }
      openos_signing_keys: {
        Row: {
          created_at: string
          jwk: Json
          kid: string
        }
        Insert: {
          created_at?: string
          jwk: Json
          kid: string
        }
        Update: {
          created_at?: string
          jwk?: Json
          kid?: string
        }
        Relationships: []
      }
      paired_edna_vectors: {
        Row: {
          created_at: string
          device_hash: string
          edna_name: string | null
          id: string
          identity_hash: string
          match_score: number
          raw_vector: Json
          updated_at: string
          weighted_vector: Json
        }
        Insert: {
          created_at?: string
          device_hash: string
          edna_name?: string | null
          id?: string
          identity_hash: string
          match_score?: number
          raw_vector?: Json
          updated_at?: string
          weighted_vector?: Json
        }
        Update: {
          created_at?: string
          device_hash?: string
          edna_name?: string | null
          id?: string
          identity_hash?: string
          match_score?: number
          raw_vector?: Json
          updated_at?: string
          weighted_vector?: Json
        }
        Relationships: []
      }
      pairing_requests: {
        Row: {
          accepted_by_device: string | null
          created_at: string
          device_hash: string
          device_name: string
          expires_at: string
          id: string
          identity_hash: string
          pairing_code: string
          status: string
        }
        Insert: {
          accepted_by_device?: string | null
          created_at?: string
          device_hash: string
          device_name?: string
          expires_at?: string
          id?: string
          identity_hash: string
          pairing_code: string
          status?: string
        }
        Update: {
          accepted_by_device?: string | null
          created_at?: string
          device_hash?: string
          device_name?: string
          expires_at?: string
          id?: string
          identity_hash?: string
          pairing_code?: string
          status?: string
        }
        Relationships: []
      }
      platforms: {
        Row: {
          contact_email: string | null
          created_at: string
          display_name: string
          dns_challenge: string
          domain: string
          id: string
          public_key: string
          verified: boolean
          verified_at: string | null
        }
        Insert: {
          contact_email?: string | null
          created_at?: string
          display_name: string
          dns_challenge: string
          domain: string
          id?: string
          public_key: string
          verified?: boolean
          verified_at?: string | null
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          display_name?: string
          dns_challenge?: string
          domain?: string
          id?: string
          public_key?: string
          verified?: boolean
          verified_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_id: string
          app_version: string
          created_at: string
          handle: string
          updated_at: string
        }
        Insert: {
          account_id: string
          app_version?: string
          created_at?: string
          handle?: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          app_version?: string
          created_at?: string
          handle?: string
          updated_at?: string
        }
        Relationships: []
      }
      recovery_attempts: {
        Row: {
          confidence: number
          created_at: string
          device_hash: string
          duration_seconds: number
          flowers_generated: number
          flowers_matched: number
          id: string
          matched_identity: string | null
          status: string
        }
        Insert: {
          confidence?: number
          created_at?: string
          device_hash: string
          duration_seconds?: number
          flowers_generated?: number
          flowers_matched?: number
          id?: string
          matched_identity?: string | null
          status?: string
        }
        Update: {
          confidence?: number
          created_at?: string
          device_hash?: string
          duration_seconds?: number
          flowers_generated?: number
          flowers_matched?: number
          id?: string
          matched_identity?: string | null
          status?: string
        }
        Relationships: []
      }
      session_proofs: {
        Row: {
          account_ref: string
          block_index: number
          created_at: string
          entropy_hash: string
          id: number
          liveness: number
          prev_hash: string
          proof_hash: string
          session_nonce: string
        }
        Insert: {
          account_ref: string
          block_index: number
          created_at?: string
          entropy_hash: string
          id?: number
          liveness?: number
          prev_hash: string
          proof_hash: string
          session_nonce: string
        }
        Update: {
          account_ref?: string
          block_index?: number
          created_at?: string
          entropy_hash?: string
          id?: number
          liveness?: number
          prev_hash?: string
          proof_hash?: string
          session_nonce?: string
        }
        Relationships: []
      }
      stress_test_weeks: {
        Row: {
          accuracy_trend: number
          average_recognition_ms: number
          best_recognition_ms: number
          chladni_accuracy: number
          created_at: string
          edna_accuracy: number
          id: string
          identity_hash: string
          overall_accuracy: number
          pattern_improvements: Json
          proof_hash: string | null
          psycho_accuracy: number
          tests_completed: number
          tests_passed: number
          updated_at: string
          week_start: string
          worst_recognition_ms: number
        }
        Insert: {
          accuracy_trend?: number
          average_recognition_ms?: number
          best_recognition_ms?: number
          chladni_accuracy?: number
          created_at?: string
          edna_accuracy?: number
          id?: string
          identity_hash: string
          overall_accuracy?: number
          pattern_improvements?: Json
          proof_hash?: string | null
          psycho_accuracy?: number
          tests_completed?: number
          tests_passed?: number
          updated_at?: string
          week_start: string
          worst_recognition_ms?: number
        }
        Update: {
          accuracy_trend?: number
          average_recognition_ms?: number
          best_recognition_ms?: number
          chladni_accuracy?: number
          created_at?: string
          edna_accuracy?: number
          id?: string
          identity_hash?: string
          overall_accuracy?: number
          pattern_improvements?: Json
          proof_hash?: string | null
          psycho_accuracy?: number
          tests_completed?: number
          tests_passed?: number
          updated_at?: string
          week_start?: string
          worst_recognition_ms?: number
        }
        Relationships: []
      }
      stress_tests: {
        Row: {
          chladni_matched: boolean
          chladni_similarity: number
          created_at: string
          edna_similarity: number
          edna_vector_matched: boolean
          error_analysis: Json
          id: string
          identity_hash: string
          overall_accuracy: number
          passed: boolean
          psycho_similarity: number
          psycho_vector_matched: boolean
          recognition_time_ms: number
          test_number: number
          week_start: string
        }
        Insert: {
          chladni_matched?: boolean
          chladni_similarity?: number
          created_at?: string
          edna_similarity?: number
          edna_vector_matched?: boolean
          error_analysis?: Json
          id?: string
          identity_hash: string
          overall_accuracy?: number
          passed?: boolean
          psycho_similarity?: number
          psycho_vector_matched?: boolean
          recognition_time_ms?: number
          test_number: number
          week_start: string
        }
        Update: {
          chladni_matched?: boolean
          chladni_similarity?: number
          created_at?: string
          edna_similarity?: number
          edna_vector_matched?: boolean
          error_analysis?: Json
          id?: string
          identity_hash?: string
          overall_accuracy?: number
          passed?: boolean
          psycho_similarity?: number
          psycho_vector_matched?: boolean
          recognition_time_ms?: number
          test_number?: number
          week_start?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      verification_logs: {
        Row: {
          api_key_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          result: string
          rounds_matched: number
          rounds_total: number
          user_agent: string | null
          user_id: string
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          result: string
          rounds_matched?: number
          rounds_total?: number
          user_agent?: string | null
          user_id: string
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          result?: string
          rounds_matched?: number
          rounds_total?: number
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      web4_balances: {
        Row: {
          balance: number
          id: string
          identity_hash: string
          symbol: string
          updated_at: string
        }
        Insert: {
          balance?: number
          id?: string
          identity_hash: string
          symbol: string
          updated_at?: string
        }
        Update: {
          balance?: number
          id?: string
          identity_hash?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      web4_orders: {
        Row: {
          amount: number
          created_at: string
          filled: number
          id: string
          identity_hash: string
          pair: string
          price: number
          side: string
          signature: string
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          filled?: number
          id?: string
          identity_hash: string
          pair: string
          price: number
          side?: string
          signature?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          filled?: number
          id?: string
          identity_hash?: string
          pair?: string
          price?: number
          side?: string
          signature?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      web4_staking: {
        Row: {
          amount: number
          id: string
          identity_hash: string
          price_at_stake: number
          rewards_accrued: number
          rewards_claimed: number
          stake_signature: string
          staked_at: string
          symbol: string
          updated_at: string
        }
        Insert: {
          amount: number
          id?: string
          identity_hash: string
          price_at_stake?: number
          rewards_accrued?: number
          rewards_claimed?: number
          stake_signature?: string
          staked_at?: string
          symbol: string
          updated_at?: string
        }
        Update: {
          amount?: number
          id?: string
          identity_hash?: string
          price_at_stake?: number
          rewards_accrued?: number
          rewards_claimed?: number
          stake_signature?: string
          staked_at?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      web4_state_log: {
        Row: {
          created_at: string
          id: string
          identity_hash: string
          mutation_type: string
          payload: Json
          sig_hash: string | null
          signature: string
        }
        Insert: {
          created_at?: string
          id?: string
          identity_hash?: string
          mutation_type: string
          payload?: Json
          sig_hash?: string | null
          signature?: string
        }
        Update: {
          created_at?: string
          id?: string
          identity_hash?: string
          mutation_type?: string
          payload?: Json
          sig_hash?: string | null
          signature?: string
        }
        Relationships: []
      }
      web4_tokens: {
        Row: {
          burnable: boolean
          created_at: string
          creation_signature: string
          creator: string
          decimals: number
          id: string
          max_supply: number | null
          metadata: Json
          mintable: boolean
          name: string
          paused: boolean
          sealed: boolean
          standard: string
          symbol: string
          token_id: string
          total_supply: number
          updated_at: string
        }
        Insert: {
          burnable?: boolean
          created_at?: string
          creation_signature?: string
          creator: string
          decimals?: number
          id?: string
          max_supply?: number | null
          metadata?: Json
          mintable?: boolean
          name: string
          paused?: boolean
          sealed?: boolean
          standard?: string
          symbol: string
          token_id: string
          total_supply?: number
          updated_at?: string
        }
        Update: {
          burnable?: boolean
          created_at?: string
          creation_signature?: string
          creator?: string
          decimals?: number
          id?: string
          max_supply?: number | null
          metadata?: Json
          mintable?: boolean
          name?: string
          paused?: boolean
          sealed?: boolean
          standard?: string
          symbol?: string
          token_id?: string
          total_supply?: number
          updated_at?: string
        }
        Relationships: []
      }
      web4_transfers: {
        Row: {
          amount: number
          created_at: string
          from_identity: string
          id: string
          sig_hash: string | null
          signature: string
          symbol: string
          to_identity: string
        }
        Insert: {
          amount: number
          created_at?: string
          from_identity: string
          id?: string
          sig_hash?: string | null
          signature?: string
          symbol: string
          to_identity: string
        }
        Update: {
          amount?: number
          created_at?: string
          from_identity?: string
          id?: string
          sig_hash?: string | null
          signature?: string
          symbol?: string
          to_identity?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      deduct_credit: { Args: { p_user_id: string }; Returns: boolean }
      edna_append_entry_atomic: {
        Args: {
          p_account: string
          p_balance_delta: number
          p_entry: Json
          p_meter?: boolean
          p_new_head: string
          p_prev_head: string
        }
        Returns: string
      }
      edna_commit_account: {
        Args: {
          p_account: string
          p_event?: string
          p_patch: Json
          p_revision: number
        }
        Returns: boolean
      }
      edna_meter_included: { Args: { p_account: string }; Returns: string }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
