import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { 
  Upload, 
  User, 
  Video, 
  Play,
  Pause,
  Download, 
  RefreshCw,
  Sparkles,
  CheckCircle,
  ArrowRight,
  ImageIcon,
  Mic
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { elevenLabsService } from "@/services/elevenlabs";
import { geminiService } from "@/services/gemini";

type FlowStep = 'upload' | 'avatar' | 'video' | 'complete';

const VOICE_STYLES = [
  { value: "professional", label: "Professional", description: "Business presentation style" },
  { value: "friendly", label: "Friendly", description: "Warm and conversational" },
  { value: "energetic", label: "Energetic", description: "Upbeat and lively" },
  { value: "calm", label: "Calm", description: "Soothing and relaxed" },
];

const VIDEO_STYLES = [
  { value: "talking-head", label: "Talking Head", description: "Direct to camera presentation" },
  { value: "presentation", label: "Presentation", description: "Educational or business style" },
  { value: "casual", label: "Casual", description: "Relaxed, conversational style" },
];

export const HeyGenStudio = () => {
  // Flow state
  const [currentStep, setCurrentStep] = useState<FlowStep>('upload');
  const [progress, setProgress] = useState(0);
  
  // Upload state
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Avatar state
  const [avatarName, setAvatarName] = useState("");
  const [voiceStyle, setVoiceStyle] = useState("professional");
  const [isCreatingAvatar, setIsCreatingAvatar] = useState(false);
  const [avatarId, setAvatarId] = useState<string | null>(null);
  
  // Video state
  const [script, setScript] = useState("");
  const [videoStyle, setVideoStyle] = useState("talking-head");
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Step 1: Image Upload
  const handleImageUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        toast({
          title: "File too large",
          description: "Please select an image smaller than 10MB",
          variant: "destructive",
        });
        return;
      }
      
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
        setProgress(25);
        toast({
          title: "Image uploaded!",
          description: "Ready to create your avatar",
        });
      };
      reader.readAsDataURL(file);
    }
  }, []);

  // Step 2: Create Avatar
  const handleCreateAvatar = async () => {
    if (!imageFile || !avatarName.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide an avatar name",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingAvatar(true);
    setCurrentStep('avatar');
    
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      // Upload image to Supabase
      setProgress(35);
      const filename = `avatars/${user.id}/${Date.now()}-${imageFile.name}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('generated-content')
        .upload(filename, imageFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('generated-content')
        .getPublicUrl(filename);

      setProgress(50);

      // Create avatar record in database
      const { data: avatar, error: avatarError } = await supabase
        .from('personas')
        .insert({
          user_id: user.id,
          name: avatarName,
          base_look: 'uploaded-photo',
          tone: voiceStyle,
          status: 'ready',
          image_urls: [publicUrl],
          metadata: {
            created_from_upload: true,
            voice_style: voiceStyle,
            original_filename: imageFile.name
          }
        })
        .select()
        .single();

      if (avatarError) throw avatarError;

      setAvatarId(avatar.id);
      setProgress(75);
      setCurrentStep('video');
      
      toast({
        title: "Avatar Created!",
        description: `${avatarName} is ready for video generation`,
      });

    } catch (error: any) {
      console.error('Avatar creation error:', error);
      toast({
        title: "Avatar Creation Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCreatingAvatar(false);
    }
  };

  // Step 3: Generate Video
  const handleGenerateVideo = async () => {
    if (!script.trim() || !uploadedImage || !avatarId) {
      toast({
        title: "Missing Information",
        description: "Please enter a script for your video",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingVideo(true);
    setCurrentStep('video');
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      setProgress(80);

      // Step 1: Generate voice with ElevenLabs
      console.log('🎤 Generating voice with ElevenLabs...');
      const audioUrl = await elevenLabsService.generateSpeechAndSave(
        script, 
        "21m00Tcm4TlvDq8ikWAM", // Default voice
        user.id,
        {
          avatar_id: avatarId,
          voice_style: voiceStyle,
          script: script
        }
      );
      setGeneratedAudio(audioUrl);

      setProgress(90);

      // Step 2: Generate video with Veo
      console.log('🎬 Generating video with Veo...');
      const videoPrompt = createVideoPrompt(script, videoStyle);
      
      const { videoUrl } = await geminiService.generateVideoFromImage(
        uploadedImage,
        videoPrompt,
        {
          aspectRatio: '16:9',
          personGeneration: 'ALLOW'
        }
      );

      // Save video to database
      const { data: videoRecord, error: videoError } = await supabase
        .from('generated_content')
        .insert({
          user_id: user.id,
          type: 'video',
          public_url: videoUrl,
          file_path: `generated-videos/${user.id}/${Date.now()}-heygen-style.mp4`,
          metadata: {
            avatar_id: avatarId,
            avatar_name: avatarName,
            script: script,
            voice_style: voiceStyle,
            video_style: videoStyle,
            audio_url: audioUrl,
            source_image: uploadedImage,
            service: 'heygen-style-flow'
          }
        })
        .select()
        .single();

      if (videoError) throw videoError;

      setGeneratedVideo(videoUrl);
      setProgress(100);
      setCurrentStep('complete');

      toast({
        title: "Video Generated!",
        description: `Your ${avatarName} video is ready!`,
      });

    } catch (error: any) {
      console.error('Video generation error:', error);
      toast({
        title: "Video Generation Failed", 
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Helper method for video prompt
  const createVideoPrompt = (script: string, style: string): string => {
    let prompt = '';
    
    switch (style) {
      case 'talking-head':
        prompt = 'A person speaking directly to camera with clear facial expressions and natural lip sync';
        break;
      case 'presentation':
        prompt = 'An engaging presenter speaking with confident gestures and professional demeanor';
        break; 
      case 'casual':
        prompt = 'A relaxed person speaking naturally with friendly expressions and casual body language';
        break;
      default:
        prompt = 'A person speaking with engaging expression and natural movement';
    }
    
    const scriptPreview = script.substring(0, 100);
    prompt += `. The scene should match the tone of: "${scriptPreview}...". High quality, smooth motion, natural expressions.`;
    
    return prompt;
  };

  const resetFlow = () => {
    setCurrentStep('upload');
    setProgress(0);
    setUploadedImage(null);
    setImageFile(null);
    setAvatarName("");
    setAvatarId(null);
    setScript("");
    setGeneratedVideo(null);
    setGeneratedAudio(null);
  };

  const togglePlayback = () => {
    setIsPlaying(!isPlaying);
  };

  return (
    <div className="space-y-6">
      {/* Premium Progress Header */}
      <Card className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 dark:from-indigo-900/20 dark:via-purple-900/20 dark:to-pink-900/20 border-2 border-indigo-200/50 dark:border-indigo-700/50 shadow-xl">
        <CardHeader className="pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl shadow-lg">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  AI Avatar Video Studio
                </CardTitle>
                <CardDescription className="text-lg font-medium text-muted-foreground">
                  Professional avatar videos in 3 simple steps
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-0 px-3 py-1 text-sm font-semibold">
                🚀 AI Powered
              </Badge>
              <Badge className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-0 px-3 py-1 text-sm font-semibold">
                ⚡ Fast Generation
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div className="relative">
              <Progress 
                value={progress} 
                className="w-full h-3 bg-gray-200 dark:bg-gray-700" 
              />
              <div className="absolute top-0 left-0 w-full h-3 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full opacity-20"></div>
            </div>
            <div className="flex justify-between items-center">
              <div className={`flex flex-col items-center space-y-2 transition-all duration-300 ${
                currentStep === 'upload' || progress > 0 ? 'scale-105' : 'opacity-60'
              }`}>
                <div className={`p-3 rounded-2xl ${
                  progress >= 25 
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' 
                    : 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'
                }`}>
                  {progress >= 25 ? <CheckCircle className="h-6 w-6" /> : <Upload className="h-6 w-6" />}
                </div>
                <div className="text-center">
                  <div className="font-semibold text-sm">Upload Photo</div>
                  <div className="text-xs text-muted-foreground">High quality portrait</div>
                </div>
              </div>
              
              <div className="flex-1 mx-4">
                <div className="h-0.5 bg-gradient-to-r from-indigo-300 to-purple-300 dark:from-indigo-700 dark:to-purple-700"></div>
              </div>
              
              <div className={`flex flex-col items-center space-y-2 transition-all duration-300 ${
                currentStep === 'avatar' || progress > 50 ? 'scale-105' : 'opacity-60'
              }`}>
                <div className={`p-3 rounded-2xl ${
                  progress >= 75 
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' 
                    : 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'
                }`}>
                  {progress >= 75 ? <CheckCircle className="h-6 w-6" /> : <User className="h-6 w-6" />}
                </div>
                <div className="text-center">
                  <div className="font-semibold text-sm">Create Avatar</div>
                  <div className="text-xs text-muted-foreground">AI processing</div>
                </div>
              </div>
              
              <div className="flex-1 mx-4">
                <div className="h-0.5 bg-gradient-to-r from-purple-300 to-pink-300 dark:from-purple-700 dark:to-pink-700"></div>
              </div>
              
              <div className={`flex flex-col items-center space-y-2 transition-all duration-300 ${
                currentStep === 'video' || progress > 75 ? 'scale-105' : 'opacity-60'
              }`}>
                <div className={`p-3 rounded-2xl ${
                  progress >= 100 
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' 
                    : 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'
                }`}>
                  {progress >= 100 ? <CheckCircle className="h-6 w-6" /> : <Video className="h-6 w-6" />}
                </div>
                <div className="text-center">
                  <div className="font-semibold text-sm">Generate Video</div>
                  <div className="text-xs text-muted-foreground">HD quality</div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Panel - Controls */}
        <div className="space-y-6">
          
          {/* Step 1: Image Upload */}
          {currentStep === 'upload' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="h-5 w-5" />
                  <span>Upload Your Photo</span>
                </CardTitle>
                <CardDescription>
                  Choose a clear photo of yourself to create your avatar
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="image-upload"
                    disabled={isUploading}
                  />
                  <label 
                    htmlFor="image-upload" 
                    className="cursor-pointer block"
                  >
                    {uploadedImage ? (
                      <div className="space-y-2">
                        <img 
                          src={uploadedImage} 
                          alt="Uploaded" 
                          className="w-32 h-32 object-cover rounded-lg mx-auto"
                        />
                        <p className="text-sm text-green-600">✓ Image uploaded successfully</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground" />
                        <p className="text-lg font-medium">Click to upload your photo</p>
                        <p className="text-sm text-muted-foreground">
                          PNG, JPG up to 10MB • Best results with clear face photos
                        </p>
                      </div>
                    )}
                  </label>
                </div>

                {uploadedImage && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="avatar-name">Avatar Name</Label>
                      <input
                        id="avatar-name"
                        type="text"
                        placeholder="e.g., Professional Me, Casual Sarah..."
                        value={avatarName}
                        onChange={(e) => setAvatarName(e.target.value)}
                        className="w-full p-2 border rounded-md"
                      />
                    </div>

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

                    <Button 
                      onClick={handleCreateAvatar}
                      disabled={!avatarName.trim() || isCreatingAvatar}
                      className="w-full"
                      size="lg"
                    >
                      {isCreatingAvatar ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Creating Avatar...
                        </>
                      ) : (
                        <>
                          <User className="h-4 w-4 mr-2" />
                          Create Avatar
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 2: Video Generation */}
          {(currentStep === 'video' || currentStep === 'complete') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Video className="h-5 w-5" />
                  <span>Generate Video</span>
                </CardTitle>
                <CardDescription>
                  Enter your script to create a video with your avatar
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="script">Video Script</Label>
                  <Textarea
                    id="script"
                    placeholder="Hello! Welcome to my presentation. Today I'll be talking about..."
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    rows={6}
                    disabled={currentStep === 'complete'}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{script.length} characters</span>
                    <span>~{Math.ceil(script.length / 15)} seconds</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Video Style</Label>
                  <Select 
                    value={videoStyle} 
                    onValueChange={setVideoStyle}
                    disabled={currentStep === 'complete'}
                  >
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

                {currentStep !== 'complete' && (
                  <Button 
                    onClick={handleGenerateVideo}
                    disabled={!script.trim() || isGeneratingVideo}
                    className="w-full bg-gradient-to-r from-primary to-primary/80"
                    size="lg"
                  >
                    {isGeneratingVideo ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Generating Video...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Generate Video
                      </>
                    )}
                  </Button>
                )}

                {currentStep === 'complete' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button onClick={resetFlow} variant="outline">
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Create New
                    </Button>
                    <Button variant="outline">
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>
                )}

                {isGeneratingVideo && (
                  <div className="text-center text-sm text-muted-foreground">
                    <p>🎤 Step 1: Generating voice with ElevenLabs...</p>
                    <p>🎬 Step 2: Creating video with Google Veo...</p>
                    <p className="mt-2">This usually takes 1-3 minutes</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Panel - Preview */}
        <div className="space-y-6">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Video className="h-5 w-5" />
                <span>Preview</span>
              </CardTitle>
              <CardDescription>
                Your avatar and video will appear here
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Show uploaded image during avatar creation */}
              {uploadedImage && currentStep !== 'complete' && !generatedVideo && (
                <div className="text-center space-y-4">
                  <img 
                    src={uploadedImage} 
                    alt="Avatar Preview" 
                    className="w-64 h-64 object-cover rounded-lg mx-auto border-4 border-primary/20"
                  />
                  {avatarId && (
                    <div className="space-y-2">
                      <Badge variant="secondary" className="text-lg px-4 py-2">
                        ✓ {avatarName}
                      </Badge>
                      <p className="text-sm text-muted-foreground">
                        Avatar created • Ready for video generation
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Show generated video */}
              {generatedVideo && currentStep === 'complete' && (
                <div className="space-y-4">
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
                        {avatarName} • {videoStyle} • HeyGen-style
                      </div>
                    </div>
                  </div>

                  {/* Audio Player */}
                  {generatedAudio && (
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm font-medium">Generated Voice</Label>
                        <Badge variant="secondary">ElevenLabs</Badge>
                      </div>
                      <audio controls className="w-full h-8">
                        <source src={generatedAudio} type="audio/mpeg" />
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  )}

                  <div className="text-center">
                    <Badge className="text-lg px-4 py-2 bg-green-500">
                      ✓ Video Complete!
                    </Badge>
                    <p className="text-sm text-muted-foreground mt-2">
                      Your {avatarName} video is ready to download and share
                    </p>
                  </div>
                </div>
              )}

              {/* Empty state */}
              {!uploadedImage && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Upload className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Upload Your Photo</h3>
                  <p className="text-muted-foreground">
                    Start by uploading a clear photo to create your avatar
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