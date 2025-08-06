export interface Persona {
  id: string;
  user_id: string;
  name: string;
  tone: string;
  base_look: string;
  status: 'training' | 'ready' | 'failed';
  training_progress: number;
  voice_model_path?: string;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  user_id: string;
  display_name?: string;
  created_at: string;
  updated_at: string;
}

export interface UserCredits {
  id: string;
  user_id: string;
  balance: number;
  plan: 'free' | 'pro' | 'elite';
  created_at: string;
  updated_at: string;
}