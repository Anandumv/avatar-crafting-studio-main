import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Clock, RefreshCw } from "lucide-react";

export const LoadingDebug = () => {
  const [steps, setSteps] = useState<{[key: string]: 'pending' | 'success' | 'error'}>({
    supabase: 'pending',
    session: 'pending',
    user: 'pending'
  });
  const [details, setDetails] = useState<string[]>([]);

  const addDetail = (message: string) => {
    setDetails(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  const runDiagnostics = async () => {
    setSteps({
      supabase: 'pending',
      session: 'pending',
      user: 'pending'
    });
    setDetails([]);

    try {
      // Test 1: Supabase connection
      addDetail('Testing Supabase connection...');
      const { data, error } = await supabase.from('profiles').select('count').limit(1);
      
      if (error) {
        addDetail(`Supabase error: ${error.message}`);
        setSteps(prev => ({ ...prev, supabase: 'error' }));
      } else {
        addDetail('Supabase connection successful');
        setSteps(prev => ({ ...prev, supabase: 'success' }));
      }

      // Test 2: Session check
      addDetail('Checking session...');
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        addDetail(`Session error: ${sessionError.message}`);
        setSteps(prev => ({ ...prev, session: 'error' }));
      } else {
        addDetail(`Session status: ${sessionData.session ? 'Found' : 'Not found'}`);
        setSteps(prev => ({ ...prev, session: 'success' }));

        // Test 3: User check
        if (sessionData.session?.user) {
          addDetail(`User ID: ${sessionData.session.user.id}`);
          addDetail(`User email: ${sessionData.session.user.email}`);
          setSteps(prev => ({ ...prev, user: 'success' }));
        } else {
          addDetail('No user found in session');
          setSteps(prev => ({ ...prev, user: 'error' }));
        }
      }

    } catch (error: any) {
      addDetail(`Unexpected error: ${error.message}`);
      setSteps(prev => ({ 
        ...prev, 
        supabase: 'error',
        session: 'error',
        user: 'error'
      }));
    }
  };

  useEffect(() => {
    runDiagnostics();
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error': return <XCircle className="h-4 w-4 text-red-500" />;
      default: return <Clock className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success': return <Badge className="bg-green-500">Success</Badge>;
      case 'error': return <Badge variant="destructive">Error</Badge>;
      default: return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <RefreshCw className="h-5 w-5" />
            <span>Loading Diagnostics</span>
          </CardTitle>
          <CardDescription>
            Checking what's causing the loading issue
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Status checks */}
          <div className="space-y-3">
            <h4 className="font-medium">System Status</h4>
            
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                {getStatusIcon(steps.supabase)}
                <span>Supabase Connection</span>
              </div>
              {getStatusBadge(steps.supabase)}
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                {getStatusIcon(steps.session)}
                <span>Session Check</span>
              </div>
              {getStatusBadge(steps.session)}
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                {getStatusIcon(steps.user)}
                <span>User Authentication</span>
              </div>
              {getStatusBadge(steps.user)}
            </div>
          </div>

          {/* Details log */}
          <div className="space-y-3">
            <h4 className="font-medium">Debug Log</h4>
            <div className="bg-muted p-4 rounded-lg max-h-64 overflow-y-auto">
              {details.length === 0 ? (
                <p className="text-muted-foreground">Running diagnostics...</p>
              ) : (
                details.map((detail, index) => (
                  <div key={index} className="text-sm font-mono mb-1">
                    {detail}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex space-x-3">
            <Button onClick={runDiagnostics} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Run Again
            </Button>
            <Button onClick={() => window.location.href = '/auth'}>
              Go to Auth
            </Button>
            <Button onClick={() => window.location.href = '/'} variant="outline">
              Go to Home
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};