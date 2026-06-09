import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import type { CravingMode, Intensity, Message, PoofVariant, PriorSessionSummary, Session } from '@/types';
import { generateRecap, streamConversation, checkCrisis, interpretBreatheReflection } from './gemini';
import { pickStreakMilestone, isStreakMilestone } from './notification-templates';
import { insertNotification } from './supabase-notifications';
import {
  fetchPriorSessionSummaries,
  insertCompletedSession,
  fetchTodaySession,
  fetchSessions,
  fetchStreak,
} from './supabase-sessions';

export const CRISIS_MESSAGE =
  "I hear you. This is bigger than a craving, and bigger than what I can hold for you alone. Please talk to someone who can really help — your doctor, or a crisis line.\n\nCrisis Text Line: text HOME to 741741 (US) or visit crisistextline.org";

interface SessionState {
  activeSession: Session | null;
  messages: Message[];
  priorSessions: PriorSessionSummary[];
  poofState: PoofVariant;
  isStreaming: boolean;
  isCrisis: boolean;
  streak: number;
  todaySession: Session | null;
  recentSessions: Session[];

  startSession: (args: {
    userId: string;
    cigarette_type: string;
    trigger: string;
    mode: CravingMode;
    intensity_before: Intensity;
  }) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  endSession: (intensity_after: Intensity) => Promise<void>;
  endBreatheSession: (intensity_after: Intensity, reflection: string) => Promise<void>;
  discardActiveSession: () => Promise<void>;
  loadStreak: (userId: string) => Promise<void>;
  loadTodaySession: (userId: string) => Promise<void>;
  loadRecentSessions: (userId: string) => Promise<void>;
  setPoofState: (state: PoofVariant) => void;
  reset: () => void;
}

let abortController: AbortController | null = null;

