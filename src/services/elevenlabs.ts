import { supabase } from "@/integrations/supabase/client";

const ELEVENLABS_API_KEY = import.meta.env.VITE_ELEVENLABS_API_KEY;
const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1";

interface VoiceGenerationOptions {
  text: string;
  voice_id?: string;
  model_id?: string;
  voice_settings?: {
    stability: number;
    similarity_boost: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
}

interface VoiceCloneOptions {
  name: string;
  files: File[];
  description?: string;
}

export class ElevenLabsService {
  private async makeRequest(endpoint: string, options: RequestInit) {
    console.log('🎤 ElevenLabs makeRequest called:', endpoint);
    
    if (!ELEVENLABS_API_KEY || ELEVENLABS_API_KEY === 'sk_your-elevenlabs-key-here') {
      console.error('🎤 ElevenLabs API key not configured');
      throw new Error('ElevenLabs API key not configured. Please add VITE_ELEVENLABS_API_KEY to your .env file');
    }

    console.log('🎤 API key configured, making request to:', `${ELEVENLABS_BASE_URL}${endpoint}`);
    
    const response = await fetch(`${ELEVENLABS_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        ...options.headers,
      },
    });

    console.log('🎤 Response status:', response.status, response.statusText);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
      console.error('🎤 ElevenLabs API error:', error);
      throw new Error(error.detail || `ElevenLabs API error: ${response.status}`);
    }

    return response;
  }

  async getVoices() {
    try {
      const response = await this.makeRequest('/voices', {
        method: 'GET',
      });
      const data = await response.json();
      return data.voices || [];
    } catch (error) {
      console.error('Error fetching voices:', error);
      // Return default voices if API fails
      return this.getDefaultVoices();
    }
  }

  private getDefaultVoices() {
    return [
      { voice_id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", gender: "female", accent: "american", description: "Calm and professional" },
      { voice_id: "AZnzlk1XvdvUeBnXmlld", name: "Domi", gender: "female", accent: "american", description: "Young and energetic" },
      { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", gender: "female", accent: "american", description: "Friendly and warm" },
      { voice_id: "ErXwobaYiN019PkySvjV", name: "Antoni", gender: "male", accent: "american", description: "Deep and authoritative" },
      { voice_id: "VR6AewLTigWG4xSOukaG", name: "Arnold", gender: "male", accent: "american", description: "Confident and strong" },
      { voice_id: "pNInz6obpgDQGcFmaJgB", name: "Adam", gender: "male", accent: "american", description: "Casual and natural" },
      { voice_id: "yoZ06aMxZJJ28mfd3POQ", name: "Sam", gender: "male", accent: "american", description: "Youthful and clear" },
      { voice_id: "CYw3kZ02Hs0563khs1Fj", name: "Emily", gender: "female", accent: "american", description: "Professional narrator" }
    ];
  }

  async generateSpeech(options: VoiceGenerationOptions): Promise<Blob> {
    const {
      text,
      voice_id = "21m00Tcm4TlvDq8ikWAM", // Default voice (Rachel)
      model_id = "eleven_monolingual_v1",
      voice_settings = {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.0,
        use_speaker_boost: true
      }
    } = options;

    console.log('🎤 ElevenLabs generateSpeech called with:', {
      text: text.substring(0, 50) + '...',
      voice_id,
      model_id,
      voice_settings
    });

    try {
      console.log('🎤 Making request to ElevenLabs API...');
      const response = await this.makeRequest(`/text-to-speech/${voice_id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id,
          voice_settings
        }),
      });

