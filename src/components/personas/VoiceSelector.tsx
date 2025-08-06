import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { elevenLabsService } from "@/services/elevenlabs";
import { 
  Play, 
  Pause, 
  Volume2, 
  User, 
  Users,
  Mic
} from "lucide-react";

interface Voice {
  voice_id: string;
  name: string;
  gender?: string;
  accent?: string;
  description?: string;
  preview_url?: string;
}

interface VoiceSelectorProps {
  selectedVoiceId: string | null;
  onVoiceChange: (voiceId: string, voice: Voice) => void;
}

export const VoiceSelector = ({ selectedVoiceId, onVoiceChange }: VoiceSelectorProps) => {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [audioPreview, setAudioPreview] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    loadVoices();
    return () => {
      if (audioPreview) {
        audioPreview.pause();
        audioPreview.src = '';
      }
    };
  }, [audioPreview]);

  const loadVoices = async () => {
    try {
      setLoading(true);
      const voiceList = await elevenLabsService.getVoices();
      setVoices(voiceList);
    } catch (error) {
      console.error('Error loading voices:', error);
      toast({
        title: "Error",
        description: "Failed to load voice library. Using default voices.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const playVoicePreview = async (voice: Voice) => {
    try {
      if (playingVoice === voice.voice_id) {
        // Stop current playback
        if (audioPreview) {
          audioPreview.pause();
          audioPreview.src = '';
        }
        setPlayingVoice(null);
        setAudioPreview(null);
        return;
      }

      // Stop any current audio
      if (audioPreview) {
        audioPreview.pause();
        audioPreview.src = '';
      }

      setPlayingVoice(voice.voice_id);

      // Generate a short sample with the voice
      const sampleText = `Hello! I'm ${voice.name}. This is how I sound. Perfect for your avatar!`;
      
      const audioBlob = await elevenLabsService.generateSpeech({
        text: sampleText,
        voice_id: voice.voice_id,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
        }
      });

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      
      audio.onended = () => {
        setPlayingVoice(null);
        URL.revokeObjectURL(audioUrl);
        setAudioPreview(null);
      };
      
      audio.onerror = () => {
        setPlayingVoice(null);
        URL.revokeObjectURL(audioUrl);
        setAudioPreview(null);
        toast({
          title: "Playback Error", 
          description: "Could not play voice preview",
          variant: "destructive",
        });
      };

      setAudioPreview(audio);
      await audio.play();
      
    } catch (error) {
      console.error('Error playing voice preview:', error);
      setPlayingVoice(null);
      toast({
        title: "Preview Error",
        description: "Could not generate voice preview",
        variant: "destructive",
      });
    }
  };

  const selectVoice = (voice: Voice) => {
    onVoiceChange(voice.voice_id, voice);
    toast({
      title: "Voice Selected",
      description: `Selected ${voice.name} as your avatar's voice`,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-2 text-muted-foreground">Loading voice library...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center space-x-2">
          <Volume2 className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Choose Your Avatar's Voice</h3>
        </div>
        <p className="text-muted-foreground">
          Select from ElevenLabs' professional voice library
        </p>
      </div>

      <div className="grid gap-4 max-h-96 overflow-y-auto pr-2">
        {voices.map((voice) => (
          <Card 
            key={voice.voice_id}
            className={`cursor-pointer transition-all hover:shadow-md ${
              selectedVoiceId === voice.voice_id 
                ? 'ring-2 ring-primary bg-primary/5' 
                : 'hover:bg-muted/50'
            }`}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    voice.gender === 'female' ? 'bg-pink-100 text-pink-600' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {voice.gender === 'female' ? <User className="h-5 w-5" /> : <Users className="h-5 w-5" />}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h4 className="font-medium">{voice.name}</h4>
                      {voice.gender && (
                        <Badge variant="outline" className="text-xs">
                          {voice.gender}
                        </Badge>
                      )}
                      {voice.accent && (
                        <Badge variant="secondary" className="text-xs">
                          {voice.accent}
                        </Badge>
                      )}
                    </div>
                    {voice.description && (
                      <p className="text-sm text-muted-foreground">{voice.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      playVoicePreview(voice);
                    }}
                    disabled={playingVoice !== null && playingVoice !== voice.voice_id}
                  >
                    {playingVoice === voice.voice_id ? (
                      <>
                        <Pause className="h-4 w-4 mr-1" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-1" />
                        Preview
                      </>
                    )}
                  </Button>
                  
                  <Button
                    size="sm"
                    variant={selectedVoiceId === voice.voice_id ? "default" : "secondary"}
                    onClick={() => selectVoice(voice)}
                  >
                    {selectedVoiceId === voice.voice_id ? "Selected" : "Select"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedVoiceId && (
        <Card className="bg-green-50 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Mic className="h-5 w-5 text-green-600" />
              <span className="font-medium text-green-800">
                Voice selected: {voices.find(v => v.voice_id === selectedVoiceId)?.name}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};