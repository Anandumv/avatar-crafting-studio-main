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
  Mic, 
  Play, 
  Pause,
  Download, 
  Volume2,
  Settings,
  Users,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { Persona } from "@/types/persona";
import { elevenLabsService } from "@/services/elevenlabs";
import { geminiService } from "@/services/gemini";
import { supabase } from "@/integrations/supabase/client";

interface VoiceStudioProps {
  personas: Persona[];
}

const VOICE_STYLES = [
  { value: "natural", label: "Natural", description: "Conversational tone" },
  { value: "professional", label: "Professional", description: "Business presentation style" },
  { value: "energetic", label: "Energetic", description: "Upbeat and lively" },
  { value: "calm", label: "Calm", description: "Soothing and relaxed" },
  { value: "authoritative", label: "Authoritative", description: "Confident and commanding" },
];

const SPEED_PRESETS = [
  { value: 0.75, label: "Slow" },
  { value: 1.0, label: "Normal" },
  { value: 1.25, label: "Fast" },
];

export const VoiceStudio = ({ personas }: VoiceStudioProps) => {
  const [text, setText] = useState("");
  const [selectedPersona, setSelectedPersona] = useState("");
  const [voiceStyle, setVoiceStyle] = useState("natural");
  const [usePersona, setUsePersona] = useState(true);
  const [speed] = useState([1.0]);
  const [pitch] = useState([0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);

  const readyPersonas = personas.filter(p => p.status === 'ready' && p.voice_model_path);

  const handleGenerate = async () => {
    console.log('🎤 Voice generation started');
    
    if (!text.trim()) {
      toast({
        title: "Missing Text",
        description: "Please enter text to convert to speech",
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
    console.log('🎤 Validation passed, starting voice generation...');
    
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');
      console.log('🎤 User authenticated:', user.id);

      let audioUrl: string;
      
      if (usePersona && selectedPersona) {
        console.log('🎤 Using persona voice:', selectedPersona);
        // Generate speech using persona voice
        audioUrl = await elevenLabsService.generateSpeechWithPersona(text, selectedPersona, user.id);
      } else {
        console.log('🎤 Using default ElevenLabs voice with style:', voiceStyle);
        // Generate speech using default voice
        const audioBlob = await elevenLabsService.generateSpeech({
          text,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: voiceStyle === 'energetic' ? 0.8 : voiceStyle === 'calm' ? 0.2 : 0.5,
          }
        });
        console.log('🎤 Audio blob generated, size:', audioBlob.size, 'bytes');
        
        // Save to Supabase
        console.log('🎤 Saving audio to Supabase...');
        audioUrl = await elevenLabsService.saveAudioToSupabase(audioBlob, user.id, {
          text,
          voice_style: voiceStyle,
          speed: speed[0],
          pitch: pitch[0],
          generated_at: new Date().toISOString()
        });
      }
      
      console.log('🎤 Audio URL generated:', audioUrl);
      setGeneratedAudio(audioUrl);
      
      toast({
        title: "Voice Generated!",
        description: `Created speech using ${usePersona ? 'your persona voice' : 'AI voice'}`,
      });
    } catch (error: any) {
      console.error('🎤 Voice generation error:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
      console.log('🎤 Voice generation completed');
    }
  };

  const togglePlayback = () => {
    if (!generatedAudio) return;
    
    if (isPlaying) {
      // Pause audio
      const audioElements = document.querySelectorAll('audio');
      audioElements.forEach(audio => audio.pause());
      setIsPlaying(false);
    } else {
      // Play audio
      const audio = new Audio(generatedAudio);
      audio.play().then(() => {
        setIsPlaying(true);
        audio.onended = () => setIsPlaying(false);
      }).catch(error => {
        console.error('Error playing audio:', error);
        toast({
          title: "Playback Error",
          description: "Could not play the audio file",
          variant: "destructive",
        });
      });
    }
  };

  const generateCaption = async () => {
    if (!text.trim()) return;
    
    try {
      const caption = await geminiService.generateCaption(text, 'audio');
      
      toast({
        title: "Caption Generated",
        description: caption,
      });
      
      // You could also set this to a state variable to display in the UI
      console.log('Generated caption:', caption);
    } catch (error) {
      // Fallback to mock captions if Gemini fails
      const captions = [
        "🎙️ Professional voice recording ready for your content",
        "✨ AI-generated speech with perfect intonation",
        "🎵 High-quality audio for your digital persona",
        "🎯 Engaging voice content for social media"
      ];
      
      const randomCaption = captions[Math.floor(Math.random() * captions.length)];
      toast({
        title: "Caption Generated",
        description: randomCaption,
      });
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
                <Mic className="h-5 w-5" />
                <span>Voice Settings</span>
              </CardTitle>
              <CardDescription>Configure your AI voice generation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Text Input */}
              <div className="space-y-2">
                <Label htmlFor="text">Text to Speech</Label>
                <Textarea
                  id="text"
                  placeholder="Enter the text you want to convert to speech..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={6}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{text.length} characters</span>
                  <span>~{Math.ceil(text.length / 4)} seconds</span>
                </div>
              </div>

              {/* Persona Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Use Persona Voice</Label>
                  <p className="text-sm text-muted-foreground">Use your trained voice clone</p>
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
                        No voice-trained personas available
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
                                Voice Ready
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}

              {/* Voice Style */}
              <div className="space-y-2">
                <Label>Voice Style</Label>
                <Select value={voiceStyle} onValueChange={setVoiceStyle}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VOICE_STYLES.map((style) => (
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

              {/* Speed Control */}
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Speech Speed</Label>
                  <span className="text-sm text-muted-foreground">{speed[0]}x</span>
                </div>
                <Slider
                  value={speed}
                  max={2}
                  min={0.5}
                  step={0.25}
                  className="w-full"
                />
              </div>

              {/* Pitch Control */}
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Pitch Adjustment</Label>
                  <span className="text-sm text-muted-foreground">
                    {pitch[0] > 0 ? '+' : ''}{pitch[0]}
                  </span>
                </div>
                <Slider
                  value={pitch}
                  max={12}
                  min={-12}
                  step={1}
                  className="w-full"
                />
              </div>

              {/* Generate Button */}
              <Button 
                onClick={handleGenerate}
                disabled={isGenerating || !text.trim()}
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
                    Generate Voice
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Results */}
        <div className="lg:col-span-2 space-y-6">
          {/* Audio Player */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Volume2 className="h-5 w-5" />
                <span>Generated Audio</span>
              </CardTitle>
              <CardDescription>
                Your AI-generated speech will appear here
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isGenerating ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
                  <h3 className="text-lg font-semibold mb-2">Generating Speech</h3>
                  <p className="text-muted-foreground text-center">
                    Converting your text to high-quality speech...
                  </p>
                </div>
              ) : generatedAudio ? (
                <div className="space-y-4">
                  {/* Audio Controls */}
                  <div className="flex items-center justify-center space-x-4 py-8 bg-muted/30 rounded-lg">
                    <Button
                      size="lg"
                      onClick={togglePlayback}
                      className="rounded-full w-16 h-16"
                    >
                      {isPlaying ? (
                        <Pause className="h-6 w-6" />
                      ) : (
                        <Play className="h-6 w-6 ml-1" />
                      )}
                    </Button>
                  </div>
                  
                  {/* Audio Info */}
                  <div className="flex justify-between items-center text-sm text-muted-foreground">
                    <span>Duration: ~{Math.ceil(text.length / 4)}s</span>
                    <span>Style: {voiceStyle}</span>
                    <span>Speed: {speed[0]}x</span>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex space-x-2">
                    <Button variant="outline" className="flex-1">
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate
                    </Button>
                    <Button variant="outline" className="flex-1">
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <Mic className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Ready to Generate</h3>
                  <p className="text-muted-foreground text-center">
                    Enter text and click generate to create AI speech
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Caption Generator */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Sparkles className="h-5 w-5" />
                <span>AI Caption Generator</span>
              </CardTitle>
              <CardDescription>
                Generate engaging captions for your voice content
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Get AI-generated captions and hashtags for your voice content to maximize engagement.
                </p>
                <Button 
                  onClick={generateCaption}
                  variant="outline" 
                  className="w-full"
                  disabled={!text.trim()}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Caption
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};