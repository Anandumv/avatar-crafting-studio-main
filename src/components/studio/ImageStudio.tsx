import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { 
  Sparkles, 
  ImageIcon, 
  Download, 
  RefreshCw,
  Settings,
  Wand2,
  Eye,
  Users
} from "lucide-react";
import { Persona } from "@/types/persona";
import { openaiService } from "@/services/openai";
import { geminiService } from "@/services/gemini";
import { supabase } from "@/integrations/supabase/client";
import { ImagePersistenceDebugger } from "@/utils/debug-image-persistence";

interface ImageStudioProps {
  personas: Persona[];
}

const STYLE_PRESETS = [
  { value: "realistic", label: "Realistic Photo", description: "Photographic quality" },
  { value: "artistic", label: "Artistic Portrait", description: "Creative illustration" },
  { value: "professional", label: "Professional Headshot", description: "Business style" },
  { value: "casual", label: "Casual Lifestyle", description: "Everyday moments" },
  { value: "fashion", label: "Fashion Editorial", description: "High-end fashion" },
  { value: "cinematic", label: "Cinematic", description: "Movie-like quality" },
];

const ASPECT_RATIOS = [
  { value: "1:1", label: "Square (1:1)" },
  { value: "4:3", label: "Standard (4:3)" },
  { value: "16:9", label: "Widescreen (16:9)" },
  { value: "9:16", label: "Portrait (9:16)" },
];

