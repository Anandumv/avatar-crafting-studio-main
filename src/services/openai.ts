import { supabase } from "@/integrations/supabase/client";

const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
const OPENAI_BASE_URL = "https://api.openai.com/v1";

interface ImageGenerationOptions {
  prompt: string;
  style?: string;
  aspectRatio?: string;
  quality?: "standard" | "hd";
  size?: "1024x1024" | "1792x1024" | "1024x1792";
  n?: number;
}

interface ImageGenerationResult {
  images: string[];
  revisedPrompt?: string;
}

export class OpenAIService {
  private async makeRequest(endpoint: string, options: RequestInit) {
    if (!OPENAI_API_KEY || OPENAI_API_KEY === 'sk-proj-your-openai-key-here') {
      throw new Error('OpenAI API key not configured. Please add VITE_OPENAI_API_KEY to your .env file');
    }

    const response = await fetch(`${OPENAI_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(error.error?.message || `OpenAI API error: ${response.status}`);
    }

    return response.json();
  }

  async chatCompletion(messages: Array<{role: 'user' | 'assistant' | 'system', content: string}>) {
    try {
      const response = await this.makeRequest('/chat/completions', {
        method: 'POST',
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages,
          temperature: 0.7,
          max_tokens: 1000,
        }),
      });

      return response.choices[0]?.message?.content || '';
    } catch (error) {
      console.error('OpenAI Chat Completion Error:', error);
      throw error;
    }
  }

  async generatePersonaName(characteristics: {tone: string, style: string}): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an AI assistant that creates creative names for digital avatar personas. Generate unique, memorable names that fit the given characteristics.'
      },
      {
        role: 'user' as const,
        content: `Create a unique name for a digital avatar with these characteristics:
        - Personality tone: ${characteristics.tone}
        - Visual style: ${characteristics.style}
        
        The name should be:
        - Modern and memorable
        - Suitable for a digital influencer
        - Not a common real name
        - Creative but not too weird
        
        Return only the name, nothing else.`
      }
    ];

    try {
      return await this.chatCompletion(messages);
    } catch (error) {
      console.error('Error generating persona name:', error);
      return `${characteristics.tone.charAt(0).toUpperCase() + characteristics.tone.slice(1)}AI`;
    }
  }

  async generatePersonaBio(personaData: any): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an AI assistant that creates engaging bios for digital avatar personas. Create compelling, authentic-sounding biographies.'
      },
      {
        role: 'user' as const,
        content: `Create an engaging bio for a digital avatar persona with these details:
        - Name: ${personaData.name}
        - Personality: ${personaData.tone}
        - Visual style: ${personaData.base_look}
        
        The bio should be:
        - 2-3 sentences long
        - Engaging and personality-driven
        - Suitable for social media profiles
        - Mention their AI nature subtly
        
        Return only the bio text, nothing else.`
      }
    ];

    try {
      return await this.chatCompletion(messages);
    } catch (error) {
      console.error('Error generating persona bio:', error);
      return `Meet ${personaData.name}, a ${personaData.tone} digital creator with a ${personaData.base_look} aesthetic. I create stunning AI-powered content and love connecting with my audience!`;
    }
  }

  async enhanceImagePrompt(originalPrompt: string, personaStyle: string): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an expert at writing detailed prompts for AI image generation. Enhance prompts to be more descriptive and effective.'
      },
      {
        role: 'user' as const,
        content: `Enhance this image generation prompt for better AI results:
        Original: "${originalPrompt}"
        Style: ${personaStyle}
        
        Make it more descriptive with:
        - Specific visual details
        - Lighting and composition
        - Technical photography terms
        - Style-specific elements
        
        Return only the enhanced prompt, nothing else.`
      }
    ];

    try {
      return await this.chatCompletion(messages);
    } catch (error) {
      console.error('Error enhancing image prompt:', error);
      return `${originalPrompt}, ${personaStyle} style, high quality, professional photography, detailed, well-lit`;
    }
  }

  async generateImages(options: ImageGenerationOptions): Promise<ImageGenerationResult> {
    const { prompt, style = "realistic", aspectRatio = "1:1", quality = "standard", n = 4 } = options;
    
    // Map aspect ratios to OpenAI sizes
    const sizeMap: Record<string, string> = {
      "1:1": "1024x1024",
      "16:9": "1792x1024", 
      "9:16": "1024x1792",
      "4:3": "1024x1024", // Closest to 4:3
    };

    const size = sizeMap[aspectRatio] || "1024x1024";
    
    // Enhance prompt based on style
    const stylePrompts: Record<string, string> = {
      realistic: "photorealistic, high quality, detailed",
      artistic: "artistic, stylized, creative",
      professional: "professional headshot, corporate, clean background",
      casual: "casual, relaxed, natural lighting",
      fashion: "fashion photography, high-end, editorial style",
      cinematic: "cinematic lighting, dramatic, movie-like quality"
    };

    const enhancedPrompt = `${prompt}, ${stylePrompts[style] || stylePrompts.realistic}`;

    try {
      const response = await this.makeRequest('/images/generations', {
        method: 'POST',
        body: JSON.stringify({
          model: "dall-e-3",
          prompt: enhancedPrompt,
          n: Math.min(n, 1), // DALL-E 3 only supports n=1
          size: size as any,
          quality,
          response_format: "url"
        }),
      });

      const images = response.data.map((item: any) => item.url);
      
      // If we need more than 1 image, make multiple requests
      if (n > 1) {
        const additionalRequests = [];
        for (let i = 1; i < Math.min(n, 4); i++) {
          additionalRequests.push(this.makeRequest('/images/generations', {
            method: 'POST',
            body: JSON.stringify({
              model: "dall-e-3",
              prompt: enhancedPrompt,
              n: 1,
              size: size as any,
              quality,
              response_format: "url"
            }),
          }));
        }
        
        const additionalResponses = await Promise.all(additionalRequests);
        const additionalImages = additionalResponses.flatMap(res => 
          res.data.map((item: any) => item.url)
        );
        
        images.push(...additionalImages);
      }

      return {
        images,
        revisedPrompt: response.data[0]?.revised_prompt
      };
    } catch (error) {
      console.error('OpenAI Image Generation Error:', error);
      throw error;
    }
  }

  async saveImageToSupabase(imageUrl: string, userId: string, metadata: any): Promise<string> {
    try {
      // Download the image
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      
      // Generate a unique filename
      const filename = `generated-images/${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
      
      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from('generated-content')
        .upload(filename, blob, {
          contentType: 'image/png',
          cacheControl: '3600',
        });

      if (error) throw error;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('generated-content')
        .getPublicUrl(filename);

      // Save metadata to database - using 'generated_content' table with proper RLS
      console.log('🎨 Saving image metadata to database...', {
        user_id: userId,
        type: 'image',
        public_url: publicUrl,
        file_path: filename
      });
      
      const { data: dbData, error: dbError } = await supabase
        .from('generated_content')
        .insert({
          user_id: userId,
          type: 'image',
          public_url: publicUrl,
          file_path: filename,
          metadata: {
            ...metadata,
            original_url: imageUrl
          }
        })
        .select();

      if (dbError) {
        console.error('🎨 Database insert error:', dbError);
        throw dbError;
      }

      console.log('🎨 Image metadata saved to database:', dbData);
      return publicUrl;
    } catch (error) {
      console.error('Error saving image to Supabase:', error);
      throw error;
    }
  }
}

export const openaiService = new OpenAIService();