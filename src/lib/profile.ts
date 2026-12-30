import { functionErrorMessage } from './errors';
import { supabase } from './supabase';

/** The name to start editing from: the one shown to others, else the one given at signup. */
export async function getName(userId: string): Promise<{ name: string; shown: boolean }> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, public_name')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return { name: data.public_name ?? data.display_name ?? '', shown: !!data.public_name };
}

/** Checks and publishes the name. An empty one removes it. Returns the name as saved. */
export async function saveName(name: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('set-display-name', { body: { name } });
  if (error) throw new Error(await functionErrorMessage(error));
  return data.name;
}
