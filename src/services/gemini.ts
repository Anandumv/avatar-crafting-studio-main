import { supabase } from "@/integrations/supabase/client";

const GEMINI_API_KEY = import.meta.env.VITE_REPLICATE_API_KEY; // Using the Gemini key from VITE_REPLICATE_API_KEY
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

export class GeminiService {
  private async makeRequest(endpoint: string, options: RequestInit) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your-gemini-key-here') {
      throw new Error('Gemini API key not configured. Please add your Gemini API key to VITE_REPLICATE_API_KEY in your .env file');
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
}

export const geminiService = new GeminiService();