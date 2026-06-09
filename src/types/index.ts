export type UserRole = 'user' | 'admin';

export type SubscriptionStatus = 'free' | 'plus' | 'pro';

/** Subjective craving intensity, 1 (faint) → 5 (overwhelming). */
export type Intensity = 1 | 2 | 3 | 4 | 5;

/** Generic daily mood, kept independent from craving intensity. */
export type Mood = 1 | 2 | 3 | 4 | 5;

/** Session mode: 'chat' (talk to Poof) or 'breathe'. */
export type CravingMode = 'chat' | 'breathe';

/** Poof mascot variants. Mirrors the old NoitState; `eating` → `puffing`. */
export type PoofVariant =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'puffing'
  | 'happy'
  | 'excited'
  | 'wink'
  | 'curious'
  | 'eyes_closed';

export type CravingTime = 'morning' | 'afternoon' | 'evening';

/** Smoking-craving trigger contexts (free 'other' allowed in UI). */
export type Trigger =
  | 'coffee'
  | 'after_meal'
  | 'stress'
  | 'boredom'
  | 'social'
  | 'alcohol'
  | 'driving'
  | 'waking'
  | 'other';

export type FeelingTopic =
  | 'anxiety'
  | 'boredom'
  | 'stress'
  | 'tiredness'
  | 'loneliness'
  | 'frustration'
  | 'sadness'
  | 'emptiness'
  | 'restlessness'
  | 'overwhelm';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  role_completed: boolean;
  subscription_status: SubscriptionStatus;
  premium_expires_at: string | null;
  created_at: string;
  notifications_enabled: boolean;
  check_in_time?: string | null;
  birth_year?: number | null;
  craving_time?: CravingTime | null;
  topics?: FeelingTopic[] | null;
  disclaimer_accepted?: boolean;
  push_token?: string | null;
  reminder_presets?: { morning?: string; afternoon?: string; evening?: string } | null;
}

export interface Message {
  id: string;
  role: 'user' | 'poof';
  text: string;
  timestamp: number;
}

export interface Session {
  id: string;
  user_id: string;
  cigarette_type: string;
  trigger: string;
  mode: CravingMode;
  duration: number; // in seconds
  intensity_before: Intensity;
  intensity_after: Intensity;
  recap_text: string;
  messages: Message[];
  created_at: string;
}

export interface PriorSessionSummary {
  date: string; // YYYY-MM-DD
  cigarette_type: string;
  trigger: string;
  duration: number;
  intensity_before: Intensity;
  summary: string;
}

export interface DailyMood {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  mood: Mood;
  created_at: string;
}

export type NotificationType = 'session_reminder' | 'daily_check_in' | 'streak_milestone';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  data?: Record<string, any> | null;
  created_at: string;
}
