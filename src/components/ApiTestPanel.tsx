import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { openaiService } from "@/services/openai";
import { elevenLabsService } from "@/services/elevenlabs";
import { geminiService } from "@/services/gemini";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";

export const ApiTestPanel = () => {
  const [testing, setTesting] = useState<{[key: string]: boolean}>({});
  const [results, setResults] = useState<{[key: string]: 'success' | 'error' | null}>({});

  const testOpenAI = async () => {
    setTesting(prev => ({ ...prev, openai: true }));
    try {
      await openaiService.generateImages({
        prompt: "A simple test image of a red apple",
        n: 1
      });
      setResults(prev => ({ ...prev, openai: 'success' }));
      toast({
        title: "OpenAI Test Successful",
        description: "OpenAI API is working correctly",
      });
    } catch (error: any) {
      setResults(prev => ({ ...prev, openai: 'error' }));
      toast({
        title: "OpenAI Test Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setTesting(prev => ({ ...prev, openai: false }));
    }
  };

  const testElevenLabs = async () => {
    setTesting(prev => ({ ...prev, elevenlabs: true }));
    try {
      await elevenLabsService.generateSpeech({
        text: "This is a test of the ElevenLabs text to speech API."
      });
      setResults(prev => ({ ...prev, elevenlabs: 'success' }));
      toast({
        title: "ElevenLabs Test Successful",
        description: "ElevenLabs API is working correctly",
      });
    } catch (error: any) {
      setResults(prev => ({ ...prev, elevenlabs: 'error' }));
      toast({
        title: "ElevenLabs Test Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setTesting(prev => ({ ...prev, elevenlabs: false }));
    }
  };

  const testGemini = async () => {
    setTesting(prev => ({ ...prev, gemini: true }));
    try {
      await geminiService.generateText({
        prompt: "Say hello in a friendly way",
        maxTokens: 50
      });
      setResults(prev => ({ ...prev, gemini: 'success' }));
      toast({
        title: "Gemini Test Successful",
        description: "Gemini API is working correctly",
      });
    } catch (error: any) {
      setResults(prev => ({ ...prev, gemini: 'error' }));
      toast({
        title: "Gemini Test Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setTesting(prev => ({ ...prev, gemini: false }));
    }
  };

  const getStatusIcon = (service: string) => {
    if (testing[service]) return <Loader2 className="h-4 w-4 animate-spin" />;
    if (results[service] === 'success') return <CheckCircle className="h-4 w-4 text-green-500" />;
    if (results[service] === 'error') return <XCircle className="h-4 w-4 text-red-500" />;
    return null;
  };

  const getStatusBadge = (service: string) => {
    if (testing[service]) return <Badge variant="secondary">Testing...</Badge>;
    if (results[service] === 'success') return <Badge variant="default" className="bg-green-500">Connected</Badge>;
    if (results[service] === 'error') return <Badge variant="destructive">Failed</Badge>;
    return <Badge variant="outline">Not Tested</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>API Connection Test</CardTitle>
        <CardDescription>
          Test your API connections to ensure all services are working properly
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* OpenAI */}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="flex items-center space-x-3">
            {getStatusIcon('openai')}
            <div>
              <h4 className="font-medium">OpenAI (DALL-E 3)</h4>
              <p className="text-sm text-muted-foreground">Image generation service</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {getStatusBadge('openai')}
            <Button 
              size="sm" 
              onClick={testOpenAI}
              disabled={testing.openai}
            >
              Test
            </Button>
          </div>
        </div>

        {/* ElevenLabs */}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="flex items-center space-x-3">
            {getStatusIcon('elevenlabs')}
            <div>
              <h4 className="font-medium">ElevenLabs</h4>
              <p className="text-sm text-muted-foreground">Text-to-speech service</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {getStatusBadge('elevenlabs')}
            <Button 
              size="sm" 
              onClick={testElevenLabs}
              disabled={testing.elevenlabs}
            >
              Test
            </Button>
          </div>
        </div>

        {/* Gemini */}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="flex items-center space-x-3">
            {getStatusIcon('gemini')}
            <div>
              <h4 className="font-medium">Google Gemini</h4>
              <p className="text-sm text-muted-foreground">Text generation and enhancement</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {getStatusBadge('gemini')}
            <Button 
              size="sm" 
              onClick={testGemini}
              disabled={testing.gemini}
            >
              Test
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t">
          <Button 
            className="w-full" 
            onClick={() => {
              testOpenAI();
              testElevenLabs();
              testGemini();
            }}
            disabled={Object.values(testing).some(Boolean)}
          >
            Test All APIs
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};