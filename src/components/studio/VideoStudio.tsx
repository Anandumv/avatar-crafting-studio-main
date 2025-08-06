import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/hooks/use-toast";
import { 
  Video, 
  Play, 
  Pause,
  Download, 
  Users,
  RefreshCw,
  Sparkles,
  Settings,
  Eye,
  Upload,
  ImageIcon,
  Mic
} from "lucide-react";
import { Persona } from "@/types/persona";
import { videoService } from "@/services/video";
import { imageToVideoService } from "@/services/image-to-video";
import { ImageSelector } from "./ImageSelector";
import { supabase } from "@/integrations/supabase/client";

interface VideoStudioProps {
  personas: Persona[];
}

const VIDEO_STYLES = [
  { value: "talking-head", label: "Talking Head", description: "Direct to camera presentation" },
  { value: "presentation", label: "Presentation", description: "Educational or business style" },
  { value: "casual", label: "Casual Vlog", description: "Relaxed, conversational style" },
  { value: "professional", label: "Professional", description: "Corporate or formal setting" },
];

const VIDEO_DURATIONS = [
  { value: "15", label: "15 seconds", description: "Perfect for social media" },
  { value: "30", label: "30 seconds", description: "Short content clips" },
  { value: "60", label: "1 minute", description: "Extended content" },
  { value: "120", label: "2 minutes", description: "Long-form content" },
];

const BACKGROUNDS = [
  { value: "studio", label: "Studio", description: "Clean studio background" },
  { value: "office", label: "Office", description: "Professional office setting" },
  { value: "home", label: "Home", description: "Casual home environment" },
  { value: "outdoor", label: "Outdoor", description: "Natural outdoor setting" },
  { value: "custom", label: "Custom", description: "Upload your own background" },
];

