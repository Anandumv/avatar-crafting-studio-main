import { supabase } from "@/integrations/supabase/client";

/**
 * Debug utility to test image persistence
 */
export class ImagePersistenceDebugger {
  
  /**
   * Test if user can insert into generated_content table
   */
  static async testImageInsert(userId: string): Promise<void> {
    console.log('🔍 Testing image persistence for user:', userId);
    
    try {
      // Test database insert
      const testData = {
        user_id: userId,
        type: 'image',
        public_url: 'https://example.com/test-image.png',
        file_path: `test-images/${userId}/test-${Date.now()}.png`,
        metadata: {
          test: true,
          generated_at: new Date().toISOString()
        }
      };
      
      console.log('🔍 Attempting to insert test image data:', testData);
      
      const { data, error } = await supabase
        .from('generated_content')
        .insert(testData)
        .select();
        
      if (error) {
        console.error('🔍 Database insert FAILED:', error);
        throw error;
      }
      
      console.log('🔍 Database insert SUCCESS:', data);
      
      // Clean up test data
      if (data && data[0]) {
        await supabase
          .from('generated_content')
          .delete()
          .eq('id', data[0].id);
        console.log('🔍 Test data cleaned up');
      }
      
    } catch (error) {
      console.error('🔍 Image persistence test FAILED:', error);
      throw error;
    }
  }
  
  /**
   * Test retrieving images for a user
   */
  static async testImageRetrieval(userId: string): Promise<any[]> {
    console.log('🔍 Testing image retrieval for user:', userId);
    
    try {
      const { data, error } = await supabase
        .from('generated_content')
        .select('*')
        .eq('user_id', userId)
        .eq('type', 'image')
        .order('created_at', { ascending: false });
        
      if (error) {
        console.error('🔍 Image retrieval FAILED:', error);
        throw error;
      }
      
      console.log('🔍 Image retrieval SUCCESS:', data?.length || 0, 'images found');
      return data || [];
      
    } catch (error) {
      console.error('🔍 Image retrieval test FAILED:', error);
      throw error;
    }
  }
  
  /**
   * Check user authentication
   */
  static async testUserAuth(): Promise<any> {
    console.log('🔍 Testing user authentication...');
    
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error) {
      console.error('🔍 Auth check FAILED:', error);
      throw error;
    }
    
    console.log('🔍 User authenticated:', user?.id || 'No user');
    return user;
  }
  
  /**
   * Run all debug tests
   */
  static async runAllTests(): Promise<void> {
    try {
      console.log('🔍 Starting image persistence debug tests...');
      
      // Test 1: Check authentication
      const user = await this.testUserAuth();
      if (!user) {
        throw new Error('User not authenticated');
      }
      
      // Test 2: Test image insert
      await this.testImageInsert(user.id);
      
      // Test 3: Test image retrieval  
      await this.testImageRetrieval(user.id);
      
      console.log('🔍 All tests PASSED! Image persistence should be working.');
      
    } catch (error) {
      console.error('🔍 Debug tests FAILED:', error);
      throw error;
    }
  }
}

// Make it available globally for console debugging
if (typeof window !== 'undefined') {
  (window as any).debugImagePersistence = ImagePersistenceDebugger;
}