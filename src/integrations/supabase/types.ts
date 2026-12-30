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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      absences: {
        Row: {
          created_at: string
          day: string
          id: string
          kind: string
          member_id: string
          reported_by: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          id?: string
          kind?: string
          member_id: string
          reported_by?: string
          subject: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          kind?: string
          member_id?: string
          reported_by?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "absences_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      apunte_recipients: {
        Row: {
          apunte_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apunte_id: string
          user_id: string
        }
        Update: {
          apunte_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "apunte_recipients_apunte_id_fkey"
            columns: ["apunte_id"]
            isOneToOne: false
            referencedRelation: "apuntes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "apunte_recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      apuntes: {
        Row: {
          created_at: string
          deadline: string
          description: string
          file_name: string
          file_path: string
          file_size: number
          file_type: string
          id: string
          owner_id: string
          shared_all: boolean
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline: string
          description?: string
          file_name: string
          file_path: string
          file_size: number
          file_type?: string
          id?: string
          owner_id: string
          shared_all?: boolean
          subject: string
          title: string
        }
        Update: {
          created_at?: string
          deadline?: string
          description?: string
          file_name?: string
          file_path?: string
          file_size?: number
          file_type?: string
          id?: string
          owner_id?: string
          shared_all?: boolean
          subject?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "apuntes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          body: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          description: string
          id: string
          kind: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          kind?: string
          name: string
          owner_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          kind?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dump_reactions: {
        Row: {
          created_at: string
          dump_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dump_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          dump_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dump_reactions_dump_id_fkey"
            columns: ["dump_id"]
            isOneToOne: false
            referencedRelation: "dumps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dump_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dumps: {
        Row: {
          created_at: string
          day: string
          id: string
          image_hash: string
          image_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: string
          image_hash: string
          image_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          image_hash?: string
          image_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dumps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted: boolean
          id: string
          image_path: string | null
          reply_to: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          deleted?: boolean
          id?: string
          image_path?: string | null
          reply_to?: string | null
          user_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted?: boolean
          id?: string
          image_path?: string | null
          reply_to?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moods: {
        Row: {
          day: string
          state: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          state: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          day?: string
          state?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          read: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read?: boolean
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          id: string
          label: string
          poll_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          poll_id: string
        }
        Update: {
          id?: string
          label?: string
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          option_id: string
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_option_id_poll_id_fkey"
            columns: ["option_id", "poll_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id", "poll_id"]
          },
          {
            foreignKeyName: "poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          closed: boolean
          created_at: string
          id: string
          question: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed?: boolean
          created_at?: string
          id?: string
          question: string
          user_id: string
        }
        Update: {
          closed?: boolean
          created_at?: string
          id?: string
          question?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_owners: {
        Row: {
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          user_id: string
        }
        Update: {
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_owners_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          anonymous: boolean
          audio_path: string | null
          author_id: string | null
          body: string
          category: string
          created_at: string
          deleted: boolean
          id: string
          image_path: string | null
          video_path: string | null
          special: string | null
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          audio_path?: string | null
          author_id?: string | null
          body: string
          category?: string
          created_at?: string
          deleted?: boolean
          id?: string
          image_path?: string | null
          video_path?: string | null
          special?: string | null
        }
        Update: {
          anonymous?: boolean
          audio_path?: string | null
          author_id?: string | null
          body?: string
          category?: string
          created_at?: string
          deleted?: boolean
          id?: string
          image_path?: string | null
          video_path?: string | null
          special?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          banner_path: string | null
          bio: string
          created_at: string
          display_name: string
          id: string
          last_seen: string | null
          preferences: NonNullable<Json>
          status: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id: string
          last_seen?: string | null
          preferences?: NonNullable<Json>
          status?: string
          username: string
        }
        Update: {
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id?: string
          last_seen?: string | null
          preferences?: NonNullable<Json>
          status?: string
          username?: string
        }
        Relationships: []
      }
      reactions: {
        Row: {
          emoji: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          emoji?: string
          post_id: string
          user_id: string
        }
        Update: {
          emoji?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_messages: {
        Row: {
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          user_id: string
        }
        Update: {
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_messages_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_posts: {
        Row: {
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          user_id: string
        }
        Update: {
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      snap_reactions: {
        Row: {
          created_at: string
          snap_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          snap_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          snap_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "snap_reactions_snap_id_fkey"
            columns: ["snap_id"]
            isOneToOne: false
            referencedRelation: "snaps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "snap_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      snaps: {
        Row: {
          created_at: string
          expires_at: string
          filter: string
          id: string
          image_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          filter?: string
          id?: string
          image_path: string
          user_id?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          filter?: string
          id?: string
          image_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "snaps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spotify_accounts: {
        Row: {
          avatar_url: string | null
          country: string | null
          created_at: string
          display_name: string | null
          refresh_token: string
          spotify_user_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          refresh_token: string
          spotify_user_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          refresh_token?: string
          spotify_user_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spotify_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spotify_plays: {
        Row: {
          artist: string
          artwork: string | null
          id: string
          played_at: string
          title: string
          track_url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist?: string
          artwork?: string | null
          id?: string
          played_at?: string
          title: string
          track_url: string
          user_id?: string
        }
        Update: {
          artist?: string
          artwork?: string | null
          id?: string
          played_at?: string
          title?: string
          track_url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spotify_plays_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          created_at: string
          id: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      drop_views: {
        Row: {
          created_at: string
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          day?: string
          user_id?: string
        }
        Relationships: []
      }
      mascot_names: {
        Row: {
          created_at: string
          id: string
          name: string
          proposed_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
          proposed_by?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          proposed_by?: string
        }
        Relationships: []
      }
      mascot_taps: {
        Row: {
          name_id: string
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          name_id?: string
          total?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          name_id?: string
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pet: {
        Row: {
          alive_since: string
          best_hours: number
          energy: number
          hunger: number
          happiness: number
          cleanliness: number
          health: number
          xp: number
          level: number
          coins: number
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alive_since?: string
          best_hours?: number
          energy?: number
          hunger?: number
          happiness?: number
          cleanliness?: number
          health?: number
          xp?: number
          level?: number
          coins?: number
          id?: number
          updated_at?: string
        }
        Update: {
          alive_since?: string
          best_hours?: number
          energy?: number
          hunger?: number
          happiness?: number
          cleanliness?: number
          health?: number
          xp?: number
          level?: number
          coins?: number
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      pet_care: {
        Row: {
          created_at: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind: string
          user_id?: string
        }
        Relationships: []
      }
      pet_daily_claims: {
        Row: { user_id: string; day: string; claimed_at: string }
        Insert: { user_id?: string; day: string; claimed_at?: string }
        Update: { user_id?: string; day?: string; claimed_at?: string }
        Relationships: []
      }
      pet_drinks: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      pet_posters: {
        Row: {
          created_at: string
          id: string
          image_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_path: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_path?: string
          user_id?: string
        }
        Relationships: []
      }
      store_unlocks: {
        Row: {
          created_at: string
          item: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item: string
          user_id?: string
        }
        Update: {
          created_at?: string
          item?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_unlocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      knocks: {
        Row: {
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          total?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rings: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      store_uses: {
        Row: {
          created_at: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_uses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_apunte: { Args: { _apunte_id: string }; Returns: boolean }
      can_download_apunte: { Args: { _apunte_id: string }; Returns: boolean }
      create_apunte: {
        Args: {
          _deadline: string
          _description: string
          _file_name: string
          _file_path: string
          _file_size: number
          _file_type: string
          _id: string
          _recipient_ids: string[]
          _shared_all: boolean
          _subject: string
          _title: string
        }
        Returns: string
      }
      create_poll: {
        Args: { labels: string[]; question_text: string }
        Returns: string
      }
      dump_ranking: { Args: { month_start: string }; Returns: Json }
      dump_streak_stats: {
        Args: { photo_days: string[]; today: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_unlock: { Args: { p_item: string }; Returns: boolean }
      is_network_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      manage_room: {
        Args: { member_id: string; remove_member?: boolean; room_id: string }
        Returns: undefined
      }
      my_conversations: { Args: Record<PropertyKey, never>; Returns: string[] }
      add_knocks: { Args: { n: number }; Returns: number }
      ring_circle: { Args: Record<PropertyKey, never>; Returns: undefined }
      my_streak: { Args: Record<PropertyKey, never>; Returns: number }
      open_conversation: {
        Args: { member_ids: string[]; room?: boolean; title: string }
        Returns: string
      }
      purge_expired_snaps: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      spotify_week_chart: { Args: Record<PropertyKey, never>; Returns: Json }
      store_post_anonymous: { Args: { p_body: string }; Returns: string }
      store_remove_absence: { Args: { p_id: string }; Returns: undefined }
      send_alert: { Args: { p_note: string }; Returns: undefined }
      care_pet: { Args: { p_kind: string }; Returns: number }
      drink_pet: { Args: Record<PropertyKey, never>; Returns: undefined }
      claim_pet_daily: { Args: Record<PropertyKey, never>; Returns: number }
      send_whisper: { Args: { p_to: string; p_body: string }; Returns: string }
      guess_whisper: { Args: { p_id: string; p_guess: string }; Returns: boolean }
      hide_whisper: { Args: { p_id: string }; Returns: undefined }
      mod_whisper_sender: { Args: { p_id: string }; Returns: string }
      inbox_whispers: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          body: string
          created_at: string
          tries: number
          solved: boolean
          sender: string | null
        }[]
      }
      sent_whispers: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          to_user: string
          body: string
          created_at: string
          tries: number
          solved: boolean
        }[]
      }
      whisper_scores: {
        Args: Record<PropertyKey, never>
        Returns: { user_id: string; solved: number; total: number }[]
      }
      propose_mascot: { Args: { p_name: string }; Returns: string }
      tap_mascot: { Args: { p_name_id: string; n: number }; Returns: number }
      store_unlock: { Args: { p_item: string }; Returns: undefined }
    }
    Enums: {
      app_role: "moderator"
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
    Enums: {
      app_role: ["moderator"],
    },
  },
} as const
