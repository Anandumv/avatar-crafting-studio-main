import { supabase } from "@/integrations/supabase/client";
import { elevenLabsService } from "./elevenlabs";

interface ImageToVideoOptions {
  script: string;
  imageUrl?: string; // Use specific generated image
  personaId?: string; // Use persona's latest image
  duration: number;
  style: string;
  background?: string;
  includeSubtitles?: boolean;
}

interface ImageToVideoResult {
  videoUrl: string;
  audioUrl: string;
  status: 'processing' | 'completed' | 'failed';
  jobId: string;
}

export class ImageToVideoService {
  
  /**
   * Generate video using a generated image + ElevenLabs voice
   */
  async generateVideoFromImage(options: ImageToVideoOptions, userId: string): Promise<ImageToVideoResult> {
    const { script, imageUrl, personaId, duration, style, background, includeSubtitles } = options;
    
    try {
      // Step 1: Get or select image to use
      let selectedImageUrl = imageUrl;
      let voiceId = null;
      
      if (!selectedImageUrl && personaId) {
        // Get the latest generated image for this persona
        const { data: images } = await supabase
          .from('generated_content')
          .select('public_url, metadata')
          .eq('user_id', userId)
          .eq('type', 'image')
          .contains('metadata', { persona_id: personaId })
          .order('created_at', { ascending: false })
          .limit(1);
          
        if (images && images.length > 0) {
          selectedImageUrl = images[0].public_url;
        }
        
        // Get persona's voice
        const { data: persona } = await supabase
          .from('personas')
          .select('voice_model_path')
          .eq('id', personaId)
          .single();
          
        if (persona?.voice_model_path?.startsWith('elevenlabs_')) {
          voiceId = persona.voice_model_path.replace('elevenlabs_', '');
        }
      }
      
      if (!selectedImageUrl) {
        // Get any recent image from the user if no specific image/persona
        const { data: images } = await supabase
          .from('generated_content')
          .select('public_url')
          .eq('user_id', userId)
          .eq('type', 'image')
          .order('created_at', { ascending: false })
          .limit(1);
          
        if (images && images.length > 0) {
          selectedImageUrl = images[0].public_url;
        } else {
          throw new Error('No generated images found. Please generate an image first.');
        }
      }
      
      // Step 2: Generate voice using ElevenLabs
      console.log('🎵 Generating voice with ElevenLabs...');
      let audioUrl = '';
      
      if (voiceId) {
        try {
          // Generate speech and save using simplified method
          audioUrl = await elevenLabsService.generateSpeechAndSave(script, voiceId, userId, {
            video_generation: true,
            image_url: selectedImageUrl,
            duration,
            style
          });
          
          console.log('🎵 Voice generated and saved:', audioUrl);
        } catch (error) {
          console.error('Voice generation failed:', error);
          // Continue without voice for now
        }
      }
      
      // Step 3: Create image-to-video (Currently simulated)
      const jobId = `img2vid_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      console.log('🎬 Starting image-to-video generation...');
      
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Step 4: Combine image + audio into video (simulated)
      const videoMetadata = {
        script,
        source_image: selectedImageUrl,
        audio_url: audioUrl,
        persona_id: personaId,
        duration,
        style,
        background,
        include_subtitles: includeSubtitles,
        job_id: jobId,
        service: 'image-to-video',
        generated_at: new Date().toISOString()
      };
      
      // In a real implementation, this would:
      // 1. Use RunwayML, Stable Video Diffusion, or D-ID for image animation
      // 2. Combine the animated video with the generated audio
      // 3. Add background and effects
      // 4. Generate subtitles if requested
      
      const mockVideoUrl = await this.createVideoEntry(userId, videoMetadata);
      
      return {
        videoUrl: mockVideoUrl,
        audioUrl: audioUrl || '',
        status: 'completed',
        jobId
      };
      
    } catch (error) {
      console.error('Image-to-video generation error:', error);
      throw error;
    }
  }
  
  /**
   * Get available images for video generation
   */
  async getAvailableImages(userId: string, personaId?: string): Promise<any[]> {
    let query = supabase
      .from('generated_content')
      .select('id, public_url, metadata, created_at')
      .eq('user_id', userId)
      .eq('type', 'image')
      .order('created_at', { ascending: false });
      
    if (personaId) {
      query = query.contains('metadata', { persona_id: personaId });
    }
    
    const { data, error } = await query.limit(20);
    
    if (error) throw error;
    return data || [];
  }
  
  /**
   * Create video entry in database
   */
  private async createVideoEntry(userId: string, metadata: any): Promise<string> {
    try {
      const filename = `generated-videos/${userId}/${Date.now()}-image2video.mp4`;
      
      const { data, error } = await supabase
        .from('generated_content')
        .insert({
          user_id: userId,
          type: 'video',
          public_url: `https://example.com/image2video-${Date.now()}.mp4`, // Mock URL
          file_path: filename,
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
      console.error('Error creating video entry:', error);
      throw error;
    }
  }
  
  /**
   * Real implementation would use services like:
   */
  
  async generateWithRunwayML(imageUrl: string, audioUrl: string, options: any): Promise<string> {
    // RunwayML Gen-2 image-to-video
    throw new Error('RunwayML integration not implemented yet');
  }
  
  async generateWithDID(imageUrl: string, audioUrl: string, script: string): Promise<string> {
    // D-ID talking head videos
    const DID_API_KEY = import.meta.env.VITE_DID_API_KEY;
    
    if (!DID_API_KEY || DID_API_KEY === 'your-did-key-here') {
      throw new Error('D-ID API key not configured');
    }
    
    try {
      const response = await fetch('https://api.d-id.com/talks', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${DID_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source_url: imageUrl,
          script: {
            type: 'audio',
            audio_url: audioUrl,
            subtitles: 'false'
          },
          config: {
            fluent: true,
            pad_audio: '0.0'
          }
        }),
      });
      
      if (!response.ok) {
        throw new Error(`D-ID API error: ${response.status}`);
      }
      
      const result = await response.json();
      return result.id; // This would be a job ID to check status later
      
    } catch (error) {
      console.error('D-ID video generation error:', error);
      throw error;
    }
  }
  
  async generateWithHeyGen(imageUrl: string, script: string, voiceId: string): Promise<string> {
    // HeyGen avatar video generation
    throw new Error('HeyGen integration not implemented yet');
  }
}

export const imageToVideoService = new ImageToVideoService();