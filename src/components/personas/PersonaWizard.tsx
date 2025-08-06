import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { ImageUpload } from "./ImageUpload";
import { VoiceUpload } from "./VoiceUpload";
import { openaiService } from "@/services/openai";
import { elevenLabsService } from "@/services/elevenlabs";
import { 
  ChevronLeft, 
  ChevronRight, 
  User, 
  Camera, 
  Mic, 
  Settings, 
  Sparkles,
  Check,
  Wand2
} from "lucide-react";

interface PersonaData {
  name: string;
  tone: string;
  base_look: string;
  images: File[];
  voiceClip: File | null;
}

const STEPS = [
  { id: 1, title: "Basic Info", icon: User, description: "Name and personality" },
  { id: 2, title: "Images", icon: Camera, description: "Upload training photos" },
  { id: 3, title: "Voice", icon: Mic, description: "Record voice sample" },
  { id: 4, title: "Settings", icon: Settings, description: "Final configuration" },
];

const TONE_OPTIONS = [
  { value: "professional", label: "Professional", description: "Serious and business-like" },
  { value: "friendly", label: "Friendly", description: "Warm and approachable" },
  { value: "creative", label: "Creative", description: "Artistic and expressive" },
  { value: "confident", label: "Confident", description: "Bold and assertive" },
  { value: "casual", label: "Casual", description: "Relaxed and informal" },
  { value: "mysterious", label: "Mysterious", description: "Enigmatic and intriguing" },
];

const STYLE_OPTIONS = [
  { value: "realistic", label: "Realistic", description: "Photographic style" },
  { value: "artistic", label: "Artistic", description: "Stylized illustration" },
  { value: "anime", label: "Anime", description: "Japanese animation style" },
  { value: "cinematic", label: "Cinematic", description: "Movie-like quality" },
  { value: "vintage", label: "Vintage", description: "Classic retro style" },
];

