// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

// Syncthing also counts a file as failed if no connected device can send it. A
// connection that breaks off is named until the next try.
const missingDevice =
  /no connected device has the required version|peers who had this file went away|no connection to device|(connection closed|read timeout)$/;

/** Tells whether a file only waits for another device to come back. */
export const isWaitingForDevice = (error) => missingDevice.test(error);

/** How many of a folder's errors that is true for. */
export const countWaiting = (errors) =>
  (errors || []).filter((item) => isWaitingForDevice(item.error)).length;
