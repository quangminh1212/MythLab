/** Share a link: native share sheet (Web Share API or Capacitor Share plugin), else copy to the clipboard. */
import { copyText } from './export-file';
import { toast } from './ui';

export interface ShareData {
  title?: string;
  text?: string;
  url: string;
}

interface CapShare {
  share?(o: { title?: string; text?: string; url?: string; dialogTitle?: string }): Promise<unknown>;
}

const capShare = (): CapShare | undefined => (globalThis as { Capacitor?: { Plugins?: { Share?: CapShare } } }).Capacitor?.Plugins?.Share;

const isCancel = (e: unknown): boolean => {
  const x = e as { name?: string; message?: string } | null;
  return /abort|cancel/i.test(`${x?.name ?? ''} ${x?.message ?? ''}`);
};

/** Which channel will be used: 'web' (navigator.share), 'native' (Capacitor Share) or 'copy'. */
export function shareChannel(): 'web' | 'native' | 'copy' {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') return 'web';
  if (typeof capShare()?.share === 'function') return 'native';
  return 'copy';
}

/** Shares {title,text,url}. Resolves true when shared or copied; false when the user cancelled or nothing worked. */
export async function shareLink(d: ShareData): Promise<boolean> {
  const ch = shareChannel();
  try {
    if (ch === 'web') {
      await navigator.share({ title: d.title, text: d.text, url: d.url });
      return true;
    }
    if (ch === 'native') {
      await capShare()?.share?.({ title: d.title, text: d.text, url: d.url, dialogTitle: 'Chia sẻ' });
      return true;
    }
  } catch (e) {
    if (isCancel(e)) return false;
    // any other failure: fall back to copying
  }
  if (await copyText(d.url)) {
    toast({ message: 'Đã sao chép liên kết để chia sẻ.', kind: 'ok' });
    return true;
  }
  toast({ message: 'Không chia sẻ được liên kết.', kind: 'error' });
  return false;
}
