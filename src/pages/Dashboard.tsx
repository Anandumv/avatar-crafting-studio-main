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
  const [activeTab, setActiveTab] = useState("personas");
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
          <TabsList className="grid w-full grid-cols-3 bg-white/80 dark:bg-slate-800/80 backdrop-blur-lg border border-white/20 rounded-2xl p-2 shadow-xl max-w-md mx-auto">
            <TabsTrigger 
              value="personas" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 hover:scale-105"
            >
              <UserIcon className="h-4 w-4 mr-2" />
              Avatars
            </TabsTrigger>
            <TabsTrigger 
              value="studio" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 hover:scale-105"
            >
              <Palette className="h-4 w-4 mr-2" />
              Create
            </TabsTrigger>
            <TabsTrigger 
              value="library" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 hover:scale-105"
            >
              <Library className="h-4 w-4 mr-2" />
              Gallery
            </TabsTrigger>
          </TabsList>

          <TabsContent value="studio" className="space-y-8 mt-8">
            <div className="text-center space-y-4">
              <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-full">
                <Palette className="h-5 w-5 text-purple-600 mr-2" />
                <span className="text-lg font-semibold text-purple-700 dark:text-purple-300">Content Studio</span>
              </div>
              <h3 className="text-4xl font-bold">
                <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Create Amazing Content
                </span>
              </h3>
              <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                Harness the power of AI to generate stunning visuals, professional voices, and engaging videos
              </p>
            </div>
            
            <Tabs defaultValue="heygen" className="w-full">
              <TabsList className="grid w-full grid-cols-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-lg border border-white/20 rounded-2xl p-2 shadow-lg max-w-2xl mx-auto">
                <TabsTrigger 
                  value="heygen" 
                  className="flex items-center space-x-2 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-500 data-[state=active]:to-purple-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300"
                >
                  <Play className="h-4 w-4" />
                  <span>HeyGen</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="image" 
                  className="flex items-center space-x-2 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>Image</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="voice" 
                  className="flex items-center space-x-2 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300"
                >
                  <Mic className="h-4 w-4" />
                  <span>Voice</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="video" 
                  className="flex items-center space-x-2 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300"
                >
                  <Video className="h-4 w-4" />
                  <span>Video</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="heygen" className="mt-6">
                <HeyGenStudio />
              </TabsContent>

              <TabsContent value="image" className="mt-6">
                <ImageStudio personas={personas} />
              </TabsContent>

              <TabsContent value="voice" className="mt-6">
                <VoiceStudio personas={personas} />
              </TabsContent>

              <TabsContent value="video" className="mt-6">
                <VideoStudio personas={personas} />
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="personas" className="space-y-8 mt-8">
            <div className="text-center space-y-6">
              <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-100 to-cyan-100 dark:from-blue-900/30 dark:to-cyan-900/30 rounded-full">
                <UserIcon className="h-5 w-5 text-blue-600 mr-2" />
                <span className="text-lg font-semibold text-blue-700 dark:text-blue-300">Your AI Avatars</span>
              </div>
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <h3 className="text-4xl font-bold">
                  <span className="bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                    Digital Avatars
                  </span>
                </h3>
                <Button 
                  onClick={() => navigate("/personas/create")}
                  className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 px-6 py-3"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Create New Avatar
                </Button>
              </div>
            </div>

            {personas.length === 0 ? (
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-3xl blur-xl opacity-25 group-hover:opacity-40 transition-opacity duration-500"></div>
                <Card className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden">
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <div className="relative mb-8">
                      <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-3xl flex items-center justify-center shadow-xl">
                        <Palette className="h-12 w-12 text-white" />
                      </div>
                      <div className="absolute -top-2 -right-2 w-8 h-8 bg-yellow-400 rounded-full flex items-center justify-center animate-pulse">
                        <Plus className="h-4 w-4 text-yellow-800" />
                      </div>
                    </div>
                    <h3 className="text-2xl font-bold mb-4 bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                      Ready to Create Your First Avatar?
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-center mb-8 max-w-md text-lg">
                      Transform your creative vision into an AI-powered digital avatar with unique personality and voice
                    </p>
                    <Button 
                      onClick={() => navigate("/personas/create")}
                      className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 px-8 py-4 text-lg"
                    >
                      <Plus className="h-5 w-5 mr-2" />
                      Create Your First Avatar
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {personas.map((persona, index) => (
                  <div key={persona.id} className="group relative">
                    <div className={`absolute inset-0 bg-gradient-to-r ${
                      index % 3 === 0 ? 'from-purple-600 to-pink-600' :
                      index % 3 === 1 ? 'from-blue-600 to-cyan-600' :
                      'from-emerald-600 to-teal-600'
                    } rounded-3xl blur-xl opacity-25 group-hover:opacity-40 transition-opacity duration-500`}></div>
                    <Card className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-0 shadow-xl hover:shadow-2xl transition-all duration-500 group-hover:scale-105 rounded-3xl overflow-hidden">
                      <CardHeader className="p-6">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xl font-bold text-slate-800 dark:text-slate-100">
                            {persona.name}
                          </CardTitle>
                          <Badge 
                            variant={persona.status === 'ready' ? 'default' : 'secondary'}
                            className={`${
                              persona.status === 'ready' 
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' 
                                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                            } border-0`}
                          >
                            {persona.status}
                          </Badge>
                        </div>
                        <CardDescription className="text-slate-600 dark:text-slate-400 text-base">
                          {persona.tone}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="p-6 pt-0">
                        {persona.training_progress > 0 && (
                          <div className="space-y-3">
                            <div className="flex justify-between text-sm font-medium">
                              <span className="text-slate-700 dark:text-slate-300">Training Progress</span>
                              <span className="text-purple-600 dark:text-purple-400">{persona.training_progress}%</span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3">
                              <div 
                                className="bg-gradient-to-r from-purple-500 to-pink-500 h-3 rounded-full transition-all duration-500 shadow-sm" 
                                style={{ width: `${persona.training_progress}%` }}
                              ></div>
                            </div>
                          </div>
                        )}
                        <div className="mt-4 flex space-x-2">
                          <div className="w-full py-2 px-3 bg-slate-100 dark:bg-slate-700 rounded-lg text-center text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors cursor-pointer">
                            Edit
                          </div>
                          <div className="w-full py-2 px-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-center text-sm font-medium hover:from-purple-600 hover:to-pink-600 transition-all cursor-pointer shadow-md hover:shadow-lg">
                            Use
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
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