import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { imageToVideoService } from "@/services/image-to-video";
import { 
  ImageIcon, 
  Check, 
  RefreshCw,
  Calendar,
  User
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ImageSelectorProps {
  userId: string;
  personaId?: string;
  selectedImageUrl?: string;
  onImageSelect: (imageUrl: string) => void;
}

interface GeneratedImage {
  id: string;
  public_url: string;
  metadata: any;
  created_at: string;
}

export const ImageSelector = ({ userId, personaId, selectedImageUrl, onImageSelect }: ImageSelectorProps) => {
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadImages();
  }, [userId, personaId]);

  const loadImages = async () => {
    try {
      setLoading(true);
      const availableImages = await imageToVideoService.getAvailableImages(userId, personaId);
      setImages(availableImages);
      
      // Auto-select first image if none selected
      if (!selectedImageUrl && availableImages.length > 0) {
        onImageSelect(availableImages[0].public_url);
      }
    } catch (error) {
      console.error('Error loading images:', error);
      toast({
        title: "Loading Failed",
        description: "Could not load your generated images",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <ImageIcon className="h-5 w-5" />
            <span>Select Source Image</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mr-2"></div>
            <span>Loading your generated images...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (images.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <ImageIcon className="h-5 w-5" />
            <span>Select Source Image</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <ImageIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Images Available</h3>
            <p className="text-muted-foreground mb-4">
              {personaId 
                ? "No generated images found for this persona. Generate some images first in the Image Studio."
                : "No generated images found. Generate some images first in the Image Studio."
              }
            </p>
            <Button onClick={loadImages} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ImageIcon className="h-5 w-5" />
            <span>Select Source Image</span>
          </div>
          <Badge variant="secondary">
            {images.length} images
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-80">
          <div className="grid grid-cols-2 gap-3">
            {images.map((image) => {
              const isSelected = selectedImageUrl === image.public_url;
              return (
                <div
                  key={image.id}
                  className={`relative cursor-pointer group transition-all ${
                    isSelected 
                      ? 'ring-2 ring-primary ring-offset-2' 
                      : 'hover:ring-2 hover:ring-primary/50 hover:ring-offset-1'
                  }`}
                  onClick={() => onImageSelect(image.public_url)}
                >
                  <div className="aspect-square relative overflow-hidden rounded-lg">
                    <img
                      src={image.public_url}
                      alt="Generated image"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/placeholder.svg';
                      }}
                    />
                    {isSelected && (
                      <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                        <div className="bg-primary rounded-full p-1">
                          <Check className="h-4 w-4 text-primary-foreground" />
                        </div>
                      </div>
                    )}
                    
                    {/* Metadata overlay */}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                      <div className="text-white text-xs space-y-1">
                        <div className="flex items-center">
                          <Calendar className="h-3 w-3 mr-1" />
                          {formatDate(image.created_at)}
                        </div>
                        {image.metadata?.persona_id && (
                          <div className="flex items-center">
                            <User className="h-3 w-3 mr-1" />
                            Persona
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Prompt preview */}
                  {image.metadata?.prompt && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {image.metadata.original_prompt || image.metadata.prompt}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
        
        <div className="flex justify-between items-center mt-4 pt-4 border-t">
          <p className="text-sm text-muted-foreground">
            {selectedImageUrl ? 'Image selected for video generation' : 'Click an image to select it'}
          </p>
          <Button onClick={loadImages} variant="ghost" size="sm">
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};