export const ImageStudio = ({ personas }: ImageStudioProps) => {
  const [prompt, setPrompt] = useState("");
  const [selectedPersona, setSelectedPersona] = useState("");
  const [stylePreset, setStylePreset] = useState("realistic");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [usePersona, setUsePersona] = useState(true);
  const [creativity] = useState([7]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);

  const readyPersonas = personas.filter(p => p.status === 'ready');

  const testImagePersistence = async () => {
    try {
      await ImagePersistenceDebugger.runAllTests();
      toast({
        title: "Debug Test Passed!",
        description: "Image persistence is working correctly",
      });
    } catch (error: any) {
      toast({
        title: "Debug Test Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleGenerate = async () => {
    console.log('🎨 Image generation started');
    
    if (!prompt.trim()) {
      toast({
        title: "Missing Prompt",
        description: "Please enter a description for your image",
        variant: "destructive",
      });
      return;
    }

    if (usePersona && !selectedPersona) {
      toast({
        title: "No Persona Selected",
        description: "Please select a persona or disable persona mode",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    console.log('🎨 Validation passed, starting generation...');
    
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');
      console.log('🎨 User authenticated:', user.id);

      let finalPrompt = prompt;
      
      // If using persona, enhance prompt with persona characteristics
      if (usePersona && selectedPersona) {
        const persona = readyPersonas.find(p => p.id === selectedPersona);
        if (persona) {
          finalPrompt = `${prompt}, in the style of ${persona.base_look}, with a ${persona.tone} expression`;
        }
      }
      console.log('🎨 Final prompt:', finalPrompt);

      // Use Gemini to enhance the prompt for better results
      try {
        console.log('🎨 Enhancing prompt with Gemini...');
        finalPrompt = await geminiService.generateImagePrompt({
          prompt: finalPrompt,
          style: stylePreset,
          aspectRatio
        });
        console.log('🎨 Enhanced prompt:', finalPrompt);
      } catch (error) {
        console.log('🎨 Using original prompt, Gemini enhancement failed:', error);
      }
      
      // Generate images using OpenAI
      console.log('🎨 Calling OpenAI DALL-E API...');
      const result = await openaiService.generateImages({
        prompt: finalPrompt,
        style: stylePreset,
        aspectRatio,
        quality: "hd",
        n: 4
      });
      console.log('🎨 OpenAI API response:', result);
      
      // Save images to Supabase and get public URLs
      console.log('🎨 Saving images to Supabase...');
      const savedImages = await Promise.all(
        result.images.map(async (imageUrl) => {
          try {
            return await openaiService.saveImageToSupabase(imageUrl, user.id, {
              prompt: finalPrompt,
              original_prompt: prompt,
              style: stylePreset,
              aspect_ratio: aspectRatio,
              persona_id: usePersona ? selectedPersona : null,
              revised_prompt: result.revisedPrompt
            });
          } catch (error) {
            console.error('Error saving image:', error);
            return imageUrl; // Fallback to original URL
          }
        })
      );
      console.log('🎨 Images saved:', savedImages);
      
      setGeneratedImages(savedImages);
      
      toast({
        title: "Images Generated!",
        description: `Created ${savedImages.length} images using ${usePersona ? 'your persona' : 'AI generation'}`,
      });
    } catch (error: any) {
      console.error('🎨 Image generation error:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
      console.log('🎨 Image generation completed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Controls */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Wand2 className="h-5 w-5" />
                <span>Image Settings</span>
              </CardTitle>
              <CardDescription>Configure your AI image generation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Prompt */}
              <div className="space-y-2">
                <Label htmlFor="prompt">Describe your image</Label>
                <Textarea
                  id="prompt"
                  placeholder="A professional headshot in a modern office, warm lighting, confident expression..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                />
              </div>

              {/* Persona Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Use Persona</Label>
                  <p className="text-sm text-muted-foreground">Generate with your trained persona</p>
                </div>
                <Switch
                  checked={usePersona}
                  onCheckedChange={setUsePersona}
                />
              </div>

              {/* Persona Selection */}
              {usePersona && (
                <div className="space-y-2">
                  <Label>Select Persona</Label>
                  {readyPersonas.length === 0 ? (
                    <Card className="p-4 text-center">
                      <Users className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        No trained personas available. Create one first!
                      </p>
                    </Card>
                  ) : (
                    <Select value={selectedPersona} onValueChange={setSelectedPersona}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a persona" />
                      </SelectTrigger>
                      <SelectContent>
                        {readyPersonas.map((persona) => (
                          <SelectItem key={persona.id} value={persona.id}>
                            <div className="flex items-center space-x-2">
                              <span>{persona.name}</span>
                              <Badge variant="secondary" className="text-xs">
                                {persona.tone}
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}

              {/* Style Preset */}
              <div className="space-y-2">
                <Label>Style Preset</Label>
                <Select value={stylePreset} onValueChange={setStylePreset}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STYLE_PRESETS.map((style) => (
                      <SelectItem key={style.value} value={style.value}>
                        <div>
                          <div className="font-medium">{style.label}</div>
                          <div className="text-xs text-muted-foreground">{style.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Aspect Ratio */}
              <div className="space-y-2">
                <Label>Aspect Ratio</Label>
                <Select value={aspectRatio} onValueChange={setAspectRatio}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASPECT_RATIOS.map((ratio) => (
                      <SelectItem key={ratio.value} value={ratio.value}>
                        {ratio.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Creativity Level */}
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Creativity Level</Label>
                  <span className="text-sm text-muted-foreground">{creativity[0]}/10</span>
                </div>
                <Slider
                  value={creativity}
                  max={10}
                  min={1}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Conservative</span>
                  <span>Creative</span>
                </div>
              </div>

              {/* Generate Button */}
              <Button 
                onClick={handleGenerate}
                disabled={isGenerating || (!prompt.trim())}
                className="w-full bg-gradient-to-r from-primary to-primary/80"
                size="lg"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Images
                  </>
                )}
              </Button>
              
              {/* Debug Button - Only show in development */}
              {process.env.NODE_ENV === 'development' && (
                <Button 
                  onClick={testImagePersistence}
                  variant="outline"
                  size="sm"
                  className="w-full"
                >
                  🔍 Debug Image Persistence
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Results */}
        <div className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <ImageIcon className="h-5 w-5" />
                <span>Generated Images</span>
              </CardTitle>
              <CardDescription>
                Your AI-generated images will appear here
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isGenerating ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
                  <h3 className="text-lg font-semibold mb-2">Creating Your Images</h3>
                  <p className="text-muted-foreground text-center">
                    AI is generating high-quality images based on your prompt...
                  </p>
                </div>
              ) : generatedImages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Ready to Create</h3>
                  <p className="text-muted-foreground text-center">
                    Enter a prompt and click generate to create amazing AI images
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {generatedImages.map((image, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={image}
                          alt={`Generated image ${index + 1}`}
                          className="w-full h-48 object-cover rounded-lg"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center space-x-2">
                          <Button size="sm" variant="secondary">
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          <Button size="sm" variant="secondary">
                            <Download className="h-4 w-4 mr-1" />
                            Save
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex justify-between items-center pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Generated {generatedImages.length} images • {aspectRatio} • {stylePreset}
                    </div>
                    <div className="flex space-x-2">
                      <Button variant="outline" size="sm">
                        <RefreshCw className="h-4 w-4 mr-1" />
                        Regenerate
                      </Button>
                      <Button size="sm">
                        <Download className="h-4 w-4 mr-1" />
                        Save All
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};