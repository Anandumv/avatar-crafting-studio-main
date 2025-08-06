import { supabase } from "@/integrations/supabase/client";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

interface GeminiTextOptions {
  prompt: string;
  temperature?: number;
  maxTokens?: number;
}

interface GeminiImageOptions {
  prompt: string;
  style?: string;
  aspectRatio?: string;
}

interface GeminiVideoOptions {
  prompt: string;
  image?: string; // Base64 encoded image for image-to-video
  negativePrompt?: string;
  aspectRatio?: '16:9' | '9:16';
  personGeneration?: 'ALLOW' | 'DONT_ALLOW';
}

export class GeminiService {
  private async makeRequest(endpoint: string, options: RequestInit) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your-gemini-key-here') {
      throw new Error('Gemini API key not configured. Please add your Gemini API key to VITE_GEMINI_API_KEY in your .env file');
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

  async generateText(options: GeminiTextOptions): Promise<string> {
    const { prompt, temperature = 0.7, maxTokens = 1000 } = options;

    try {
      const response = await this.makeRequest('/models/gemini-pro:generateContent', {
        method: 'POST',
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          }
        }),
      });

      return response.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (error) {
      console.error('Gemini Text Generation Error:', error);
      throw error;
    }
  }

  async generateImagePrompt(options: GeminiImageOptions): Promise<string> {
    const { prompt, style = "realistic", aspectRatio = "1:1" } = options;
    
    const enhancementPrompt = `
    Enhance this image generation prompt to be more detailed and effective for AI image generation:
    Original prompt: "${prompt}"
    Style: ${style}
    Aspect ratio: ${aspectRatio}
    
    Please create a detailed, descriptive prompt that includes:
    - Visual details and composition
    - Lighting and atmosphere
    - Style-specific elements
    - Technical photography terms if applicable
    
    Return only the enhanced prompt, nothing else.`;

    try {
      const enhancedPrompt = await this.generateText({
        prompt: enhancementPrompt,
        temperature: 0.8,
        maxTokens: 200
      });

      return enhancedPrompt.trim();
    } catch (error) {
      console.error('Error enhancing prompt with Gemini:', error);
      // Fallback to original prompt with basic enhancement
      return `${prompt}, ${style} style, high quality, detailed`;
    }
  }

  async generateCaption(text: string, contentType: 'image' | 'audio' | 'video' = 'image'): Promise<string> {
    const captionPrompt = `
    Create an engaging social media caption for ${contentType} content with the following context:
    "${text}"
    
    Requirements:
    - Keep it concise and engaging
    - Include relevant emojis
    - Add 3-5 relevant hashtags
    - Make it suitable for platforms like Instagram, Twitter, or LinkedIn
    - Focus on the AI-generated nature of the content
    
    Return only the caption, nothing else.`;

    try {
      const caption = await this.generateText({
        prompt: captionPrompt,
        temperature: 0.8,
        maxTokens: 150
      });

      return caption.trim();
    } catch (error) {
      console.error('Error generating caption with Gemini:', error);
      // Fallback caption
      return `✨ AI-generated ${contentType} content! Amazing what technology can create these days. #AI #Generated #Content #Innovation #Technology`;
    }
  }

  async generatePersonaDescription(personaData: any): Promise<string> {
    const prompt = `
    Create a detailed persona description for an AI digital influencer with these characteristics:
    - Name: ${personaData.name}
    - Tone: ${personaData.tone}
    - Visual Style: ${personaData.base_look}
    
    Generate a 2-3 sentence description that captures their personality, style, and what makes them unique as a digital influencer. Make it engaging and suitable for a bio or introduction.
    
    Return only the description, nothing else.`;

    try {
      return await this.generateText({
        prompt,
        temperature: 0.7,
        maxTokens: 100
      });
    } catch (error) {
      console.error('Error generating persona description:', error);
      return `${personaData.name} is a ${personaData.tone} digital influencer with a ${personaData.base_look} aesthetic. Ready to create amazing AI-powered content!`;
    }
  }

  /**
   * Generate video using Google Veo (latest model)
   * Supports both text-to-video and image-to-video
   */
  async generateVideo(options: GeminiVideoOptions): Promise<{ videoUrl: string; jobId: string }> {
    const { 
      prompt, 
      image, 
      negativePrompt, 
      aspectRatio = '16:9',
      personGeneration = 'DONT_ALLOW'
    } = options;

    try {
      console.log('🎬 Starting Veo video generation with prompt:', prompt.substring(0, 100) + '...');
      
      // Prepare request body for Veo
      const requestBody: any = {
        prompt,
        config: {
          aspect_ratio: aspectRatio,
          person_generation: personGeneration
        }
      };

      // Add negative prompt if provided
      if (negativePrompt) {
        requestBody.config.negative_prompt = negativePrompt;
      }

      // Add image for image-to-video generation
      if (image) {
        requestBody.image = {
          mime_type: "image/png",
          data: image
        };
      }

      console.log('🎬 Making request to Veo API...');
      
      // Use Veo 3.0 (latest model)
      const response = await this.makeRequest('/models/veo-3.0-generate-preview:generateVideos', {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      console.log('🎬 Veo response received:', response);

      // Veo returns an operation that we need to poll
      const operationName = response.name;
      const jobId = operationName.split('/').pop();

      if (!operationName) {
        throw new Error('No operation name received from Veo API');
      }

      console.log('🎬 Video generation started, polling for completion...', { operationName, jobId });

      // Poll for completion
      const videoUrl = await this.pollVideoGeneration(operationName);
      
      console.log('🎬 Video generation completed:', videoUrl);
      return { videoUrl, jobId: jobId || 'unknown' };

    } catch (error) {
      console.error('🎬 Veo Video Generation Error:', error);
      throw new Error(`Video generation failed: ${error.message}`);
    }
  }

  /**
   * Poll video generation operation until completion
   */
  private async pollVideoGeneration(operationName: string, maxAttempts: number = 60): Promise<string> {
    console.log('🎬 Polling video generation operation:', operationName);
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const response = await this.makeRequest(`/${operationName}`, {
          method: 'GET'
        });

        console.log(`🎬 Poll attempt ${attempt + 1}/${maxAttempts}:`, response);

        if (response.done) {
          if (response.error) {
            throw new Error(`Video generation failed: ${response.error.message}`);
          }
          
          // Extract video URL from the response
          const videoUri = response.result?.generatedVideo?.uri;
          if (videoUri) {
            console.log('🎬 Video generation completed successfully!', videoUri);
            return videoUri;
          } else {
            throw new Error('Video generation completed but no video URL found');
          }
        }

        // Wait 5 seconds before next poll
        await new Promise(resolve => setTimeout(resolve, 5000));
        
      } catch (error) {
        console.error(`🎬 Poll attempt ${attempt + 1} failed:`, error);
        if (attempt === maxAttempts - 1) {
          throw new Error(`Video generation polling failed after ${maxAttempts} attempts: ${error.message}`);
        }
        // Continue polling on error (might be temporary)
        await new Promise(resolve => setTimeout(resolve, 10000)); // Wait longer on error
      }
    }

    throw new Error(`Video generation timed out after ${maxAttempts * 5} seconds`);
  }

  /**
   * Convert image URL to base64 for Veo API
   */
  async imageUrlToBase64(imageUrl: string): Promise<string> {
    try {
      console.log('🎬 Converting image to base64:', imageUrl);
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64 = (reader.result as string).split(',')[1]; // Remove data:image/png;base64, prefix
          console.log('🎬 Image converted to base64, length:', base64.length);
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('🎬 Error converting image to base64:', error);
      throw new Error(`Failed to convert image to base64: ${error.message}`);
    }
  }

  /**
   * Generate video from image + text (Image-to-Video)
   */
  async generateVideoFromImage(imageUrl: string, prompt: string, options: Partial<GeminiVideoOptions> = {}): Promise<{ videoUrl: string; jobId: string }> {
    console.log('🎬 Generating video from image:', { imageUrl, prompt });
    
    try {
      // Convert image to base64
      const imageBase64 = await this.imageUrlToBase64(imageUrl);
      
      // Generate video with image
      return await this.generateVideo({
        prompt,
        image: imageBase64,
        aspectRatio: '16:9',
        negativePrompt: 'blurry, low quality, distorted, cartoon',
        personGeneration: 'ALLOW', // Allow people in image-to-video
        ...options
      });
    } catch (error) {
      console.error('🎬 Image-to-Video generation error:', error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();