      console.log('🎤 ElevenLabs API response received');
      const blob = await response.blob();
      console.log('🎤 Audio blob created, size:', blob.size, 'bytes');
      return blob;
    } catch (error) {
      console.error('🎤 ElevenLabs Speech Generation Error:', error);
      throw error;
    }
  }

  async cloneVoice(options: VoiceCloneOptions): Promise<string> {
    const { name, files, description = "Custom cloned voice" } = options;

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('description', description);
      
      files.forEach((file, index) => {
        formData.append('files', file);
      });

      const response = await this.makeRequest('/voices/add', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      return result.voice_id;
    } catch (error) {
      console.error('Voice cloning error:', error);
      throw error;
    }
  }

  async saveAudioToSupabase(audioBlob: Blob, userId: string, metadata: any): Promise<string> {
    try {
      // Generate a unique filename
      const filename = `generated-audio/${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
      
      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from('generated-content')
        .upload(filename, audioBlob, {
          contentType: 'audio/mpeg',
          cacheControl: '3600',
        });

      if (error) throw error;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('generated-content')
        .getPublicUrl(filename);

      // Save metadata to database - using 'generated_content' table with proper RLS
      await supabase
        .from('generated_content')
        .insert({
          user_id: userId,
          type: 'audio',
          public_url: publicUrl,
          file_path: filename,
          metadata: {
            ...metadata
          }
        });

      return publicUrl;
    } catch (error) {
      console.error('Error saving audio to Supabase:', error);
      throw error;
    }
  }

  // Direct speech generation with automatic saving
  async generateSpeechAndSave(text: string, voiceId: string, userId: string, metadata: any = {}): Promise<string> {
    try {
      console.log('🎤 Direct speech generation called:', { text: text.substring(0, 50) + '...', voiceId });
      
      const audioBlob = await this.generateSpeech({
        text,
        voice_id: voiceId,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75
        }
      });
      
      return await this.saveAudioToSupabase(audioBlob, userId, {
        text,
        voice_id: voiceId,
        ...metadata
      });
    } catch (error) {
      console.error('Error in generateSpeechAndSave:', error);
      throw error;
    }
  }

  async generateSpeechWithPersona(text: string, personaId: string, userId: string): Promise<string> {
    try {
      // Get persona details
      const { data: persona } = await supabase
        .from('personas')
        .select('*')
        .eq('id', personaId)
        .eq('user_id', userId)
        .single();

      if (!persona) {
        throw new Error('Persona not found');
      }

      // Use cloned voice if available, otherwise default voice
      let voiceId = "21m00Tcm4TlvDq8ikWAM"; // Default voice (Rachel)
      
      // If persona has a voice model, extract the voice ID
      if (persona.voice_model_path && persona.voice_model_path.startsWith('elevenlabs_')) {
        voiceId = persona.voice_model_path.replace('elevenlabs_', '');
      }

      // Adjust voice settings based on persona tone
      const voiceSettings = this.getVoiceSettingsForTone(persona.tone);

      const audioBlob = await this.generateSpeech({
        text,
        voice_id: voiceId,
        voice_settings: voiceSettings
      });

      return await this.saveAudioToSupabase(audioBlob, userId, {
        persona_id: personaId,
        persona_name: persona.name,
        text,
        voice_id: voiceId,
        generated_at: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error generating speech with persona:', error);
      throw error;
    }
  }

  private getVoiceSettingsForTone(tone: string) {
    const toneSettings: Record<string, any> = {
      professional: {
        stability: 0.7,
        similarity_boost: 0.8,
        style: 0.1,
        use_speaker_boost: true
      },
      friendly: {
        stability: 0.5,
        similarity_boost: 0.7,
        style: 0.3,
        use_speaker_boost: true
      },
      creative: {
        stability: 0.4,
        similarity_boost: 0.6,
        style: 0.5,
        use_speaker_boost: true
      },
      confident: {
        stability: 0.8,
        similarity_boost: 0.9,
        style: 0.2,
        use_speaker_boost: true
      },
      casual: {
        stability: 0.5,
        similarity_boost: 0.7,
        style: 0.4,
        use_speaker_boost: true
      },
      mysterious: {
        stability: 0.6,
        similarity_boost: 0.8,
        style: 0.1,
        use_speaker_boost: true
      }
    };

    return toneSettings[tone] || toneSettings.friendly;
  }

  async createPersonaVoice(personaId: string, audioFile: File, userId: string): Promise<string> {
    try {
      // Get persona details
      const { data: persona } = await supabase
        .from('personas')
        .select('name')
        .eq('id', personaId)
        .single();

      if (!persona) throw new Error('Persona not found');

      // Clone voice using ElevenLabs
      const voiceId = await this.cloneVoice({
        name: `${persona.name}_Voice`,
        files: [audioFile],
        description: `Cloned voice for ${persona.name} persona`
      });

      // For now, we'll store the voice ID in the persona record itself
      // You could add an elevenlabs_voice_id column to personas table
      await supabase
        .from('personas')
        .update({
          voice_model_path: `elevenlabs_${voiceId}` // Store voice ID in existing field
        })
        .eq('id', personaId);

      return voiceId;
    } catch (error) {
      console.error('Error creating persona voice:', error);
      throw error;
    }
  }
}

export const elevenLabsService = new ElevenLabsService();