let leavingNow = false;

/** True only while {@link leaveNow} navigates. */
export const isLeavingNow = () => leavingNow;

/**
 * A navigation that unsaved changes never hold up (after signing out). The permission ends with
 * the navigation; nothing is kept in the browser history, so a later Back is asked about again.
 */
export async function leaveNow(navigate: () => void | Promise<void>) {
  leavingNow = true;
  try {
    await navigate();
  } finally {
    leavingNow = false;
  }
}
