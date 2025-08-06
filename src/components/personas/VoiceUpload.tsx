import { useCallback, useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { 
  Mic, 
  Square, 
  Play, 
  Pause, 
  Upload, 
  X, 
  AlertCircle,
  CheckCircle2,
  Volume2
} from "lucide-react";

interface VoiceUploadProps {
  voiceClip: File | null;
  onVoiceChange: (voiceClip: File | null) => void;
}

export const VoiceUpload = ({ voiceClip, onVoiceChange }: VoiceUploadProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      const chunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (event) => {
        chunks.push(event.data);
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const file = new File([blob], 'voice-sample.webm', { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        
        onVoiceChange(file);
        setAudioUrl(url);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      // Start timer
      intervalRef.current = setInterval(() => {
        setRecordingTime(prev => {
          if (prev >= 10) {
            stopRecording();
            return 10;
          }
          return prev + 0.1;
        });
      }, 100);
      
    } catch (error) {
      toast({
        title: "Recording failed",
        description: "Unable to access microphone. Please check permissions.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [isRecording]);

  const playAudio = () => {
    if (audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    const file = files[0];
    const maxSize = 50 * 1024 * 1024; // 50MB
    const allowedTypes = ['audio/wav', 'audio/mp3', 'audio/webm', 'audio/ogg', 'audio/m4a'];
    
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a valid audio file (WAV, MP3, WebM, OGG, M4A)",
        variant: "destructive",
      });
      return;
    }
    
    if (file.size > maxSize) {
      toast({
        title: "File too large",
        description: "Audio file must be smaller than 50MB",
        variant: "destructive",
      });
      return;
    }
    
    onVoiceChange(file);
    setAudioUrl(URL.createObjectURL(file));
    
    toast({
      title: "Audio uploaded",
      description: "Voice sample uploaded successfully",
    });
  };

  const removeVoiceClip = () => {
    onVoiceChange(null);
    setAudioUrl(null);
    setIsPlaying(false);
    setRecordingTime(0);
  };

  const formatTime = (seconds: number) => {
    return `${Math.floor(seconds)}:${Math.floor((seconds % 1) * 10)}`;
  };

  return (
    <div className="space-y-6">
      {/* Recording/Upload Area */}
      {!voiceClip ? (
        <div className="space-y-4">
          {/* Record Option */}
          <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <div className="mx-auto w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center">
                  {isRecording ? (
                    <div className="w-6 h-6 bg-red-500 rounded animate-pulse" />
                  ) : (
                    <Mic className="h-10 w-10 text-primary" />
                  )}
                </div>
                
                <div>
                  <h3 className="text-lg font-semibold mb-2">Record Voice Sample</h3>
                  <p className="text-muted-foreground mb-4">
                    Record 6-10 seconds of clear speech for voice cloning
                  </p>
                  
                  {isRecording && (
                    <div className="space-y-2 mb-4">
                      <Progress value={(recordingTime / 10) * 100} className="h-2" />
                      <p className="text-sm font-medium">
                        Recording: {formatTime(recordingTime)}s / 10s
                      </p>
                    </div>
                  )}
                  
                  <div className="flex justify-center space-x-3">
                    {!isRecording ? (
                      <Button onClick={startRecording} className="bg-red-500 hover:bg-red-600">
                        <Mic className="h-4 w-4 mr-2" />
                        Start Recording
                      </Button>
                    ) : (
                      <Button onClick={stopRecording} variant="outline">
                        <Square className="h-4 w-4 mr-2" />
                        Stop Recording
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Upload Option */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or upload audio file</span>
            </div>
          </div>

          <Card className="border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
                <div>
                  <p className="text-sm text-muted-foreground mb-2">
                    Upload an existing audio file
                  </p>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="hidden"
                    id="audio-upload"
                  />
                  <Button variant="outline" asChild>
                    <label htmlFor="audio-upload" className="cursor-pointer">
                      <Upload className="h-4 w-4 mr-2" />
                      Choose Audio File
                    </label>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Audio Preview */
        <Card className="bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-green-100 dark:bg-green-800 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h4 className="font-medium">Voice Sample Ready</h4>
                  <p className="text-sm text-muted-foreground">
                    {voiceClip.name} • {(voiceClip.size / 1024 / 1024).toFixed(1)}MB
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={playAudio}
                  disabled={!audioUrl}
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={removeVoiceClip}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Requirements */}
      <Card className="bg-muted/50">
        <CardContent className="p-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5" />
            <div className="space-y-2">
              <h4 className="font-medium">Voice Sample Tips</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Record 6-10 seconds of clear, natural speech</li>
                <li>• Speak at normal pace and volume</li>
                <li>• Use a quiet environment with minimal background noise</li>
                <li>• Say something expressive to capture your voice character</li>
                <li>• Supported formats: WAV, MP3, WebM, OGG, M4A</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status */}
      <div className="flex items-center space-x-2">
        {voiceClip ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <AlertCircle className="h-5 w-5 text-amber-500" />
        )}
        <span className="text-sm font-medium">
          {voiceClip ? "Voice sample uploaded" : "Voice sample required"}
        </span>
        <Badge variant={voiceClip ? "default" : "secondary"}>
          {voiceClip ? "Ready" : "Required"}
        </Badge>
      </div>

      {/* Hidden audio element for playback */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}
    </div>
  );
};