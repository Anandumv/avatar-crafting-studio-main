import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  ImageIcon, 
  Mic, 
  Video, 
  Play, 
  Download, 
  Eye, 
  Trash2,
  Calendar,
  Clock,
  User
} from "lucide-react";

interface GeneratedContent {
  id: string;
  type: 'image' | 'audio' | 'video';
  file_path: string;
  public_url: string;
  metadata: any;
  created_at: string;
}

interface ContentLibraryProps {
  userId: string;
}

export const ContentLibrary = ({ userId }: ContentLibraryProps) => {
  const [content, setContent] = useState<GeneratedContent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    fetchContent();
  }, [userId]);

  const fetchContent = async () => {
    try {
      const { data, error } = await supabase
        .from('generated_content')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setContent(data || []);
    } catch (error) {
      console.error('Error fetching content:', error);
      toast({
        title: "Error",
        description: "Failed to load your content library",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const deleteContent = async (id: string, filePath: string) => {
    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('generated-content')
        .remove([filePath]);

      if (storageError) console.error('Storage deletion error:', storageError);

      // Delete from database
      const { error: dbError } = await supabase
        .from('generated_content')
        .delete()
        .eq('id', id);

      if (dbError) throw dbError;

      setContent(prev => prev.filter(item => item.id !== id));
      
      toast({
        title: "Deleted",
        description: "Content has been deleted successfully",
      });
    } catch (error) {
      console.error('Error deleting content:', error);
      toast({
        title: "Error",
        description: "Failed to delete content",
        variant: "destructive",
      });
    }
  };

  const downloadContent = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredContent = content.filter(item => 
    activeTab === "all" || item.type === activeTab
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return "1 day ago";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-semibold">Content Library</h3>
          <p className="text-muted-foreground">Manage your AI-generated content</p>
        </div>
        <div className="flex space-x-2">
          <Badge variant="secondary">
            {content.length} items
          </Badge>
        </div>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="all">All Content ({content.length})</TabsTrigger>
          <TabsTrigger value="image">
            Images ({content.filter(c => c.type === 'image').length})
          </TabsTrigger>
          <TabsTrigger value="audio">
            Audio ({content.filter(c => c.type === 'audio').length})
          </TabsTrigger>
          <TabsTrigger value="video">
            Videos ({content.filter(c => c.type === 'video').length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          {filteredContent.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                {activeTab === "image" && <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />}
                {activeTab === "audio" && <Mic className="h-12 w-12 text-muted-foreground mb-4" />}
                {activeTab === "video" && <Video className="h-12 w-12 text-muted-foreground mb-4" />}
                {activeTab === "all" && <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />}
                
                <h3 className="text-lg font-semibold mb-2">No content yet</h3>
                <p className="text-muted-foreground text-center">
                  {activeTab === "all" 
                    ? "Your generated content will appear here" 
                    : `No ${activeTab} content found`}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className={`grid gap-4 ${
              activeTab === "image" ? "grid-cols-2 md:grid-cols-4" : 
              activeTab === "video" ? "grid-cols-1 md:grid-cols-2" : 
              "grid-cols-1"
            }`}>
              {filteredContent.map((item) => (
                <Card key={item.id} className="overflow-hidden">
                  {item.type === 'image' && (
                    <>
                      <div className="aspect-square relative group">
                        <img
                          src={item.public_url}
                          alt="Generated content"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/placeholder.svg';
                          }}
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                          <Button size="sm" variant="secondary" onClick={() => window.open(item.public_url, '_blank')}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => downloadContent(item.public_url, `image-${item.id}.png`)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => deleteContent(item.id, item.file_path)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <CardContent className="p-3">
                        <p className="text-xs text-muted-foreground flex items-center">
                          <Calendar className="h-3 w-3 mr-1" />
                          {formatDate(item.created_at)}
                        </p>
                        {item.metadata?.prompt && (
                          <p className="text-xs mt-1 line-clamp-2">{item.metadata.prompt}</p>
                        )}
                      </CardContent>
                    </>
                  )}

                  {item.type === 'audio' && (
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-4">
                        <Mic className="h-8 w-8 text-muted-foreground" />
                        <div className="flex-1">
                          <h4 className="font-medium">Voice Sample</h4>
                          <p className="text-sm text-muted-foreground flex items-center">
                            <Calendar className="h-3 w-3 mr-1" />
                            {formatDate(item.created_at)}
                          </p>
                          {item.metadata?.text && (
                            <p className="text-xs mt-1 line-clamp-1">{item.metadata.text}</p>
                          )}
                        </div>
                        <div className="flex space-x-1">
                          <Button size="sm" variant="outline" onClick={() => {
                            const audio = new Audio(item.public_url);
                            audio.play().catch(console.error);
                          }}>
                            <Play className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => downloadContent(item.public_url, `audio-${item.id}.mp3`)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => deleteContent(item.id, item.file_path)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  )}

                  {item.type === 'video' && (
                    <>
                      <div className="aspect-video bg-muted relative group">
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Button size="sm" className="rounded-full">
                            <Play className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex space-x-1">
                            <Button size="sm" variant="secondary" onClick={() => window.open(item.public_url, '_blank')}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteContent(item.id, item.file_path)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                      <CardContent className="p-4">
                        <h4 className="font-medium">Video Content</h4>
                        <p className="text-sm text-muted-foreground flex items-center">
                          <Calendar className="h-3 w-3 mr-1" />
                          {formatDate(item.created_at)}
                          {item.metadata?.duration && (
                            <>
                              <Clock className="h-3 w-3 ml-2 mr-1" />
                              {item.metadata.duration}s
                            </>
                          )}
                        </p>
                        {item.metadata?.script && (
                          <p className="text-xs mt-1 line-clamp-2">{item.metadata.script}</p>
                        )}
                      </CardContent>
                    </>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};