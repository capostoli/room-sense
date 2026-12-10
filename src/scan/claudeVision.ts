import Anthropic from '@anthropic-ai/sdk';
import type { AcousticLibrary } from '../acoustics/room';
import type { SurfaceId } from '../acoustics/types';
import { photoCaption, scanInstructions, scanSchema } from './visionPrompt';

/**
 * The photo scan with the Claude API. This is the only file of the app with
 * network code for the scan. The browser calls the Anthropic API directly
 * with the API key of the user: the public site has no server.
 *
 * A scan sends the photos to Anthropic. The UI says this before a scan.
 */

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 16000;

export interface ScanPhoto {
  blob: Blob;
  surface: SurfaceId | null;
}

/** An error with a message that the UI can show to the user. */
export class ScanError extends Error {}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new ScanError('The browser cannot read a photo.'));
    reader.onload = () => {
      // The result is "data:image/jpeg;base64,<data>".
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Send the photos to Claude and get the raw scan result.
 * The result is not checked: give it to `buildProposal`.
 */
export async function scanWithClaude(
  apiKey: string,
  photos: ScanPhoto[],
  library: AcousticLibrary,
): Promise<unknown> {
  // The key comes from the user and stays in the browser of the user.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const [index, photo] of photos.entries()) {
    content.push({ type: 'text', text: photoCaption(index, photo.surface) });
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: 'image/jpeg', data: await toBase64(photo.blob) },
    });
  }
  content.push({ type: 'text', text: 'Give the scan result for this room.' });

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // If a safety check declines the request, the API tries the request again on a different model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: scanInstructions(library),
      output_config: {
        effort: 'medium',
        format: { type: 'json_schema', schema: scanSchema(library) },
      },
      messages: [{ role: 'user', content }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new ScanError('Anthropic did not accept the API key. Make sure that the key is correct.');
    }
    if (error instanceof Anthropic.PermissionDeniedError) {
      throw new ScanError('This API key has no permission for this request.');
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new ScanError('The Anthropic API has too many requests at this time. Try again in one minute.');
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new ScanError('The browser cannot connect to the Anthropic API. Examine the network connection.');
    }
    if (error instanceof Anthropic.APIError) {
      throw new ScanError(`The Anthropic API gave an error (status ${error.status ?? 'unknown'}): ${error.message}`);
    }
    throw error;
  }

  if (response.stop_reason === 'refusal') {
    throw new ScanError('The model declined to read these photos.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new ScanError('The answer of the model was not complete. Start the scan again.');
  }
  const text = response.content.find((block) => block.type === 'text');
  if (!text) {
    throw new ScanError('The model gave no scan result.');
  }
  try {
    return JSON.parse(text.text) as unknown;
  } catch {
    throw new ScanError('The scan result of the model was not correct JSON.');
  }
}