// Stable unique ID for messages — avoids collisions when two messages
// are created in the same millisecond (Date.now() race condition).
let msgCounter = 0;
function newMsgId(): string {
  msgCounter = (msgCounter + 1) % 1_000_000;
  return `${Date.now()}-${msgCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  activeSession: null,
  messages: [],
  priorSessions: [],
  poofState: 'idle',
  isStreaming: false,
  isCrisis: false,
  streak: 0,
  todaySession: null,
  recentSessions: [],

  startSession: async ({ userId, cigarette_type, trigger, mode, intensity_before }) => {
    // NO DB INSERT here — session lives in memory only until fully completed.
    // Guarantees zero orphan rows: any exit simply drops the in-memory session.
    const prior = await fetchPriorSessionSummaries(userId, 3);

    const localSession: Session = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      user_id: userId,
      cigarette_type,
      trigger,
      mode,
      intensity_before,
      intensity_after: intensity_before,
      duration: 0,
      recap_text: '',
      messages: [],
      created_at: new Date().toISOString(),
    };

    const openingMsg: Message = {
      id: newMsgId(),
      role: 'poof',
      text: `Hey. That craving just hit, huh? I'm right here with you. What's going on — what set it off? 💨`,
      timestamp: Date.now(),
    };

    set({
      activeSession: localSession,
      messages: [openingMsg],
      priorSessions: prior,
      poofState: mode === 'chat' ? 'listening' : 'idle',
      isStreaming: false,
      isCrisis: false,
    });
  },

  sendMessage: async (text: string) => {
    const { activeSession, messages, priorSessions } = get();
    if (!activeSession || get().isStreaming) return;

    if (checkCrisis(text)) {
      set({ isCrisis: true });
      return;
    }

    const userMsg: Message = { id: newMsgId(), role: 'user', text, timestamp: Date.now() };
    const updatedMessages = [...messages, userMsg];
    set({ messages: updatedMessages, poofState: 'thinking', isStreaming: true });

    abortController?.abort();
    abortController = new AbortController();

    let accumulated = '';
    const poofMsgId = newMsgId();

    set((s) => ({
      messages: [...s.messages, { id: poofMsgId, role: 'poof', text: '', timestamp: Date.now() }],
    }));

    await streamConversation(
      {
        cigarette_type: activeSession.cigarette_type,
        trigger: activeSession.trigger,
        mode: activeSession.mode,
        intensity_before: activeSession.intensity_before,
        prior_sessions: priorSessions,
        messages: updatedMessages.map((m) => ({ role: m.role, text: m.text })),
      },
      (chunk) => {
        accumulated += chunk;
        set((s) => ({
          messages: s.messages.map((m) => (m.id === poofMsgId ? { ...m, text: accumulated } : m)),
          poofState: 'listening',
        }));
      },
      (finalCleanText) => {
        if (finalCleanText && finalCleanText !== accumulated.trim()) {
          set((s) => ({
            messages: s.messages.map((m) => (m.id === poofMsgId ? { ...m, text: finalCleanText } : m)),
          }));
        }
        set({ isStreaming: false, poofState: 'listening' });
      },
      abortController.signal,
    );
  },

  endSession: async (intensity_after: Intensity) => {
    const { activeSession, messages } = get();
    if (!activeSession) return;

    set({ poofState: 'puffing', isStreaming: true });

    const duration = Math.floor((Date.now() - new Date(activeSession.created_at).getTime()) / 1000);
    const recap = await generateRecap({
      cigarette_type: activeSession.cigarette_type,
      trigger: activeSession.trigger,
      mode: activeSession.mode,
      intensity_before: activeSession.intensity_before,
      intensity_after,
      messages: messages.map((m) => ({ role: m.role, text: m.text })),
    });

    const finalized = await insertCompletedSession({
      user_id: activeSession.user_id,
      cigarette_type: activeSession.cigarette_type,
      trigger: activeSession.trigger,
      mode: activeSession.mode,
      intensity_before: activeSession.intensity_before,
      intensity_after,
      duration,
      recap_text: recap,
      messages: [],
      created_at: activeSession.created_at,
    });

    set({ activeSession: finalized, todaySession: finalized, poofState: 'happy', isStreaming: false });
  },

  endBreatheSession: async (intensity_after: Intensity, reflection: string) => {
    const { activeSession } = get();
    if (!activeSession) return;

    set({ poofState: 'happy', isStreaming: true });

    const duration = Math.floor((Date.now() - new Date(activeSession.created_at).getTime()) / 1000);
    const recap = await interpretBreatheReflection({
      cigarette_type: activeSession.cigarette_type,
      trigger: activeSession.trigger,
      intensity_before: activeSession.intensity_before,
      intensity_after,
      reflection,
    });

    const finalized = await insertCompletedSession({
      user_id: activeSession.user_id,
      cigarette_type: activeSession.cigarette_type,
      trigger: activeSession.trigger,
      mode: activeSession.mode,
      intensity_before: activeSession.intensity_before,
      intensity_after,
      duration,
      recap_text: recap,
      messages: [],
      created_at: activeSession.created_at,
    });

    set({ activeSession: finalized, todaySession: finalized, poofState: 'happy', isStreaming: false });
  },

  loadStreak: async (userId: string) => {
    const prevStreak = get().streak;
    const streak = await fetchStreak(userId);
    set({ streak });
    if (streak > prevStreak && isStreakMilestone(streak)) {
      const tpl = pickStreakMilestone(streak, { streak });
      if (tpl) {
        insertNotification({
          user_id: userId,
          type: tpl.type,
          title: tpl.title,
          message: tpl.message,
          data: { streak },
        }).catch((e) => console.warn('[loadStreak] milestone notif failed:', e));
      }
    }
  },

  loadTodaySession: async (userId: string) => {
    const session = await fetchTodaySession(userId);
    set({ todaySession: session });
  },

  loadRecentSessions: async (userId: string) => {
    const sessions = await fetchSessions(userId, 20);
    set({ recentSessions: sessions });
  },

  setPoofState: (poofState) => set({ poofState }),

  discardActiveSession: async () => {
    abortController?.abort();
    abortController = null;
    set({
      activeSession: null,
      messages: [],
      priorSessions: [],
      poofState: 'idle',
      isStreaming: false,
      isCrisis: false,
    });
  },

  reset: () => {
    abortController?.abort();
    abortController = null;
    set({
      activeSession: null,
      messages: [],
      priorSessions: [],
      poofState: 'idle',
      isStreaming: false,
      isCrisis: false,
    });
  },
}));

export const useActiveSession = () =>
  useSessionStore(
    useShallow((s) => ({
      session: s.activeSession,
      messages: s.messages,
      poofState: s.poofState,
      isStreaming: s.isStreaming,
      isCrisis: s.isCrisis,
      sendMessage: s.sendMessage,
      endSession: s.endSession,
      endBreatheSession: s.endBreatheSession,
      discardActiveSession: s.discardActiveSession,
      setPoofState: s.setPoofState,
      reset: s.reset,
    })),
  );

export const usePoof = () =>
  useSessionStore(
    useShallow((s) => ({
      state: s.poofState,
      setState: s.setPoofState,
    })),
  );

export const usePoofState = () => useSessionStore((s) => s.poofState);

export const useStreak = () => useSessionStore((s) => s.streak);

export const useTodaySession = () => useSessionStore((s) => s.todaySession);

export const useRecentSessions = () => useSessionStore((s) => s.recentSessions);
