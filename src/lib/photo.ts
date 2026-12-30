import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { decodeJpeg } from '../../supabase/functions/_shared/photo';

const MAX_SIDE = 1200;

/** Lets the user choose a photo, shrunk to a base64 JPEG. Null if they cancel. */
export async function pickPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (result.canceled) return null;

  const { uri, width, height } = result.assets[0];
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  // Saving re-encodes the picture, which leaves out details such as where it was taken.
  for (const compress of [0.7, 0.4]) {
    const { base64 } = await image.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    if (base64 && decodeJpeg(base64)) return base64;
  }
  throw new Error('That photo is too large. Choose a different one.');
}
