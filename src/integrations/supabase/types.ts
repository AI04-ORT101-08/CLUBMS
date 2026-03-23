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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      bug_reports: {
        Row: {
          created_at: string
          error_content: string
          error_explanation: string
          id: string
          report_code: string
          reporter_email: string
          reporter_name: string
          resolved_at: string | null
          screenshot_url: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          error_content: string
          error_explanation: string
          id?: string
          report_code: string
          reporter_email: string
          reporter_name: string
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_content?: string
          error_explanation?: string
          id?: string
          report_code?: string
          reporter_email?: string
          reporter_name?: string
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      club_funds: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          email_notifications_enabled: boolean
          id: string
          is_active: boolean
          last_reminder_sent_at: string | null
          name: string
          notify_all_on_create: boolean
          send_payment_reminders: boolean
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_notifications_enabled?: boolean
          id?: string
          is_active?: boolean
          last_reminder_sent_at?: string | null
          name: string
          notify_all_on_create?: boolean
          send_payment_reminders?: boolean
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_notifications_enabled?: boolean
          id?: string
          is_active?: boolean
          last_reminder_sent_at?: string | null
          name?: string
          notify_all_on_create?: boolean
          send_payment_reminders?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_funds_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_bot_data: {
        Row: {
          created_at: string
          data: Json
          data_type: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          data?: Json
          data_type: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: Json
          data_type?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      discord_links: {
        Row: {
          created_at: string
          discord_user_id: string
          discord_username: string | null
          id: string
          linked_at: string | null
          login_state: string | null
          login_state_expires_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          discord_user_id: string
          discord_username?: string | null
          id?: string
          linked_at?: string | null
          login_state?: string | null
          login_state_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discord_user_id?: string
          discord_username?: string | null
          id?: string
          linked_at?: string | null
          login_state?: string | null
          login_state_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      donations: {
        Row: {
          amount: number
          created_at: string
          expires_at: string
          id: string
          paid_at: string | null
          status: string
          transaction_code: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          expires_at: string
          id?: string
          paid_at?: string | null
          status?: string
          transaction_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string
          id?: string
          paid_at?: string | null
          status?: string
          transaction_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      event_registrations: {
        Row: {
          created_at: string
          event_id: string
          id: string
          payment_method: string | null
          payment_status: string
          quantity: number
          total_amount: number
          transaction_code: string | null
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          payment_method?: string | null
          payment_status?: string
          quantity?: number
          total_amount: number
          transaction_code?: string | null
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          payment_method?: string | null
          payment_status?: string
          quantity?: number
          total_amount?: number
          transaction_code?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          code_position: Json | null
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string
          id: string
          is_unlimited_tickets: boolean
          location: string | null
          max_participants: number | null
          qr_position: Json | null
          status: string
          template_setup_mode: string | null
          template_styles: Json | null
          thumbnail_url: string | null
          ticket_code_marker_color: string | null
          ticket_price: number | null
          ticket_qr_marker_color: string | null
          ticket_sale_end: string | null
          ticket_sale_start: string | null
          ticket_template_url: string | null
          ticket_type: string
          title: string
          updated_at: string
        }
        Insert: {
          code_position?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date: string
          id?: string
          is_unlimited_tickets?: boolean
          location?: string | null
          max_participants?: number | null
          qr_position?: Json | null
          status?: string
          template_setup_mode?: string | null
          template_styles?: Json | null
          thumbnail_url?: string | null
          ticket_code_marker_color?: string | null
          ticket_price?: number | null
          ticket_qr_marker_color?: string | null
          ticket_sale_end?: string | null
          ticket_sale_start?: string | null
          ticket_template_url?: string | null
          ticket_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          code_position?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string
          id?: string
          is_unlimited_tickets?: boolean
          location?: string | null
          max_participants?: number | null
          qr_position?: Json | null
          status?: string
          template_setup_mode?: string | null
          template_styles?: Json | null
          thumbnail_url?: string | null
          ticket_code_marker_color?: string | null
          ticket_price?: number | null
          ticket_qr_marker_color?: string | null
          ticket_sale_end?: string | null
          ticket_sale_start?: string | null
          ticket_template_url?: string | null
          ticket_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      fund_payments: {
        Row: {
          amount: number
          created_at: string
          expires_at: string
          fund_id: string
          id: string
          status: string
          transaction_code: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          expires_at: string
          fund_id: string
          id?: string
          status?: string
          transaction_code: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string
          fund_id?: string
          id?: string
          status?: string
          transaction_code?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fund_payments_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "club_funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fund_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_bets: {
        Row: {
          amount: number
          bet_choice: string
          created_at: string
          id: string
          payout: number | null
          round_id: string
          user_id: string
          won: boolean | null
        }
        Insert: {
          amount: number
          bet_choice: string
          created_at?: string
          id?: string
          payout?: number | null
          round_id: string
          user_id: string
          won?: boolean | null
        }
        Update: {
          amount?: number
          bet_choice?: string
          created_at?: string
          id?: string
          payout?: number | null
          round_id?: string
          user_id?: string
          won?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "game_bets_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "game_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      game_chat_messages: {
        Row: {
          audio_url: string | null
          created_at: string
          id: string
          is_pinned: boolean
          message: string
          room_id: string | null
          user_id: string
          user_name: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string
          id?: string
          is_pinned?: boolean
          message: string
          room_id?: string | null
          user_id: string
          user_name: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          id?: string
          is_pinned?: boolean
          message?: string
          room_id?: string | null
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_event_balances: {
        Row: {
          balance: number
          created_at: string
          id: string
          room_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          room_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          room_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_event_balances_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_event_winners: {
        Row: {
          created_at: string
          final_balance: number
          id: string
          rank: number
          room_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          final_balance: number
          id?: string
          rank: number
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          final_balance?: number
          id?: string
          rank?: number
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_event_winners_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_rooms: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_finished: boolean
          max_rounds: number | null
          mode: string
          name: string
          num_winners: number | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_finished?: boolean
          max_rounds?: number | null
          mode?: string
          name: string
          num_winners?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_finished?: boolean
          max_rounds?: number | null
          mode?: string
          name?: string
          num_winners?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      game_rounds: {
        Row: {
          betting_ends_at: string | null
          completed_at: string | null
          created_at: string
          dice1: number | null
          dice2: number | null
          dice3: number | null
          id: string
          result: string | null
          room_id: string
          round_number: number
          status: string
          total: number | null
        }
        Insert: {
          betting_ends_at?: string | null
          completed_at?: string | null
          created_at?: string
          dice1?: number | null
          dice2?: number | null
          dice3?: number | null
          id?: string
          result?: string | null
          room_id: string
          round_number?: number
          status?: string
          total?: number | null
        }
        Update: {
          betting_ends_at?: string | null
          completed_at?: string | null
          created_at?: string
          dice1?: number | null
          dice2?: number | null
          dice3?: number | null
          id?: string
          result?: string | null
          room_id?: string
          round_number?: number
          status?: string
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "game_rounds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_spin_results: {
        Row: {
          created_at: string
          id: string
          prize_label: string
          prize_value: number
          room_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          prize_label: string
          prize_value: number
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          prize_label?: string
          prize_value?: number
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_spin_results_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      game_wallets: {
        Row: {
          balance: number
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_sheets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          sheet_id: string
          shopping_mode_config: Json | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sheet_id: string
          shopping_mode_config?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sheet_id?: string
          shopping_mode_config?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_sheets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_transactions: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          id: string
          kiosk_id: string
          payment_method: string
          payment_status: string
          quantity: number
          total_amount: number
          transaction_code: string | null
          updated_at: string
        }
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          id?: string
          kiosk_id: string
          payment_method?: string
          payment_status?: string
          quantity?: number
          total_amount: number
          transaction_code?: string | null
          updated_at?: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          id?: string
          kiosk_id?: string
          payment_method?: string
          payment_status?: string
          quantity?: number
          total_amount?: number
          transaction_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_transactions_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_transactions_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          password_hash: string
          ticket_price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          password_hash: string
          ticket_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          password_hash?: string
          ticket_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          created_at: string
          department: Database["public"]["Enums"]["department_type"]
          email: string | null
          id: string
          khoa: string | null
          mssv: string
          name: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          department: Database["public"]["Enums"]["department_type"]
          email?: string | null
          id?: string
          khoa?: string | null
          mssv: string
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: Database["public"]["Enums"]["department_type"]
          email?: string | null
          id?: string
          khoa?: string | null
          mssv?: string
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          read: boolean
          read_at: string | null
          recipient_department:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id: string | null
          title: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          read?: boolean
          read_at?: string | null
          recipient_department?:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id?: string | null
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          read?: boolean
          read_at?: string | null
          recipient_department?:
            | Database["public"]["Enums"]["department_type"]
            | null
          recipient_type?: Database["public"]["Enums"]["recipient_type"]
          recipient_user_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_requests: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          status: string
          updated_at: string
          user_email: string
          user_id: string
          user_name: string | null
        }
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_email: string
          user_id: string
          user_name?: string | null
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      playlist_tracks: {
        Row: {
          added_at: string
          artist: string | null
          duration: string | null
          id: string
          playlist_id: string
          sort_order: number
          thumbnail_url: string | null
          title: string
          user_id: string
          video_id: string
        }
        Insert: {
          added_at?: string
          artist?: string | null
          duration?: string | null
          id?: string
          playlist_id: string
          sort_order?: number
          thumbnail_url?: string | null
          title: string
          user_id: string
          video_id: string
        }
        Update: {
          added_at?: string
          artist?: string | null
          duration?: string | null
          id?: string
          playlist_id?: string
          sort_order?: number
          thumbnail_url?: string | null
          title?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "user_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_frame: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          date_of_birth: string | null
          education: string | null
          email: string
          full_name: string | null
          gender: string | null
          hometown: string | null
          id: string
          relationship_status: string | null
          updated_at: string
          workplace: string | null
        }
        Insert: {
          avatar_frame?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          education?: string | null
          email: string
          full_name?: string | null
          gender?: string | null
          hometown?: string | null
          id: string
          relationship_status?: string | null
          updated_at?: string
          workplace?: string | null
        }
        Update: {
          avatar_frame?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          date_of_birth?: string | null
          education?: string | null
          email?: string
          full_name?: string | null
          gender?: string | null
          hometown?: string | null
          id?: string
          relationship_status?: string | null
          updated_at?: string
          workplace?: string | null
        }
        Relationships: []
      }
      registration_codes: {
        Row: {
          code: string
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          is_active: boolean
        }
        Insert: {
          code: string
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          is_active?: boolean
        }
        Update: {
          code?: string
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "registration_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_requests: {
        Row: {
          created_at: string
          department: Database["public"]["Enums"]["department_type"]
          email: string
          full_name: string
          handled_at: string | null
          handled_by: string | null
          id: string
          mssv: string
          password_hash: string
          phone: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          department: Database["public"]["Enums"]["department_type"]
          email: string
          full_name: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          mssv: string
          password_hash: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: Database["public"]["Enums"]["department_type"]
          email?: string
          full_name?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          mssv?: string
          password_hash?: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      saucenao_usage_log: {
        Row: {
          created_at: string
          id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      space_banned_users: {
        Row: {
          banned_by: string | null
          banned_until: string | null
          created_at: string
          id: string
          reason: string | null
          user_id: string
        }
        Insert: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      space_chat_settings: {
        Row: {
          friend_id: string
          id: string
          nickname_for_friend: string | null
          nickname_for_user: string | null
          quick_emoji: string
          updated_at: string
          user_id: string
        }
        Insert: {
          friend_id: string
          id?: string
          nickname_for_friend?: string | null
          nickname_for_user?: string | null
          quick_emoji?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          friend_id?: string
          id?: string
          nickname_for_friend?: string | null
          nickname_for_user?: string | null
          quick_emoji?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      space_comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      space_comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          details: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      space_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          is_deleted: boolean
          is_edited: boolean
          parent_id: string | null
          post_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          parent_id?: string | null
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          parent_id?: string | null
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "space_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "space_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      space_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_read: boolean
          media_urls: string[] | null
          receiver_id: string
          reply_to_id: string | null
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          media_urls?: string[] | null
          receiver_id: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          media_urls?: string[] | null
          receiver_id?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "space_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      space_moderators: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_moderators_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_moderators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      space_notifications: {
        Row: {
          actor_id: string | null
          content: string
          created_at: string
          id: string
          is_read: boolean
          reference_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      space_post_bans: {
        Row: {
          banned_by: string | null
          banned_until: string | null
          created_at: string
          id: string
          is_active: boolean
          reason: string
          user_id: string
        }
        Insert: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          reason: string
          user_id: string
        }
        Update: {
          banned_by?: string | null
          banned_until?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      space_post_tags: {
        Row: {
          created_at: string
          id: string
          post_id: string
          tagged_user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          tagged_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          tagged_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_posts: {
        Row: {
          content: string | null
          created_at: string
          id: string
          image_url: string | null
          is_ai_content: boolean
          is_sensitive: boolean
          media_urls: string[] | null
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_ai_content?: boolean
          is_sensitive?: boolean
          media_urls?: string[] | null
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_ai_content?: boolean
          is_sensitive?: boolean
          media_urls?: string[] | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      space_reports: {
        Row: {
          created_at: string
          details: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          post_id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          post_id: string
          reason: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_reposts: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          original_post_id: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          original_post_id: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          original_post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_reposts_original_post_id_fkey"
            columns: ["original_post_id"]
            isOneToOne: false
            referencedRelation: "space_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      space_vouchers: {
        Row: {
          code: string
          created_at: string
          discount_amount: number
          event_id: string
          expires_at: string | null
          id: string
          is_used: boolean
          used_at: string | null
          used_for_registration_id: string | null
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          discount_amount?: number
          event_id: string
          expires_at?: string | null
          id?: string
          is_used?: boolean
          used_at?: string | null
          used_for_registration_id?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          discount_amount?: number
          event_id?: string
          expires_at?: string | null
          id?: string
          is_used?: boolean
          used_at?: string | null
          used_for_registration_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      speaker_payments: {
        Row: {
          amount: number
          confirmed_at: string | null
          created_at: string
          expires_at: string
          id: string
          speaker_id: string
          status: string
          transaction_code: string
          updated_at: string
        }
        Insert: {
          amount: number
          confirmed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          speaker_id: string
          status?: string
          transaction_code: string
          updated_at?: string
        }
        Update: {
          amount?: number
          confirmed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          speaker_id?: string
          status?: string
          transaction_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "speaker_payments_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      speakers: {
        Row: {
          banner_url: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          password_hash: string
          updated_at: string
        }
        Insert: {
          banner_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          password_hash: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          password_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "speakers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      tag_suggestions: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string
          reject_reason: string | null
          status: string
          tag_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reject_reason?: string | null
          status?: string
          tag_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reject_reason?: string | null
          status?: string
          tag_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string
          department: Database["public"]["Enums"]["department_type"]
          description: string | null
          due_date: string | null
          id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by: string
          department: Database["public"]["Enums"]["department_type"]
          description?: string | null
          due_date?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string
          department?: Database["public"]["Enums"]["department_type"]
          description?: string | null
          due_date?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_sessions: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          last_heartbeat: string
          session_token: string
          ticket_id: string
          user_agent: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_heartbeat?: string
          session_token: string
          ticket_id: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          last_heartbeat?: string
          session_token?: string
          ticket_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ticket_sessions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          checked_in_at: string | null
          created_at: string
          event_id: string
          id: string
          is_checked_in: boolean
          qr_data: Json
          registration_id: string
          ticket_code: string
          ticket_image_url: string | null
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          view_token: string | null
        }
        Insert: {
          checked_in_at?: string | null
          created_at?: string
          event_id: string
          id?: string
          is_checked_in?: boolean
          qr_data: Json
          registration_id: string
          ticket_code: string
          ticket_image_url?: string | null
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
          view_token?: string | null
        }
        Update: {
          checked_in_at?: string | null
          created_at?: string
          event_id?: string
          id?: string
          is_checked_in?: boolean
          qr_data?: Json
          registration_id?: string
          ticket_code?: string
          ticket_image_url?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
          view_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_playlists: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_user_department: {
        Args: { user_email: string }
        Returns: Database["public"]["Enums"]["department_type"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role:
        | "superadmin"
        | "admin"
        | "user"
        | "department_leader"
        | "external"
      department_type: "nhân sự" | "media" | "content" | "tài chính" | "design"
      recipient_type: "all" | "department" | "individual"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "superadmin",
        "admin",
        "user",
        "department_leader",
        "external",
      ],
      department_type: ["nhân sự", "media", "content", "tài chính", "design"],
      recipient_type: ["all", "department", "individual"],
    },
  },
} as const
