import { supabase } from "@/integrations/supabase/client";
import { elevenLabsService } from "./elevenlabs";
import { geminiService } from "./gemini";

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
      
      // Step 3: Create image-to-video using Google Veo
      console.log('🎬 Starting Veo image-to-video generation...');
      
      // Create video prompt based on script and style
      const videoPrompt = this.createVideoPrompt(script, style, background);
      console.log('🎬 Video prompt:', videoPrompt);
      
      // Generate video with Veo
      const { videoUrl: veoVideoUrl, jobId } = await geminiService.generateVideoFromImage(
        selectedImageUrl, 
        videoPrompt,
        {
          aspectRatio: '16:9',
          personGeneration: 'ALLOW'
        }
      );
      
      console.log('🎬 Veo video generated:', veoVideoUrl);
      
      // Step 4: Save video to Supabase and create database entry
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
        service: 'veo-image-to-video',
        veo_video_url: veoVideoUrl,
        video_prompt: videoPrompt,
        generated_at: new Date().toISOString()
      };
      
      const finalVideoUrl = await this.saveVideoToSupabase(veoVideoUrl, userId, videoMetadata);
      
      return {
        videoUrl: finalVideoUrl,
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
    console.log('🎨 Getting available images for user:', userId, personaId ? `persona: ${personaId}` : 'all personas');
    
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
    
    if (error) {
      console.error('🎨 Error fetching images:', error);
      throw error;
    }
    
    console.log('🎨 Found images:', data?.length || 0, data);
    return data || [];
  }
  
  /**
   * Create optimized video prompt for Veo based on script and style
   */
  private createVideoPrompt(script: string, style: string, background: string): string {
    // Base prompt elements
    let prompt = '';
    
    // Add style-specific elements
    switch (style) {
      case 'talking-head':
        prompt = 'A person speaking directly to camera in a professional presentation style';
        break;
      case 'presentation':
        prompt = 'An engaging presentation scene with clear communication and confident body language';
        break;
      case 'casual':
        prompt = 'A relaxed, conversational scene with natural gestures and casual demeanor';
        break;
      case 'professional':
        prompt = 'A formal business presentation with professional attire and confident posture';
        break;
      default:
        prompt = 'A person speaking with engaging expression and natural movement';
    }
    
    // Add background context
    switch (background) {
      case 'studio':
        prompt += ' in a clean, professional studio setting with soft lighting';
        break;
      case 'office':
        prompt += ' in a modern office environment with professional atmosphere';
        break;
      case 'home':
        prompt += ' in a cozy, well-lit home setting with warm ambiance';
        break;
      case 'outdoor':
        prompt += ' in a natural outdoor setting with pleasant lighting';
        break;
      default:
        prompt += ' with good lighting and professional appearance';
    }
    
    // Add script context (first few words to guide the video)
    const scriptPreview = script.substring(0, 100);
    if (scriptPreview) {
      prompt += `. The scene should convey the mood and content of: "${scriptPreview}..."`;
    }
    
    // Add quality modifiers
    prompt += '. High quality, smooth motion, natural expressions, professional video production.';
    
    return prompt;
  }

  /**
   * Save Veo-generated video to Supabase storage and database
   */
  private async saveVideoToSupabase(veoVideoUrl: string, userId: string, metadata: any): Promise<string> {
    try {
      console.log('🎬 Saving Veo video to Supabase...');
      
      // Download the video from Veo
      const response = await fetch(veoVideoUrl);
      const blob = await response.blob();
      
      // Generate filename
      const filename = `generated-videos/${userId}/${Date.now()}-veo-video.mp4`;
      
      // Upload to Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('generated-content')
        .upload(filename, blob, {
          contentType: 'video/mp4',
          cacheControl: '3600',
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('generated-content')
        .getPublicUrl(filename);

      // Save to database
      const { data, error } = await supabase
        .from('generated_content')
        .insert({
          user_id: userId,
          type: 'video',
          public_url: publicUrl,
          file_path: filename,
          metadata: {
            ...metadata,
            file_path: filename,
            original_veo_url: veoVideoUrl
          }
        })
        .select()
        .single();
        
      if (error) throw error;
      
      console.log('🎬 Video saved to Supabase:', publicUrl);
      return publicUrl;
    } catch (error) {
      console.error('🎬 Error saving video to Supabase:', error);
      // Fallback to original Veo URL if save fails
      return veoVideoUrl;
    }
  }

  /**
   * Create video entry in database (legacy method, keeping for compatibility)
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