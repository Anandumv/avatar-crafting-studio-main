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
import { VoiceSelector } from "./VoiceSelector";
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
  images: File[];
  selectedVoiceId: string | null;
}

const STEPS = [
  { id: 1, title: "Photos", icon: Camera, description: "Upload 5+ photos" },
  { id: 2, title: "Voice", icon: Mic, description: "Choose voice" },
  { id: 3, title: "Create", icon: Sparkles, description: "Generate influencer" },
];


export const PersonaWizard = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingName, setIsGeneratingName] = useState(false);
  const [personaData, setPersonaData] = useState<PersonaData>({
    name: "",
    images: [],
    selectedVoiceId: null,
  });
  const navigate = useNavigate();

  const updatePersonaData = (updates: Partial<PersonaData>) => {
    setPersonaData(prev => ({ ...prev, ...updates }));
  };

  const generatePersonaName = async () => {
    setIsGeneratingName(true);
    try {
      const generatedName = await openaiService.generatePersonaName({
        tone: 'creative',
        style: 'realistic'
      });
      updatePersonaData({ name: generatedName.trim() });
      toast({
        title: "Name Generated!",
        description: "AI has suggested a name for your influencer.",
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
        return personaData.images.length >= 5;
      case 2:
        return personaData.selectedVoiceId !== null;
      case 3:
        return personaData.name.length > 0;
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
          tone: "friendly",
          base_look: "realistic", 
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

      // Store selected ElevenLabs voice ID
      if (personaData.selectedVoiceId) {
        await supabase
          .from("personas")
          .update({ voice_model_path: `elevenlabs_${personaData.selectedVoiceId}` })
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
              Create AI Influencer
            </h1>
            <p className="text-muted-foreground">Simple 3-step process</p>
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
            {/* Step 1: Photos */}
            {currentStep === 1 && (
              <ImageUpload
                images={personaData.images}
                onImagesChange={(images) => updatePersonaData({ images })}
              />
            )}

            {/* Step 2: Voice */}
            {currentStep === 2 && (
              <VoiceSelector
                selectedVoiceId={personaData.selectedVoiceId}
                onVoiceChange={(voiceId) => updatePersonaData({ selectedVoiceId: voiceId })}
              />
            )}

            {/* Step 3: Create */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="name">Influencer Name</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generatePersonaName}
                      disabled={isGeneratingName}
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
                    placeholder="Enter a name for your AI influencer"
                    value={personaData.name}
                    onChange={(e) => updatePersonaData({ name: e.target.value })}
                  />
                </div>

                <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <Sparkles className="h-6 w-6 text-primary mt-1" />
                      <div>
                        <h4 className="font-semibold mb-2">Ready to Create!</h4>
                        <p className="text-sm text-muted-foreground mb-4">
                          Your AI influencer will be created with {personaData.images.length} photos and selected voice. 
                          This takes about 2-3 minutes.
                        </p>
                        <div className="flex items-center space-x-4 text-sm">
                          <div className="flex items-center">
                            <Camera className="h-4 w-4 mr-1" />
                            {personaData.images.length} photos
                          </div>
                          <div className="flex items-center">
                            <Mic className="h-4 w-4 mr-1" />
                            Voice selected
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
                  Creating Influencer...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Create Influencer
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