export const VideoStudio = ({ personas }: VideoStudioProps) => {
  const [script, setScript] = useState("");
  const [selectedPersona, setSelectedPersona] = useState("");
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>("");
  const [videoStyle, setVideoStyle] = useState("talking-head");
  const [duration, setDuration] = useState("30");
  const [background, setBackground] = useState("studio");
  const [usePersona, setUsePersona] = useState(true);
  const [useImageToVideo, setUseImageToVideo] = useState(true);
  const [includeSubtitles, setIncludeSubtitles] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const readyPersonas = personas.filter(p => p.status === 'ready');

  useEffect(() => {
    // Get current user on component mount
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
    };
    getCurrentUser();
  }, []);

  const handleGenerate = async () => {
    if (!script.trim()) {
      toast({
        title: "Missing Script",
        description: "Please enter a script for your video",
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

    if (useImageToVideo && !selectedImageUrl) {
      toast({
        title: "No Image Selected",
        description: "Please select a source image for video generation",
        variant: "destructive",
      });
      return;
    }

    if (!currentUser) {
      toast({
        title: "Not Authenticated",
        description: "Please log in to generate videos",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    
    try {
      let result;

      if (useImageToVideo) {
        // Use image-to-video with ElevenLabs voice
        result = await imageToVideoService.generateVideoFromImage({
          script,
          imageUrl: selectedImageUrl,
          personaId: usePersona ? selectedPersona : undefined,
          duration: parseInt(duration),
          style: videoStyle,
          background,
          includeSubtitles
        }, currentUser.id);
        
        setGeneratedAudio(result.audioUrl);
      } else {
        // Use traditional video generation
        result = await videoService.generateVideo({
          script,
          personaId: usePersona ? selectedPersona : undefined,
          style: videoStyle,
          duration: parseInt(duration),
          background,
          includeSubtitles
        }, currentUser.id);
      }
      
      setGeneratedVideo(result.videoUrl);
      
      toast({
        title: "Video Generated!",
        description: `Created ${duration}s video ${useImageToVideo ? 'from your image with voice' : 'with AI avatar'}`,
      });
    } catch (error: any) {
      console.error('Video generation error:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const togglePlayback = () => {
    setIsPlaying(!isPlaying);
  };

  const estimatedDuration = Math.min(parseInt(duration), Math.ceil(script.length / 3));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Controls */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Video className="h-5 w-5" />
                <span>Video Settings</span>
              </CardTitle>
              <CardDescription>Configure your AI video generation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Script Input */}
              <div className="space-y-2">
                <Label htmlFor="script">Video Script</Label>
                <Textarea
                  id="script"
                  placeholder="Enter your video script here. Be clear and engaging..."
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={6}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{script.length} characters</span>
                  <span>~{estimatedDuration}s estimated</span>
                </div>
              </div>

              {/* Image-to-Video Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Image-to-Video Mode</Label>
                  <p className="text-sm text-muted-foreground">Generate video from your images + voice</p>
                </div>
                <Switch
                  checked={useImageToVideo}
                  onCheckedChange={setUseImageToVideo}
                />
              </div>

              {/* Persona Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Use Persona</Label>
                  <p className="text-sm text-muted-foreground">Use persona's voice and images</p>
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
                        No trained personas available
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

              {/* Video Style */}
              <div className="space-y-2">
                <Label>Video Style</Label>
                <Select value={videoStyle} onValueChange={setVideoStyle}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VIDEO_STYLES.map((style) => (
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

              {/* Duration */}
              <div className="space-y-2">
                <Label>Target Duration</Label>
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VIDEO_DURATIONS.map((dur) => (
                      <SelectItem key={dur.value} value={dur.value}>
                        <div>
                          <div className="font-medium">{dur.label}</div>
                          <div className="text-xs text-muted-foreground">{dur.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Background */}
              <div className="space-y-2">
                <Label>Background</Label>
                <Select value={background} onValueChange={setBackground}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BACKGROUNDS.map((bg) => (
                      <SelectItem key={bg.value} value={bg.value}>
                        <div>
                          <div className="font-medium">{bg.label}</div>
                          <div className="text-xs text-muted-foreground">{bg.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {background === 'custom' && (
                <div className="space-y-2">
                  <Label>Custom Background</Label>
                  <Button variant="outline" className="w-full">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Background
                  </Button>
                </div>
              )}

              {/* Additional Options */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Include Subtitles</Label>
                    <p className="text-sm text-muted-foreground">Add automatic captions</p>
                  </div>
                  <Switch
                    checked={includeSubtitles}
                    onCheckedChange={setIncludeSubtitles}
                  />
                </div>
              </div>

              {/* Generate Button */}
              <Button 
                onClick={handleGenerate}
                disabled={isGenerating || !script.trim() || (useImageToVideo && !selectedImageUrl)}
                className="w-full bg-gradient-to-r from-primary to-primary/80"
                size="lg"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating Video...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Video
                    {useImageToVideo && <><ImageIcon className="h-4 w-4 ml-2" /><Mic className="h-4 w-4 ml-1" /></>}
                  </>
                )}
              </Button>

              {isGenerating && (
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">
                    {useImageToVideo ? 'Veo video generation takes 1-5 minutes' : 'Video generation takes 2-5 minutes'}
                  </p>
                  {useImageToVideo && (
                    <p className="text-xs text-muted-foreground mt-1">
                      🎬 Using Google Veo for image-to-video + ElevenLabs voice
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Image Selection Card - Only show when image-to-video is enabled */}
          {useImageToVideo && currentUser && (
            <ImageSelector
              userId={currentUser.id}
              personaId={usePersona ? selectedPersona : undefined}
              selectedImageUrl={selectedImageUrl}
              onImageSelect={setSelectedImageUrl}
            />
          )}
        </div>

        {/* Results */}
        <div className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Video className="h-5 w-5" />
                <span>Generated Video</span>
              </CardTitle>
              <CardDescription>
                Your AI-generated video will appear here
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isGenerating ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
                  <h3 className="text-lg font-semibold mb-2">Creating Your Video</h3>
                  <p className="text-muted-foreground text-center mb-4">
                    AI is generating your personalized video content...
                  </p>
                  <div className="w-full max-w-sm bg-muted rounded-full h-2">
                    <div className="bg-primary h-2 rounded-full animate-pulse" style={{ width: '45%' }}></div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    {useImageToVideo 
                      ? '🎬 Google Veo is creating your video from image + voice...'
                      : 'This may take 2-5 minutes depending on video length'
                    }
                  </p>
                  {useImageToVideo && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Step 1: Generate ElevenLabs voice ✓<br/>
                      Step 2: Process with Google Veo (in progress...)
                    </p>
                  )}
                </div>
              ) : generatedVideo ? (
                <div className="space-y-4">
                  {/* Video Player Placeholder */}
                  <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Button
                        size="lg"
                        onClick={togglePlayback}
                        className="rounded-full w-16 h-16 bg-white/90 hover:bg-white text-black"
                      >
                        {isPlaying ? (
                          <Pause className="h-6 w-6" />
                        ) : (
                          <Play className="h-6 w-6 ml-1" />
                        )}
                      </Button>
                    </div>
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="bg-black/50 text-white px-3 py-1 rounded text-sm">
                        Sample Video - {duration}s • {videoStyle} • {background}
                      </div>
                    </div>
                  </div>
                  
                  {/* Video Info */}
                  <div className="flex justify-between items-center text-sm text-muted-foreground">
                    <span>Duration: {duration}s</span>
                    <span>Style: {videoStyle}</span>
                    <span>Quality: HD</span>
                    {useImageToVideo && <span className="flex items-center"><ImageIcon className="h-3 w-3 mr-1" />Image + Voice</span>}
                  </div>
                  
                  {/* Audio Player - Show if generated audio exists */}
                  {generatedAudio && (
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm font-medium">Generated Audio</Label>
                        <Badge variant="secondary">ElevenLabs</Badge>
                      </div>
                      <audio controls className="w-full h-8">
                        <source src={generatedAudio} type="audio/mpeg" />
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  )}
                  
                  {/* Actions */}
                  <div className="grid grid-cols-3 gap-2">
                    <Button variant="outline">
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate
                    </Button>
                    <Button variant="outline">
                      <Eye className="h-4 w-4 mr-2" />
                      Preview
                    </Button>
                    <Button variant="outline">
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>

                  {/* Export Options */}
                  <Card className="bg-muted/30">
                    <CardContent className="p-4">
                      <h4 className="font-medium mb-2">Export Options</h4>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <Button variant="ghost" size="sm" className="justify-start">
                          MP4 (1080p)
                        </Button>
                        <Button variant="ghost" size="sm" className="justify-start">
                          MP4 (720p)
                        </Button>
                        <Button variant="ghost" size="sm" className="justify-start">
                          GIF (Animated)
                        </Button>
                        <Button variant="ghost" size="sm" className="justify-start">
                          Audio Only
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16">
                  <Video className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Ready to Create</h3>
                  <p className="text-muted-foreground text-center">
                    Enter a script and configure settings to generate your AI video
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};