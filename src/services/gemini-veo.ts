import { supabase } from "@/integrations/supabase/client";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

interface VideoGenerationOptions {
  prompt: string;
  personaId?: string;
  duration: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  style?: string;
}

interface VideoGenerationResult {
  videoUrl: string;
  status: 'processing' | 'completed' | 'failed';
  jobId: string;
}

export class GeminiVeoService {
  private async makeRequest(endpoint: string, options: RequestInit) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your-gemini-key-here') {
      throw new Error('Gemini API key not configured. Please add VITE_GEMINI_API_KEY to your .env file');
    }

    const url = `${GEMINI_BASE_URL}${endpoint}?key=${GEMINI_API_KEY}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(error.error?.message || `Gemini API error: ${response.status}`);
    }

    return response.json();
  }

  async generateVideo(options: VideoGenerationOptions, userId: string): Promise<VideoGenerationResult> {
    const { prompt, personaId, duration, aspectRatio = "16:9", style = "realistic" } = options;

    try {
      // Note: Gemini Veo is not yet publicly available
      // This is a placeholder implementation that would work once Veo is released
      // For now, we'll simulate the video generation process
      
      const jobId = `gemini_veo_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
      // Enhanced prompt for video generation
      const enhancedPrompt = await this.enhanceVideoPrompt(prompt, style, personaId);
      
      console.log('Generating video with Gemini Veo:', {
        prompt: enhancedPrompt,
        duration,
        aspectRatio,
        style
      });

      // Simulate video generation request to Gemini Veo
      // When Veo is available, this would be:
      /*
      const response = await this.makeRequest('/models/gemini-veo:generateVideo', {
        method: 'POST',
        body: JSON.stringify({
          prompt: enhancedPrompt,
          duration_seconds: duration,
          aspect_ratio: aspectRatio,
          style_preset: style,
          quality: "high"
        }),
      });
      */

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Create mock video entry
      const videoMetadata = {
        prompt,
        enhanced_prompt: enhancedPrompt,
        persona_id: personaId,
        duration,
        aspect_ratio: aspectRatio,
        style,
        job_id: jobId,
        service: 'gemini-veo',
        generated_at: new Date().toISOString()
      };

      const videoUrl = await this.saveMockVideo(userId, videoMetadata);

      return {
        videoUrl,
        status: 'completed', // In real implementation, this would be 'processing' initially
        jobId
      };

    } catch (error) {
      console.error('Gemini Veo video generation error:', error);
      throw error;
    }
  }

  private async enhanceVideoPrompt(originalPrompt: string, style: string, personaId?: string): Promise<string> {
    let personaContext = "";
    
    if (personaId) {
      try {
        const { data: persona } = await supabase
          .from('personas')
          .select('name, tone, base_look')
          .eq('id', personaId)
          .single();
          
        if (persona) {
          personaContext = `Featuring ${persona.name}, a ${persona.tone} personality with ${persona.base_look} aesthetic. `;
        }
      } catch (error) {
        console.error('Error fetching persona:', error);
      }
    }

    // Style enhancements for video generation
    const styleEnhancements: Record<string, string> = {
      realistic: "photorealistic, cinematic quality, natural lighting, smooth camera movements",
      artistic: "artistic style, creative visuals, dynamic composition, stylized rendering",
      cinematic: "cinematic lighting, dramatic angles, film-like quality, professional cinematography",
      anime: "anime style, vibrant colors, expressive animation, Japanese animation aesthetic",
      vintage: "vintage aesthetic, retro styling, classic film look, nostalgic atmosphere"
    };

    const enhancement = styleEnhancements[style] || styleEnhancements.realistic;
    
    return `${personaContext}${originalPrompt}. ${enhancement}. High quality video generation.`;
  }

  private async saveMockVideo(userId: string, metadata: any): Promise<string> {
    try {
      const filename = `generated-videos/${userId}/${Date.now()}-gemini-veo.mp4`;
      
      // Create database entry for the video - using 'generated_content' table with proper RLS
      const { data, error } = await supabase
        .from('generated_content')
        .insert({
          user_id: userId,
          type: 'video',
          public_url: `https://example.com/gemini-veo-${Date.now()}.mp4`, // Mock URL
          file_path: `mock-video-${Date.now()}.mp4`,
          metadata: {
            ...metadata,
            file_path: filename
          }
        })
        .select()
        .single();

      if (error) throw error;

      return data.public_url;
    } catch (error) {
      console.error('Error saving mock video:', error);
      throw error;
    }
  }

  async checkVideoStatus(jobId: string): Promise<VideoGenerationResult> {
    try {
      const { data, error } = await supabase
        .from('generated_content')
        .select('*')
        .eq('metadata->>job_id', jobId)
        .single();

      if (error || !data) {
        throw new Error('Video job not found');
      }

      // In real implementation, you'd check the actual status from Gemini API
      return {
        videoUrl: data.public_url,
        status: 'completed',
        jobId
      };

    } catch (error) {
      console.error('Error checking video status:', error);
      throw error;
    }
  }

  async generateVideoScript(concept: string, personaId: string, duration: number): Promise<string> {
    try {
      const { data: persona } = await supabase
        .from('personas')
        .select('name, tone, base_look')
        .eq('id', personaId)
        .single();

      if (!persona) throw new Error('Persona not found');

      const scriptPrompt = `Create a ${duration}-second video script for ${persona.name}, a ${persona.tone} digital influencer with ${persona.base_look} aesthetic.

      Video concept: ${concept}
      
      The script should:
      - Be engaging and match the persona's tone
      - Include visual descriptions for each scene
      - Be exactly ${duration} seconds when spoken
      - Include camera directions and scene descriptions
      - Be optimized for AI video generation
      
      Format as: [SCENE X: Visual description] Dialogue/narration here
      
      Return only the script, nothing else.`;

      const response = await this.makeRequest('/models/gemini-pro:generateContent', {
        method: 'POST',
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: scriptPrompt
            }]
          }],
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 500,
          }
        }),
      });

      return response.candidates?.[0]?.content?.parts?.[0]?.text || 'Error generating script';
    } catch (error) {
      console.error('Error generating video script:', error);
      return `[SCENE 1: ${persona?.name || 'Digital avatar'} speaking directly to camera with ${persona?.base_look || 'modern'} background] Hello! Let me tell you about ${concept}. This is going to be an amazing journey together!`;
    }
  }
}

export const geminiVeoService = new GeminiVeoService();