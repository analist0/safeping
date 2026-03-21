import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://nveqdvgykitrtzlkaqat.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im52ZXFkdmd5a2l0cnR6bGthcWF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwODQ2NzAsImV4cCI6MjA4OTY2MDY3MH0.6a7CdzUO9AYAzfb5MWRqYE4tbKUuJX1rA73ODqhnEyo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: { eventsPerSecond: 10 },
  },
});
