import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { 
  LogOut, 
  User as UserIcon, 
  Palette, 
  Library, 
  CreditCard, 
  Plus,
  Mic,
  Video,
  Image as ImageIcon,
  Play
} from "lucide-react";
import { ImageStudio } from "@/components/studio/ImageStudio";
import { VoiceStudio } from "@/components/studio/VoiceStudio";
import { VideoStudio } from "@/components/studio/VideoStudio";
import { HeyGenStudio } from "@/components/studio/HeyGenStudio";
import { ContentLibrary } from "@/components/library/ContentLibrary";
import { ApiTestPanel } from "@/components/ApiTestPanel";
import { LoadingDebug } from "@/components/LoadingDebug";
import { Persona, UserProfile, UserCredits } from "@/types/persona";

const Dashboard = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [credits, setCredits] = useState<UserCredits | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [activeTab, setActiveTab] = useState("studio");
  const navigate = useNavigate();

  // Add a timeout to prevent infinite loading
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (loading) {
        console.warn('Loading timeout reached, redirecting to auth');
        setLoading(false);
        navigate("/auth");
      }
    }, 10000); // 10 second timeout

    return () => clearTimeout(timeout);
  }, [loading, navigate]);

  useEffect(() => {
    let isMounted = true;

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;
        
        console.log('Auth state change:', event, session);
        setSession(session);
        setUser(session?.user ?? null);
        
        if (!session && event !== 'INITIAL_SESSION') {
          navigate("/auth");
        }
        
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          setLoading(false);
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!isMounted) return;
      
      if (error) {
        console.error('Session error:', error);
        setLoading(false);
        navigate("/auth");
        return;
      }

      console.log('Initial session:', session);
      setSession(session);
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      }
      
      setLoading(false);
    }).catch(error => {
      console.error('Error getting session:', error);
      if (isMounted) {
        setLoading(false);
        navigate("/auth");
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const fetchUserData = useCallback(async () => {
    try {
      // Fetch profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      setProfile(profileData);

      // Fetch credits
      const { data: creditsData } = await supabase
        .from("user_credits")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      setCredits(creditsData);

      // Fetch personas
      const { data: personasData } = await supabase
        .from("personas")
        .select("*")
        .eq("user_id", user!.id);
      setPersonas((personasData as Persona[]) || []);
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchUserData();
    }
  }, [user, fetchUserData]);

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      navigate("/");
    }
  };

  if (loading) {
    // For debugging locally, you can temporarily use: return <LoadingDebug />;
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading InfluAI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-32 w-80 h-80 bg-gradient-to-br from-purple-400 to-pink-400 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-blob"></div>
        <div className="absolute -bottom-32 -left-40 w-80 h-80 bg-gradient-to-br from-yellow-400 to-pink-400 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-gradient-to-br from-blue-400 to-purple-400 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-blob animation-delay-4000"></div>
      </div>

      {/* Header */}
      <header className="relative border-b border-white/20 bg-white/80 dark:bg-slate-800/80 backdrop-blur-lg">
        <div className="flex h-20 items-center justify-between px-8">
          <div className="flex items-center space-x-4">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
              InfluAI
            </h1>
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          </div>
          <div className="flex items-center space-x-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={handleSignOut}
              className="hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 transition-all duration-200"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative container mx-auto p-8">
        <div className="mb-12">
          <div className="text-center space-y-4">
            <h2 className="text-5xl md:text-6xl font-bold">
              <span className="bg-gradient-to-r from-slate-800 to-slate-600 dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
                Welcome back,
              </span>
              <br />
              <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                {profile?.display_name || user.email?.split('@')[0] || 'Creator'}
              </span>
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              Create content with your AI influencers
            </p>
            <div className="flex justify-center items-center space-x-6 mt-6">
              <div className="flex items-center space-x-2 px-4 py-2 bg-green-100 dark:bg-green-900/30 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-green-700 dark:text-green-400 font-medium">All Systems Online</span>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <Palette className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span className="text-sm text-blue-700 dark:text-blue-400 font-medium">{personas.length} Avatars Ready</span>
              </div>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-white/90 dark:bg-slate-800/90 backdrop-blur-lg border border-white/30 rounded-2xl p-2 shadow-xl max-w-sm mx-auto">
            <TabsTrigger 
              value="studio" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-purple-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 hover:scale-105 font-semibold"
            >
              <Play className="h-4 w-4 mr-2" />
              Create Videos
            </TabsTrigger>
            <TabsTrigger 
              value="library" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-600 data-[state=active]:to-teal-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 hover:scale-105 font-semibold"
            >
              <Library className="h-4 w-4 mr-2" />
              My Videos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="studio" className="space-y-8 mt-8">
            <div className="text-center space-y-6">
              <div className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-2xl border border-indigo-200/50 dark:border-indigo-700/50 shadow-lg">
                <Play className="h-6 w-6 text-indigo-600 mr-3" />
                <span className="text-xl font-bold text-indigo-700 dark:text-indigo-300">AI Avatar Studio</span>
              </div>
              <h2 className="text-5xl font-bold leading-tight">
                <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Create Professional Videos
                </span>
                <br />
                <span className="text-2xl text-muted-foreground font-normal">
                  with Your Digital Avatar
                </span>
              </h2>
              <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
                Upload your photo, create your AI avatar, and generate professional talking head videos in minutes. 
                <span className="font-semibold text-indigo-600"> Powered by ElevenLabs & Google Veo.</span>
              </p>
              
              {/* Feature highlights */}
              <div className="flex justify-center items-center space-x-8 mt-8">
                <div className="flex items-center space-x-2 text-emerald-600">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                  <span className="font-medium">Instant Avatar Creation</span>
                </div>
                <div className="flex items-center space-x-2 text-blue-600">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="font-medium">Professional Voice</span>
                </div>
                <div className="flex items-center space-x-2 text-purple-600">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  <span className="font-medium">HD Video Quality</span>
                </div>
              </div>
            </div>
            
            <HeyGenStudio />
          </TabsContent>


          <TabsContent value="library" className="space-y-6">
            <ContentLibrary userId={user!.id} />
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
};

export default Dashboard;