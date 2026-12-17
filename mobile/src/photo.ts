import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Opens the phone's photo picker and returns a small square JPEG as base64, or null if cancelled. */
export async function pickPhoto(): Promise<{ uri: string; base64: string } | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
  if (r.canceled) return null;
  const a = r.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.min(a.width, a.height) > 1000) ctx.resize(a.width < a.height ? { width: 1000 } : { height: 1000 });
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  return { uri: out.uri, base64: out.base64! };
}
