/**
 * startOrganise — shared logic for routing a capture through the organiser.
 *
 * Used by:
 *   - CaptureBox "Organise now" button (new capture)
 *   - Inbox "Sort" button  (existing, unsorted capture)
 *
 * When the capture is new the caller passes `createNew: true` and the text;
 * the function saves it to the database first. When re-sorting an existing
 * capture the caller passes the captureId and text already in the DB.
 *
 * Returns the URL to push the router to (always /review?capture=<id>).
 */

import { organise } from "@/lib/organise";
import { splitInput } from "@/lib/organise/split";
import { createCapture } from "@/db/repositories/captures";
import { nanoid } from "nanoid";

export interface StartOrganiseOptions {
  /**
   * When true, a new RawCapture row is created with the given text.
   * When false (re-sort), the captureId must be the existing row's ID.
   */
  createNew: boolean;
  captureId?: string;
  text: string;
  /** Source tag added to the review URL so it can redirect back. */
  from?: "inbox" | "home";
}

export async function startOrganise(opts: StartOrganiseOptions): Promise<string> {
  const { text, from } = opts;

  const captureId = opts.captureId ?? nanoid();
  const chunks = splitInput(text);

  if (opts.createNew) {
    await createCapture({
      id: captureId,
      text,
      linesIn: chunks.length,
      itemsOut: chunks.length, // refined after review
    });
  }

  // Always run the rules organiser synchronously and write to sessionStorage.
  const result = organise(text, new Date(), captureId);
  sessionStorage.setItem(`drafts:${captureId}`, JSON.stringify(result));

  const fromParam = from ? `&from=${from}` : "";
  return `/review?capture=${captureId}${fromParam}`;
}