export const PersonaWizard = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingName, setIsGeneratingName] = useState(false);
  const [personaData, setPersonaData] = useState<PersonaData>({
    name: "",
    tone: "",
    base_look: "",
    images: [],
    voiceClip: null,
  });
  const navigate = useNavigate();

  const updatePersonaData = (updates: Partial<PersonaData>) => {
    setPersonaData(prev => ({ ...prev, ...updates }));
  };

  const generatePersonaName = async () => {
    if (!personaData.tone || !personaData.base_look) {
      toast({
        title: "Missing Information",
        description: "Please select both personality tone and visual style first.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingName(true);
    try {
      const generatedName = await openaiService.generatePersonaName({
        tone: personaData.tone,
        style: personaData.base_look
      });
      updatePersonaData({ name: generatedName.trim() });
      toast({
        title: "Name Generated!",
        description: "AI has suggested a name for your avatar.",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Couldn't generate name. Please enter one manually.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingName(false);
    }
  };

  const nextStep = () => {
    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return personaData.name.length > 0 && personaData.tone.length > 0;
      case 2:
        return personaData.images.length >= 5;
      case 3:
        return personaData.voiceClip !== null;
      case 4:
        return personaData.base_look.length > 0;
      default:
        return true;
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create persona record
      const { data: persona, error: personaError } = await supabase
        .from("personas")
        .insert({
          user_id: user.id,
          name: personaData.name,
          tone: personaData.tone,
          base_look: personaData.base_look,
          status: "training",
          training_progress: 0,
        })
        .select()
        .single();

      if (personaError) throw personaError;

      // Upload images
      for (let i = 0; i < personaData.images.length; i++) {
        const file = personaData.images[i];
        const fileName = `${persona.id}/image_${i + 1}.${file.name.split('.').pop()}`;
        
        const { error: imageError } = await supabase.storage
          .from("persona-images")
          .upload(fileName, file);

        if (imageError) {
          console.error("Error uploading image:", imageError);
        }
      }

      // Upload voice clip and create voice clone
      if (personaData.voiceClip) {
        const voiceFileName = `${persona.id}/voice_sample.${personaData.voiceClip.name.split('.').pop()}`;
        
        const { error: voiceError } = await supabase.storage
          .from("persona-audio")
          .upload(voiceFileName, personaData.voiceClip);

        if (voiceError) {
          console.error("Error uploading voice:", voiceError);
        } else {
          // Create voice clone with ElevenLabs
          try {
            await elevenLabsService.createPersonaVoice(persona.id, personaData.voiceClip, user.id);
          } catch (cloneError) {
            console.error("Error cloning voice:", cloneError);
          }
        }

        // Update persona with voice path
        await supabase
          .from("personas")
          .update({ voice_model_path: voiceFileName })
          .eq("id", persona.id);
      }

      // Simulate training progress
      setTimeout(async () => {
        await supabase
          .from("personas")
          .update({ training_progress: 25 })
          .eq("id", persona.id);
      }, 2000);

      toast({
        title: "Persona Created!",
        description: "Your AI persona is now training. This may take a few minutes.",
      });

      navigate("/dashboard");
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : 'An error occurred',
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const currentStepData = STEPS[currentStep - 1];
  const progress = (currentStep / STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Create AI Avatar
            </h1>
            <p className="text-muted-foreground">Build your personalized digital avatar</p>
          </div>
          <Button variant="ghost" onClick={() => navigate("/dashboard")}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium">Step {currentStep} of {STEPS.length}</span>
            <span className="text-sm text-muted-foreground">{Math.round(progress)}% Complete</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Steps Navigation */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              const isValidated = validateStep(step.id);

              return (
                <div key={step.id} className="flex items-center">
                  <div className={`
                    flex items-center justify-center w-12 h-12 rounded-full border-2 transition-all
                    ${isCompleted 
                      ? 'bg-primary border-primary text-primary-foreground' 
                      : isActive 
                        ? 'border-primary text-primary bg-primary/10' 
                        : 'border-muted-foreground/30 text-muted-foreground'
                    }
                  `}>
                    {isCompleted ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>
                  <div className="ml-3 hidden sm:block">
                    <p className={`text-sm font-medium ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{step.description}</p>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div className="w-8 h-px bg-muted-foreground/30 mx-4" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <Card className="max-w-4xl mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center">
              <currentStepData.icon className="h-5 w-5 mr-2" />
              {currentStepData.title}
            </CardTitle>
            <CardDescription>{currentStepData.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Step 1: Basic Info */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="name">Avatar Name</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generatePersonaName}
                      disabled={isGeneratingName || !personaData.tone}
                      className="text-xs"
                    >
                      {isGeneratingName ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary mr-2" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Wand2 className="h-3 w-3 mr-2" />
                          AI Generate
                        </>
                      )}
                    </Button>
                  </div>
                  <Input
                    id="name"
                    placeholder="Enter a name for your AI avatar"
                    value={personaData.name}
                    onChange={(e) => updatePersonaData({ name: e.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Select personality tone first, then use AI Generate for name suggestions
                  </p>
                </div>

                <div className="space-y-3">
                  <Label>Personality Tone</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {TONE_OPTIONS.map((tone) => (
                      <Card 
                        key={tone.value}
                        className={`cursor-pointer transition-all hover:shadow-md ${
                          personaData.tone === tone.value 
                            ? 'ring-2 ring-primary bg-primary/5' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => updatePersonaData({ tone: tone.value })}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-medium">{tone.label}</h4>
                              <p className="text-sm text-muted-foreground">{tone.description}</p>
                            </div>
                            {personaData.tone === tone.value && (
                              <Badge variant="default">Selected</Badge>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Images */}
            {currentStep === 2 && (
              <ImageUpload
                images={personaData.images}
                onImagesChange={(images) => updatePersonaData({ images })}
              />
            )}

            {/* Step 3: Voice */}
            {currentStep === 3 && (
              <VoiceUpload
                voiceClip={personaData.voiceClip}
                onVoiceChange={(voiceClip) => updatePersonaData({ voiceClip })}
              />
            )}

            {/* Step 4: Settings */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <Label>Visual Style</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {STYLE_OPTIONS.map((style) => (
                      <Card 
                        key={style.value}
                        className={`cursor-pointer transition-all hover:shadow-md ${
                          personaData.base_look === style.value 
                            ? 'ring-2 ring-primary bg-primary/5' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => updatePersonaData({ base_look: style.value })}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-medium">{style.label}</h4>
                              <p className="text-sm text-muted-foreground">{style.description}</p>
                            </div>
                            {personaData.base_look === style.value && (
                              <Badge variant="default">Selected</Badge>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <Sparkles className="h-6 w-6 text-primary mt-1" />
                      <div>
                        <h4 className="font-semibold mb-2">Ready to Create!</h4>
                        <p className="text-sm text-muted-foreground mb-4">
                          Your persona will be trained with {personaData.images.length} images and your voice sample. 
                          Training typically takes 5-10 minutes.
                        </p>
                        <div className="flex items-center space-x-4 text-sm">
                          <div className="flex items-center">
                            <Camera className="h-4 w-4 mr-1" />
                            {personaData.images.length} images
                          </div>
                          <div className="flex items-center">
                            <Mic className="h-4 w-4 mr-1" />
                            Voice sample
                          </div>
                          <div className="flex items-center">
                            <Settings className="h-4 w-4 mr-1" />
                            {personaData.base_look} style
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 max-w-4xl mx-auto">
          <Button 
            variant="outline" 
            onClick={prevStep}
            disabled={currentStep === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-2" />
            Previous
          </Button>

          {currentStep === STEPS.length ? (
            <Button 
              onClick={handleSubmit}
              disabled={!validateStep(currentStep) || isLoading}
              className="bg-gradient-to-r from-primary to-primary/80"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Creating Persona...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Create Persona
                </>
              )}
            </Button>
          ) : (
            <Button 
              onClick={nextStep}
              disabled={!validateStep(currentStep)}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};